import { describe, expect, it } from "vitest";
import { attendancePct, gradeFor, overallGpa } from "@/lib/grades";

describe("gradeFor", () => {
  it("maps boundary marks to Bangladesh grades", () => {
    expect(gradeFor(100)).toEqual({ grade: "A+", gpa: 5 });
    expect(gradeFor(80).grade).toBe("A+");
    expect(gradeFor(79).grade).toBe("A");
    expect(gradeFor(70).gpa).toBe(4);
    expect(gradeFor(60).grade).toBe("A-");
    expect(gradeFor(50).grade).toBe("B");
    expect(gradeFor(40).grade).toBe("C");
    expect(gradeFor(33).grade).toBe("D");
    expect(gradeFor(32).grade).toBe("F");
    expect(gradeFor(0).gpa).toBe(0);
  });
  it("rejects out-of-range marks", () => {
    expect(() => gradeFor(101)).toThrow();
    expect(() => gradeFor(-1)).toThrow();
  });
});

describe("overallGpa", () => {
  it("averages subject GPAs", () => {
    expect(overallGpa([{ gpa: 5 }, { gpa: 4 }, { gpa: 3.5 }])).toBe(4.17);
  });
  it("caps at 0 when any subject is F", () => {
    expect(overallGpa([{ gpa: 5 }, { gpa: 0 }])).toBe(0);
  });
  it("handles empty", () => {
    expect(overallGpa([])).toBe(0);
  });
});

describe("attendancePct", () => {
  it("counts present and late", () => {
    expect(attendancePct([
      { status: "PRESENT" }, { status: "LATE" },
      { status: "ABSENT" }, { status: "PRESENT" },
    ])).toBe(75);
    expect(attendancePct([])).toBe(0);
  });
});
