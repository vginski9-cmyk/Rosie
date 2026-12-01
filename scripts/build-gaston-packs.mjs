// Build Gaston College's Computer-Integrated Machining template packs — the diploma (D50210), the three certificates
// (C50210A CNC and Manual Turning Operator, C50210B CNC and Manual Milling Operator, C50210C General Machine Operator),
// the College Now (Career & College Promise) pre-apprentice pathway (C50210P) and the continuing-education Machining
// Applications I evening section — into prisma/templates/gaston-*.json.
//
// What is the college's (read 2026-12-01; www.gaston.edu was reachable, catalog.gaston.edu was not): the credentials,
// their codes and credit totals, the diploma's six terms course by course and every course's class · lab hours, credits
// and requisites (the college's 2024–25 catalog PDF — the newest catalog that could be read; the current program page
// lists the same four credentials and links them into the 2026–27 catalog, whose pages were blocked); the College Now
// pathway's four courses and 12 credits (the 2025–26 College Now Handbook, p. 15, marked "Pre Apprentice Pathway"); the
// program's home, the Center for Advanced Manufacturing (CAM, 870 Gastonia Technology Parkway, Dallas Campus), with
// CAM 103 as the class room and CAM 101 as the lab of the college's continuing-education machining sections; the
// Fall 2026 continuing-education section (Machining Applications I, 110.67 hours, $300, 8/25–12/15, TTh 5:30–6:24 PM,
// CAM 103) and the 2024 evening section's lab block (TTh 6:30–9:05 PM, CAM 101); the 2026–27 academic calendar.
// What is laid out here (the model's, flagged on each pack): the certificates' terms — the catalog lists their courses
// with no sequence, so each course sits in the season the diploma gives it; MAT 110 and COM 110 as the first of the
// diploma's two printed choices; the 10-week summer session for the diploma's summer courses (the college also runs
// 8- and 5-week sessions; which one machining uses is not published); CAM 103 / CAM 101 for every MAC course (the
// rooms are published for the continuing-education sections only). The faculty load is the workspace default (16
// contact hours of a 40-hour week, 2.5 work hours a contact hour) because the college publishes none, and 16 students
// a section is a stand-in (no section cap is published). No AAS is offered (none is in the catalog or on the program
// page, though the diploma's note still names one). No clinical component. Nothing else is invented: no curriculum
// day section is published, and none is set.
//
//   node scripts/build-gaston-packs.mjs
import { writeFileSync } from "node:fs";
import { carryCatalogHours, HOURS_RULE } from "./packhours.mjs";

const SOURCE = "Gaston College: the 2024–25 catalog PDF (Computer-Integrated Machining diploma D50210 and certificates C50210A, C50210B, C50210C — term tables, credit totals, course hours and requisites; the newest catalog readable on 2026-12-01, catalog.gaston.edu being blocked), the program page (the same four credentials for 2026–27; program chair Joshua Walker, CAM-110), the 2025–26 College Now Handbook p. 15 (C50210P, Pre Apprentice Pathway), the continuing-education machining pages and the Fall 2026 class sheet (Center for Advanced Manufacturing, 870 Gastonia Technology Parkway, Dallas Campus; CAM 103 and CAM 101; Machining Applications I 8/25–12/15 TTh 5:30–6:24 PM, 110.67 hours, $300) and the 2026–27 academic calendar — compiled 2026-12-01";
const FACULTY_POLICY = 2.5;
const SEATS = 16;
const SEATS_NOTE = "Class size 16 is a stand-in (the college publishes no section cap).";
const POLICY_NOTE = "Faculty load is the workspace default (16 contact hours of a 40-hour week) — the college publishes no load.";
const ASSUMPTIONS = { facContactHours: 16, facWorkWeekHours: 40, facTermWeeks: 16, preContactHours: 40, preWorkWeekHours: 40, preTermWeeks: 16 };
const GENED = "General-enrollment course taught outside the program, offered every term; placed here as the diploma's term table has it.";
const CATALOG_YEAR = "From the college's 2024–25 catalog, the newest that could be read (the 2026–27 catalog's pages were blocked on 2026-12-01; the current program page lists the same credential).";
const CAM = "Center for Advanced Manufacturing";
const CAM_CLASS = `${CAM} 103`;
const CAM_LAB = `${CAM} 101`;
const NO_SECTION = `No section for this course is on record (the college's course search could not be read); the hours are carried with no day or time in the ${CAM} — room 103 for class and 101 for the lab are the rooms the college's continuing-education machining sections list, read here as the program's rooms (an inference).`;
const NO_ROOM = `No section or room for this course is on record; the hours are carried with no day or time in the ${CAM}.`;

// ---- The college's catalog: class · lab · work hours a week on a 16-week basis, then credits ----------------------
const CATALOG = {
  "MAC 122": { title: "CNC Turning", hours: [1, 3, 0], credits: 2, requisites: "", description: "Programming, setup and operation of CNC turning centers: programming formats, control functions, program editing, part production and inspection; the primary focus is the Fanuc series 0 control and its G-codes (the college's catalog)." },
  "MAC 124": { title: "CNC Milling", hours: [1, 3, 0], credits: 2, requisites: "", description: "Manual programming, setup and operation of CNC machining centers: programming formats, control functions, program editing, part production and inspection." },
  "MAC 141": { title: "Machining Applications I", hours: [2, 6, 0], credits: 4, requisites: "", description: "Material-working processes common to the machining industry: safety, process-specific machining equipment, measurement devices, set-up and layout instruments, common shop practices (the catalog prints the title \"Machine Applications I\"). The continuing-education Machining Applications I section (Fall 2026: TTh 5:30–6:24 PM, CAM 103, 110.67 hours) matches this course's two class and six lab hours a week exactly, so it very likely sits in this course's evening section — the college does not say so." },
  "MAC 142": { title: "Machining Applications II", hours: [2, 6, 0], credits: 4, requisites: "", description: "The wider variety of machining processes: safety, equipment set-up, holding fixtures, tooling, cutting speeds and depths, metal properties and proper finishes (the catalog prints the title \"Machine Applications II\"). The college's 2024 continuing-education Machining II sections met TTh 5:30–9:05 PM and MW 8:00–11:11 AM in CAM 103 and CAM 101 — two years old, not set here." },
  "MAC 180": { title: "CNC Turn: Prog Set & Oper", hours: [2, 6, 0], credits: 4, requisites: "", description: "Two-dimensional coordinate planes in a simple program for producing a part on a CNC lathe: blueprints, basic G and M codes, editor software, linear and circular interpolation, process plans, the Machinery's Handbook, programming techniques and tool path." },
  "MAC 181": { title: "CNC Mill: Prog Set & Oper", hours: [2, 6, 0], credits: 4, requisites: "", description: "Developing a simple program for producing a part on a CNC milling machine: blueprints, basic G and M codes, editor software, linear and circular interpolation, process plans, programming techniques and tool path." },
  "MAC 231": { title: "CAM: CNC Turning", hours: [1, 4, 0], credits: 3, requisites: "", description: "CNC graphics programming for turning-center applications: developing a shape file in a graphics CAM system, tool-path and part geometry, a job plan with machine and tool selection, operational sequence, speed, feed and cutting depth (the catalog prints \"CAMCNC Turning\"; the program uses Fusion 360 and HSM Edit)." },
  "MAC 232": { title: "CAM: CNC Milling", hours: [1, 4, 0], credits: 3, requisites: "", description: "CNC graphics programming for machining-center applications: a shape file in a graphics CAM system, transferring coded information to the CNC milling center, a complete job plan and a multi-axis CNC program (the catalog prints \"CAMCNC Milling\")." },
  "MAC 233": { title: "Appl in CNC Machining", hours: [2, 12, 0], credits: 6, requisites: "MAC 180 and MAC 181", description: "The capstone: production of parts and assemblies on modern CNC machine tools, applying the skills of the whole curriculum. Prerequisites MAC 180 and MAC 181 (the 2024–25 catalog; a search result for the 2026–27 catalog shows MAC 141 or MAC 142 — not read on the page)." },
  "BPR 111": { title: "Print Reading", hours: [1, 2, 0], credits: 2, requisites: "", description: "The basic principles of print reading: line types, orthographic projections, dimensioning methods and notes.", noRoom: true },
  "ACA 122": { title: "College Transfer Success", hours: [0, 2, 0], credits: 1, requisites: "", gened: true },
  "CIS 111": { title: "Basic PC Literacy", hours: [1, 2, 0], credits: 2, requisites: "", gened: true },
  "MAT 110": { title: "Math Measurement & Literacy", hours: [2, 2, 0], credits: 3, requisites: "DMA 010–030, DMA 025, MAT 003 or BSP 4003; corequisite MAT 010", gened: true, description: "The diploma's mathematics choice (MAT 110 or MAT 121 Algebra/Trigonometry I, both 2-2-3); placed here as the first of the catalog's two options." },
  "COM 110": { title: "Introduction to Communication", hours: [3, 0, 0], credits: 3, requisites: "", gened: true, description: "The diploma's communication choice (COM 110 or ENG 111 Writing and Inquiry, both 3-0-3); placed here as the first of the catalog's two options." },
  "Machining Applications I": { title: "Machining Applications I (continuing education)", hours: [1.67, 5, 0], credits: 0, requisites: "", description: "The college's non-credit Machining Applications I: an introduction to machining processes, safety, measurement, set-up and layout and common shop practices. 110.67 hours, $300 (the Fall 2026 class sheet, KEY: MACHINING) — exactly MAC 141's two class and six lab 50-minute hours a week over 16.6 weeks, so the section very likely sits with the curriculum MAC 141 evening class (the college does not say so)." },
};

// ---- The published continuing-education section ------------------------------------------------------------------
// 8/25–12/15/2026, Tuesday and Thursday: 17 Tuesdays and 16 Thursdays = 33 evenings. The college's 110.67 hours (its own
// count, net of the breaks) are carried evenly over them in the course's 2 : 6 class-to-lab proportion.
const CE_NIGHTS = 33; const CE_HOURS = 110.67;
const CE_NOTE = "The published Fall 2026 section: 8/25–12/15, TTh 5:30–6:24 PM, CAM 103 (Dallas Campus), 110.67 hours, $300. The sheet prints the class line only; the lab block (TTh 6:30–9:05 PM, CAM 101) is the one the college's 2024 evening machining section listed. The 110.67 hours are carried evenly over the 33 Tuesday and Thursday evenings of those dates, a quarter as class and three quarters as lab.";

const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;

/** The sessions of a course in a term of `weeks` weeks. `ce` = the continuing-education section on its published evenings. */
function sessionsFor(code, weeks, opts = {}) {
  const cat = CATALOG[code];
  const out = []; const n = { CLASS: 0, LAB: 0 };
  const push = (kind, week, day, start, end, hours, room, seats, notes) => out.push({
    kind, number: ++n[kind], title: `${cat.title} — ${kind === "CLASS" ? "Class" : "Lab"}, week ${week}`, deliveryMode: "In-person", location: room,
    lengthHours: hours, maxStudents: seats, facultyNeeded: 1, facultyContactPolicy: FACULTY_POLICY, supportStaffNeeded: 0, supportContactPolicy: 1,
    week, dayOfWeek: day, startTime: start, endTime: end, sectionTimes: null, notes, preceptorsNeeded: 0, preceptorContactPolicy: null, rotationType: null, clinicalMode: null,
  });
  const [c, l] = cat.hours;
  if (opts.ce) {
    const night = CE_HOURS / CE_NIGHTS; const notes = `${CE_NOTE} ${SEATS_NOTE} ${POLICY_NOTE}`;
    for (let w = 1; w <= weeks; w++) for (const d of w === weeks ? ["Tue"] : ["Tue", "Thu"]) {
      push("CLASS", w, d, "17:30", "18:24", r4(night / 4), CAM_CLASS, SEATS, notes);
      push("LAB", w, d, "18:30", "21:05", r4((night * 3) / 4), CAM_LAB, SEATS, notes);
    }
    return out;
  }
  // A credit course with no section on record: the catalog's hours as one class (and one lab) row a week with no day or
  // time; a summer term carries the 16-week hours over its weeks.
  const scale = opts.summer ? 16 / weeks : 1;
  const seats = cat.gened ? 30 : SEATS;
  const where = cat.noRoom ? NO_ROOM : NO_SECTION;
  const notes = cat.gened ? GENED
    : opts.summer ? `Summer term, carried on the college's 10-week session (May 24 – Aug 5 in 2027; it also runs 8- and 5-week sessions — which one machining uses is not published): the catalog's 16-week hours over ${weeks} weeks (${r2(c * scale)} class / ${r2(l * scale)} lab a week). ${where} ${SEATS_NOTE} ${POLICY_NOTE}`
      : `${where} ${SEATS_NOTE} ${POLICY_NOTE}`;
  for (let w = 1; w <= weeks; w++) {
    if (c) push("CLASS", w, null, null, null, r2(c * scale), cat.gened ? "General classroom" : cat.noRoom ? CAM : CAM_CLASS, seats, notes);
    if (l) push("LAB", w, null, null, null, r2(l * scale), cat.gened ? "General lab" : cat.noRoom ? CAM : CAM_LAB, seats, notes);
  }
  return out;
}

// ---- The awards ------------------------------------------------------------------------------------------------
// term = [name, season, weeks, courses]. Fall and spring are 16 weeks; the summer term is the college's 10-week session.
const F = 16, S = 16, U = 10;
const LAID_OUT = "The catalog lists this certificate's courses with no term sequence; each sits in the season the diploma's term table gives it (the model's layout — the courses carry no prerequisites, so nothing in the catalog bars it).";
const AWARDS = [
  { file: "gaston-cim-diploma.json", name: "Computer-Integrated Machining Diploma (D50210)", programType: "Traditional Full Time", credential: "Diploma", maxCohort: SEATS, months: 3,
    terms: [["First Fall", "Fall", F, ["ACA 122", "BPR 111", "MAC 122", "MAC 141", "MAC 231"]], ["First Spring", "Spring", S, ["MAC 124", "MAC 142", "MAC 232"]], ["First Summer", "Summer", U, ["CIS 111"]],
      ["Second Fall", "Fall", F, ["MAT 110", "MAC 180"]], ["Second Spring", "Spring", S, ["COM 110", "MAC 181"]], ["Second Summer", "Summer", U, ["MAC 233"]]],
    note: `Six terms over two years, 43 credits (the catalog's total), as the catalog's term table prints them: 12 credits in the first fall (ACA 122, BPR 111, MAC 122, MAC 141, MAC 231), 9 in the first spring (MAC 124, MAC 142, MAC 232), 2 in the first summer (CIS 111), 7 in the second fall (MAT 110 or MAT 121; MAC 180), 7 in the second spring (COM 110 or ENG 111; MAC 181) and 6 in the second summer (the MAC 233 capstone). MAT 110 and COM 110 stand for the two printed choices. The catalog's note says most courses may be applied toward an AAS in Computer-Integrated Machining, but no AAS is in the catalog or on the program page. Graduates may sit for machining certification examinations (none is named). ${CATALOG_YEAR} ${SEATS_NOTE} ${POLICY_NOTE}` },
  { file: "gaston-cim-cert-turning.json", name: "CNC and Manual Turning Operator Certificate (C50210A)", programType: "Certificate", credential: "Certificate", maxCohort: SEATS, months: 3,
    terms: [["Fall", "Fall", F, ["BPR 111", "MAC 122", "MAC 141", "MAC 180", "MAC 231"]]],
    note: `15 credits (the catalog's total): BPR 111, MAC 122, MAC 141, MAC 180 and MAC 231 — entry-level skills for work as a machinist or CNC programmer. ${LAID_OUT} All five are fall courses in the diploma (MAC 180 in its second fall), so the certificate is carried as one fall term of 7 class and 21 lab hours a week; a student following the diploma's pace takes MAC 180 a year later. ${CATALOG_YEAR} ${SEATS_NOTE} ${POLICY_NOTE}` },
  { file: "gaston-cim-cert-milling.json", name: "CNC and Manual Milling Operator Certificate (C50210B)", programType: "Certificate", credential: "Certificate", maxCohort: SEATS, months: 3,
    terms: [["Spring", "Spring", S, ["MAC 124", "MAC 142", "MAC 181", "MAC 232"]]],
    note: `13 credits (the catalog's total; the 2025–26 catalog shows the same 13 in a search result): MAC 124, MAC 142, MAC 181 and MAC 232. ${LAID_OUT} All four are spring courses in the diploma (MAC 181 in its second spring), so the certificate is carried as one spring term of 6 class and 19 lab hours a week. ${CATALOG_YEAR} ${SEATS_NOTE} ${POLICY_NOTE}` },
  { file: "gaston-cim-cert-general.json", name: "General Machine Operator Certificate (C50210C)", programType: "Certificate", credential: "Certificate", maxCohort: SEATS, months: 3,
    terms: [["Fall", "Fall", F, ["MAC 122", "MAC 141"]], ["Spring", "Spring", S, ["MAC 124", "MAC 142"]]],
    note: `12 credits (the catalog's total): MAC 122 and MAC 141, then MAC 124 and MAC 142 — entry-level skills for a general machine operator in manufacturing, processing or packaging. ${LAID_OUT} ${CATALOG_YEAR} ${SEATS_NOTE} ${POLICY_NOTE}` },
  { file: "gaston-cim-college-now.json", name: "General Machine Operator — College Now pre-apprentice pathway (C50210P)", programType: "High school (CCP)", credential: "Certificate", maxCohort: SEATS, months: 3,
    terms: [["Fall", "Fall", F, ["MAC 122", "MAC 141"]], ["Spring", "Spring", S, ["MAC 124", "MAC 142"]]],
    note: `The College Now (Career & College Promise) pathway for high-school juniors and seniors as the college's 2025–26 College Now Handbook gives it (p. 15, marked "Pre Apprentice Pathway"): MAC 122, MAC 124, MAC 141 and MAC 142, 12 semester hours — the General Machine Operator certificate's courses. Students in a pre-apprentice pathway can earn the NC Community College System's pre-apprenticeship credential and move into the college's Apprenticeship 321. The handbook prints no term sequence, school, block or class size; the fall-then-spring order is the certificate's layout and no day or time is set. ${SEATS_NOTE} ${POLICY_NOTE}` },
  { file: "gaston-machining-applications-ce.json", name: "Machining Applications I (continuing education)", programType: "Continuing education", credential: "Certificate of completion", maxCohort: SEATS, months: 0, calendarMode: "continuous", ce: true,
    terms: [["Course", null, 17, ["Machining Applications I"]]],
    note: `The college's non-credit Machining Applications I on its published Fall 2026 section: 8/25–12/15, Tuesday and Thursday evenings, 110.67 hours, $300, in the Center for Advanced Manufacturing on the Dallas Campus (class 5:30–6:24 PM in CAM 103; the lab block 6:30–9:05 PM in CAM 101 is the 2024 evening section's — the Fall 2026 sheet prints the class line only). The hours equal MAC 141's two class and six lab 50-minute hours a week over 16.6 weeks, so these students very likely sit in the curriculum MAC 141 evening class; the college does not say so, and the two are carried separately. A Machining Applications II (MEC-7101, 128 hours, $300) is also listed with no dates and is not carried. Whether a spring section runs, and the lab's seats, are not published. ${SEATS_NOTE} ${POLICY_NOTE}` },
];

function pack(def) {
  let startWeek = 1;
  const terms = def.terms.map(([name, semester, weeks, codes], i) => {
    const t = { index: i + 1, name, semester, startWeek, endWeek: startWeek + weeks - 1, weeks, courses: codes.map((code) => {
      const cat = CATALOG[code]; const summer = semester === "Summer"; const [c, l, w] = cat.hours;
      const course = { code, title: cat.title, weeklyClassHours: c, weeklyLabHours: l, weeklyClinicalHours: 0, weeklyWorkHours: w, credits: cat.credits, requisites: cat.requisites, courseType: cat.gened ? "GENED" : "CORE", description: cat.description ?? (cat.gened ? GENED : null), sessions: sessionsFor(code, weeks, { summer, ce: def.ce }) };
      return carryCatalogHours(course, [c, l, 0], weeks, (m) => console.warn(m));
    }) };
    startWeek += weeks;
    return t;
  });
  return { name: def.name, programType: def.programType, credential: def.credential, sourceWorkbook: SOURCE, institution: "Gaston College", maxCohort: def.maxCohort, ...(def.calendarMode ? { calendarMode: def.calendarMode } : {}), monthsToFullProductivity: def.months, note: def.note,
    weeklyHoursNote: `${HOURS_RULE} Hours, credits and requisites are the college's own catalog's (2024–25); every credit course carries its hours with no section on record in the Center for Advanced Manufacturing; the continuing-education course sits on its published Tuesday and Thursday evenings; clinical hours are zero in every course.`,
    assumptions: ASSUMPTIONS, terms };
}

for (const def of AWARDS) {
  const p = pack(def);
  writeFileSync(`prisma/templates/${def.file}`, JSON.stringify(p, null, 2) + "\n");
  const courses = p.terms.flatMap((t) => t.courses);
  console.log(def.file.padEnd(46), `${p.terms.length} terms · ${courses.length} courses · ${courses.reduce((n, c) => n + c.sessions.length, 0)} sessions · credits ${courses.reduce((n, c) => n + c.credits, 0)} · hours ${r2(courses.reduce((n, c) => n + c.sessions.reduce((m, s) => m + s.lengthHours, 0), 0))}`);
}
