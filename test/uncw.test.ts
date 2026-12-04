import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { INSTITUTIONS, PAUSED_INSTITUTIONS, UNCW_PROGRAMS } from "../prisma/seed-institutions";
import { parseAcademicCalendar, anchorsFromEvents } from "../src/lib/academiccalendar";
import { CALENDAR_FILES } from "../prisma/seed-calendars";
import { NURSING_ROTATIONS } from "../prisma/seed-kits";
import { PARTNER_SITES } from "../prisma/seed-partner-sites";

// UNC Wilmington's three prelicensure BSN tracks — the four-semester prelicensure BSN's fall and spring entries and the
// Accelerated BSN (summer entry) — as template packs (scripts/build-uncw-packs.mjs, 2026-12-04) transcribed from the
// School of Nursing's own answers in the owner's schedule data request (returned 2026-12-02): each course's days, clock
// times, weeks, sections, faculty and assistants. A session's length is its stated clock window; nothing is scaled to
// the catalogue. Each session carries Appendix A's percent of effort from the school's workload policy.

type Session = { kind: string; title: string; deliveryMode: string; facultyNeeded: number; facultyContactPolicy: number | null; supportStaffNeeded: number; endTime: string | null; sectionTimes: string | null; week: number; dayOfWeek: string | null; startTime: string | null; lengthHours: number; location: string | null; maxStudents: number; rotationType: string | null; clinicalMode: string | null; preceptorsNeeded: number; notes: string | null };
type Course = { code: string; description: string; weeklyClassHours: number; weeklyLabHours: number; weeklyClinicalHours: number; credits: number; sessions: Session[] };
type Pack = { name: string; programType: string; credential: string; maxCohort: number | null; maxCohortNote: string; assumptions: { facTermWeeks: number; facContactHours: number; facWorkWeekHours: number }; terms: { name: string; semester: string | null; startWeek: number; endWeek: number; courses: Course[] }[] };
const load = (file: string) => JSON.parse(readFileSync(new URL(`../prisma/templates/${file}`, import.meta.url), "utf8")) as Pack;
const packs = Object.fromEntries(UNCW_PROGRAMS.map((p) => [p.pack, load(p.pack)]));
const fall = packs["uncw-bsn-fall.json"], spring = packs["uncw-bsn-spring.json"], absn = packs["uncw-absn.json"];
const courses = (p: Pack) => p.terms.flatMap((t) => t.courses);
const course = (p: Pack, code: string) => courses(p).find((c) => c.code === code)!;
const hours = (c: Course, kind: string) => Math.round(c.sessions.filter((s) => s.kind === kind).reduce((n, s) => n + s.lengthHours, 0) * 100) / 100;
const termHours = (p: Pack, i: number, kinds: string[]) => Math.round(p.terms[i].courses.flatMap((c) => c.sessions).filter((s) => kinds.includes(s.kind)).reduce((n, s) => n + s.lengthHours, 0));
const KNOWN = new Set(NURSING_ROTATIONS.map(([r]) => r));

describe("UNC Wilmington", () => {
  it("is seeded with one prelicensure BSN family of three pack tracks and a 45-minute core band", () => {
    expect(PAUSED_INSTITUTIONS.has("University of North Carolina Wilmington")).toBe(false);
    const inst = INSTITUTIONS.find((i) => i.name === "University of North Carolina Wilmington")!;
    expect([inst.kind, inst.city, inst.rings]).toEqual(["University", "Wilmington", { core: 45, one: 60, two: 90 }]);
    expect(inst.families).toHaveLength(1);
    expect([inst.families[0].name, inst.families[0].soc, inst.families[0].programs]).toEqual(["Nursing (prelicensure BSN)", "29-1141", UNCW_PROGRAMS]);
    expect(UNCW_PROGRAMS.map((p) => [p.pack, p.launch])).toEqual([["uncw-bsn-fall.json", "FALL"], ["uncw-bsn-spring.json", "SPRING"], ["uncw-absn.json", "SUMMER"]]);
  });
  it("every track carries the school's four-semester plan: 60 nursing credits, the electives as one course of two sections, the ABSN's summers at 12 weeks", () => {
    expect(Object.values(packs).map((p) => [p.name, p.programType, p.credential, p.maxCohort, courses(p).reduce((n, c) => n + c.credits, 0)])).toEqual([
      ["BSN Prelicensure — Fall Entry", "Traditional Full Time", "BSN", 80, 60],
      ["BSN Prelicensure — Spring Entry", "Traditional Full Time", "BSN", 80, 60],
      ["Accelerated BSN (second degree) — Summer Entry", "Accelerated (second degree)", "BSN", 24, 60],
    ]);
    for (const p of Object.values(packs)) {
      expect(p.terms.map((t) => t.courses.reduce((n, c) => n + c.credits, 0))).toEqual([15, 16, 15, 14]);
      expect(p.terms.map((t) => t.courses.map((c) => c.code))).toEqual([["NSG 300", "NSG 302", "NSG 304", "NSG 306"], ["NSG 311", "NSG 313", "NSG 314", "NSG 317", "NSG 319"], ["NSG 422", "NSG 424", "NSG 451/454", "NSG 426"], ["NSG 430", "NSG 432", "NSG 434", "NSG 452/453"]]);
      // The policy's clinical track: 80 % teaching of a 15-lecture-hour full effort = 12 hours of a 40-hour week, over 15 weeks.
      expect([p.assumptions.facContactHours, p.assumptions.facWorkWeekHours, p.assumptions.facTermWeeks]).toEqual([12, 40, 15]);
    }
    expect(fall.terms.map((t) => [t.name, t.semester, t.endWeek - t.startWeek + 1])).toEqual([["Fall 1", "Fall", 15], ["Spring 1", "Spring", 15], ["Fall 2", "Fall", 15], ["Spring 2", "Spring", 15]]);
    expect(spring.terms.map((t) => [t.name, t.semester])).toEqual([["Spring 1", "Spring"], ["Fall 1", "Fall"], ["Spring 2", "Spring"], ["Fall 2", "Fall"]]);
    expect(absn.terms.map((t) => [t.name, t.semester, t.endWeek - t.startWeek + 1])).toEqual([["Summer 1", "Summer", 12], ["Fall", "Fall", 15], ["Spring", "Spring", 15], ["Summer 2", "Summer", 12]]);
    // The spring entry is the fall entry's courses in the other semesters, session for session.
    expect(courses(spring).map((c) => c.sessions)).toEqual(courses(fall).map((c) => c.sessions));
    // The weekly figures stay the catalogue's (a lecture credit 15 hours, a lab or clinical credit 45) over the term's weeks.
    expect([course(fall, "NSG 302").weeklyClassHours, course(fall, "NSG 302").weeklyClinicalHours, course(absn, "NSG 302").weeklyClassHours, course(absn, "NSG 302").weeklyClinicalHours]).toEqual([3, 6, 3.75, 7.5]);
    expect(absn.maxCohortNote).toMatch(/24/); expect(fall.maxCohortNote).toMatch(/70 now .* 80 from Fall 2027/);
  });
  it("a session's length is the clock window the program gave, and the course says how that compares with the catalogue", () => {
    const window = (s: Session) => { const [h1, m1] = s.startTime!.split(":").map(Number), [h2, m2] = s.endTime!.split(":").map(Number); return Math.round(((h2 * 60 + m2 - h1 * 60 - m1) / 60) * 100) / 100; };
    // Rows whose length is not their window, each for a stated reason: the ABSN's first NSG 302 lab (8.5 hours stated for 08:00–17:00) and NSG 430's clinical (the catalogue's 45 hours inside a 07:00–15:00 window).
    const stated = (c: Course, s: Session) => (c.code === "NSG 302" && s.lengthHours === 8.5) || (c.code === "NSG 430" && s.kind === "CLINICAL");
    for (const p of Object.values(packs)) for (const c of courses(p)) {
      for (const s of c.sessions) if (s.startTime && s.endTime && !stated(c, s)) expect(s.lengthHours, `${p.name} ${c.code} ${s.title}`).toBe(window(s));
      expect(c.description).toMatch(/Catalogue: \d lecture credits? .* As the program delivers it here: [\d.]+ class hours/);
      expect(c.sessions.every((s) => s.lengthHours > 0 && s.maxStudents > 0 && s.week >= 1)).toBe(true);
      expect(c.sessions.every((s) => /Source: the School of Nursing's answers in the schedule data request, returned 2026-12-02\.$/.test(s.notes ?? ""))).toBe(true);
    }
    // NSG 300: Thursday 08:00–10:50 for fifteen weeks; thirteen lab weeks of 1 h 50 in eight sections of 10 — 23.79 lab hours against the catalogue's 45.
    expect([hours(course(fall, "NSG 300"), "CLASS"), hours(course(fall, "NSG 300"), "LAB")]).toEqual([42.45, 23.79]);
    // NSG 302: seven 3-hour lab weeks, six 8-hour clinical days, one 3-hour alternative simulation.
    expect([hours(course(fall, "NSG 302"), "LAB"), hours(course(fall, "NSG 302"), "CLINICAL")]).toEqual([21, 51]);
    // The ABSN's NSG 302: labs of 8.5, 3.5, 4.5 and 4.5 hours in weeks 1–4, four clinical days, a six-hour simulation day.
    expect(course(absn, "NSG 302").sessions.filter((s) => s.kind === "LAB").map((s) => [s.week, s.lengthHours, s.endTime])).toEqual([[1, 8.5, "17:00"], [2, 3.5, "11:30"], [3, 4.5, "12:30"], [4, 4.5, "12:30"]]);
    expect(hours(course(absn, "NSG 302"), "CLINICAL")).toBe(38);
    // NSG 426: a bootcamp, thirteen 10-hour clinical days (fourteen for the ABSN), a 5-hour alternative simulation and a 2-hour final one.
    expect([hours(course(fall, "NSG 426"), "LAB"), hours(course(fall, "NSG 426"), "CLINICAL"), hours(course(absn, "NSG 426"), "CLINICAL")]).toEqual([4, 137, 147]);
    // The ABSN's NSG 432 is carried as written: Tuesday 09:00–10:20.
    expect(course(absn, "NSG 432").sessions.map((s) => [s.dayOfWeek, s.startTime, s.endTime, s.lengthHours])[0]).toEqual(["Tue", "09:00", "10:20", 1.33]);
  });
  it("classes, labs, simulations and clinicals sit on the program's days, times, weeks and sections", () => {
    const sections = (p: Pack, s: Session) => Math.ceil(p.maxCohort! / s.maxStudents);
    const of = (p: Pack, code: string, kind: string, test: (s: Session) => boolean = () => true) => course(p, code).sessions.filter((s) => s.kind === kind && test(s));
    const isSim = (s: Session) => s.clinicalMode === "Simulation";
    const pattern = (p: Pack, code: string) => { const s = of(p, code, "CLASS", (x) => !!x.dayOfWeek)[0]; return [s.dayOfWeek, s.startTime, s.endTime, sections(p, s)]; };
    // Every didactic course's day, window and sections — the BSN, then the ABSN.
    expect(Object.fromEntries(courses(fall).map((c) => [c.code, pattern(fall, c.code)]))).toEqual({
      "NSG 300": ["Thu", "08:00", "10:50", 1], "NSG 302": ["Mon", "12:00", "14:50", 1], "NSG 304": ["Wed", "14:00", "16:50", 4], "NSG 306": ["Fri", "09:00", "11:50", 1],
      "NSG 311": ["Fri", "09:00", "10:50", 1], "NSG 313": ["Wed", "13:00", "14:50", 1], "NSG 314": ["Mon", "09:00", "10:50", 1], "NSG 317": ["Wed", "08:00", "10:50", 4], "NSG 319": ["Mon", "12:00", "14:50", 1],
      "NSG 422": ["Mon", "13:00", "14:50", 1], "NSG 424": ["Thu", "09:00", "11:50", 1], "NSG 451/454": ["Fri", "09:00", "11:50", 2], "NSG 426": ["Mon", "09:00", "11:50", 1],
      "NSG 430": ["Mon", "13:00", "15:50", 1], "NSG 432": ["Fri", "08:00", "10:50", 1], "NSG 434": ["Mon", "10:00", "11:50", 1], "NSG 452/453": ["Fri", "09:00", "11:50", 2],
    });
    expect(Object.fromEntries(courses(absn).map((c) => [c.code, pattern(absn, c.code)]))).toEqual({
      "NSG 300": ["Mon", "09:00", "11:50", 1], "NSG 302": ["Tue", "09:00", "11:50", 1], "NSG 304": ["Thu", "09:00", "11:50", 1], "NSG 306": ["Tue", "13:00", "15:50", 1],
      "NSG 311": ["Fri", "12:00", "14:00", 1], "NSG 313": ["Tue", "14:00", "15:50", 1], "NSG 314": ["Mon", "12:00", "13:50", 1], "NSG 317": ["Wed", "14:00", "16:50", 1], "NSG 319": ["Mon", "08:00", "10:50", 1],
      "NSG 422": ["Mon", "10:00", "11:50", 1], "NSG 424": ["Thu", "13:00", "15:50", 1], "NSG 451/454": ["Fri", "09:00", "11:50", 2], "NSG 426": ["Mon", "13:00", "15:50", 1],
      "NSG 430": ["Tue", "13:00", "14:50", 1], "NSG 432": ["Tue", "09:00", "10:20", 1], "NSG 434": ["Mon", "10:00", "11:50", 1], "NSG 452/453": ["Fri", "09:00", "11:50", 2],
    });
    // Hybrid courses: the face-to-face meetings on the class day, the other weeks asynchronous with no day — NSG 304 five of fifteen, NSG 317 and the electives four; the ABSN's NSG 304 four of twelve.
    const hybrid = (p: Pack, code: string) => [of(p, code, "CLASS", (s) => s.deliveryMode === "In-person").length, of(p, code, "CLASS", (s) => s.deliveryMode === "Online (asynchronous)" && s.dayOfWeek === null && s.startTime === null && s.location === "Online").length];
    expect([hybrid(fall, "NSG 304"), hybrid(fall, "NSG 317"), hybrid(fall, "NSG 451/454"), hybrid(fall, "NSG 452/453"), hybrid(absn, "NSG 304"), hybrid(absn, "NSG 317")]).toEqual([[5, 10], [4, 11], [4, 11], [4, 11], [4, 8], [4, 11]]);
    expect(of(absn, "NSG 452/453", "CLASS")[0].sectionTimes).toBe("Fri@09:00-11:50,Tue@14:00-15:50"); // NSG 452 Friday, NSG 453 Tuesday
    for (const p of Object.values(packs)) for (const c of courses(p)) for (const s of c.sessions) {
      if (s.kind === "CLASS") expect(s.location).toBe(s.deliveryMode === "In-person" ? "McNeill Hall – Nursing classroom" : "Online");
      else if (s.kind === "LAB" || isSim(s)) { expect(s.location).toBe("McNeill Hall – Simulation Learning Center"); expect(s.rotationType).toBeNull(); }
      else { expect(s.location).toBe("Clinical site"); expect(KNOWN.has(s.rotationType ?? ""), `${c.code} ${s.rotationType}`).toBe(true); }
    }
    const rot = (code: string) => [...new Set(of(fall, code, "CLINICAL", (s) => !isSim(s)).map((s) => s.rotationType))];
    expect([rot("NSG 302"), rot("NSG 313"), rot("NSG 314"), rot("NSG 422"), rot("NSG 426"), rot("NSG 430"), rot("NSG 434")]).toEqual([["Med-Surg"], ["Obstetrics"], ["Pediatrics"], ["Behavioral Health"], ["Med-Surg"], ["Community Health"], ["Med-Surg or Critical Care"]]);

    // NSG 300: thirteen Thursday labs, eight sections of 10 (four 12:00–13:50, four 14:00–15:50), six lab assistants as 1.5 a section, three extra faculty on the final check-off.
    const l300 = of(fall, "NSG 300", "LAB");
    expect([l300.map((s) => s.week), sections(fall, l300[0]), l300[0].sectionTimes, l300[0].supportStaffNeeded, l300.map((s) => s.facultyNeeded).slice(-2)]).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 8, "12:00-13:50,14:00-15:50", 1.5, [1, 1.75]]);
    expect([of(absn, "NSG 300", "LAB").map((s) => s.week), sections(absn, of(absn, "NSG 300", "LAB")[0]), of(absn, "NSG 300", "LAB")[0].startTime]).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, "13:00"]);
    // NSG 302: lab weeks 1–7 in twelve sections (an extra faculty member in weeks 5–7), clinical weeks 8–13 in ten sections (six 06:30–14:30, four 13:30–21:30), the alternative simulation in twelve groups with three faculty.
    const l302 = of(fall, "NSG 302", "LAB"), k302 = of(fall, "NSG 302", "CLINICAL", (s) => !isSim(s)), s302 = of(fall, "NSG 302", "CLINICAL", isSim);
    expect([l302.map((s) => s.week), sections(fall, l302[0]), l302.map((s) => s.facultyNeeded)]).toEqual([[1, 2, 3, 4, 5, 6, 7], 12, [1, 1, 1, 1, 1.17, 1.17, 1.17]]);
    expect([k302.map((s) => s.week), sections(fall, k302[0]), k302[0].dayOfWeek, k302[0].lengthHours, k302[0].sectionTimes!.split(",").filter((t) => t === "06:30-14:30").length, k302[0].sectionTimes!.split(",").filter((t) => t === "13:30-21:30").length]).toEqual([[8, 9, 10, 11, 12, 13], 10, "Tue", 8, 6, 4]);
    expect(s302.map((s) => [s.week, s.lengthHours, sections(fall, s), s.facultyNeeded, s.supportStaffNeeded, s.sectionTimes])).toEqual([[8, 3, 12, 3, 3, "08:00-11:00,11:30-14:30"]]);
    expect([of(absn, "NSG 302", "CLINICAL", (s) => !isSim(s)).map((s) => s.week), sections(absn, of(absn, "NSG 302", "CLINICAL")[0])]).toEqual([[5, 6, 7, 8], 3]);
    // NSG 311 is lab only: skills in weeks 1–7 and simulation in weeks 9–14, twenty sections of 4 (the ABSN: two skills sections, six simulation sections).
    const l311 = of(fall, "NSG 311", "LAB");
    expect([of(fall, "NSG 311", "CLINICAL").length, l311.map((s) => s.week), sections(fall, l311[0]), l311.filter((s) => /Simulation/.test(s.title)).map((s) => s.supportStaffNeeded)]).toEqual([0, [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14], 20, [0.4, 0.4, 0.4, 0.4, 0.4, 0.4]]);
    expect(of(absn, "NSG 311", "LAB").map((s) => sections(absn, s))).toEqual([2, 2, 2, 2, 2, 2, 2, 6, 6, 6, 6, 6, 6]);
    // NSG 313: a bootcamp of eight groups (five faculty for four), five six-hour clinical days in eight sections across Tuesday and Thursday; its simulation is not carried (no length given).
    const k313 = of(fall, "NSG 313", "CLINICAL");
    expect([k313.length, k313[0].lengthHours, sections(fall, k313[0]), k313[0].sectionTimes, k313.some(isSim), of(fall, "NSG 313", "LAB").map((s) => [s.lengthHours, sections(fall, s), s.facultyNeeded])]).toEqual([5, 6, 8, "Tue@06:30-12:30,Tue@06:30-12:30,Tue@11:30-17:30,Tue@11:30-17:30,Thu@06:30-12:30,Thu@06:30-12:30,Thu@11:30-17:30,Thu@11:30-17:30", false, [[4, 8, 1.25]]]);
    expect(k313[0].notes).toMatch(/Not carried as a session: each group .* one simulation a semester/);
    expect(of(absn, "NSG 313", "CLINICAL")[0].sectionTimes).toBe("Tue@06:30-12:30,Thu@06:00-11:30,Thu@06:00-11:30");
    // NSG 314: eight groups across Tuesday and Thursday every week; simulation labs 08:30–12:30 with two faculty and up to 6 students.
    const k314 = of(fall, "NSG 314", "CLINICAL", (s) => !isSim(s)), s314 = of(fall, "NSG 314", "CLINICAL", isSim);
    expect([k314.length, sections(fall, k314[0]), k314[0].lengthHours, s314.map((s) => [s.dayOfWeek, s.startTime, s.endTime, s.maxStudents, s.facultyNeeded])]).toEqual([15, 8, 6, [[null, "08:30", "12:30", 6, 2]]]);
    expect(of(absn, "NSG 314", "CLINICAL", (s) => !isSim(s)).map((s) => [s.dayOfWeek, s.startTime, s.endTime, sections(absn, s)])[0]).toEqual(["Wed", "06:00", "11:30", 2]);
    // NSG 422: an O-Lab day and an alternative simulation day (Tuesday 08:00–15:00, once a section) and six six-hour clinical days.
    expect([of(fall, "NSG 422", "LAB").map((s) => [s.dayOfWeek, s.lengthHours, sections(fall, s)]), of(fall, "NSG 422", "CLINICAL", isSim).map((s) => [s.dayOfWeek, s.lengthHours, sections(fall, s)]), of(fall, "NSG 422", "CLINICAL", (s) => !isSim(s)).map((s) => s.lengthHours), sections(absn, of(absn, "NSG 422", "CLINICAL")[0])]).toEqual([[["Tue", 7, 8]], [["Tue", 7, 8]], [6, 6, 6, 6, 6, 6], 3]);
    // NSG 426: bootcamp in week 1, then Wednesday 06:30–16:30 for thirteen days in ten sections (fourteen days, three sections for the ABSN).
    const k426 = of(fall, "NSG 426", "CLINICAL", (s) => !isSim(s));
    expect([k426.map((s) => s.week), k426[0].dayOfWeek, k426[0].lengthHours, sections(fall, k426[0]), of(absn, "NSG 426", "CLINICAL", (s) => !isSim(s)).length, of(fall, "NSG 426", "CLINICAL", isSim).map((s) => [s.lengthHours, s.facultyNeeded, s.supportStaffNeeded, s.startTime])]).toEqual([[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], "Wed", 10, 10, 14, [[5, 2, 1, "09:00"], [2, 1, 1, null]]]);
    // NSG 430: eight community groups of 10 (Tuesday 3, Wednesday 3, Thursday 2), the catalogue's 45 clinical hours.
    const k430 = of(fall, "NSG 430", "CLINICAL");
    expect([sections(fall, k430[0]), hours(course(fall, "NSG 430"), "CLINICAL"), k430[0].sectionTimes!.split(",").slice(0, 8).map((t) => t.slice(0, 3)).sort().join(" "), sections(absn, of(absn, "NSG 430", "CLINICAL")[0])]).toEqual([8, 45, "Thu Thu Tue Tue Tue Wed Wed Wed", 3]);
    // The capstone: 120 precepted hours, one preceptor a student, no faculty present — the faculty share is Appendix A's 10 % a section as 45 lecture-equivalent hours.
    const cap = of(fall, "NSG 434", "CLINICAL");
    expect([cap.length, hours(course(fall, "NSG 434"), "CLINICAL"), cap.every((s) => s.maxStudents === 1 && s.clinicalMode === "Preceptor-led" && s.preceptorsNeeded === 1 && s.dayOfWeek === null), cap[0].facultyNeeded, of(absn, "NSG 434", "CLINICAL")[0].facultyNeeded]).toEqual([10, 120, true, 0.0375, 0.0469]);
    expect(Math.round(cap[0].facultyNeeded * 10 * 120)).toBe(45);
  });
  it("each session carries Appendix A's percent of effort as work hours a contact hour", () => {
    // Didactic courses at the prelicensure enrollment: percent × 12 hours ÷ the section's class hours.
    const pct = { "NSG 300": 20, "NSG 302": 20, "NSG 304": 15, "NSG 306": 20, "NSG 311": 15, "NSG 313": 15, "NSG 314": 15, "NSG 317": 15, "NSG 319": 20, "NSG 422": 20, "NSG 424": 20, "NSG 451/454": 10, "NSG 426": 20, "NSG 430": 15, "NSG 432": 20, "NSG 434": 15, "NSG 452/453": 10 } as Record<string, number>;
    for (const c of courses(fall)) for (const s of c.sessions.filter((x) => x.kind === "CLASS")) {
      expect(s.facultyContactPolicy, c.code).toBe(Math.round(((pct[c.code] * 12) / hours(c, "CLASS")) * 100) / 100);
      expect(s.notes).toContain(`the didactic course is ${pct[c.code]} % of a faculty member's year`);
    }
    // The ABSN's didactic courses are all 10 % at 24 students (12 in an elective).
    for (const c of courses(absn)) for (const s of c.sessions.filter((x) => x.kind === "CLASS")) expect(s.facultyContactPolicy, c.code).toBe(Math.round((120 / hours(c, "CLASS")) * 100) / 100);
    // One NSGL section: 5 % a lab or clinical credit (the capstone's three credits 10 %), over the hours its faculty member teaches.
    const practice = { "NSG 300": 5, "NSG 302": 10, "NSG 311": 5, "NSG 313": 5, "NSG 314": 10, "NSG 422": 5, "NSG 426": 15, "NSG 430": 5 } as Record<string, number>;
    for (const [code, p] of Object.entries(practice)) for (const s of course(fall, code).sessions.filter((x) => x.kind !== "CLASS")) {
      expect(s.facultyContactPolicy, code).toBe(Math.round(((p * 12) / (hours(course(fall, code), "LAB") + hours(course(fall, code), "CLINICAL"))) * 100) / 100);
    }
    expect(course(fall, "NSG 302").sessions.find((s) => s.kind === "CLINICAL")!.facultyContactPolicy).toBe(1.67); // 10 % = 120 hours over 72
    expect(course(fall, "NSG 434").sessions.filter((s) => s.kind === "CLINICAL").every((s) => s.facultyContactPolicy === null)).toBe(true); // no faculty contact hours on a precepted shift
  });
  it("has the registrar's 2026–27 calendar and the Wilmington-area sites within 45 minutes, all prospects", () => {
    expect(CALENDAR_FILES["University of North Carolina Wilmington"]).toBe("uncw.txt");
    const { events, warnings } = parseAcademicCalendar(readFileSync(new URL("../prisma/seed-data/calendars/uncw.txt", import.meta.url), "utf8"));
    expect(warnings).toEqual([]);
    expect(events.filter((e) => e.kind !== "other").map((e) => [e.kind, e.iso, e.endIso ?? null])).toEqual([
      ["term_start", "2026-08-19", null], ["holiday", "2026-09-07", null], ["holiday", "2026-10-08", "2026-10-10"], ["holiday", "2026-11-25", null], ["holiday", "2026-11-26", "2026-11-28"], ["term_end", "2026-12-02", null], ["holiday", "2026-12-03", null],
      ["term_start", "2027-01-11", null], ["holiday", "2027-01-18", null], ["holiday", "2027-03-01", "2027-03-07"], ["holiday", "2027-03-25", null], ["holiday", "2027-03-26", "2027-03-27"], ["term_end", "2027-04-28", null], ["holiday", "2027-04-29", null], // reading days code as no-class days
      ["term_start", "2027-05-17", null], ["holiday", "2027-05-31", null], ["session_start", "2027-06-22", null], ["term_end", "2027-07-21", null],
    ]);
    const a = anchorsFromEvents(events, { springStart: "01-11", summerStart: "05-17", fallStart: "08-17" });
    expect([a.summerStart, a.fallStart]).toEqual(["05-15", "08-19"]); // summer: Monday on or after May 15 = May 17; fall opens on Wednesday Aug 19, so no Monday rule fits and the coded date carries it
    const sites = PARTNER_SITES.filter((s) => s.institution === "University of North Carolina Wilmington");
    expect(sites.length).toBeGreaterThanOrEqual(24);
    expect(sites.every((s) => s.agreement === "prospect")).toBe(true);
    expect(sites.filter((s) => s.kind === "hospital").map((s) => s.city).sort()).toEqual(["Bolivia", "Burgaw", "Southport", "Wilmington", "Wilmington"]);
    expect(sites.find((s) => s.id === "UNCW-H01")!.kits!.map((k) => k.code)).toEqual(["BEDS", "ICU", "OB", "PEDS", "BH"]);
    expect([...new Set(sites.map((s) => s.county))].sort()).toEqual(["Brunswick", "New Hanover", "Pender"]);
  });
});
