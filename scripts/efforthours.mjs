// Percentage-effort workload → contact hours. UNC Wilmington's School of Nursing assigns faculty workload as a
// percentage of the year's effort, not as contact hours. Its policy gives one equivalence that turns the two into each
// other: "a typical load for teaching one 3-credit hour lecture course in one semester equals 10 % effort during the
// academic year". Everything here is arithmetic on that line and on the policy's standard teaching shares; the
// 40-hour week behind `workHoursPerPercent` is the workspace's, not the policy's.

/** The policy's equivalence: a course of `courseHours` lecture hours a week for one semester is `coursePercent` of the year. */
export const EQUIVALENCE = { coursePercent: 10, courseHours: 3, semestersPerYear: 2, semesterWeeks: 15 };

/** Lecture hours a week that would be 100 % effort: ten 3-credit courses a year, five a semester, 15 hours a week. */
export function fullEffortContactHours(eq = EQUIVALENCE) {
  return ((100 / eq.coursePercent) * eq.courseHours) / eq.semestersPerYear;
}

/** The weekly lecture-equivalent contact hours of a faculty member whose teaching share is `teachingPercent` of the year. */
export function teachingContactHours(teachingPercent, eq = EQUIVALENCE) {
  return Math.round(((fullEffortContactHours(eq) * teachingPercent) / 100) * 100) / 100;
}

/** Lecture-equivalent contact hours a semester that `percent` of the year stands for: 10 % is 45 (3 hours × 15 weeks). */
export function lectureEquivalentHours(percent, eq = EQUIVALENCE) {
  return (percent / eq.coursePercent) * eq.courseHours * eq.semesterWeeks;
}

/** Work hours in 1 % of a nine-month year at `workWeekHours` a week: 2 semesters × 15 weeks × 40 hours ÷ 100 = 12. */
export function workHoursPerPercent(workWeekHours = 40, eq = EQUIVALENCE) {
  return (eq.semestersPerYear * eq.semesterWeeks * workWeekHours) / 100;
}

/** Work hours credited per contact hour when a section worth `percent` of the year takes `contactHours` to teach. Null when there are no contact hours. */
export function creditPerContactHour(percent, contactHours, workWeekHours = 40, eq = EQUIVALENCE) {
  if (!(contactHours > 0) || percent == null) return null;
  return Math.round(((percent * workHoursPerPercent(workWeekHours, eq)) / contactHours) * 100) / 100;
}

/** Faculty per student on a precepted shift where faculty are not present: the section's effort as lecture-equivalent
 *  hours, spread over the section's students and their precepted hours. */
export function facultyShareOfPrecepted(percent, studentsPerSection, preceptedHours, eq = EQUIVALENCE) {
  return Math.round((lectureEquivalentHours(percent, eq) / (studentsPerSection * preceptedHours)) * 10000) / 10000;
}
