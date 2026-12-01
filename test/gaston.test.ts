import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { INSTITUTIONS, PAUSED_INSTITUTIONS, GASTON_PROGRAMS } from "../prisma/seed-institutions";
import { parseAcademicCalendar, anchorsFromEvents } from "../src/lib/academiccalendar";
import { CALENDAR_FILES } from "../prisma/seed-calendars";
import { OTHER_CAMPUSES } from "../prisma/seed-campuses";
import { geocodeOffline } from "../src/lib/geo";

// Gaston College's Computer-Integrated Machining: the diploma, the three certificates, the College Now pre-apprentice pathway
// and the continuing-education Machining Applications I section as template packs (scripts/build-gaston-packs.mjs,
// 2026-12-01). The college's credentials, totals, the diploma's term table, course hours, calendar and places; the
// certificates' terms laid out by the diploma's seasons. Labs, no clinicals; the workspace default load and a stand-in class
// size of 16 because the college publishes neither; nothing else unpublished is set.

type Session = { facultyContactPolicy: number | null; kind: string; week: number; dayOfWeek: string | null; startTime: string | null; endTime: string | null; lengthHours: number; location: string | null; maxStudents: number; notes: string | null };
type Course = { code: string; title: string; weeklyClassHours: number; weeklyLabHours: number; weeklyClinicalHours: number; credits: number; requisites: string; courseType: string; sessions: Session[] };
type Pack = { name: string; programType: string; credential: string; maxCohort: number | null; calendarMode?: string; note: string; assumptions: { facContactHours: number; facWorkWeekHours: number }; terms: { name: string; semester: string | null; startWeek: number; endWeek: number; courses: Course[] }[] };
const load = (file: string) => JSON.parse(readFileSync(new URL(`../prisma/templates/${file}`, import.meta.url), "utf8")) as Pack;
const packs = Object.fromEntries(GASTON_PROGRAMS.map((p) => [p.pack, load(p.pack)]));
const courses = (p: Pack) => p.terms.flatMap((t) => t.courses);
const codes = (p: Pack) => courses(p).map((c) => c.code);
const credits = (p: Pack) => courses(p).reduce((n, c) => n + c.credits, 0);
const course = (p: Pack, code: string) => courses(p).find((c) => c.code === code)!;
const hours = (c: Course, kind: string) => Math.round(c.sessions.filter((s) => s.kind === kind).reduce((n, s) => n + s.lengthHours, 0) * 100) / 100;

describe("Gaston College", () => {
  it("is seeded with one Computer-Integrated Machining family (machinists) of six pack programs", () => {
    expect(PAUSED_INSTITUTIONS.has("Gaston College")).toBe(false);
    const inst = INSTITUTIONS.find((i) => i.name === "Gaston College")!;
    expect([inst.short, inst.city, inst.serviceArea]).toEqual(["Gaston College", "Dallas", "Gaston & Lincoln Counties, NC"]);
    expect(inst.families.map((f) => f.name)).toEqual(["Computer-Integrated Machining"]);
    expect([inst.families[0].soc, inst.families[0].occupation]).toEqual(["51-4041", "Machinists"]);
    expect(inst.families[0].programs).toBe(GASTON_PROGRAMS);
    expect(GASTON_PROGRAMS.map((p) => [p.launch, p.months])).toEqual([["FALL", 3], ["FALL", 3], ["SPRING", 3], ["FALL", 3], ["FALL", 3], ["FALL", 0]]);
    expect(inst.families[0].description).toMatch(/No AAS is offered/);
    expect(inst.families[0].description).toMatch(/Center for Advanced Manufacturing/);
    expect(inst.families[0].description).toMatch(/Apprenticeship 321 \(RA-001347/);
    expect(inst.families[0].description).toMatch(/goal of 20 a year is a placeholder/);
  });
  it("the credentials carry the college's course lists, credit totals and hours, and the stand-in class size of 16", () => {
    expect(Object.values(packs).map((p) => [p.name, p.programType, p.terms.length, credits(p), p.maxCohort])).toEqual([
      ["Computer-Integrated Machining Diploma (D50210)", "Traditional Full Time", 6, 43, 16],
      ["CNC and Manual Turning Operator Certificate (C50210A)", "Certificate", 1, 15, 16],
      ["CNC and Manual Milling Operator Certificate (C50210B)", "Certificate", 1, 13, 16],
      ["General Machine Operator Certificate (C50210C)", "Certificate", 2, 12, 16],
      ["General Machine Operator — College Now pre-apprentice pathway (C50210P)", "High school (CCP)", 2, 12, 16],
      ["Machining Applications I (continuing education)", "Continuing education", 1, 0, 16],
    ]);
    const dip = packs["gaston-cim-diploma.json"];
    // The catalog's term table and its printed term totals: 12, 9, 2, 7, 7, 6.
    expect(dip.terms.map((t) => [t.name, t.semester, t.endWeek - t.startWeek + 1, t.courses.map((c) => c.code), t.courses.reduce((n, c) => n + c.credits, 0)])).toEqual([
      ["First Fall", "Fall", 16, ["ACA 122", "BPR 111", "MAC 122", "MAC 141", "MAC 231"], 12],
      ["First Spring", "Spring", 16, ["MAC 124", "MAC 142", "MAC 232"], 9],
      ["First Summer", "Summer", 10, ["CIS 111"], 2],
      ["Second Fall", "Fall", 16, ["MAT 110", "MAC 180"], 7],
      ["Second Spring", "Spring", 16, ["COM 110", "MAC 181"], 7],
      ["Second Summer", "Summer", 10, ["MAC 233"], 6],
    ]);
    // Class · lab · credits as the college's catalog prints them; a course's term hours are those × 16.
    const line = (code: string) => { const c = course(dip, code); return `${hours(c, "CLASS") / 16}-${hours(c, "LAB") / 16}-${c.credits}`; };
    expect(["ACA 122", "BPR 111", "MAC 122", "MAC 141", "MAC 231", "MAC 124", "MAC 142", "MAC 232", "CIS 111", "MAT 110", "MAC 180", "COM 110", "MAC 181", "MAC 233"].map(line))
      .toEqual(["0-2-1", "1-2-2", "1-3-2", "2-6-4", "1-4-3", "1-3-2", "2-6-4", "1-4-3", "1-2-2", "2-2-3", "2-6-4", "3-0-3", "2-6-4", "2-12-6"]);
    // The 10-week summer carries the 16-week hours: the MAC 233 capstone (2-12) at 3.2 class / 19.2 lab a week.
    const cap = course(dip, "MAC 233");
    expect([cap.weeklyClassHours, cap.weeklyLabHours, hours(cap, "CLASS"), hours(cap, "LAB"), cap.requisites]).toEqual([3.2, 19.2, 32, 192, "MAC 180 and MAC 181"]);
    for (const p of Object.values(packs)) for (const c of courses(p)) { expect(c.weeklyClinicalHours).toBe(0); expect(c.sessions.some((s) => s.kind === "CLINICAL")).toBe(false); }
    expect(codes(packs["gaston-cim-cert-turning.json"])).toEqual(["BPR 111", "MAC 122", "MAC 141", "MAC 180", "MAC 231"]);
    expect(codes(packs["gaston-cim-cert-milling.json"])).toEqual(["MAC 124", "MAC 142", "MAC 181", "MAC 232"]);
    expect(codes(packs["gaston-cim-cert-general.json"])).toEqual(["MAC 122", "MAC 141", "MAC 124", "MAC 142"]);
    expect(codes(packs["gaston-cim-college-now.json"])).toEqual(["MAC 122", "MAC 141", "MAC 124", "MAC 142"]);
    expect(dip.note).toMatch(/no AAS is in the catalog or on the program page/);
    expect(dip.note).toMatch(/2024–25 catalog, the newest that could be read/);
    // What the model laid out says so: the certificates' terms, the high-school pathway's order.
    for (const f of ["gaston-cim-cert-turning.json", "gaston-cim-cert-milling.json", "gaston-cim-cert-general.json"]) expect(packs[f].note).toMatch(/no term sequence; each sits in the season the diploma's term table gives it \(the model's layout/);
    expect(packs["gaston-cim-college-now.json"].note).toMatch(/prints no term sequence, school, block or class size/);
  });
  it("no curriculum section is published: every credit course carries its hours with no day or time; machining courses in CAM 103 and 101, gen-ed courses at 30 seats", () => {
    const dip = packs["gaston-cim-diploma.json"];
    const mac141 = course(dip, "MAC 141");
    expect(mac141.sessions.every((s) => s.dayOfWeek === null && s.startTime === null && /No section for this course is on record/.test(s.notes ?? "") && /an inference/.test(s.notes ?? ""))).toBe(true);
    expect([...new Set(mac141.sessions.map((s) => `${s.kind} ${s.location}`))]).toEqual(["CLASS Center for Advanced Manufacturing 103", "LAB Center for Advanced Manufacturing 101"]);
    expect([hours(mac141, "CLASS"), hours(mac141, "LAB")]).toEqual([32, 96]);
    expect([...new Set(course(dip, "BPR 111").sessions.map((s) => s.location))]).toEqual(["Center for Advanced Manufacturing"]);
    expect(course(dip, "COM 110").sessions.every((s) => s.dayOfWeek === null && s.location === "General classroom" && s.maxStudents === 30)).toBe(true);
    for (const p of Object.values(packs)) {
      expect([p.assumptions.facContactHours, p.assumptions.facWorkWeekHours]).toEqual([16, 40]);
      for (const c of courses(p)) {
        expect(c.sessions.every((s) => s.facultyContactPolicy === 2.5), `${p.name} ${c.code} policy`).toBe(true);
        expect(c.sessions.every((s) => s.maxStudents === (c.courseType === "GENED" ? 30 : 16)), `${p.name} ${c.code} seats`).toBe(true);
      }
    }
  });
  it("the continuing-education course sits on its published 33 Tuesday and Thursday evenings and holds the published 110.67 hours", () => {
    const ce = packs["gaston-machining-applications-ce.json"];
    const c = courses(ce)[0];
    expect([ce.calendarMode, ce.terms[0].endWeek, c.credits, c.sessions.length]).toEqual(["continuous", 17, 0, 66]);
    expect(Math.round((hours(c, "CLASS") + hours(c, "LAB")) * 100) / 100).toBe(110.67);
    expect(Math.round((hours(c, "LAB") / hours(c, "CLASS")) * 100) / 100).toBe(3);
    expect(c.sessions.filter((s) => s.week === 1).map((s) => `${s.kind} ${s.dayOfWeek} ${s.startTime}-${s.endTime} ${s.location}`)).toEqual([
      "CLASS Tue 17:30-18:24 Center for Advanced Manufacturing 103", "LAB Tue 18:30-21:05 Center for Advanced Manufacturing 101",
      "CLASS Thu 17:30-18:24 Center for Advanced Manufacturing 103", "LAB Thu 18:30-21:05 Center for Advanced Manufacturing 101",
    ]);
    expect(c.sessions.filter((s) => s.week === 17).map((s) => s.dayOfWeek)).toEqual(["Tue", "Tue"]);
    expect(ce.note).toMatch(/\$300/);
    expect(ce.note).toMatch(/the college does not say so, and the two are carried separately/);
  });
  it("has the college's 2026–27 calendar — Fall 2026, Spring 2027 and Summer 2027 with the closures and breaks — and its places", () => {
    expect(CALENDAR_FILES["Gaston College"]).toBe("gaston.txt");
    const { events, warnings } = parseAcademicCalendar(readFileSync(new URL("../prisma/seed-data/calendars/gaston.txt", import.meta.url), "utf8"));
    expect(warnings).toEqual([]);
    const of = (kind: string) => events.filter((e) => e.kind === kind).map((e) => (e.endIso ? `${e.iso}/${e.endIso}` : e.iso));
    expect(of("term_start")).toEqual(["2026-08-24", "2027-01-11", "2027-05-19"]);
    expect(of("term_end")).toEqual(["2026-12-15", "2027-05-12"]);
    expect(of("session_start")).toEqual(["2026-08-29", "2026-09-08", "2026-10-21", "2026-11-30", "2027-01-25", "2027-03-10", "2027-05-24", "2027-06-07", "2027-07-06"]);
    expect(of("holiday")).toEqual([
      "2026-09-05", "2026-09-07", "2026-10-15/2026-10-16", "2026-10-19/2026-10-20", "2026-11-25", "2026-11-26/2026-11-27", "2026-11-28", "2026-12-16", "2026-12-17/2026-12-21", "2026-12-22/2026-12-31",
      "2027-01-01", "2027-01-04/2027-01-06", "2027-01-07/2027-01-08", "2027-01-16", "2027-01-18", "2027-02-15/2027-02-16", "2027-03-08/2027-03-09", "2027-03-24", "2027-03-25", "2027-03-26", "2027-03-27", "2027-03-29/2027-04-02",
      "2027-05-31", "2027-06-28/2027-07-01", "2027-07-05",
    ]);
    // The semester pattern: Monday on or after Jan 8, May 19 and Aug 22 — Jan 11, May 24 (the 10-week session's first day) and Aug 24.
    expect(anchorsFromEvents(events, { springStart: "01-10", summerStart: "05-20", fallStart: "08-15" })).toEqual({ springStart: "01-08", summerStart: "05-19", fallStart: "08-22" });
    const places = OTHER_CAMPUSES["Gaston College"];
    expect(places.map((p) => [p.name, p.city, p.zip])).toEqual([["Lincoln Campus", "Lincolnton", "28092"], ["Kimbrell Campus", "Belmont", "28012"]]);
    for (const p of places) expect(geocodeOffline({ city: p.city, state: p.state }), p.city).not.toBeNull();
    for (const town of ["Dallas", "Gastonia", "Lincolnton", "Belmont", "Mount Holly", "Cherryville", "Bessemer City", "Stanley", "Denver"]) expect(geocodeOffline({ city: town, state: "NC" }), town).not.toBeNull();
  });
});
