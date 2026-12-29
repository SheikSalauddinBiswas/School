import { audit, fail, handleStoreError, ok, requireUser } from "@/lib/api";
import { getStore, uid } from "@/lib/store";
import type { Assignment, Submission } from "@/lib/types";
import { assignmentSchema, feedbackSchema, submissionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const withLate = (submissions: Submission[], assignments: Assignment[]) => {
  const due = new Map(assignments.map((a) => [a.id, a.dueAt]));
  return submissions.map((s) => ({
    ...s,
    late: due.has(s.assignmentId)
      ? Date.parse(s.submittedAt) > Date.parse(due.get(s.assignmentId)!)
      : false,
  }));
};

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const store = await getStore();
  const [assignments, submissions] = await Promise.all([
    store.listAssignments(), store.listSubmissions(),
  ]);
  const role = auth.user.role;
  if (role === "ADMIN") {
    return ok({ assignments, submissions: withLate(submissions, assignments) });
  }
  if (role === "TEACHER") {
    const teacher = await store.getTeacherByUserId(auth.user.id);
    const own = assignments.filter((a) => a.teacherId === teacher?.id);
    const ownIds = new Set(own.map((a) => a.id));
    return ok({
      assignments: own,
      submissions: withLate(
        submissions.filter((s) => ownIds.has(s.assignmentId)), assignments),
    });
  }
  // STUDENT: own class + own submissions. GUARDIAN: child's class + child's.
  const student = role === "STUDENT"
    ? await store.getStudentByUserId(auth.user.id)
    : await (async () => {
        const guardian = await store.getGuardianByUserId(auth.user.id);
        return guardian ? store.getStudent(guardian.studentId) : null;
      })();
  return ok({
    assignments: assignments.filter((a) => a.classId === student?.classId),
    submissions: withLate(
      submissions.filter((s) => s.studentId === student?.id), assignments),
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { kind?: string } | null;
  const store = await getStore();
  try {
    if (body?.kind === "feedback") {
      const auth = await requireUser(["TEACHER", "ADMIN"]);
      if ("response" in auth) return auth.response;
      const parsed = feedbackSchema.safeParse(body);
      if (!parsed.success) return fail(400, "invalid_input", "ফিডব্যাক ঠিকভাবে দিন।");
      const submission = (await store.listSubmissions())
        .find((s) => s.id === parsed.data.submissionId);
      if (!submission) return fail(404, "not_found", "জমা পাওয়া যায়নি।");
      if (auth.user.role === "TEACHER") {
        const teacher = await store.getTeacherByUserId(auth.user.id);
        const assignment = (await store.listAssignments())
          .find((a) => a.id === submission.assignmentId);
        if (!teacher || !assignment || assignment.teacherId !== teacher.id) {
          return fail(403, "forbidden", "এই অ্যাসাইনমেন্ট আপনার নয়।");
        }
      }
      await store.updateSubmissionFeedback(
        parsed.data.submissionId, parsed.data.feedback, parsed.data.grade);
      await audit(auth.user, "FEEDBACK", "Submission", parsed.data.submissionId, parsed.data.grade);
      return ok({ saved: true });
    }

    if (body?.kind === "submission") {
      const auth = await requireUser(["STUDENT"]);
      if ("response" in auth) return auth.response;
      const parsed = submissionSchema.safeParse(body);
      if (!parsed.success) return fail(400, "invalid_input", "জমা দেওয়ার লেখা দিন।");
      const student = await store.getStudentByUserId(auth.user.id);
      if (!student) return fail(403, "forbidden", "শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।");
      const assignment = (await store.listAssignments())
        .find((a) => a.id === parsed.data.assignmentId);
      if (!assignment || assignment.classId !== student.classId) {
        return fail(403, "forbidden", "এই অ্যাসাইনমেন্ট আপনার শ্রেণির নয়।");
      }
      const submission = await store.upsertSubmission({
        id: uid("subm"), assignmentId: parsed.data.assignmentId,
        studentId: student.id, content: parsed.data.content,
        feedback: null, grade: null, submittedAt: new Date().toISOString(),
      });
      await audit(auth.user, "SUBMIT", "Assignment", assignment.id, assignment.title);
      return ok({
        submission: {
          ...submission,
          late: Date.parse(submission.submittedAt) > Date.parse(assignment.dueAt),
        },
      }, 201);
    }

    const auth = await requireUser(["TEACHER", "ADMIN"]);
    if ("response" in auth) return auth.response;
    const parsed = assignmentSchema.safeParse(body);
    if (!parsed.success) return fail(400, "invalid_input", "অ্যাসাইনমেন্টের তথ্য ঠিকভাবে দিন।");
    const { teacherId: requestedTeacherId, ...fields } = parsed.data;
    const [classes, subjects] = await Promise.all([
      store.listClasses(), store.listSubjects(),
    ]);
    if (!classes.some((c) => c.id === fields.classId)) {
      return fail(400, "invalid_class", "শ্রেণি পাওয়া যায়নি।");
    }
    if (!subjects.some((s) => s.id === fields.subjectId)) {
      return fail(400, "invalid_subject", "বিষয় পাওয়া যায়নি।");
    }
    let teacherId: string;
    if (auth.user.role === "TEACHER") {
      const teacher = await store.getTeacherByUserId(auth.user.id);
      if (!teacher) return fail(403, "forbidden", "শিক্ষক প্রোফাইল পাওয়া যায়নি।");
      if (!teacher.classIds.includes(fields.classId)) {
        return fail(403, "forbidden", "এই শ্রেণি আপনার দায়িত্বে নেই।");
      }
      if (!teacher.subjectIds.includes(fields.subjectId)) {
        return fail(403, "forbidden", "এই বিষয় আপনার দায়িত্বে নেই।");
      }
      teacherId = teacher.id;
    } else if (requestedTeacherId) {
      const teachers = await store.listTeachers();
      if (!teachers.some((t) => t.id === requestedTeacherId)) {
        return fail(400, "invalid_teacher", "শিক্ষক পাওয়া যায়নি।");
      }
      teacherId = requestedTeacherId;
    } else {
      const teachers = await store.listTeachers();
      if (teachers.length === 0) {
        return fail(400, "no_teacher", "আগে একজন শিক্ষক যোগ করুন।");
      }
      teacherId = teachers[0].id;
    }
    const assignment = await store.createAssignment({
      id: uid("asg"), ...fields,
      materialName: fields.materialName ?? null,
      teacherId, createdAt: new Date().toISOString(),
    });
    await audit(auth.user, "CREATE", "Assignment", assignment.id, assignment.title);
    return ok({ assignment }, 201);
  } catch (e) {
    return handleStoreError(e);
  }
}
