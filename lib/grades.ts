/** Bangladesh SSC/HSC-style grade scale (marks out of 100). */
export function gradeFor(marks: number): { grade: string; gpa: number } {
  if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
    throw new Error("Marks must be between 0 and 100");
  }
  if (marks >= 80) return { grade: "A+", gpa: 5.0 };
  if (marks >= 70) return { grade: "A", gpa: 4.0 };
  if (marks >= 60) return { grade: "A-", gpa: 3.5 };
  if (marks >= 50) return { grade: "B", gpa: 3.0 };
  if (marks >= 40) return { grade: "C", gpa: 2.0 };
  if (marks >= 33) return { grade: "D", gpa: 1.0 };
  return { grade: "F", gpa: 0.0 };
}

/** Average GPA across subjects; any F caps the result at 0 (board rule). */
export function overallGpa(rows: { gpa: number }[]): number {
  if (rows.length === 0) return 0;
  if (rows.some((r) => r.gpa === 0)) return 0;
  const avg = rows.reduce((sum, r) => sum + r.gpa, 0) / rows.length;
  return Math.round(Math.min(avg, 5) * 100) / 100;
}

/** (present + late) / (total - leave): approved leave never lowers the %. */
export function attendancePct(rows: { status: string }[]): number {
  const leave = rows.filter((r) => r.status === "LEAVE").length;
  const denominator = rows.length - leave;
  if (denominator <= 0) return 0;
  const present = rows.filter(
    (r) => r.status === "PRESENT" || r.status === "LATE").length;
  return Math.round((present / denominator) * 100);
}
