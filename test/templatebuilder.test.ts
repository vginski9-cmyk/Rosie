import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { detectHeader, rowsToSessions, textToRows, IMPORT_FIELDS } from "../src/lib/sheetimport";
import { proposeRuleFromText, eligibleSettings } from "../src/lib/settingrule";

// The template-builder Project (docs/template-builder): education staff build a program template with Claude on a
// review page — one card per course, each course's sessions written as a few plain lines — and the page writes the
// file Rosie imports. These tests run the page's own arithmetic (the block between CORE-START and CORE-END) and
// read its output back through Rosie's importer.

const DIR = "docs/template-builder";
const html = readFileSync(`${DIR}/review-page.html`, "utf8");
const core = html.slice(html.indexOf("/* CORE-START"), html.indexOf("/* CORE-END */"));
type Meeting = Record<string, unknown>;
type Policy = { who?: string; role: string; appliesTo?: string; teachingHours?: number; workWeek?: number; credit?: number; maxHours?: number; source?: string };
type Data = { classSize: number | null; workload?: Policy[]; teachingHours?: number | null; workWeek?: number | null; terms: { semester: string; starts?: string; courses: { code: string; title: string; meetings: Meeting[]; questions?: { ask: string }[] }[] }[] };
const page = new Function(`${core}; return { HEADERS, parseWeeks, lengthOf, policyCredit, policyFor, creditOf, groupsOf, courseHours, expand, toTSV, gapsOf, splitWeek, tidy, sameButWeeks, titleOf, dateOf, policyTSV, upgrade, shiftsOf, settingsOf, courseShifts, clinicalNeeds };`)() as {
  shiftsOf: (m: Meeting, d: Partial<Data>) => number | null; settingsOf: (m: Meeting) => string[]; courseShifts: (c: { meetings: Meeting[] }, d: Partial<Data>) => Record<string, number>;
  clinicalNeeds: (c: { meetings: Meeting[] }, d: Partial<Data>) => { out: boolean; settings: string[]; sessions: number; shifts: number; hours: number; weeks: number[]; unknown: boolean }[];
  policyCredit: (p: Policy | null) => number | null; policyFor: (d: Partial<Data>, role: string, type: string) => Policy | null; titleOf: (m: Meeting, week: number) => string; dateOf: (t: { starts?: string }, week: number, day: unknown) => string | null; policyTSV: (d: Partial<Data>) => string; upgrade: (d: Record<string, unknown>) => Data;
  splitWeek: (c: { meetings: Meeting[] }, m: Meeting, week: number) => Meeting; tidy: <T extends { meetings: Meeting[] }>(c: T) => T; sameButWeeks: (a: Meeting, b: Meeting) => boolean;
  HEADERS: string[]; parseWeeks: (t: unknown) => number[]; lengthOf: (m: Meeting) => number | null; creditOf: (m: Meeting, d: Partial<Data>) => number | null;
  groupsOf: (m: Meeting, d: Partial<Data>) => number | null; courseHours: (c: { meetings: Meeting[] }) => Record<string, number>; expand: (d: Data) => unknown[][]; toTSV: (d: Data) => string; gapsOf: (m: Meeting, d: Partial<Data>) => string[];
};
const sample = JSON.parse(/<script type="application\/json" id="template-data">([\s\S]*?)<\/script>/.exec(html)![1]) as Data;
const imported = (d: Data) => { const rows = textToRows(page.toTSV(d)); const det = detectHeader(rows)!; return { rows, det, ...rowsToSessions(rows, det) }; };

describe("the review page's arithmetic", () => {
  it("reads weeks written the way people write them", () => {
    expect(page.parseWeeks("1-7, 9, 11–13")).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 11, 12, 13]);
    expect([page.parseWeeks("8"), page.parseWeeks("3, 1, 3"), page.parseWeeks("5-3"), page.parseWeeks(""), page.parseWeeks("all term"), page.parseWeeks(null)]).toEqual([[8], [1, 3], [3, 4, 5], [], [], []]);
  });
  it("a session's length is its clock window, or the stated hours when there is no window — never a guess", () => {
    expect([page.lengthOf({ start: "09:00", end: "11:50" }), page.lengthOf({ start: "06:30", end: "14:30" }), page.lengthOf({ hours: 1.83 }), page.lengthOf({ hours: 8, start: "07:00", end: "15:30" })]).toEqual([2.83, 8, 1.83, 8]);
    expect([page.lengthOf({}), page.lengthOf({ start: "09:00" }), page.lengthOf({ start: "12:00", end: "09:00" })]).toEqual([null, null, null]);
  });
  it("the workload policy is its own list: each line credits its work week ÷ its teaching hours, or a stated figure", () => {
    expect([page.policyCredit({ role: "instructor", teachingHours: 16, workWeek: 40 }), page.policyCredit({ role: "instructor", teachingHours: 12, workWeek: 40 }), page.policyCredit({ role: "assistant", credit: 1 }), page.policyCredit({ role: "instructor", workWeek: 40 }), page.policyCredit(null)]).toEqual([2.5, 3.33, 1, null, null]);
    // A line written for one kind of session wins over the line for all of them; a role with no line has no credit.
    const d = { workload: [{ role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40 }, { role: "instructor", appliesTo: "Clinical", credit: 1.5 }, { role: "assistant", credit: 1 }] };
    expect([page.creditOf({ type: "Class" }, d), page.creditOf({ type: "Clinical" }, d), page.creditOf({ type: "Lab", credit: 2 }, d), page.creditOf({ type: "Lab", credit: null }, d), page.creditOf({ type: "Class" }, { workload: [] })]).toEqual([2.5, 1.5, 2, null, null]);
    expect([page.policyFor(d, "assistant", "Lab")!.credit, page.policyFor(d, "preceptor", "Clinical")]).toEqual([1, null]);
    // The policy downloads as its own record, with what each line works out to.
    expect(page.policyTSV({ workload: [{ who: "Full-time instructor", role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40, maxHours: 20, source: "Faculty handbook,\n2026" }, { who: "Lab assistant", role: "assistant", credit: 1 }] }).split("\n").map((r) => r.split("\t"))).toEqual([
      ["Who", "Counts as", "Applies to", "Teaching hours a week", "Work week (hours)", "Work hours credited per teaching hour", "Most teaching hours a week", "Source"],
      ["Full-time instructor", "Instructor", "All", "16", "40", "2.5", "20", "Faculty handbook, 2026"],
      ["Lab assistant", "Support staff", "All", "", "", "1", "", ""],
    ]);
    // A page saved before the policy had its own section carries its single load across.
    expect(page.upgrade({ classSize: 40, teachingHours: 16, workWeek: 40, loadSource: "handbook", terms: [] })).toEqual({ classSize: 40, workload: [{ who: "Full-time instructor", role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40, source: "handbook" }], terms: [] });
  });
  it("a session's title is its own, then the line's name, then a clinical's unit — and an out-rotation says so", () => {
    const lab = { type: "Lab", weeks: "1-3", titles: { "2": "Moving and positioning" } };
    expect([page.titleOf(lab, 1), page.titleOf(lab, 2), page.titleOf({ ...lab, label: "Skills" }, 2)]).toEqual(["", "Moving and positioning", "Moving and positioning · Skills"]);
    expect(page.titleOf({ type: "Clinical", out: true, unit: "Outpatient clinic", titles: { "13": "Clinic day" } }, 13)).toBe("Out-rotation · Clinic day · Outpatient clinic");
  });
  it("puts a date on a session when the term says when week 1 starts", () => {
    const term = { starts: "2027-08-23" }; // a Monday
    expect([page.dateOf(term, 1, "Mon"), page.dateOf(term, 1, "Tue"), page.dateOf(term, 2, "Mon"), page.dateOf(term, 15, "Fri")]).toEqual(["2027-08-23", "2027-08-24", "2027-08-30", "2027-12-03"]);
    // A term that opens midweek: week 1 is the week that day falls in.
    expect([page.dateOf({ starts: "2026-08-19" }, 1, "Wed"), page.dateOf({ starts: "2026-08-19" }, 1, "Mon"), page.dateOf({ starts: "2026-08-19" }, 2, "Mon")]).toEqual(["2026-08-19", "2026-08-17", "2026-08-24"]);
    expect([page.dateOf({}, 1, "Mon"), page.dateOf(term, 1, null), page.dateOf(term, 1, "")]).toEqual([null, null, null]);
  });
  it("groups are the class size ÷ the most one group holds, rounded up", () => {
    expect([page.groupsOf({ groupSize: 10 }, { classSize: 40 }), page.groupsOf({ groupSize: 8 }, { classSize: 40 }), page.groupsOf({ groupSize: 7 }, { classSize: 80 }), page.groupsOf({}, { classSize: 40 }), page.groupsOf({ groupSize: 10 }, { classSize: null })]).toEqual([4, 5, 12, null, null]);
  });
  it("says what a line still needs instead of filling it in", () => {
    const d = { classSize: 40, workload: [{ who: "Full-time instructor", role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40 }] };
    expect(page.gapsOf({ type: "Class", weeks: "1-15", start: "09:00", end: "11:50", groupSize: 40, instructors: 1 }, d)).toEqual([]);
    expect(page.gapsOf({ type: "Lab" }, { classSize: 40 })).toEqual(["which weeks", "how long", "group size", "instructors", "workload credit"]);
    expect(page.gapsOf({ type: "Class", weeks: "1-4", hours: 2, groupSize: 20, instructors: 1, credit: null }, d)).toEqual(["workload credit"]);
    // A session with no instructor present (a precepted out-rotation) needs no instructor credit.
    expect(page.gapsOf({ type: "Clinical", weeks: "13", hours: 6, groupSize: 2, instructors: 0, preceptors: 1 }, { classSize: 40, workload: [] })).toEqual([]);
  });
});

describe("the page's file, read by Rosie's importer", () => {
  it("writes the columns the importer recognizes — only End time is for readers alone", () => {
    const { rows, det } = imported(sample);
    expect(rows[0]).toEqual(page.HEADERS);
    expect(det.headerRow).toBe(0);
    expect(det.unmapped.map((u) => u.header)).toEqual(["End time"]);
    expect(Object.keys(det.map)).toHaveLength(23);
    expect(IMPORT_FIELDS.filter((f) => !Object.values(det.map).includes(f))).toEqual(["experiences", "progression"]);
    // The format reference lists the same columns, in the same order.
    const format = readFileSync(`${DIR}/rosie-template-format.md`, "utf8");
    const listed = [...format.slice(format.indexOf("## The rows Rosie reads")).matchAll(/^\| ([A-Z][^|]*?) \| /gm)].map((m) => m[1]).filter((h) => h !== "Column");
    expect(listed).toEqual(page.HEADERS);
  });
  it("turns the sample's nine lines into 44 sessions with nothing skipped and nothing flagged", () => {
    const r = imported(sample);
    expect(sample.terms[0].courses.map((c) => c.meetings.length)).toEqual([7, 2]);
    expect([r.sessions.length, r.skipped, r.issues]).toEqual([44, 0, []]);
    const of = (code: string, kind: string) => r.sessions.filter((s) => s.courseCode === code && s.kind === kind);
    expect([of("HSC 101", "CLASS").length, of("HSC 101", "LAB").length, of("HSC 101", "CLINICAL").length, of("HSC 105", "CLASS").length]).toEqual([15, 8, 6, 15]);
    expect(of("HSC 101", "CLASS")[0]).toMatchObject({ termNumber: 1, semester: "Fall", courseTitle: "Foundations of Patient Care", week: 1, dayOfWeek: "Mon", startTime: "09:00", lengthHours: 2.83, maxStudents: 40, facultyNeeded: 1, facultyContactPolicy: 2.5, deliveryMode: "In-person" });
    // Staffing differs by session: six ordinary lab weeks, a check-off with two instructors and two assistants, a simulation with two and one.
    expect(of("HSC 101", "LAB").map((s) => [s.week, s.title, s.maxStudents, s.facultyNeeded, s.supportStaffNeeded])).toEqual([[1, "Hand hygiene and vital signs", 10, 1, 0.5], [2, "Moving and positioning", 10, 1, 0.5], ...[3, 4, 5, 6].map((w) => [w, null, 10, 1, 0.5]), [7, "Skills check-off", 10, 2, 2], [8, "Simulation", 8, 2, 1]]);
    // Session titles ride on the weeks they belong to.
    expect(of("HSC 101", "CLASS").filter((s) => s.title).map((s) => [s.week, s.title])).toEqual([[1, "Orientation and the care team"], [2, "Infection control"], [15, "Final exam"]]);
    // The policy's lines reach the rows: instructors 2.5, assistants 1, the out-rotation's preceptor 1.
    expect([...new Set(of("HSC 101", "LAB").map((s) => `${s.facultyContactPolicy}/${s.supportContactPolicy}`))]).toEqual(["2.5/1"]);
    expect(of("HSC 101", "CLINICAL").map((s) => s.preceptorContactPolicy)).toEqual([null, null, null, null, null, 1]);
    // Clinical days in different settings and on different floors, then an out-rotation with a preceptor and no instructor.
    expect(of("HSC 101", "CLINICAL").map((s) => [s.week, s.title, s.rotationType, s.clinicalMode, s.maxStudents, s.facultyNeeded, s.preceptorsNeeded, s.lengthHours])).toEqual([
      ...[8, 9, 10].map((w) => [w, "Skilled nursing, 2nd floor", "Long-Term Care", "Instructor-led", 8, 1, 0, 8]),
      ...[11, 12].map((w) => [w, "Rehab unit, 3rd floor", "Long-Term Care", "Instructor-led", 8, 1, 0, 8]),
      [13, "Out-rotation", "Ambulatory Clinic or Dialysis or Emergency", "Preceptor-led", 2, 0, 1, 6],
    ]);
    expect(of("HSC 101", "CLINICAL").map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6]);
    // Hybrid: four meetings on their day, eleven online weeks with no day or time; a credit that is not known stays empty, never zero.
    const sem = of("HSC 105", "CLASS");
    expect(sem.map((s) => s.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(sem.map((s) => s.number)).toEqual(sem.map((_, i) => i + 1)); // numbered in week order across both lines
    expect(sem.filter((s) => s.dayOfWeek === "Wed").map((s) => s.week)).toEqual([1, 5, 10, 15]);
    expect(sem.filter((s) => /asynchronous/.test(s.deliveryMode ?? "")).every((s) => s.dayOfWeek === null && s.startTime === null && s.location === "Online" && s.lengthHours === 1.83)).toBe(true);
    expect(sem.every((s) => s.facultyContactPolicy === null)).toBe(true);
  });
  it("the hours on a course card are the sums of its sessions", () => {
    const r = imported(sample);
    for (const c of sample.terms[0].courses) {
      const sum = (kind: string) => Math.round(r.sessions.filter((s) => s.courseCode === c.code && s.kind === kind).reduce((n, s) => n + (s.lengthHours ?? 0), 0) * 100) / 100;
      expect(page.courseHours(c)).toEqual({ Class: sum("CLASS"), Lab: sum("LAB"), Clinical: sum("CLINICAL") });
    }
    expect(page.courseHours(sample.terms[0].courses[0])).toEqual({ Class: 42.45, Lab: 24, Clinical: 46 });
  });
  it("a figure nobody gave is an empty cell, and a note with tabs or line breaks cannot break the file", () => {
    const d: Data = { classSize: null, workload: [], terms: [{ semester: "Spring", courses: [{ code: "WLD 110", title: "Cutting\tProcesses", meetings: [{ type: "Lab", weeks: "1-2", day: "Thu", note: "Shop.\nSource: syllabus." }] }] }] };
    const r = imported(d);
    expect(r.issues).toEqual([]);
    expect(r.sessions.map((s) => [s.courseTitle, s.week, s.lengthHours, s.maxStudents, s.facultyNeeded, s.facultyContactPolicy, s.notes])).toEqual([1, 2].map((w) => ["Cutting Processes", w, null, null, null, null, "Shop. Source: syllabus."]));
  });
  it("a line with no weeks makes no sessions", () => {
    expect(page.expand({ classSize: 20, workload: [{ who: "Full-time instructor", role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40 }], terms: [{ semester: "Fall", courses: [{ code: "X 1", title: "X", meetings: [{ type: "Class", groupSize: 20, instructors: 1 }] }] }] })).toEqual([]);
  });
});

describe("shifts needed and the settings that may take them", () => {
  const d = { classSize: 40 };
  it("a session needs one shift for each group the class makes at its group size", () => {
    expect([page.shiftsOf({ groupSize: 40 }, d), page.shiftsOf({ groupSize: 10 }, d), page.shiftsOf({ groupSize: 8 }, d), page.shiftsOf({ groupSize: 2 }, d), page.shiftsOf({}, d), page.shiftsOf({ groupSize: 8 }, {})]).toEqual([1, 4, 5, 20, null, null]);
  });
  it("counts a course's shifts by type from its sessions, and says when some cannot be counted yet", () => {
    const course = sample.terms[0].courses[0];
    // 15 classes × 1 · (7 labs × 4) + the simulation × 5 · (5 clinical days × 5) + the out-rotation × 20
    expect(page.courseShifts(course, d)).toEqual({ Class: 15, Lab: 33, Clinical: 45, unknown: 0 });
    expect(page.courseShifts(course, { classSize: 48 })).toEqual({ Class: 30, Lab: 41, Clinical: 54, unknown: 0 });
    expect(page.courseShifts({ meetings: [{ type: "Lab", weeks: "1-3" }, { type: "Class", weeks: "1-2", groupSize: 40 }] }, d)).toEqual({ Class: 2, Lab: 0, Clinical: 0, unknown: 3 });
  });
  it("lists the clinical shifts to place by the settings that may take them, out-rotations apart", () => {
    expect(page.clinicalNeeds(sample.terms[0].courses[0], d)).toEqual([
      { out: false, settings: ["Long-Term Care"], sessions: 5, shifts: 25, hours: 200, weeks: [8, 9, 10, 11, 12], unknown: false },
      { out: true, settings: ["Ambulatory Clinic", "Dialysis", "Emergency"], sessions: 1, shifts: 20, hours: 120, weeks: [13], unknown: false },
    ]);
    expect(page.clinicalNeeds({ meetings: [{ type: "Clinical", weeks: "1-2" }] }, d)).toEqual([{ out: false, settings: [], sessions: 2, shifts: 0, hours: 0, weeks: [1, 2], unknown: true }]);
  });
  it("a session can be eligible for several settings: they export as “A or B”, which Rosie reads as alternatives", () => {
    expect([page.settingsOf({ settings: ["Med-Surg", " Critical Care ", ""] }), page.settingsOf({ setting: "Obstetrics" }), page.settingsOf({})]).toEqual([["Med-Surg", "Critical Care"], ["Obstetrics"], []]);
    const r = imported({ classSize: 40, workload: [], terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: [{ type: "Clinical", weeks: "1", hours: 8, groupSize: 8, instructors: 1, settings: ["Med-Surg", "Critical Care"] }, { type: "Clinical", out: true, weeks: "2", hours: 6, groupSize: 2, instructors: 0, preceptors: 1, settings: ["Operating Room", "Emergency", "Dialysis"] }] }] }] });
    expect(r.sessions.map((s) => s.rotationType)).toEqual(["Med-Surg or Critical Care", "Operating Room or Emergency or Dialysis"]);
    expect(r.sessions.map((s) => eligibleSettings(proposeRuleFromText(s.rotationType!)!.rule))).toEqual([["BEDS", "ICU"], ["ORS", "ED", "DIAL"]]);
    // Two lines that differ only in their eligible settings are different sessions; an older page's single setting is the same as a list of one.
    expect(page.sameButWeeks({ type: "Clinical", settings: ["Med-Surg"] }, { type: "Clinical", settings: ["Med-Surg", "Critical Care"] })).toBe(false);
    expect(page.sameButWeeks({ type: "Clinical", setting: "Med-Surg" }, { type: "Clinical", settings: ["Med-Surg"] })).toBe(true);
  });
});

describe("changing one session without touching the others", () => {
  const lab = (): { meetings: Meeting[] } => ({ meetings: [{ type: "Lab", weeks: "1-7", day: "Tue", start: "09:00", end: "12:00", groupSize: 10, instructors: 1 }] });
  it("takes one week out of a run so it can differ, and leaves the rest as they were", () => {
    const c = lab(); const one = page.splitWeek(c, c.meetings[0], 3); one.instructors = 4; one.assistants = 2;
    expect(c.meetings.map((m) => [m.weeks, m.instructors, m.assistants ?? 0])).toEqual([["1-2, 4-7", 1, 0], ["3", 4, 2]]);
    const rows = page.expand({ classSize: 40, workload: [{ who: "Full-time instructor", role: "instructor", appliesTo: "All", teachingHours: 16, workWeek: 40 }], terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: c.meetings }] }] });
    expect(rows.map((r) => [r[9], r[5], r[15], r[17]])).toEqual([[1, 1, 1, 0], [2, 2, 1, 0], [3, 3, 4, 2], [4, 4, 1, 0], [5, 5, 1, 0], [6, 6, 1, 0], [7, 7, 1, 0]]);
    // A line with a single week is already on its own.
    expect(page.splitWeek(c, one, 3)).toBe(one);
  });
  it("folds weeks that are the same back together, so only real differences stay separate", () => {
    const c = lab(); const one = page.splitWeek(c, c.meetings[0], 3);
    expect(page.tidy(c).meetings.map((m) => m.weeks)).toEqual(["1-7"]); // split but never changed
    const again = page.splitWeek(c, c.meetings[0], 7); again.label = "Check-off";
    expect(page.tidy(c).meetings.map((m) => [m.weeks, m.label ?? null])).toEqual([["1-6", null], ["7", "Check-off"]]);
    void one;
  });
  it("a week's title goes with it when it is taken out, and comes back when the weeks fold", () => {
    const c: { meetings: Meeting[] } = { meetings: [{ type: "Lab", weeks: "1-4", groupSize: 10, instructors: 1, titles: { "2": "Positioning", "3": "Medication" } }] };
    const three = page.splitWeek(c, c.meetings[0], 3); three.instructors = 2;
    expect(c.meetings.map((m) => [m.weeks, m.instructors, m.titles ?? null])).toEqual([["1-2, 4", 1, { "2": "Positioning" }], ["3", 2, { "3": "Medication" }]]);
    three.instructors = 1;
    expect(page.tidy(c).meetings.map((m) => [m.weeks, m.titles])).toEqual([["1-4", { "2": "Positioning", "3": "Medication" }]]);
    // Titles alone never keep weeks apart: two lines that differ only in their titles are one line.
    expect(page.sameButWeeks({ type: "Class", weeks: "1", titles: { "1": "Intro" } }, { type: "Class", weeks: "2" })).toBe(true);
  });
  it("knows what counts as the same: an empty value is a missing one, but an unknown workload credit is not the program's", () => {
    const base = { type: "Class", weeks: "1", groupSize: 20, instructors: 1 };
    expect(page.sameButWeeks(base, { ...base, weeks: "2", label: "", assistants: 0, delivery: "In-person" })).toBe(true);
    expect(page.sameButWeeks(base, { ...base, credit: null })).toBe(false);
    expect(page.sameButWeeks(base, { ...base, instructors: 2 })).toBe(false);
    expect(page.sameButWeeks({ ...base, type: "Clinical", unit: "4 West" }, { ...base, type: "Clinical", unit: "ICU" })).toBe(false);
    expect(page.sameButWeeks({ ...base, out: true }, base)).toBe(false);
  });
});

describe("the kit", () => {
  it("the instructions carry the rules the kit depends on", () => {
    const text = readFileSync(`${DIR}/project-instructions.md`, "utf8");
    for (const rule of ["Missing is not zero", "Length is the clock window", "Show each session's own staffing", "Give sessions their titles", "Log the workload policy on its own", "every setting that would do", "Do not include personal information", "change only the JSON", "Download for Rosie", "Design & sequence"]) expect(text).toContain(rule);
  });
  it("the page is one self-contained file with one data block, and its sample is marked as invented", () => {
    expect(html.match(/id="template-data"/g)).toHaveLength(1);
    expect(/<link|<script[^>]+src=|https?:\/\//.test(html)).toBe(false);
    expect((sample as unknown as { illustration: boolean }).illustration).toBe(true);
    // Every question in the sample belongs to a course, beside the lines it is about.
    expect(sample.terms[0].courses.map((c) => (c.questions ?? []).length)).toEqual([1, 2]);
  });
  it("why on-campus simulation is a Lab line: the importer reads a clinical row in a campus room as a lab", () => {
    const rows = [["Course code", "Session type", "Location", "Clinical mode", "Length (hours)", "Week"], ["HSC 101", "Clinical", "Simulation lab", "Simulation", 3, 8]];
    const r = rowsToSessions(rows, detectHeader(rows)!);
    expect([r.sessions[0].kind, r.sessions[0].clinicalMode, r.issues]).toEqual(["LAB", null, ['Row 2: clinical row at "Simulation lab" read as lab on campus (not a clinical site)']]);
  });
});
