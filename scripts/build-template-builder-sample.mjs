// Build docs/template-builder/sample-review-workbook.xlsx — the filled-in illustration the template-builder Project
// keeps as a reference. The program is INVENTED (no provider's data): one term, two courses, with a weekly class, a
// lab in groups, a block of lab weeks before clinical days, a once-per-student simulation and an open question.
// The Sessions sheet uses the headers docs/template-builder/rosie-template-format.md lists; test/templatebuilder.test.ts
// reads it back through Rosie's importer.
//
//   node scripts/build-template-builder-sample.mjs
import * as XLSX from "xlsx";

export const SESSION_HEADERS = ["Term", "Semester", "Course code", "Course title", "Session type", "Session number", "Session title", "Delivery mode", "Location", "Week", "Day", "Start time", "End time", "Length (hours)", "Max students", "Faculty", "Faculty policy", "Support staff", "Support policy", "Preceptors", "Preceptor policy", "Rotation type", "Clinical mode", "Notes"];
const SRC = "Source: the program's weekly schedule (illustration).";
const hours = (a, b) => { const m = (t) => { const [h, x] = t.split(":").map(Number); return h * 60 + x; }; return Math.round(((m(b) - m(a)) / 60) * 100) / 100; };
const CLASS_SIZE = 40, POLICY = 2.5;

const rows = [];
const n = {};
function add(course, title, type, o) {
  const key = `${course}|${type}`; n[key] = (n[key] ?? 0) + 1;
  rows.push([1, "Fall", course, title, type, n[key], o.title ?? null, o.mode ?? "In-person", o.location, o.week, o.day ?? null, o.start ?? null, o.end ?? null, o.length ?? hours(o.start, o.end), o.max, o.faculty ?? 1, o.policy === undefined ? POLICY : o.policy, o.support ?? 0, 1, o.preceptors ?? 0, o.preceptors ? 1 : null, o.rotation ?? null, o.cmode ?? null, `${o.notes} ${SRC}`]);
}
const HS101 = ["HSC 101", "Foundations of Patient Care"], HS105 = ["HSC 105", "Health Careers Seminar"];
for (let w = 1; w <= 15; w++) add(...HS101, "Class", { week: w, day: "Mon", start: "09:00", end: "11:50", location: "Classroom", max: 40, notes: "Mondays 9:00–11:50, one group of 40, one instructor." });
for (let w = 1; w <= 7; w++) add(...HS101, "Lab", { week: w, day: "Tue", start: "09:00", end: "12:00", location: "Skills lab", max: 10, support: 0.5, notes: "Weeks 1–7 in the skills lab before placements: four groups of 10, two 9:00–12:00 and two 1:00–4:00, one instructor a group. Two lab assistants across the four groups, carried as 0.5 a group." });
for (let w = 8; w <= 13; w++) add(...HS101, "Clinical", { week: w, day: "Tue", start: "06:30", end: "14:30", location: "Clinical site", max: 8, rotation: "Long-Term Care", cmode: "Instructor-led", notes: "Six clinical days, weeks 8–13, 6:30–2:30 at a long-term care site: five groups of 8, one instructor a group." });
add(...HS101, "Lab", { week: 8, day: "Tue", start: "08:00", end: "11:00", title: "Simulation", location: "Simulation lab", max: 8, faculty: 2, support: 1, notes: "Each group takes one three-hour simulation on campus in place of a clinical day, two instructors and one technician. Carried once, in week 8; the five groups rotate through it across weeks 8–13. READING: the schedule does not say which group goes in which week." });
for (let w = 1; w <= 15; w++) {
  const inPerson = [1, 5, 10, 15].includes(w);
  add(...HS105, "Class", inPerson
    ? { week: w, day: "Wed", start: "13:00", end: "14:50", title: "Class, in person", location: "Classroom", max: 20, policy: null, notes: "Hybrid: meets in person four times, two groups of 20. READING: the weeks of the four meetings are not stated; placed in weeks 1, 5, 10 and 15. OPEN: the provider has no stated workload credit for this seminar, so the multiplier is empty." }
    : { week: w, title: "Class, online", mode: "Online — asynchronous", location: "Online", length: 1.83, max: 20, policy: null, notes: "Hybrid: this week is online on the student's own time; it carries the class period's length with no day or time." });
}

const wb = XLSX.utils.book_new();
const sheet = (name, aoa, widths) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = widths.map((wch) => ({ wch })); XLSX.utils.book_append_sheet(wb, ws, name); };
const sum = (course, type) => Math.round(rows.filter((r) => r[2] === course && r[4] === type).reduce((s, r) => s + r[13], 0) * 100) / 100;

sheet("Start here", [
  ["Rosie program template — review copy (ILLUSTRATION: an invented program)"],
  [],
  ["What this is", "How your program runs, session by session, as we understood it from what you gave us. Rosie uses it to work out the groups, rooms, instructors and placement seats the program needs."],
  ["How to review", "1. Read \"Courses at a glance\" and write Yes, or what to change, beside each course."],
  ["", "2. Answer the numbered questions on \"Please confirm\"."],
  ["", "3. Tell us what to change. The \"Sessions\" sheet has every row behind the summary if you want the detail."],
  ["Colors", "Yellow cells are for you to fill in. Red cells are figures we still need."],
  ["Prepared", "Illustration only"],
], [18, 120]);
sheet("Program", [
  ["Provider", "Example Technical College (invented)"], ["Provider type", "Community college"], ["Program", "Health Science Certificate"], ["Credential", "Certificate"], ["Program type", "Traditional Full Time"],
  ["Class size", `${CLASS_SIZE} — the number sitting the program this fall, from the coordinator`],
  ["Full-time teaching load", "16 hours in front of students in a 40-hour week (the provider's load policy)"], ["Workload multiplier", "40 ÷ 16 = 2.5 work hours credited for each teaching hour"],
  [], ["Term", "Semester", "Weeks"], ["Term 1", "Fall", 15],
  [], ["Sources", "The program's weekly schedule and load policy (illustration)"],
], [26, 80, 10]);
sheet("Courses at a glance", [
  ["Term", "Course", "Credits", "Class", "Lab", "Clinical or work-based", "Hours a student gets", "Catalog hours", "Difference", "Is this right?"],
  ["Term 1 · Fall", "HSC 101 Foundations of Patient Care", 6, "Mondays 9:00–11:50 for 15 weeks. One group of 40, one instructor.", "Tuesdays, weeks 1–7, three hours. Four groups of 10, one instructor a group, two lab assistants.", "Tuesdays, weeks 8–13, 6:30–2:30 at a long-term care site. Five groups of 8, one instructor a group. Each group does one three-hour simulation on campus instead of one clinical day.", `Class ${sum("HSC 101", "Class")} · lab ${sum("HSC 101", "Lab")} · clinical ${sum("HSC 101", "Clinical")}`, "Class 45 · lab 21 · clinical 48", "Class −2.55: a 2 h 50 period counted by the clock. Lab +3: the simulation on campus.", ""],
  ["Term 1 · Fall", "HSC 105 Health Careers Seminar", 2, "Hybrid. Meets in person four Wednesdays 1:00–2:50 in two groups of 20; the other eleven weeks are online on the student's own time.", "none", "none", `Class ${sum("HSC 105", "Class")}`, "Class 30", "−2.55: a 1 h 50 period counted by the clock.", ""],
], [14, 34, 8, 44, 44, 60, 30, 26, 44, 22]);
const weekRow = (course, f) => [course, ...Array.from({ length: 15 }, (_, i) => f(i + 1))];
sheet("Week by week", [
  ["Term 1 · Fall", ...Array.from({ length: 15 }, (_, i) => `Week ${i + 1}`)],
  weekRow("HSC 101", (w) => (w <= 7 ? "Class · Lab" : w <= 13 ? "Class · Clinical (8 h)" : "Class")),
  weekRow("HSC 105", (w) => ([1, 5, 10, 15].includes(w) ? "Class in person" : "Online")),
], [16, ...Array(15).fill(20)]);
sheet("Please confirm", [
  ["#", "Course", "What we assumed or still need", "Why it matters", "Your answer"],
  [1, "HSC 105", "The provider has no stated workload credit for the seminar, so its multiplier is empty.", "Without it the seminar's instructors are not counted in the staffing total.", ""],
  [2, "HSC 105", "The four in-person meetings are placed in weeks 1, 5, 10 and 15. Which weeks do they actually fall in?", "It decides which weeks need two classrooms.", ""],
  [3, "HSC 101", "The simulation is shown once, in week 8. Which group goes in which week?", "It spreads the simulation lab's use across weeks 8–13 instead of one week.", ""],
], [4, 12, 80, 60, 30]);
sheet("Sessions", [SESSION_HEADERS, ...rows], [6, 10, 12, 30, 12, 9, 18, 22, 16, 6, 6, 10, 9, 9, 9, 8, 9, 9, 9, 10, 10, 16, 16, 90]);

if (process.argv[1]?.endsWith("build-template-builder-sample.mjs")) {
  XLSX.writeFile(wb, "docs/template-builder/sample-review-workbook.xlsx");
  console.log(`sample-review-workbook.xlsx · ${wb.SheetNames.length} sheets · ${rows.length} session rows`);
}
