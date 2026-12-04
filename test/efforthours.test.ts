import { describe, expect, it } from "vitest";
import { creditPerContactHour, facultyShareOfPrecepted, fullEffortContactHours, lectureEquivalentHours, teachingContactHours, workHoursPerPercent } from "../scripts/efforthours.mjs";
import { EXTRA_POLICIES } from "../prisma/seed-roster";

// UNC Wilmington's School of Nursing assigns workload as percentage effort. Its policy's one equivalence — a 3-credit
// lecture course in one semester is 10 % of the academic year — turns the percentages into contact hours.
describe("percentage effort → contact hours", () => {
  it("100 % of the year is 15 lecture hours a week, and each track's teaching share follows", () => {
    expect(fullEffortContactHours()).toBe(15); // ten 3-credit courses a year, five a semester
    expect([teachingContactHours(80), teachingContactHours(50), teachingContactHours(90), teachingContactHours(95), teachingContactHours(65)]).toEqual([12, 7.5, 13.5, 14.25, 9.75]);
    expect(fullEffortContactHours({ coursePercent: 12.5, courseHours: 3, semestersPerYear: 2, semesterWeeks: 15 })).toBe(12);
  });
  it("a percent is 12 work hours of a nine-month year at 40 hours a week, and 10 % is 45 lecture hours", () => {
    expect([workHoursPerPercent(), workHoursPerPercent(37.5)]).toEqual([12, 11.25]);
    expect([lectureEquivalentHours(10), lectureEquivalentHours(20), lectureEquivalentHours(5)]).toEqual([45, 90, 22.5]);
  });
  it("credits work hours per contact hour from a section's percent, and nothing when there are no contact hours", () => {
    expect(creditPerContactHour(20, 42.45)).toBe(5.65); // a didactic course of 80: 240 hours over fifteen 2 h 50 classes
    expect(creditPerContactHour(10, 72)).toBe(1.67); // an NSGL 302 section: 120 hours over 72 lab, simulation and clinical hours
    expect([creditPerContactHour(10, 0), creditPerContactHour(null, 45)]).toEqual([null, null]);
  });
  it("spreads a precepted section's effort over its students and their hours", () => {
    expect([facultyShareOfPrecepted(10, 10, 120), facultyShareOfPrecepted(10, 8, 120)]).toEqual([0.0375, 0.0469]);
  });
  it("the seeded UNCW policy rows are the policy's standard teaching shares", () => {
    expect(EXTRA_POLICIES["University of North Carolina Wilmington"].map((p) => [p.title, p.contactHoursPerWeek, p.maxContactHoursPerWeek, p.termWeeks, p.annualWeeks])).toEqual([
      ["Tenure-Line Faculty (Tenured)", 7.5, 14.25, 15, 30], ["Tenure-Line Faculty (Non-Tenured)", 7.5, 9.75, 15, 30], ["Lecturer", 13.5, 14.25, 15, 30], ["Clinical Track Faculty (12-month)", 11, null, 15, 45],
    ]);
  });
});
