// Build UNC Wilmington's three prelicensure BSN template packs — the four-semester prelicensure BSN with its fall and
// spring entries and the Accelerated BSN (summer entry, four semesters) — into prisma/templates/uncw-*.json.
//
// Sources, in the order they override one another:
//  1. The School of Nursing's own answers in the owner's schedule data request (returned 2026-12-02, given to the
//     workspace 2026-12-04): for every NSG course and for both the fall/spring-entry BSN and the ABSN, the class day
//     and clock times, the lab, simulation and clinical days and times, the weeks they run, the number of sections and
//     students per section, the faculty per section, and the lab and simulation assistants. Every session below is
//     transcribed from it; where the answer leaves something out, the session says so and says what was read into it.
//  2. The School of Nursing Workload Policy for Full-Time Faculty (the April 2026 revision of the 3/1/2024 policy, in
//     Faculty Council review): percentage effort, the standard teaching shares by track, and Appendix A's percent of
//     effort for every prelicensure and ABSN course. scripts/efforthours.mjs turns the percentages into contact hours.
//  3. The published plan of study and catalogue (read 2026-10-28): the four-semester sequence, each course's
//     lecture / lab / clinical credit split, and the hour convention (45 clock hours a lab or clinical credit).
//  4. What the program told the owner on 2026-10-28 (Patricia Suplee, Melissa Scott): cohorts of 70 now and 80 from
//     Fall 2027 (modeled at 80), the ABSN at 24, the three cohorts sharing no courses.
// Clock hours: a session's length is its stated window (08:00–10:50 is 2.83 hours), as the data request's own worked
// example counts it. Nothing is scaled to the credit-hour convention: where the delivered hours differ from the
// catalogue's, the course description says by how much.
//
//   node scripts/build-uncw-packs.mjs
import { writeFileSync } from "node:fs";
import { creditPerContactHour, facultyShareOfPrecepted, teachingContactHours } from "./efforthours.mjs";

const SOURCE = "UNC Wilmington School of Nursing: the program's answers in the schedule data request (returned 2026-12-02: every NSG course's days, clock times, weeks, sections, students per section, faculty and assistants, for the fall/spring-entry BSN and the ABSN); the School of Nursing Workload Policy for Full-Time Faculty (April 2026 revision in Faculty Council review, Appendix A percent effort per course); the prelicensure BSN and ABSN plans of study and catalogue credit splits (read 2026-10-28); what Patricia Suplee and Melissa Scott told the owner on 2026-10-28 (class sizes 70 now and 80 from Fall 2027, ABSN 24) — compiled 2026-12-04";
const ANSWER = "Source: the School of Nursing's answers in the schedule data request, returned 2026-12-02.";
// The policy's clinical track (all ranks) carries 80 % teaching, the rank on nearly every prelicensure course in the
// answers; a 3-credit lecture a semester is 10 % of the year, so 80 % is 12 lecture-equivalent hours a week.
const ASSUMPTIONS = { facContactHours: teachingContactHours(80), facWorkWeekHours: 40, facTermWeeks: 15, preContactHours: 40, preWorkWeekHours: 40, preTermWeeks: 15 };
const ROOM = "McNeill Hall – Nursing classroom", SLC = "McNeill Hall – Simulation Learning Center", SITE = "Clinical site", ONLINE = "Online";
const r2 = (x) => Math.round(x * 100) / 100;
const mins = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const span = (a, b) => r2((mins(b) - mins(a)) / 60);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** n occurrences spread evenly over weeks 1..W (the earlier pack's convention where the weeks are not stated). */
const spread = (n, W) => range(0, n - 1).map((i) => Math.floor(((i + 0.5) * W) / n) + 1);
/** n face-to-face meetings from the first week to the last. */
const meets = (n, W) => range(0, n - 1).map((i) => Math.round(1 + (i * (W - 1)) / (n - 1)));
const rep = (s, n) => Array(n).fill(s);
const PLACED = "which weeks is not stated; the weeks here are placement only";

// ---- The catalogue: [lecture, lab, clinical] credits; Appendix A's percent effort for the didactic course at the
// ---- prelicensure enrollment (the ABSN's didactic courses are all 10 % at 24) and for one NSGL section of 10. --------
const CATALOG = {
  "NSG 300": { title: "Health Assessment and Core Nursing Concepts", split: [3, 1, 0], credits: 4, requisites: "Admission to the nursing major", effort: [20, 5], about: "Health assessment across the lifespan and the core concepts of nursing practice; skills in the Simulation Learning Center." },
  "NSG 302": { title: "Foundational Nursing Care of Adults", split: [3, 0, 2], credits: 5, requisites: "Co-requisite NSG 300", effort: [20, 10], about: "Foundational care of adults: the nursing process, fundamental skills, medication administration. The first weeks are in the lab, then clinical days in acute care or long-term care, with an alternative simulation." },
  "NSG 304": { title: "Introduction to Professional Nursing", split: [3, 0, 0], credits: 3, requisites: "", effort: [15, null], effortAt: 30, about: "The profession: history, ethics, roles, communication and writing in the discipline. Writing-intensive and hybrid." },
  "NSG 306": { title: "Pathopharmacology I", split: [3, 0, 0], credits: 3, requisites: "", effort: [20, null], about: "Pathophysiology and pharmacology across body systems, first course." },
  "NSG 311": { title: "Focused Care for Adults Across the Lifespan", split: [2, 1, 0], credits: 3, requisites: "NSG 300, 302", effort: [15, 5], about: "Focused assessment and care of adults; acute-care skills lab and simulation scenarios in the Simulation Learning Center." },
  "NSG 313": { title: "Nursing Care of Women's Health Across the Lifespan", split: [2, 0, 1], credits: 3, requisites: "NSG 300, 302", effort: [15, 5], about: "Women's health, pregnancy, birth and the newborn; class and clinical focus on maternal health." },
  "NSG 314": { title: "Nursing Care of Children", split: [2, 0, 2], credits: 4, requisites: "NSG 300, 302", effort: [15, 10], about: "Care of children and families; clinical in pediatric acute care, the PICU and the NICU." },
  "NSG 317": { title: "Introduction to Evidence-based Practice and Research", split: [3, 0, 0], credits: 3, requisites: "", effort: [15, null], effortAt: 30, about: "Evidence-based practice and nursing research. Writing-intensive and hybrid." },
  "NSG 319": { title: "Pathopharmacology II", split: [3, 0, 0], credits: 3, requisites: "NSG 306", effort: [20, null], about: "Pathophysiology and pharmacology across body systems, second course." },
  "NSG 422": { title: "Mental Health Nursing Across the Lifespan", split: [2, 0, 1], credits: 3, requisites: "NSG 311, 314, 319", effort: [20, 5], about: "Mental health and psychiatric nursing across the lifespan." },
  "NSG 424": { title: "Nursing Leadership and Management", split: [3, 0, 0], credits: 3, requisites: "", effort: [20, null], about: "Leadership, management and the healthcare system." },
  "NSG 426": { title: "Acute and Complex Nursing Care of Adults", split: [3, 0, 3], credits: 6, requisites: "NSG 311, 313, 317, 319 (C or better)", effort: [20, 15], about: "Acute and complex adult care; clinical in the acute-care setting." },
  "NSG 451/454": { title: "Nursing elective: Pediatric Nursing Care: Beyond the Basics (NSG 451) or Genomics and Ethical Considerations (NSG 454)", split: [3, 0, 0], credits: 3, requisites: "", effort: [10, null], effortAt: 40, elective: ["NSG 451", "NSG 454"], about: "The third-semester nursing elective: each student takes NSG 451 or NSG 454, three credits; one section of each. Hybrid." },
  "NSG 430": { title: "Population and Public Health Nursing", split: [2, 0, 1], credits: 3, requisites: "NSG 422, 426", effort: [15, 5], about: "Population and public health: a community-based course in which students enter community spaces to assess learning needs and create projects." },
  "NSG 432": { title: "Advocacy and Policy in Nursing", split: [3, 0, 0], credits: 3, requisites: "", effort: [20, null], about: "Health policy and advocacy." },
  "NSG 434": { title: "Capstone: Prioritization and Application of Nursing Care", split: [2, 0, 3], credits: 5, requisites: "NSG 422, 426", effort: [15, 10], about: "The capstone: a 120-hour preceptorship at the hospital, one preceptor per student; faculty are not present but are responsible for the students and the evaluation." },
  "NSG 452/453": { title: "Nursing elective: Mental Health Care: Beyond the Basics (NSG 452) or Clinical Reasoning for Critical Patients (NSG 453)", split: [3, 0, 0], credits: 3, requisites: "", effort: [10, null], effortAt: 40, elective: ["NSG 452", "NSG 453"], about: "The fourth-semester nursing elective: each student takes NSG 452 or NSG 453, three credits; one section of each. Hybrid." },
};
const SEMESTERS = [["NSG 300", "NSG 302", "NSG 304", "NSG 306"], ["NSG 311", "NSG 313", "NSG 314", "NSG 317", "NSG 319"], ["NSG 422", "NSG 424", "NSG 451/454", "NSG 426"], ["NSG 430", "NSG 432", "NSG 434", "NSG 452/453"]];

// ---- Row builders. k is "B" (fall- or spring-entry BSN, 80 students) or "A" (the ABSN, 24); W the term's weeks. ------
const cls = (weeks, day, start, end, max, notes, extra = {}) => weeks.map((week) => ({ kind: "CLASS", week, day, start, end, len: span(start, end), max, loc: ROOM, notes, ...extra }));
/** A hybrid class: n face-to-face meetings (placement only) and the other weeks asynchronous, each the class period's length. */
function hybrid(W, n, day, start, end, max, notes, extra = {}) {
  const f2f = new Set(meets(n, W));
  return range(1, W).map((week) => f2f.has(week)
    ? { kind: "CLASS", week, day, start, end, len: span(start, end), max, loc: ROOM, title: "Class, face to face", notes: `${notes} This is one of the ${n} face-to-face meetings; which weeks they fall in is the faculty's choice, so the week is placement only.`, ...extra }
    : { kind: "CLASS", week, day: null, start: null, end: null, len: span(start, end), max, loc: ONLINE, mode: "Online (asynchronous)", title: "Class, asynchronous", notes: `${notes} This week is asynchronous; it carries the class period's length with no day or time.`, ...extra, times: null });
}
const lab = (weeks, day, start, end, max, notes, extra = {}) => weeks.map((week) => ({ kind: "LAB", week, day, start, end, len: span(start, end), max, loc: SLC, notes, ...extra }));
const clin = (weeks, day, start, end, max, rotation, notes, extra = {}) => weeks.map((week) => ({ kind: "CLINICAL", week, day, start, end, len: start && end ? span(start, end) : 0, max, loc: SITE, rotation, cmode: "Instructor-led", notes, ...extra }));
const sim = (week, day, start, end, max, notes, extra = {}) => [{ kind: "CLINICAL", week, day, start, end, len: start && end ? span(start, end) : 0, max, loc: SLC, cmode: "Simulation", title: "Simulation", notes, ...extra }];

const COURSES = {
  "NSG 300": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Thu", "08:00", "10:50", 80, "Thursday 08:00–10:50, one section of 80 in one room, face to face, one faculty member; health-assessment scenarios on the adult population."),
    ...lab(range(1, 13), "Thu", "12:00", "13:50", 10, "Thirteen weeks in the lab on Thursdays (which thirteen of the fifteen is not stated; carried in weeks 1–13, placement only): eight sections of 10 with one faculty member each, four 12:00–13:50 and four 14:00–15:50, in two Simulation Learning Center rooms; full-time faculty of different ranks and part-time faculty. Six lab assistants help with the lab content, carried as 1.5 a section — six people across the eight sections in two blocks (a reading: the answer does not say whether all six stay for both blocks).", { times: "12:00-13:50,14:00-15:50", support: 1.5 })
      .map((s) => s.week === 13 ? { ...s, fac: 1.75, title: "Lab, final check-off", notes: `${s.notes} Final check-off day (read as the last lab): three extra faculty of mixed rank, carried as 0.75 more a section — three people across both blocks (a reading).` } : s),
  ] : [
    ...cls(range(1, W), "Mon", "09:00", "11:50", 24, "Monday 09:00–11:50 in the ABSN's 12-week summer term, one room, face to face, one faculty member; health-assessment scenarios on the adult population."),
    ...lab(range(1, 10), "Mon", "13:00", "15:50", 8, "Ten weeks in the lab on Mondays (which ten of the twelve is not stated; carried in weeks 1–10, placement only): three sections of 8 with one faculty member each, 13:00–15:50, in one Simulation Learning Center room; full-time faculty of different ranks and part-time faculty. One lab assistant, carried as 0.33 a section (one person across the three sections).", { support: 0.33 }),
  ],
  "NSG 302": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Mon", "12:00", "14:50", 80, "Monday 12:00–14:50, one room, face to face, one faculty member."),
    ...lab(range(1, 7), "Tue", "09:00", "12:00", 7, "Weeks 1–7 are in the lab on Tuesdays before clinical begins: twelve sections with one faculty member each, six 09:00–12:00 and six 13:00–16:00. The answer gives the sections as 8 students each (96 places for 80 students); the cap here is 7 because that is what yields the stated twelve sections at 80 (a reading). Two Simulation Learning Center rooms in weeks 1–4 and three in weeks 5–7. Two lab assistants in weeks 1–7, carried as 0.33 a section (two people across the twelve sections in two blocks).", { times: "09:00-12:00,13:00-16:00", support: 0.33 })
      .map((s) => s.week >= 5 ? { ...s, fac: 1.17, notes: `${s.notes} In weeks 5, 6 and 7 an additional faculty member teaches skills to the morning and afternoon sections, carried as 0.17 more a section (one person across the twelve sections in two blocks).` } : s),
    ...clin(range(8, 13), "Tue", "06:30", "14:30", 8, "Med-Surg", "Six clinical days, Tuesdays in weeks 8–13, eight-hour days in acute care or long-term care: ten sections with one faculty member each, six 06:30–14:30 and four 13:30–21:30. The answer gives 6–7 students in the morning sections and 6 in the evening ones — about 63 to 66 at the sites plus the 7 in simulation that week, which is today's class of 70; at the planned 80 the same ten sections hold 8, the cap here (a reading). The setting is carried as Med-Surg: how the ten sections divide between acute care and long-term care is not stated. Each student misses one of the six days for the alternative simulation; the section and its faculty member still run.", { times: [...rep("06:30-14:30", 6), ...rep("13:30-21:30", 4)].join(",") }),
    ...sim(8, "Tue", "08:00", "11:00", 7, "Alternative simulation: six days (the clinical Tuesdays, weeks 8–13), two three-hour simulations a day — twelve groups of 6–7 students, each student once, taken out of the clinical site for that week. Three faculty run each simulation, with two lab assistants and a standardized patient (carried as 3 support staff). The first session is written 0800–1300 and the second 1130–1430; each simulation is stated as three hours, so the first is read as 08:00–11:00. Carried once, in week 8, for placement: the twelve groups run across weeks 8–13.", { times: "08:00-11:00,11:30-14:30", fac: 3, support: 3, title: "Alternative simulation" }),
  ] : [
    ...cls(range(1, W), "Tue", "09:00", "11:50", 24, "Tuesday 09:00–11:50 in the ABSN's 12-week summer term, one section in one room, face to face, one faculty member."),
    ...[[1, "17:00", 8.5], [2, "11:30", 3.5], [3, "12:30", 4.5], [4, "12:30", 4.5]].flatMap(([week, end, len]) => lab([week], "Wed", "08:00", end, 8, `Weeks 1–4 are in the lab on Wednesdays: three sections of 8 with one faculty member each. The answer states each week's hours — week 1 8.5 hours (08:00–17:00), week 2 3.5 (08:00–11:30), weeks 3 and 4 4.5 each (08:00–12:30); this is week ${week}. One Simulation Learning Center room and one lab assistant, carried as 0.33 a section (one person across the three sections).`, { len, support: 0.33 })),
    ...clin(range(5, 8), "Wed", "06:30", "14:30", 8, "Med-Surg", "Clinical on Wednesdays in weeks 5–8, 06:30–14:30, in acute care or long-term care: three sections of 8 with one faculty member each. The setting is carried as Med-Surg: how the sections divide between acute care and long-term care is not stated."),
    ...sim(9, "Wed", "08:00", "14:00", 8, "Alternative simulation: one day, 08:00–14:00, in one Simulation Learning Center room with one lab assistant. The answer does not give the week, the day of the week, the group size or the faculty: carried on the course's lab and clinical day (Wednesday) in the week after the four clinical weeks, with the three clinical sections of 8 and their faculty member each (all readings; placement only).", { support: 0.33, title: "Alternative simulation" }),
  ],
  "NSG 304": (k, W) => k === "B"
    ? hybrid(W, 5, "Wed", "14:00", "16:50", 20, "Wednesday 14:00–16:50: four sections of 20, one full-time faculty member (mixed rank) a section. Writing-intensive and hybrid — the course meets face to face 5 times and the other 10 weeks are asynchronous.")
    : hybrid(W, 4, "Thu", "09:00", "11:50", 24, "Thursday 09:00–11:50 in the ABSN's 12-week summer term, one room, one faculty member. Writing-intensive and hybrid — the course meets face to face 4 times and is asynchronous the other 8."),
  "NSG 306": (k, W) => k === "B"
    ? cls(range(1, W), "Fri", "09:00", "11:50", 80, "Friday 09:00–11:50, one section of 80 in one room, one faculty member (a full-time Clinical Assistant Professor).")
    : cls(range(1, W), "Tue", "13:00", "15:50", 24, "Tuesday 13:00–15:50 in the ABSN's 12-week summer term, one room, face to face, one faculty member (a full-time Clinical Assistant Professor)."),
  "NSG 311": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Fri", "09:00", "10:50", 80, "Friday 09:00–10:50, one section in one room, one faculty member."),
    ...lab(range(1, 7), "Fri", "12:00", "13:50", 4, "Skills lab, weeks 1–7: twenty sections of 4 students with one faculty member each, ten 12:00–13:50 and ten 14:00–15:50; acute-care lab scenarios; full-time faculty of different ranks and part-time faculty. The answer says fourteen weeks between lab and simulation; the weeks it lists (1–7 and 9–14) come to thirteen and week 8 is not assigned. The day is read from the class line (Friday).", { times: "12:00-13:50,14:00-15:50", title: "Skills lab" }),
    ...lab(range(9, 14), "Fri", "12:00", "13:50", 4, "Simulation, weeks 9–14, in the lab course: twenty sections of 4 students with one faculty member each, ten 12:00–13:50 and ten 14:00–15:50; acute-care simulation scenarios. Four simulation assistants, carried as 0.4 a section (four people across the twenty sections in two blocks). The day is read from the class line (Friday).", { times: "12:00-13:50,14:00-15:50", support: 0.4, title: "Simulation" }),
  ] : [
    ...cls(range(1, W), "Fri", "12:00", "14:00", 24, "Friday 12:00–14:00 (written \"12-2 pm\"), fall only for the ABSN; one section in one room, one faculty member."),
    ...lab(range(1, 7), "Fri", "09:00", "10:50", 12, "Skills lab, Fridays 09:00–10:50, weeks 1–7: two rooms with a faculty member in each — carried as two sections of 12. The answer gives \"Lab assistants: 4\" on the skills line and \"# Lab Assistant: 1\" under the class line; the skills line's four are carried (2 a section). It says fourteen weeks for lab and simulation; the weeks it lists (1–7 and 9–14) come to thirteen.", { support: 2, title: "Skills lab" }),
    ...lab(range(9, 14), "Fri", "09:00", "10:50", 4, "Simulation, Fridays 09:00–10:50, weeks 9–14, in the lab course: six sections of 4 students with one faculty member each, in four rooms; mixed rank, full-time and part-time. Two simulation assistants, carried as 0.33 a section (two people across the six sections).", { support: 0.33, title: "Simulation" }),
  ],
  "NSG 313": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Wed", "13:00", "14:50", 80, "Wednesday 13:00–14:50, one section in one room, one faculty member; class and clinical focus on maternal health."),
    ...lab([1], "Tue", "09:00", "13:00", 10, "Bootcamp: Tuesday 09:00–13:00 with 5 faculty and four groups of 10, and the same on Thursday — eight groups of 10 in all, each student once; one room with three stations to rotate through, then one room for skills. Five faculty for four groups is carried as 1.25 a group. The week is not stated; carried in week 1 as the start of the clinical experience (placement only).", { times: [...rep("Tue@09:00-13:00", 4), ...rep("Thu@09:00-13:00", 4)].join(","), fac: 1.25, title: "Bootcamp" }),
    ...clin(spread(5, W), "Tue", "06:30", "12:30", 10, "Obstetrics", `Students attend only 5 clinical days a semester: eight sections of 10 with one faculty member each — on Tuesday two sections 06:30–12:30 and two 11:30–17:30, and the same on Thursday. The answer does not say ${PLACED} (spread evenly). Not carried as a session: each group (the answer says 10 groups) takes part in one simulation a semester needing two rooms, 2 faculty and 4 students — its length, day and week are not stated.`, { times: [...rep("Tue@06:30-12:30", 2), ...rep("Tue@11:30-17:30", 2), ...rep("Thu@06:30-12:30", 2), ...rep("Thu@11:30-17:30", 2)].join(",") }),
  ] : [
    ...cls(range(1, W), "Tue", "14:00", "15:50", 24, "Tuesday 14:00–15:50, fall only for the ABSN; one section of 24 in one classroom, one faculty member (mixed rank); class and clinical focus on maternal health."),
    ...lab([1], "Tue", "09:00", "13:00", 8, "Bootcamp: Tuesday 09:00–13:00 with 3 faculty and three groups of 8; one room with three stations to rotate through, then one room for skills. The answer repeats the line for Thursday (3 faculty, groups of 8, no count); with 24 students in three groups of 8 the Tuesday line is carried and the Thursday line is left as written. The week is not stated; carried in week 1 as the start of the clinical experience (placement only).", { title: "Bootcamp" }),
    ...clin(spread(5, W), "Tue", "06:30", "12:30", 8, "Obstetrics", `Students attend only 5 clinical days a semester: three sections of 8 with one faculty member each — one on Tuesday 06:30–12:30 and two on Thursday 06:00–11:30 (5.5 hours; the length carried is the Tuesday section's 6). The answer does not say ${PLACED} (spread evenly). Not carried as a session: each of the three groups takes part in one simulation a semester needing one room, 3 faculty and 8 students — its length, day and week are not stated.`, { times: "Tue@06:30-12:30,Thu@06:00-11:30,Thu@06:00-11:30" }),
  ],
  "NSG 314": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Mon", "09:00", "10:50", 80, "Monday 09:00–10:50, one section of 80 in one room, one full-time clinical-track faculty member; class and clinical focus on the pediatric population."),
    ...clin(range(1, W), "Tue", "06:30", "12:30", 10, "Pediatrics", "Pediatric acute care, PICU and NICU: eight clinical groups with one faculty member each, four on Tuesday and four on Thursday, 06:30–12:30 and 11:30–17:30; every group does half the semester in the morning and half in the afternoon. The answer gives no group size and no count of clinical days: the cap of 10 is 80 students in the eight groups, the morning and afternoon groups are carried as two and two a day, and the day is carried every week — fifteen six-hour days are the 90 hours of the course's two clinical credits (readings). Caveat from the program: every week students rotate out of clinical, to the simulation lab and to observation-only experiences at agencies across the county that vary, with no clinical faculty travelling; those rotations are not counted in the answer, so the hours here are not reduced for them.", { times: [...rep("Tue@06:30-12:30,Tue@11:30-17:30", 2), ...rep("Thu@06:30-12:30,Thu@11:30-17:30", 2)].join(",") }),
    ...sim(1, null, "08:30", "12:30", 6, "Simulation labs all run 08:30–12:30 in two rooms, two faculty in each room with up to 6 students, and no simulation or lab assistants; mixed rank. The answer does not say which day or how many times a student attends: carried as one four-hour simulation a student (the least the answer implies) with no day, in week 1 for placement only.", { fac: 2 }),
  ] : [
    ...cls(range(1, W), "Mon", "12:00", "13:50", 24, "Monday 12:00–13:50, fall only for the ABSN; one section, one full-time clinical-track faculty member."),
    ...clin(range(1, W), "Wed", "06:00", "11:30", 12, "Pediatrics", "Pediatric acute care, PICU and NICU on Wednesdays 06:00–11:30: two sections of 12 with one faculty member each. The answer gives no count of clinical days: the day is carried every week (a reading) — fifteen 5.5-hour days are 82.5 hours against the 90 of the course's two clinical credits. Caveat from the program: every week students rotate out of clinical, to the simulation lab and to observation-only experiences at agencies across the county that vary, with no clinical faculty travelling; those rotations are not counted in the answer, so the hours here are not reduced for them."),
    ...sim(1, "Wed", "08:30", "12:30", 6, "Simulation on Wednesdays 08:30–12:30: two rooms, two sections, 2 faculty, 6 students a section, and no simulation or lab assistants. The answer does not say how many times a student attends or in which weeks: carried as one four-hour simulation a student (the least the answer implies), in week 1 for placement only."),
  ],
  "NSG 317": (k, W) => k === "B"
    ? hybrid(W, 4, "Wed", "08:00", "10:50", 20, "Wednesday 08:00–10:50: four sections of 20 in four rooms, one faculty member a section (mixed rank). Writing-intensive and hybrid — the course meets face to face 4 times during the semester.")
    : hybrid(W, 4, "Wed", "14:00", "16:50", 24, "Wednesday 14:00–16:50, fall only for the ABSN; one section in one room, one faculty member (mixed rank). Writing-intensive and hybrid — the course meets face to face 4 times a semester."),
  "NSG 319": (k, W) => k === "B"
    ? cls(range(1, W), "Mon", "12:00", "14:50", 80, "Monday 12:00–14:50, one section in one room, one full-time clinical-track faculty member.")
    : cls(range(1, W), "Mon", "08:00", "10:50", 24, "Monday 08:00–10:50, fall only for the ABSN; one section in one room, one full-time clinical-track faculty member."),
  "NSG 422": (k, W) => { const max = k === "B" ? 10 : 8, n = k === "B" ? "eight sections of 10" : "three sections of 8"; return [
    ...(k === "B"
      ? cls(range(1, W), "Mon", "13:00", "14:50", 80, "Monday 13:00–14:50, one section in one room, one full-time tenure-track faculty member.")
      : cls(range(1, W), "Mon", "10:00", "11:50", 24, "Monday 10:00–11:50, spring only for the ABSN; one section of 24 in one room, one full-time tenure-track faculty member.")),
    ...lab([1], "Tue", "08:00", "15:00", max, `O-Lab: Tuesday 08:00–15:00 in two rooms; the students of each clinical section rotate through with one faculty member a section (${n}), no simulation or lab assistants; mixed rank. The answer does not say how many times a section attends or in which week: carried once a section (a reading), in week 1 for placement only.`, { title: "O-Lab" }),
    ...clin(spread(6, W), "Tue", "07:00", "13:00", max, "Behavioral Health", `Six clinical days in all, Tuesdays, either 07:00–13:00 or 13:00–19:00: ${n} with one faculty member each; mixed rank. The answer does not say how the sections divide between the morning and the afternoon (carried alternately) or ${PLACED} (spread evenly).`, { times: "07:00-13:00,13:00-19:00" }),
    ...sim(8, "Tue", "08:00", "15:00", max, `One alternative simulation during the semester for each section, Tuesday 08:00–15:00 in two rooms: one faculty member a section (${n}), no simulation or lab assistants; mixed rank. The week is not stated; carried in week 8 for placement only.`, { title: "Alternative simulation" }),
  ]; },
  "NSG 424": (k, W) => k === "B"
    ? cls(range(1, W), "Thu", "09:00", "11:50", 80, "Thursday 09:00–11:50, one section of 80 in one room, one full-time clinical-track faculty member.")
    : cls(range(1, W), "Thu", "13:00", "15:50", 24, "Thursday 13:00–15:50, spring only for the ABSN; one section of 24 in one room, one full-time clinical-track faculty member."),
  "NSG 426": (k, W) => { const B = k === "B", days = B ? 13 : 14; return [
    ...(B
      ? cls(range(1, W), "Mon", "09:00", "11:50", 80, "Monday 09:00–11:50, one section of 80 in one room, one full-time clinical-track faculty member.")
      : cls(range(1, W), "Mon", "13:00", "15:50", 24, "Monday 13:00–15:50, spring only for the ABSN; one section of 24 in one room, one full-time clinical-track faculty member.")),
    ...lab([1], "Wed", "08:00", "12:00", 8, `Bootcamp on the first Wednesday of the clinical rotation: ${B ? "40 students rotate through 08:00–12:00 and 40 through 13:00–17:00 — ten sections of 8" : "12 students rotate through 08:00–12:00 and 12 through 13:00–17:00 — three sections of 8"} with one faculty member each, in three rooms, no simulation or lab assistants; mixed rank. Carried in week 1, with the ${days} clinical days in the weeks after it (placement: the answer does not name the weeks).`, { times: "08:00-12:00,13:00-17:00", title: "Bootcamp" }),
    ...clin(range(2, days + 1), "Wed", "06:30", "16:30", 8, "Med-Surg", `Clinical on Wednesdays 06:30–16:30 in the acute-care setting, ${days} days in all for the semester: ${B ? "ten" : "three"} sections of 8 with one faculty member each; mixed rank. Carried in weeks 2–${days + 1} after the bootcamp (placement: the answer does not name the weeks). Students leave the site once for the alternative simulation and once for the final simulation; the section and its faculty member still run.`),
    ...sim(2, "Wed", "09:00", "14:00", B ? 8 : 4, `One alternative simulation a semester: ${B ? "7–8" : "3–4"} students at a time are rotated out of the clinical setting on a Wednesday, 09:00–14:00, in two rooms with one faculty member in each simulation room (2) and one simulation technician. Each student once; carried in week 2 for placement only — the groups run across the clinical weeks.`, { fac: 2, support: 1, title: "Alternative simulation" }),
    ...sim(days + 1, "Wed", null, null, 8, `One final simulation a semester: each clinical group is rotated out of the clinical setting on a Wednesday for a two-hour simulation; the hours vary, so no clock time is carried. ${B ? "Four rooms" : "Two rooms"}, one faculty member a clinical section, 8 students a section, one simulation or lab assistant${B ? " (the answer says 5 sections; at 80 students in sections of 8 there are ten)" : " (three sections)"}. Carried in the last clinical week as the final simulation (placement only).`, { len: 2, support: 1, title: "Final simulation" }),
  ]; },
  "NSG 451/454": (k, W) => elective(k, W, "NSG 451 (Pediatric Nursing Care: Beyond the Basics)", "NSG 454 (Genomics and Ethical Considerations)", "third", k === "B" ? "" : " spring only for the ABSN;"),
  "NSG 452/453": (k, W) => elective(k, W, "NSG 452 (Mental Health Care: Beyond the Basics)", "NSG 453 (Clinical Reasoning for Critical Patients)", "fourth", k === "B" ? "" : " summer only for the ABSN;"),
  "NSG 430": (k, W) => k === "B" ? [
    ...cls(range(1, W), "Mon", "13:00", "15:50", 80, "Monday 13:00–15:50, one section of 80 in one room, one full-time clinical-track faculty member, no lab assistant."),
    ...clin(spread(6, W), "Tue", "07:00", "15:00", 10, "Community Health", `Community-based clinical, 07:00–15:00: students enter community spaces to assess learning needs and create projects, and the clinical instructors meet with them virtually for the most part to guide the project and evaluate performance. Eight clinical groups of 10 with one faculty member each (mixed rank). The answer lists the groups by day as Tuesday 3, Wednesday 3 and Thursday 4 — ten, against its eight groups of 10; the eight are carried as Tuesday 3, Wednesday 3, Thursday 2. It gives no count of clinical days: six days of 7.5 hours carry the 45 hours of the course's one clinical credit (the catalogue's figure) inside the stated window, and ${PLACED} (spread evenly).`, { len: 7.5, times: [...rep("Tue@07:00-15:00,Wed@07:00-15:00,Thu@07:00-15:00", 3), "Thu@07:00-15:00"].join(",") }),
  ] : [
    ...cls(range(1, W), "Tue", "13:00", "14:50", 24, "Tuesday 13:00–14:50, summer only for the ABSN; one section of 24 in one room, one full-time clinical-track faculty member, no lab assistant."),
    ...clin(spread(6, W), "Wed", "07:00", "15:00", 8, "Community Health", `Community-based clinical on Wednesdays 07:00–15:00: students enter community spaces to assess learning needs and create projects, and the clinical instructors meet with them virtually for the most part. The answer says "Wed (2 sections)" and then "83clinical groups/1 faculty per section, 8 students per section"; 24 students in groups of 8 are three sections, which is what is carried. It gives no count of clinical days: six days of 7.5 hours carry the 45 hours of the course's one clinical credit (the catalogue's figure) inside the stated window, and ${PLACED} (spread evenly).`, { len: 7.5 }),
  ],
  "NSG 432": (k, W) => k === "B"
    ? cls(range(1, W), "Fri", "08:00", "10:50", 80, "Friday 08:00–10:50, one section of 80 in one room, one full-time clinical-track faculty member.")
    : cls(range(1, W), "Tue", "09:00", "10:20", 24, "Tuesday 09:00–10:20 (written \"9-1020\"), summer only for the ABSN; one section of 24 in one room, one full-time clinical-track faculty member. One hour twenty a week is what the answer gives for this three-credit course; it is carried as written."),
  "NSG 434": (k, W) => { const B = k === "B", group = B ? 10 : 8, share = facultyShareOfPrecepted(CATALOG["NSG 434"].effort[1], group, 120); return [
    ...(B
      ? cls(range(1, W), "Mon", "10:00", "11:50", 80, "Monday 10:00–11:50, one section of 80 in one room, one full-time clinical-track faculty member.")
      : cls(range(1, W), "Mon", "10:00", "11:50", 24, "Monday 10:00–11:50, summer only for the ABSN; one section of 24 in one room, one full-time clinical-track faculty member.")),
    ...spread(10, W).map((week) => ({ kind: "CLINICAL", week, day: null, start: null, end: null, len: 12, max: 1, loc: SITE, rotation: "Med-Surg or Critical Care", cmode: "Preceptor-led", fac: share, preceptors: 1, title: "Preceptorship shift",
      notes: `A preceptorship: each student is assigned a preceptor at the hospital for 120 hours — ${B ? "80 preceptors" : "24 preceptors"}, one a student. Faculty are not present but are responsible for the students and the evaluation: ${B ? "8 faculty for sections of 10 (the answer says \"8 faculty for 10 sections, 10 students per section\")" : "3 faculty for three sections of 8"}; mixed rank. The 120 hours are carried as ten 12-hour shifts on the preceptor's schedule, with no day or time and spread over the term — the shift length and the weeks are planning units, not the program's. Faculty are carried at ${share} a student: Appendix A's 10 % for a section, as 45 lecture-equivalent hours over the section's ${group} students and their 120 hours. Not carried as a session: the course's one simulation, which runs twice in the semester in ${B ? "four rooms with 4 faculty, 10 students a section" : "three rooms with 3 faculty, 8 students a section"} and one assistant — its length and days are not stated ("vary").` })),
  ]; },
};
function elective(k, W, a, b, nth, when) {
  const notes = `The ${nth}-semester nursing elective: each student chooses ${a} or ${b}, so the two courses are carried as the two sections of one three-credit course and the number in each varies with who chooses it. One full-time clinical-track faculty member a section. Hybrid: each meets face to face up to 4 times a semester.`;
  return k === "B"
    ? hybrid(W, 4, "Fri", "09:00", "11:50", 40, `Friday 09:00–11:50 for both electives, one room each, up to 40 students a section. ${notes}`)
    : hybrid(W, 4, "Fri", "09:00", "11:50", 12, `${when.trim() ? `${when.trim().replace(/;$/, "")}: ` : ""}${a.split(" (")[0]} Friday 09:00–11:50 and ${b.split(" (")[0]} Tuesday 14:00–15:50, one room each, up to 12 students a section; the length carried is the Friday section's. ${notes}`.replace(/^([a-z])/, (m) => m.toUpperCase()), { times: "Fri@09:00-11:50,Tue@14:00-15:50" });
}

// ---- Appendix A → the work hours credited per contact hour on each session ----------------------------------------
function finish(code, k, rows) {
  const cat = CATALOG[code]; const [didactic, practice] = cat.effort;
  const didacticPct = k === "A" ? 10 : didactic;
  const sumOf = (pred) => rows.filter(pred).reduce((n, s) => n + s.len, 0);
  const classHours = sumOf((s) => s.kind === "CLASS");
  const taught = (s) => s.kind !== "CLASS" && s.cmode !== "Preceptor-led";
  const practiceHours = sumOf(taught);
  const classPolicy = creditPerContactHour(didacticPct, classHours), practicePolicy = practice == null ? null : creditPerContactHour(practice, practiceHours);
  const n = { CLASS: 0, LAB: 0, CLINICAL: 0 };
  const word = { CLASS: "Class", LAB: "Lab", CLINICAL: "Clinical" };
  const enrolled = k === "A" ? (cat.elective ? 12 : 24) : cat.effortAt ?? 80;
  const effortClass = `Workload policy, Appendix A: the didactic course is ${didacticPct} % of a faculty member's year at an enrollment of ${enrolled} — ${classPolicy} work hours a contact hour over this section's ${r2(classHours)} class hours (1 % of a nine-month year at 40 hours a week is 12 hours; the conversion is the workspace's).`;
  const effortPractice = practice == null ? "" : `Workload policy, Appendix A: one NSGL section of 10 is ${practice} % of a faculty member's year${practicePolicy == null ? "" : ` — ${practicePolicy} work hours a contact hour over the ${r2(practiceHours)} lab, simulation and clinical hours a section's faculty member teaches (1 % of a nine-month year at 40 hours a week is 12 hours; the conversion is the workspace's)`}.`;
  // Numbered in week order within each kind (a rotation carried once sits after that week's clinical day).
  return rows.map((s, i) => ({ s, i })).sort((x, y) => x.s.week - y.s.week || x.i - y.i).map(({ s }) => ({
    kind: s.kind, number: ++n[s.kind], title: `${cat.title.split(":")[0].startsWith("Nursing elective") ? "Nursing elective" : cat.title} — ${s.title ?? word[s.kind]}, week ${s.week}`,
    deliveryMode: s.mode ?? "In-person", location: s.loc, lengthHours: r2(s.len), maxStudents: s.max,
    facultyNeeded: s.fac ?? 1, facultyContactPolicy: s.kind === "CLASS" ? classPolicy : s.cmode === "Preceptor-led" ? null : practicePolicy,
    supportStaffNeeded: s.support ?? 0, supportContactPolicy: 1,
    week: s.week, dayOfWeek: s.day ?? null, startTime: s.start ?? null, endTime: s.end ?? null, sectionTimes: s.times ?? null,
    notes: `${s.notes} ${s.kind === "CLASS" ? effortClass : effortPractice} ${ANSWER}`.replace(/\s+/g, " ").trim(),
    preceptorsNeeded: s.preceptors ?? 0, preceptorContactPolicy: s.preceptors ? 1 : null, rotationType: s.rotation ?? null, clinicalMode: s.cmode ?? null,
  }));
}

// ---- The plan of study: fall and spring 15 instructional weeks; the ABSN's summers 12 (the program's "12 Week Term") --
const term = (name, season, weeks, i) => [name, season, weeks, SEMESTERS[i]];
const PRELICENSURE_NOTE = "Class size 80 — the program's own figure in every course of its schedule answers (2026-12-02), and the planned state: the program told the owner on 2026-10-28 that BSN cohorts were 60, are 70 now (Fall 2026 and Spring 2027) and go to 80 from Fall 2027, the spring entry \"the same pattern\" (its own step to 80 read as Spring 2028). Some section sizes in the answers add up to today's 70 rather than 80; each session says where. The Board's approved maximum is on the NC BON list.";
const FALL = { file: "uncw-bsn-fall.json", k: "B", name: "BSN Prelicensure — Fall Entry", programType: "Traditional Full Time", maxCohort: 80, seatsNote: PRELICENSURE_NOTE,
  terms: [term("Fall 1", "Fall", 15, 0), term("Spring 1", "Spring", 15, 1), term("Fall 2", "Fall", 15, 2), term("Spring 2", "Spring", 15, 3)] };
const SPRING = { file: "uncw-bsn-spring.json", k: "B", name: "BSN Prelicensure — Spring Entry", programType: "Traditional Full Time", maxCohort: 80, seatsNote: PRELICENSURE_NOTE,
  terms: [term("Spring 1", "Spring", 15, 0), term("Fall 1", "Fall", 15, 1), term("Spring 2", "Spring", 15, 2), term("Fall 2", "Fall", 15, 3)] };
const ABSN = { file: "uncw-absn.json", k: "A", name: "Accelerated BSN (second degree) — Summer Entry", programType: "Accelerated (second degree)", maxCohort: 24, seatsNote: "Class size 24 — the program's figure in every ABSN course of its schedule answers (2026-12-02) and on 2026-10-28, with no increase decided; the first ABSN class graduated 11 students in 2026; admitted once a year for the summer (application Dec 1 – Jan 6).",
  terms: [term("Summer 1", "Summer", 12, 0), term("Fall", "Fall", 15, 1), term("Spring", "Spring", 15, 2), term("Summer 2", "Summer", 12, 3)] };

const HOURS = { lec: 15, practice: 45 }; // the catalogue's convention: contact hours a semester per lecture credit and per lab / clinical credit
function pack(def) {
  let startWeek = 1;
  const terms = def.terms.map(([name, semester, weeks, codes], i) => {
    const t = { index: i + 1, name, semester, startWeek, endWeek: startWeek + weeks - 1, weeks, courses: codes.map((code) => {
      const cat = CATALOG[code]; const [lec, labCr, clinCr] = cat.split;
      const sessions = finish(code, def.k, COURSES[code](def.k, weeks));
      const got = (kinds) => r2(sessions.filter((s) => kinds.includes(s.kind)).reduce((n, s) => n + s.lengthHours, 0));
      const catalogue = `Catalogue: ${lec} lecture credit${lec === 1 ? "" : "s"} (${lec * HOURS.lec} hours a semester)${labCr + clinCr ? ` and ${labCr + clinCr} ${labCr ? "lab" : "clinical"} credit${labCr + clinCr === 1 ? "" : "s"} (${(labCr + clinCr) * HOURS.practice} clock hours)` : ""}. As the program delivers it here: ${got(["CLASS"])} class hours${labCr + clinCr ? ` and ${got(["LAB", "CLINICAL"])} lab, simulation and clinical hours a student` : ""} — the stated clock windows, not scaled to the catalogue.`;
      return { code, title: cat.title, weeklyClassHours: r2((lec * HOURS.lec) / weeks), weeklyLabHours: r2((labCr * HOURS.practice) / weeks), weeklyClinicalHours: r2((clinCr * HOURS.practice) / weeks), credits: cat.credits, requisites: cat.requisites, courseType: "CORE", description: `${cat.about} ${catalogue}`, sessions };
    }) };
    startWeek += weeks;
    return t;
  });
  return { name: def.name, programType: def.programType, credential: "BSN", sourceWorkbook: SOURCE, institution: "University of North Carolina Wilmington", maxCohort: def.maxCohort, maxCohortNote: def.seatsNote,
    weeklyHoursNote: "Each course's weekly figures are the catalogue's (a lecture credit 15 hours a semester, a lab or clinical credit 45 clock hours) over the term's weeks — 15 in fall and spring, 12 in the ABSN's summers. Each session's length is the clock window the program gave for it, so a course's sessions can add up to less or more than the catalogue's hours; the course description gives both.",
    assumptions: ASSUMPTIONS, terms };
}

for (const def of [FALL, SPRING, ABSN]) {
  const p = pack(def);
  writeFileSync(`prisma/templates/${def.file}`, JSON.stringify(p, null, 2) + "\n");
  const courses = p.terms.flatMap((t) => t.courses);
  const sum = (k) => Math.round(courses.flatMap((c) => c.sessions).filter((s) => s.kind === k).reduce((n, s) => n + s.lengthHours, 0));
  console.log(def.file.padEnd(24), `${p.terms.length} terms · ${courses.length} courses · credits ${courses.reduce((n, c) => n + c.credits, 0)} · class ${sum("CLASS")} h · lab ${sum("LAB")} h · clinical ${sum("CLINICAL")} h`);
  if (process.argv.includes("--table")) for (const t of p.terms) for (const c of t.courses) {
    const E = def.maxCohort; const fte = (kinds) => c.sessions.filter((s) => kinds(s)).reduce((n, s) => n + s.lengthHours * s.facultyNeeded * Math.ceil(E / s.maxStudents), 0);
    const st = (kinds) => r2(c.sessions.filter((s) => kinds(s)).reduce((n, s) => n + s.lengthHours, 0));
    const sections = (kind) => Math.max(0, ...c.sessions.filter((s) => s.kind === kind && s.clinicalMode !== "Simulation").map((s) => Math.ceil(E / s.maxStudents)));
    const cat = CATALOG[c.code]; const [lec, l, cl] = cat.split;
    console.log(`  ${t.name.padEnd(9)} ${c.code.padEnd(12)} class ${String(st((s) => s.kind === "CLASS")).padStart(6)}/${lec * 15}  practice ${String(st((s) => s.kind !== "CLASS")).padStart(6)}/${(l + cl) * 45}  sections C${sections("CLASS")} L${sections("LAB")} K${sections("CLINICAL")}  faculty h ${r2(fte(() => true)).toFixed(1).padStart(7)}  = ${(fte(() => true) / (ASSUMPTIONS.facContactHours * 15)).toFixed(2)} FTE`);
  }
}
