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
type Data = { classSize: number | null; workload?: unknown[]; teachingHours?: number | null; workWeek?: number | null; terms: { semester: string; starts?: string; courses: { code: string; title: string; meetings: Meeting[]; questions?: { ask: string }[] }[] }[] };
const page = new Function(`${core}; return { HEADERS, parseWeeks, lengthOf, groupsOf, courseHours, expand, toTSV, gapsOf, splitWeek, tidy, sameButWeeks, titleOf, upgrade, shiftsOf, settingsOf, courseShifts, clinicalNeeds, slotsOf, contactHours, courseContact };`)() as {
  slotsOf: (m: Meeting, d: Partial<Data>) => { slots: { day: string | null; start: string | null; end: string | null; count: number | null }[]; shifts: number | null; unplaced: number | null; together: boolean };
  contactHours: (m: Meeting, d: Partial<Data>) => number | null; courseContact: (c: { meetings: Meeting[] }, d: Partial<Data>) => Record<string, number>;
  shiftsOf: (m: Meeting, d: Partial<Data>) => number | null; settingsOf: (m: Meeting) => string[]; courseShifts: (c: { meetings: Meeting[] }, d: Partial<Data>) => Record<string, number>;
  clinicalNeeds: (c: { meetings: Meeting[] }, d: Partial<Data>) => { out: boolean; settings: string[]; sessions: number; shifts: number; hours: number; weeks: number[]; unknown: boolean }[];
  titleOf: (m: Meeting, week: number) => string; upgrade: (d: Record<string, unknown>) => Data;
  splitWeek: (c: { meetings: Meeting[] }, m: Meeting, week: number) => Meeting; tidy: <T extends { meetings: Meeting[] }>(c: T) => T; sameButWeeks: (a: Meeting, b: Meeting) => boolean;
  HEADERS: string[]; parseWeeks: (t: unknown) => number[]; lengthOf: (m: Meeting) => number | null;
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
  it("a session's title is its own, then the line's name, then a clinical's unit — and an out-rotation says so", () => {
    const lab = { type: "Lab", weeks: "1-3", titles: { "2": "Moving and positioning" } };
    expect([page.titleOf(lab, 1), page.titleOf(lab, 2), page.titleOf({ ...lab, label: "Skills" }, 2)]).toEqual(["", "Moving and positioning", "Moving and positioning · Skills"]);
    expect(page.titleOf({ type: "Clinical", out: true, unit: "Outpatient clinic", titles: { "13": "Clinic day" } }, 13)).toBe("Out-rotation · Clinic day · Outpatient clinic");
  });
  it("groups are the class size ÷ the most one group holds, rounded up", () => {
    expect([page.groupsOf({ groupSize: 10 }, { classSize: 40 }), page.groupsOf({ groupSize: 8 }, { classSize: 40 }), page.groupsOf({ groupSize: 7 }, { classSize: 80 }), page.groupsOf({}, { classSize: 40 }), page.groupsOf({ groupSize: 10 }, { classSize: null })]).toEqual([4, 5, 12, null, null]);
  });
  it("says what a line still needs instead of filling it in", () => {
    const d = { classSize: 40 };
    expect(page.gapsOf({ type: "Class", weeks: "1-15", start: "09:00", end: "11:50", groupSize: 40, instructors: 1 }, d)).toEqual([]);
    expect(page.gapsOf({ type: "Lab" }, d)).toEqual(["which weeks", "how long", "group size", "instructors"]);
    // An out-rotation with a preceptor and no instructor is complete: zero instructors is an answer, not a gap.
    expect(page.gapsOf({ type: "Clinical", weeks: "13", hours: 6, groupSize: 2, instructors: 0, preceptors: 1 }, d)).toEqual([]);
  });
  it("carries no dates and no workload policy: weeks and weekdays only, and the policy columns left empty for later", () => {
    expect(/type='date'|dateOf|data-starts|Workload policy<\/button>/.test(html)).toBe(false);
    expect(JSON.stringify(sample)).not.toMatch(/"starts"|"workload"|"credit"|"teachingHours"|\d{4}-\d{2}-\d{2}/);
    const r = imported(sample);
    expect(r.sessions.every((s) => s.facultyContactPolicy === null && s.supportContactPolicy === null && s.preceptorContactPolicy === null)).toBe(true);
    // An older saved page that still holds a date or a policy opens without them shown and keeps its sessions.
    const old = page.upgrade({ classSize: 40, workload: [{ role: "instructor" }], terms: [{ semester: "Fall", starts: "2027-08-23", courses: [{ code: "X", title: "X", meetings: [{ type: "Clinical", weeks: "1", hours: 8, groupSize: 8, instructors: 1, setting: "Med-Surg", credit: 2.5 }] }] }] });
    expect(old.terms[0].courses[0].meetings[0]).toMatchObject({ settings: ["Med-Surg"] });
    expect(imported(old).sessions.map((s) => [s.rotationType, s.facultyContactPolicy])).toEqual([["Med-Surg", null]]);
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
    expect(of("HSC 101", "CLASS")[0]).toMatchObject({ termNumber: 1, semester: "Fall", courseTitle: "Foundations of Patient Care", week: 1, dayOfWeek: "Mon", startTime: "09:00", lengthHours: 2.83, maxStudents: 40, facultyNeeded: 1, facultyContactPolicy: null, deliveryMode: "In-person" });
    // Staffing differs by session: six ordinary lab weeks, a check-off with two instructors and two assistants, a simulation with two and one.
    expect(of("HSC 101", "LAB").map((s) => [s.week, s.title, s.maxStudents, s.facultyNeeded, s.supportStaffNeeded])).toEqual([[1, "Hand hygiene and vital signs", 10, 1, 0.5], [2, "Moving and positioning", 10, 1, 0.5], ...[3, 4, 5, 6].map((w) => [w, null, 10, 1, 0.5]), [7, "Skills check-off", 10, 2, 2], [8, "Simulation", 8, 2, 1]]);
    // Session titles ride on the weeks they belong to.
    expect(of("HSC 101", "CLASS").filter((s) => s.title).map((s) => [s.week, s.title])).toEqual([[1, "Orientation and the care team"], [2, "Infection control"], [15, "Final exam"]]);
    // Clinical days in different settings and on different floors, then an out-rotation with a preceptor and no instructor.
    expect(of("HSC 101", "CLINICAL").map((s) => [s.week, s.title, s.rotationType, s.clinicalMode, s.maxStudents, s.facultyNeeded, s.preceptorsNeeded, s.lengthHours])).toEqual([
      ...[8, 9, 10].map((w) => [w, "Skilled nursing, 2nd floor", "Long-Term Care", "Instructor-led", 8, 1, 0, 8]),
      ...[11, 12].map((w) => [w, "Rehab unit, 3rd floor", "Long-Term Care", "Instructor-led", 8, 1, 0, 8]),
      [13, "Out-rotation", "Ambulatory Clinic or Dialysis or Emergency", "Preceptor-led", 2, 0, 1, 6],
    ]);
    expect(of("HSC 101", "CLINICAL").map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6]);
    // Hybrid: four meetings on their day, eleven online weeks with no day or time.
    const sem = of("HSC 105", "CLASS");
    expect(sem.map((s) => s.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(sem.map((s) => s.number)).toEqual(sem.map((_, i) => i + 1)); // numbered in week order across both lines
    expect(sem.filter((s) => s.dayOfWeek === "Wed").map((s) => s.week)).toEqual([1, 5, 10, 15]);
    expect(sem.filter((s) => /asynchronous/.test(s.deliveryMode ?? "")).every((s) => s.dayOfWeek === null && s.startTime === null && s.location === "Online" && s.lengthHours === 1.83)).toBe(true);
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
    const d: Data = { classSize: null, terms: [{ semester: "Spring", courses: [{ code: "WLD 110", title: "Cutting\tProcesses", meetings: [{ type: "Lab", weeks: "1-2", day: "Thu", note: "Shop.\nSource: syllabus." }] }] }] };
    const r = imported(d);
    expect(r.issues).toEqual([]);
    expect(r.sessions.map((s) => [s.courseTitle, s.week, s.lengthHours, s.maxStudents, s.facultyNeeded, s.facultyContactPolicy, s.notes])).toEqual([1, 2].map((w) => ["Cutting Processes", w, null, null, null, null, "Shop. Source: syllabus."]));
  });
  it("a line with no weeks makes no sessions", () => {
    expect(page.expand({ classSize: 20, terms: [{ semester: "Fall", courses: [{ code: "X 1", title: "X", meetings: [{ type: "Class", groupSize: 20, instructors: 1 }] }] }] })).toEqual([]);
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
    const r = imported({ classSize: 40, terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: [{ type: "Clinical", weeks: "1", hours: 8, groupSize: 8, instructors: 1, settings: ["Med-Surg", "Critical Care"] }, { type: "Clinical", out: true, weeks: "2", hours: 6, groupSize: 2, instructors: 0, preceptors: 1, settings: ["Operating Room", "Emergency", "Dialysis"] }] }] }] });
    expect(r.sessions.map((s) => s.rotationType)).toEqual(["Med-Surg or Critical Care", "Operating Room or Emergency or Dialysis"]);
    expect(r.sessions.map((s) => eligibleSettings(proposeRuleFromText(s.rotationType!)!.rule))).toEqual([["BEDS", "ICU"], ["ORS", "ED", "DIAL"]]);
    // Two lines that differ only in their eligible settings are different sessions; an older page's single setting is the same as a list of one.
    expect(page.sameButWeeks({ type: "Clinical", settings: ["Med-Surg"] }, { type: "Clinical", settings: ["Med-Surg", "Critical Care"] })).toBe(false);
    expect(page.sameButWeeks({ type: "Clinical", setting: "Med-Surg" }, { type: "Clinical", settings: ["Med-Surg"] })).toBe(true);
  });
});

describe("when each shift runs, and the contact hours that adds up to", () => {
  const d = { classSize: 40 };
  const lab = { type: "Lab", weeks: "1-6", groupSize: 10, instructors: 1, slots: [{ day: "Tue", start: "09:00", end: "12:00", count: 2 }, { day: "Tue", start: "13:00", end: "16:00", count: 2 }] };
  it("a session lists its times, each with how many shifts run then", () => {
    expect(page.slotsOf(lab, d)).toEqual({ slots: [{ day: "Tue", start: "09:00", end: "12:00", count: 2 }, { day: "Tue", start: "13:00", end: "16:00", count: 2 }], shifts: 4, unplaced: 0, together: false });
    expect(page.lengthOf(lab)).toBe(3); // the length comes from the first time when the session has no window of its own
  });
  it("a session with one time runs all its shifts then — at the same time, which is said out loud", () => {
    expect(page.slotsOf({ type: "Class", day: "Wed", start: "13:00", end: "14:50", groupSize: 20 }, d)).toEqual({ slots: [{ day: "Wed", start: "13:00", end: "14:50", count: 2 }], shifts: 2, unplaced: 0, together: true });
    expect(page.slotsOf({ type: "Class", day: "Mon", start: "09:00", end: "11:50", groupSize: 40 }, d).together).toBe(false); // one shift is not "together"
  });
  it("shifts with no time, or more times than shifts, are a gap — and both follow the class size", () => {
    const sim = { type: "Lab", weeks: "8", groupSize: 8, instructors: 2, slots: [{ day: "Tue", start: "08:00", end: "11:00", count: 1 }] };
    expect([page.slotsOf(sim, d).unplaced, page.slotsOf(sim, d).together]).toEqual([4, false]);
    expect(page.gapsOf(sim, d)).toEqual(["when 4 of the 5 shifts run"]);
    expect(page.gapsOf(lab, { classSize: 48 })).toEqual(["when 1 of the 5 shifts run"]);
    expect(page.gapsOf(lab, { classSize: 30 })).toEqual(["times for 1 more shifts than the 3 needed"]);
    expect(page.slotsOf({ type: "Lab", day: "Tue" }, d)).toMatchObject({ shifts: null, unplaced: null });
  });
  it("instructor contact hours are the session's length × the instructors with each shift × its shifts", () => {
    expect([page.contactHours(lab, d), page.contactHours({ ...lab, instructors: 2 }, d), page.contactHours({ ...lab, instructors: 0 }, d), page.contactHours({ ...lab, instructors: undefined }, d), page.contactHours(lab, {})]).toEqual([12, 24, 0, null, null]);
    // The sample course: 15 classes × 2.83 · labs 12 × 6 + 24 + 30 · clinical 8 × 5 × 5 (the precepted out-rotation has no instructor).
    expect(page.courseContact(sample.terms[0].courses[0], d)).toEqual({ Class: 42.45, Lab: 126, Clinical: 200, unknown: 0 });
    expect(page.courseContact({ meetings: [{ type: "Lab", weeks: "1-3", groupSize: 10 }] }, d)).toEqual({ Class: 0, Lab: 0, Clinical: 0, unknown: 3 });
  });
  it("the file carries the first time in its columns and every time in the note; two sessions with different times are different", () => {
    const r = imported({ classSize: 40, terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: [{ ...lab, note: "Skills." }] }] }] });
    expect(r.sessions[0]).toMatchObject({ dayOfWeek: "Tue", startTime: "09:00", lengthHours: 3, notes: "Skills. Shifts: 2 Tue 09:00-12:00; 2 Tue 13:00-16:00." });
    expect(page.sameButWeeks(lab, { ...lab, weeks: "7" })).toBe(true);
    expect(page.sameButWeeks(lab, { ...lab, slots: [{ day: "Tue", start: "09:00", end: "12:00", count: 4 }] })).toBe(false);
  });
});

describe("changing one session without touching the others", () => {
  const lab = (): { meetings: Meeting[] } => ({ meetings: [{ type: "Lab", weeks: "1-7", day: "Tue", start: "09:00", end: "12:00", groupSize: 10, instructors: 1 }] });
  it("takes one week out of a run so it can differ, and leaves the rest as they were", () => {
    const c = lab(); const one = page.splitWeek(c, c.meetings[0], 3); one.instructors = 4; one.assistants = 2;
    expect(c.meetings.map((m) => [m.weeks, m.instructors, m.assistants ?? 0])).toEqual([["1-2, 4-7", 1, 0], ["3", 4, 2]]);
    const rows = page.expand({ classSize: 40, terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: c.meetings }] }] });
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
  it("knows what counts as the same: an empty value is a missing one", () => {
    const base = { type: "Class", weeks: "1", groupSize: 20, instructors: 1 };
    expect(page.sameButWeeks(base, { ...base, weeks: "2", label: "", assistants: 0, delivery: "In-person" })).toBe(true);
    expect(page.sameButWeeks(base, { ...base, instructors: 2 })).toBe(false);
    expect(page.sameButWeeks({ ...base, type: "Clinical", unit: "4 West" }, { ...base, type: "Clinical", unit: "ICU" })).toBe(false);
    expect(page.sameButWeeks({ ...base, out: true }, base)).toBe(false);
  });
});

describe("the kit", () => {
  it("the instructions carry the rules the kit depends on", () => {
    const text = readFileSync(`${DIR}/project-instructions.md`, "utf8");
    for (const rule of ["Missing is not zero", "Length is the clock window", "Show each session's own staffing", "Give sessions their titles", "Say when each shift runs", "No dates, no names, no workload policy", "every setting that would do", "Do not include personal information", "change only the JSON", "Download for Rosie", "Design & sequence"]) expect(text).toContain(rule);
  });
  it("the page is one self-contained file with one data block, its sample is marked as invented, and it opens on the primer", () => {
    expect(html.match(/id="template-data"/g)).toHaveLength(1);
    expect(/<link|<script[^>]+src=|https?:\/\//.test(html)).toBe(false);
    expect((sample as unknown as { illustration: boolean }).illustration).toBe(true);
    expect(sample.terms[0].courses.map((c) => (c.questions ?? []).length)).toEqual([1, 1]);
    // The primer says what the assignment is, what it is for, why session by session, why each piece matters and what is not needed.
    for (const heading of ["What we are asking you to do", "What this is for", "Why session by session", "Why each piece matters", "What we do not need here", "If you do not know something"]) expect(html).toContain(heading);
    for (const piece of ["Week of the term, not a date", "Most students in a shift", "When each shift runs", "Who is with each shift", "Settings a clinical session may be placed in", "Out-rotations", "Session titles"]) expect(html).toContain(piece);
    expect(html).toContain('tab = started ? "sessions" : "primer"');
  });
  it("why on-campus simulation is a Lab line: the importer reads a clinical row in a campus room as a lab", () => {
    const rows = [["Course code", "Session type", "Location", "Clinical mode", "Length (hours)", "Week"], ["HSC 101", "Clinical", "Simulation lab", "Simulation", 3, 8]];
    const r = rowsToSessions(rows, detectHeader(rows)!);
    expect([r.sessions[0].kind, r.sessions[0].clinicalMode, r.issues]).toEqual(["LAB", null, ['Row 2: clinical row at "Simulation lab" read as lab on campus (not a clinical site)']]);
  });
});
