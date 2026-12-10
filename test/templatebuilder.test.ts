import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { detectHeader, rowsToSessions, textToRows, IMPORT_FIELDS } from "../src/lib/sheetimport";

// The template-builder Project (docs/template-builder): education staff build a program template with Claude on a
// review page — one card per course, each course's sessions written as a few plain lines — and the page writes the
// file Rosie imports. These tests run the page's own arithmetic (the block between CORE-START and CORE-END) and
// read its output back through Rosie's importer.

const DIR = "docs/template-builder";
const html = readFileSync(`${DIR}/review-page.html`, "utf8");
const core = html.slice(html.indexOf("/* CORE-START"), html.indexOf("/* CORE-END */"));
type Meeting = Record<string, unknown>;
type Data = { classSize: number | null; teachingHours: number | null; workWeek: number | null; terms: { semester: string; courses: { code: string; title: string; meetings: Meeting[]; questions?: { ask: string }[] }[] }[] };
const page = new Function(`${core}; return { HEADERS, parseWeeks, lengthOf, programCredit, creditOf, groupsOf, courseHours, expand, toTSV, gapsOf, splitWeek, tidy, sameButWeeks };`)() as {
  splitWeek: (c: { meetings: Meeting[] }, m: Meeting, week: number) => Meeting; tidy: <T extends { meetings: Meeting[] }>(c: T) => T; sameButWeeks: (a: Meeting, b: Meeting) => boolean;
  HEADERS: string[]; parseWeeks: (t: unknown) => number[]; lengthOf: (m: Meeting) => number | null; programCredit: (d: Partial<Data>) => number | null; creditOf: (m: Meeting, d: Partial<Data>) => number | null;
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
  it("workload credit is the work week ÷ the teaching hours; a line can set its own or say it is not known", () => {
    const d = { teachingHours: 16, workWeek: 40 };
    expect([page.programCredit(d), page.programCredit({ teachingHours: 12, workWeek: 40 }), page.programCredit({ workWeek: 40 }), page.programCredit({ teachingHours: null, workWeek: 40 })]).toEqual([2.5, 3.33, null, null]);
    expect([page.creditOf({}, d), page.creditOf({ credit: 1 }, d), page.creditOf({ credit: null }, d)]).toEqual([2.5, 1, null]);
  });
  it("groups are the class size ÷ the most one group holds, rounded up", () => {
    expect([page.groupsOf({ groupSize: 10 }, { classSize: 40 }), page.groupsOf({ groupSize: 8 }, { classSize: 40 }), page.groupsOf({ groupSize: 7 }, { classSize: 80 }), page.groupsOf({}, { classSize: 40 }), page.groupsOf({ groupSize: 10 }, { classSize: null })]).toEqual([4, 5, 12, null, null]);
  });
  it("says what a line still needs instead of filling it in", () => {
    const d = { classSize: 40, teachingHours: 16, workWeek: 40 };
    expect(page.gapsOf({ type: "Class", weeks: "1-15", start: "09:00", end: "11:50", groupSize: 40, instructors: 1 }, d)).toEqual([]);
    expect(page.gapsOf({ type: "Lab" }, { classSize: 40 })).toEqual(["which weeks", "how long", "group size", "instructors", "workload credit"]);
    expect(page.gapsOf({ type: "Class", weeks: "1-4", hours: 2, groupSize: 20, instructors: 1, credit: null }, d)).toEqual(["workload credit"]);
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
    expect(of("HSC 101", "LAB").map((s) => [s.week, s.title, s.maxStudents, s.facultyNeeded, s.supportStaffNeeded])).toEqual([...[1, 2, 3, 4, 5, 6].map((w) => [w, null, 10, 1, 0.5]), [7, "Skills check-off", 10, 2, 2], [8, "Simulation", 8, 2, 1]]);
    // Clinical days in different settings and on different floors, then an out-rotation with a preceptor and no instructor.
    expect(of("HSC 101", "CLINICAL").map((s) => [s.week, s.title, s.rotationType, s.clinicalMode, s.maxStudents, s.facultyNeeded, s.preceptorsNeeded, s.lengthHours])).toEqual([
      ...[8, 9, 10].map((w) => [w, "Skilled nursing, 2nd floor", "Long-Term Care", "Instructor-led", 8, 1, 0, 8]),
      ...[11, 12].map((w) => [w, "Rehab unit, 3rd floor", "Rehabilitation", "Instructor-led", 8, 1, 0, 8]),
      [13, "Out-rotation · Outpatient clinic", "Ambulatory / Clinic", "Preceptor-led", 2, 0, 1, 6],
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
    const d: Data = { classSize: null, teachingHours: null, workWeek: 40, terms: [{ semester: "Spring", courses: [{ code: "WLD 110", title: "Cutting\tProcesses", meetings: [{ type: "Lab", weeks: "1-2", day: "Thu", note: "Shop.\nSource: syllabus." }] }] }] };
    const r = imported(d);
    expect(r.issues).toEqual([]);
    expect(r.sessions.map((s) => [s.courseTitle, s.week, s.lengthHours, s.maxStudents, s.facultyNeeded, s.facultyContactPolicy, s.notes])).toEqual([1, 2].map((w) => ["Cutting Processes", w, null, null, null, null, "Shop. Source: syllabus."]));
  });
  it("a line with no weeks makes no sessions", () => {
    expect(page.expand({ classSize: 20, teachingHours: 16, workWeek: 40, terms: [{ semester: "Fall", courses: [{ code: "X 1", title: "X", meetings: [{ type: "Class", groupSize: 20, instructors: 1 }] }] }] })).toEqual([]);
  });
});

describe("changing one session without touching the others", () => {
  const lab = (): { meetings: Meeting[] } => ({ meetings: [{ type: "Lab", weeks: "1-7", day: "Tue", start: "09:00", end: "12:00", groupSize: 10, instructors: 1 }] });
  it("takes one week out of a run so it can differ, and leaves the rest as they were", () => {
    const c = lab(); const one = page.splitWeek(c, c.meetings[0], 3); one.instructors = 4; one.assistants = 2;
    expect(c.meetings.map((m) => [m.weeks, m.instructors, m.assistants ?? 0])).toEqual([["1-2, 4-7", 1, 0], ["3", 4, 2]]);
    const rows = page.expand({ classSize: 40, teachingHours: 16, workWeek: 40, terms: [{ semester: "Fall", courses: [{ code: "X", title: "X", meetings: c.meetings }] }] });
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
    for (const rule of ["Missing is not zero", "Length is the clock window", "Show each session's own staffing", "Do not include personal information", "change only the JSON", "Download for Rosie", "Design & sequence"]) expect(text).toContain(rule);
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
