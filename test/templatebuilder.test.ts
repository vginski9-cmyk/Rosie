import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { detectHeader, rowsToSessions, IMPORT_FIELDS } from "../src/lib/sheetimport";

// The template-builder Project (docs/template-builder): education staff build a program template with Claude and get a
// review workbook whose Sessions sheet Rosie imports. These tests hold the kit to the importer: the documented column
// headers are the ones Rosie recognizes, and the sample workbook reads back in whole.

const DIR = "docs/template-builder";
const wb = XLSX.read(readFileSync(`${DIR}/sample-review-workbook.xlsx`), { type: "buffer" });
const rowsOf = (name: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: null });
const format = readFileSync(`${DIR}/rosie-template-format.md`, "utf8");
const documented = [...format.matchAll(/^\| ([A-Z][^|]*?) \| /gm)].map((m) => m[1]).filter((h) => h !== "Column");

describe("the template-builder kit", () => {
  it("the sample workbook has the six sheets, in the order the layout gives", () => {
    expect(wb.SheetNames).toEqual(["Start here", "Program", "Courses at a glance", "Week by week", "Please confirm", "Sessions"]);
    const layout = readFileSync(`${DIR}/review-workbook-layout.md`, "utf8");
    expect([...layout.matchAll(/^## \d\. (.+)$/gm)].map((m) => m[1])).toEqual(wb.SheetNames);
  });
  it("Rosie picks the Sessions sheet: its header names the most columns of any sheet", () => {
    const mapped = Object.fromEntries(wb.SheetNames.map((n) => [n, Object.keys(detectHeader(rowsOf(n))?.map ?? {}).length]));
    expect(mapped.Sessions).toBe(23);
    for (const n of wb.SheetNames) if (n !== "Sessions") expect(mapped[n], n).toBeLessThan(mapped.Sessions);
  });
  it("every documented column is in the sample and is recognized — only End time is for readers alone", () => {
    const rows = rowsOf("Sessions"); const det = detectHeader(rows)!;
    expect(rows[0]).toEqual(documented);
    expect(det.headerRow).toBe(0);
    expect(det.unmapped.map((u) => u.header)).toEqual(["End time"]);
    expect(Object.fromEntries(Object.entries(det.map).map(([i, f]) => [rows[0][Number(i)], f]))).toEqual({
      Term: "termNumber", Semester: "semester", "Course code": "courseCode", "Course title": "courseTitle", "Session type": "kind", "Session number": "number", "Session title": "title",
      "Delivery mode": "deliveryMode", Location: "location", Week: "week", Day: "dayOfWeek", "Start time": "startTime", "Length (hours)": "lengthHours", "Max students": "maxStudents",
      Faculty: "facultyNeeded", "Faculty policy": "facultyContactPolicy", "Support staff": "supportStaffNeeded", "Support policy": "supportContactPolicy",
      Preceptors: "preceptorsNeeded", "Preceptor policy": "preceptorContactPolicy", "Rotation type": "rotationType", "Clinical mode": "clinicalMode", Notes: "notes",
    });
    // The two importer fields the kit does not ask for.
    expect(IMPORT_FIELDS.filter((f) => !Object.values(det.map).includes(f))).toEqual(["experiences", "progression"]);
  });
  it("the sample's rows read back as sessions with nothing skipped and nothing flagged", () => {
    const rows = rowsOf("Sessions"); const r = rowsToSessions(rows, detectHeader(rows)!);
    expect([r.sessions.length, r.skipped, r.issues]).toEqual([rows.length - 1, 0, []]);
    const of = (code: string, kind: string) => r.sessions.filter((s) => s.courseCode === code && s.kind === kind);
    expect([of("HSC 101", "CLASS").length, of("HSC 101", "LAB").length, of("HSC 101", "CLINICAL").length, of("HSC 105", "CLASS").length]).toEqual([15, 8, 6, 15]);
    // A weekly class on its day and clock window; a lab in groups of 10 with a shared assistant; clinical days in their own weeks.
    expect(of("HSC 101", "CLASS")[0]).toMatchObject({ termNumber: 1, semester: "Fall", week: 1, dayOfWeek: "Mon", startTime: "09:00", lengthHours: 2.83, maxStudents: 40, facultyNeeded: 1, facultyContactPolicy: 2.5 });
    expect(of("HSC 101", "LAB").filter((s) => s.title !== "Simulation").map((s) => s.week)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(of("HSC 101", "LAB")[0]).toMatchObject({ maxStudents: 10, supportStaffNeeded: 0.5, location: "Skills lab" });
    expect(of("HSC 101", "CLINICAL").filter((s) => s.clinicalMode === "Instructor-led").map((s) => [s.week, s.rotationType, s.maxStudents, s.lengthHours])).toEqual([8, 9, 10, 11, 12, 13].map((w) => [w, "Long-Term Care", 8, 8]));
    // A simulation each group takes once: one Lab row on campus (Rosie reads any session in a campus room as on campus), two instructors and a technician.
    expect(of("HSC 101", "LAB").filter((s) => s.title === "Simulation").map((s) => [s.week, s.location, s.facultyNeeded, s.supportStaffNeeded, s.rotationType])).toEqual([[8, "Simulation lab", 2, 1, null]]);
    expect(of("HSC 101", "CLINICAL").every((s) => s.location === "Clinical site")).toBe(true);
    // Hybrid: four meetings in person, eleven weeks online with no day or time; an unknown multiplier stays empty, never zero.
    const sem = of("HSC 105", "CLASS");
    expect([sem.filter((s) => s.dayOfWeek === "Wed").map((s) => s.week), sem.filter((s) => /asynchronous/.test(s.deliveryMode ?? "")).every((s) => s.dayOfWeek === null && s.startTime === null && s.location === "Online")]).toEqual([[1, 5, 10, 15], true]);
    expect(sem.every((s) => s.facultyContactPolicy === null)).toBe(true);
    // Session numbers count up in week order within a course and type.
    for (const [code, kind] of [["HSC 101", "CLASS"], ["HSC 101", "CLINICAL"], ["HSC 105", "CLASS"]]) expect(of(code, kind).map((s) => s.number)).toEqual(of(code, kind).map((_, i) => i + 1));
  });
  it("the summary's hours are the sums of the session rows, and every flagged reading is on Please confirm", () => {
    const rows = rowsOf("Sessions"); const r = rowsToSessions(rows, detectHeader(rows)!);
    const sum = (code: string, kind: string) => Math.round(r.sessions.filter((s) => s.courseCode === code && s.kind === kind).reduce((n, s) => n + (s.lengthHours ?? 0), 0) * 100) / 100;
    const glance = rowsOf("Courses at a glance");
    expect(glance[1][6]).toBe(`Class ${sum("HSC 101", "CLASS")} · lab ${sum("HSC 101", "LAB")} · clinical ${sum("HSC 101", "CLINICAL")}`);
    expect(glance[2][6]).toBe(`Class ${sum("HSC 105", "CLASS")}`);
    const flagged = new Set(r.sessions.filter((s) => /READING|OPEN/.test(s.notes ?? "")).map((s) => s.courseCode));
    const confirm = new Set(rowsOf("Please confirm").slice(1).map((row) => row[1]));
    expect([...flagged].sort()).toEqual([...confirm].sort());
  });
  it("the instructions carry the rules the kit depends on", () => {
    const text = readFileSync(`${DIR}/project-instructions.md`, "utf8");
    for (const rule of ["Missing is not zero", "Length is the clock window", "One row is one meeting of one group", "Do not include personal information", "Please confirm", "Design & sequence"]) expect(text).toContain(rule);
  });
});

describe("what the importer does with a clinical row in a campus room", () => {
  it("reads it as a lab on campus and says so — why the kit writes on-campus simulation as a Lab row", () => {
    const rows = [["Course code", "Session type", "Location", "Clinical mode", "Length (hours)", "Week"], ["HSC 101", "Clinical", "Simulation lab", "Simulation", 3, 8]];
    const r = rowsToSessions(rows, detectHeader(rows)!);
    expect([r.sessions[0].kind, r.sessions[0].clinicalMode, r.issues]).toEqual(["LAB", null, ['Row 2: clinical row at "Simulation lab" read as lab on campus (not a clinical site)']]);
  });
});
