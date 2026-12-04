// ─────────────────────────────────────────────────────────────────────────────
// The other institutions in the workspace, each with the programs (delivery
// models) identified for it and a North-Star goal per job. Some are defined
// here but PAUSED (see PAUSED_INSTITUTIONS below) and not seeded for now. Curricula follow the
// NC Community College System common course library (NUR, ELC, OST, MED, NAS)
// and UNCW's upper-division BSN sequence; session tables are generated from
// the catalog hours the way the Sandhills templates are. Everything here is a
// planning STARTING POINT for each college's data steward to correct.
//
// Notes carried from the program inventory (shown on the home page):
//  · Cape Fear CC — LPN-to-ADN Transition: the site shows two application
//    windows; confirm one or two cohorts a year and which term(s) they start.
//  · James Sprunt CC — LPN Advanced Placement Option: confirm whether this is
//    a distinct offering or advanced placement into the ADN cohort.
//  · Davidson-Davie CC and Beaufort County CC were listed without a program;
//    Electrical Systems Technology is assumed from the surrounding list.
// ─────────────────────────────────────────────────────────────────────────────

import type { PrismaClient } from "@prisma/client";
import type { createProgram, createCnaProgram, createPackProgram, loadPack, genTerms, CnaTemplate, CourseSeed, TermSeed } from "./seed";

/** The Nurse Aide I template packs, one per college workbook (prisma/templates/cna*.json). */
export type CnaPacks = { carteret: CnaTemplate[]; lenoir: CnaTemplate[]; roanokeChowan: CnaTemplate[]; craven: CnaTemplate[] };
type Helpers = { createProgram: typeof createProgram; createCnaProgram: typeof createCnaProgram; createPackProgram: typeof createPackProgram; loadPack: typeof loadPack; genTerms: typeof genTerms; cnaPacks: CnaPacks };

// ── Curricula ───────────────────────────────────────────────────────────────
const NURSING_ROTATIONS = ["Med-Surg", "ICU / Critical Care", "OB / Maternity", "Pediatrics", "Behavioral Health", "Long-Term Care", "Emergency", "Community / Public Health"];
const grp = { mode: "Instructor-led", maxStudents: 8, faculty: 1, preceptors: 0 };   // NC BON 1:10 clinical groups; 8 per instructor here
const precept = { mode: "Preceptor-led", maxStudents: 1, faculty: 0.1, preceptors: 1 }; // final-term preceptorship, 1:1
const cc = (code: string, name: string, classH: number, labH: number, clinH: number, credits: number, type = "CORE", extra: Partial<CourseSeed> = {}): CourseSeed =>
  ({ code, name, weeklyClassHours: classH, weeklyLabHours: labH, weeklyClinicalHours: clinH, credits, semester: "All", type, description: "", requisites: "", ...(clinH > 0 ? { rotations: NURSING_ROTATIONS, clinical: grp } : {}), ...extra });
const T = (index: number, name: string, weeks: number, courses: CourseSeed[], startWeek = 1): TermSeed => ({ index, name, startWeek, endWeek: startWeek + weeks - 1, courses });

/** Associate Degree Nursing — the five-semester NCCCS concept-based curriculum, course set by course set (fresh rows each call). */
const ADN_COURSES: (() => CourseSeed[])[] = [
  () => [cc("NUR 111", "Introduction to Health Concepts", 4, 6, 6, 8), cc("BIO 168", "Anatomy and Physiology I", 3, 3, 0, 4, "GENED"), cc("PSY 150", "General Psychology", 3, 0, 0, 3, "GENED"), cc("ENG 111", "Writing and Inquiry", 3, 0, 0, 3, "GENED")],
  () => [cc("NUR 112", "Health-Illness Concepts", 3, 0, 6, 5), cc("NUR 114", "Holistic Health Concepts", 3, 0, 6, 5), cc("BIO 169", "Anatomy and Physiology II", 3, 3, 0, 4, "GENED"), cc("PSY 241", "Developmental Psychology", 3, 0, 0, 3, "GENED")],
  () => [cc("NUR 113", "Family Health Concepts", 3, 0, 6, 5), cc("BIO 275", "Microbiology", 3, 3, 0, 4, "GENED")],
  () => [cc("NUR 211", "Health Care Concepts", 3, 0, 6, 5), cc("NUR 212", "Health System Concepts", 3, 0, 6, 5), cc("ENG 112", "Writing/Research in the Disciplines", 3, 0, 0, 3, "GENED")],
  () => [cc("NUR 213", "Complex Health Concepts", 4, 3, 15, 10, "CORE", { clinical: precept }), cc("HUM 115", "Critical Thinking", 3, 0, 0, 3, "GENED")],
];
/** The five terms from a fall entry (fall · spring · summer · fall · spring) or a spring entry (spring · summer · fall ·
 *  spring · summer — the same course sets in order; the college's own spring sequence was not read). */
function adnTerms(entry: "Fall" | "Spring" = "Fall"): TermSeed[] {
  const names = entry === "Fall" ? ["First Fall", "First Spring", "Summer", "Second Fall", "Second Spring"] : ["First Spring", "First Summer", "First Fall", "Second Spring", "Second Summer"];
  const weeks = entry === "Fall" ? [16, 16, 10, 16, 16] : [16, 10, 16, 16, 10];
  let start = 1;
  return ADN_COURSES.map((courses, i) => { const t = T(i + 1, names[i], weeks[i], courses(), start); start += weeks[i]; return t; });
}
/** Cape Fear's Nursing Transition (10 a year, spring entry): the ADN's second through fifth terms, carried as its own
 *  program whose every course is held in the ADN Fall Entry class's sections (the join). */
function transitionJoinTerms(): TermSeed[] {
  const names = ["First Spring", "Summer", "Second Fall", "Second Spring"]; const weeks = [16, 10, 16, 16];
  let start = 1;
  return ADN_COURSES.slice(1).map((courses, i) => { const t = T(i + 1, names[i], weeks[i], courses(), start); start += weeks[i]; return t; });
}
/** Cape Fear's LPN-to-ADN (40 a year): the three-semester hybrid — NUR 214 the summer before entry, then the LPN-to-ADN
 *  concept courses in the fall and the spring (the 2025 information packet; NUR 223's hour split was not read). */
function lpnToAdnTerms(): TermSeed[] {
  return [
    T(1, "Summer — NUR 214", 10, [cc("NUR 214", "Nursing Transition Concepts", 3, 3, 6, 6)]),
    T(2, "Fall", 16, [cc("NUR 221", "LPN to ADN Concepts I", 6, 0, 9, 9)], 11),
    T(3, "Spring", 16, [cc("NUR 223", "LPN to ADN Concepts II", 6, 0, 9, 9)], 27),
  ];
}
/** LPN-to-ADN / Paramedic-to-ADN: the transition course, then the second-year sequence. */
function transitionTerms(entryLabel: string, bridgeCode: string, bridgeName: string): TermSeed[] {
  return [
    T(1, `${entryLabel} — Transition`, 12, [cc(bridgeCode, bridgeName, 3, 3, 6, 6), cc("BIO 275", "Microbiology", 3, 3, 0, 4, "GENED")]),
    T(2, "Term 2", 16, [cc("NUR 211", "Health Care Concepts", 3, 0, 6, 5), cc("NUR 212", "Health System Concepts", 3, 0, 6, 5), cc("PSY 241", "Developmental Psychology", 3, 0, 0, 3, "GENED")], 13),
    T(3, "Term 3", 16, [cc("NUR 213", "Complex Health Concepts", 4, 3, 15, 10, "CORE", { clinical: precept }), cc("HUM 115", "Critical Thinking", 3, 0, 0, 3, "GENED")], 29),
  ];
}
/** UNCW prelicensure BSN — four upper-division semesters after prerequisites. */
function bsnTerms(accelerated = false): TermSeed[] {
  const w = accelerated ? 12 : 16;
  const t = [
    T(1, accelerated ? "Term 1" : "Junior Fall", w, [cc("NSG 311", "Foundations of Professional Nursing", 3, 0, 6, 6), cc("NSG 321", "Health Assessment", 2, 3, 0, 3), cc("NSG 331", "Pathophysiology and Pharmacology I", 3, 0, 0, 3)]),
    T(2, accelerated ? "Term 2" : "Junior Spring", w, [cc("NSG 341", "Adult Health Nursing I", 3, 0, 9, 6), cc("NSG 351", "Mental Health Nursing", 2, 0, 6, 4), cc("NSG 361", "Pathophysiology and Pharmacology II", 3, 0, 0, 3)], w + 1),
    T(3, accelerated ? "Term 3" : "Senior Fall", w, [cc("NSG 421", "Adult Health Nursing II", 3, 0, 9, 6), cc("NSG 431", "Maternal-Newborn Nursing", 2, 0, 6, 4), cc("NSG 441", "Nursing Care of Children", 2, 0, 6, 4)], 2 * w + 1),
    T(4, accelerated ? "Term 4" : "Senior Spring", w, [cc("NSG 451", "Community and Public Health Nursing", 2, 0, 6, 4), cc("NSG 461", "Leadership and Transition to Practice Practicum", 2, 0, 12, 6, "CORE", { clinical: precept })], 3 * w + 1),
  ];
  return t;
}
/** Electrical Systems Technology AAS — labs, no clinicals. */
function electricalTerms(): TermSeed[] {
  const e = (code: string, name: string, cl: number, lab: number, cr: number, type = "CORE") => cc(code, name, cl, lab, 0, cr, type);
  return [
    T(1, "First Fall", 16, [e("ELC 112", "DC/AC Electricity", 3, 6, 5), e("ELC 113", "Residential Wiring", 2, 6, 4), e("ELC 118", "National Electrical Code", 1, 2, 2), e("ENG 111", "Writing and Inquiry", 3, 0, 3, "GENED"), e("MAT 110", "Math Measurement and Literacy", 2, 2, 3, "GENED")]),
    T(2, "First Spring", 16, [e("ELC 115", "Industrial Wiring", 2, 6, 4), e("ELC 117", "Motors and Controls", 2, 6, 4), e("ELC 131", "Circuit Analysis I", 3, 3, 4), e("ELC 128", "Introduction to PLC", 2, 3, 3)], 17),
    T(3, "Summer", 10, [e("ELC 133", "Circuit Analysis II", 3, 3, 4), e("ELC 138", "DC/AC Machines", 2, 3, 3)], 33),
    T(4, "Second Fall", 16, [e("ELC 213", "Instrumentation", 3, 2, 4), e("ELC 218", "Advanced Motor Controls", 2, 3, 3), e("ELC 233", "Energy Management", 3, 0, 3), e("COM 231", "Public Speaking", 3, 0, 3, "GENED")], 43),
    T(5, "Second Spring", 16, [e("ELC 229", "Applications Project", 1, 6, 3), e("ELC 221", "Advanced PLC", 2, 3, 3), e("ELC 128A", "Industrial Networks", 2, 3, 3), e("HUM 115", "Critical Thinking", 3, 0, 3, "GENED")], 59),
  ];
}

// ── The institutions ────────────────────────────────────────────────────────
/** A program is either coded here (`terms`) or a template pack under prisma/templates (`pack`: name, type, credential, class size, terms, courses and sessions all come from the file). */
/** Shared sections (lib/cohortjoin): the host program of the same family this program's offerings join by default, from
 *  which of their terms, onto which of the host's — the forms default from it; each offering states its own. */
type JoinHint = { program: string; atTermIndex: number; hostTermIndex: number };
type CodedProgramDef = { name: string; type: string; credential: string; terms: (h: Helpers) => TermSeed[]; launch: string; seats: number; months?: number; note?: string; joins?: JoinHint };
type PackProgramDef = { pack: string; launch: string; months?: number; note?: string; joins?: JoinHint };
type ProgramDef = CodedProgramDef | PackProgramDef;
const isPack = (p: ProgramDef): p is PackProgramDef => "pack" in p;
interface FamilyDef { name: string; soc: string; occupation: string; description: string; goals: Record<number, number>; /** The family's own default pipeline health rates (completionRate, licensureRate, …) where the college has stated them; omit for the workbook benchmarks. */ rates?: Record<string, number>; programs: ProgramDef[]; cna?: boolean; /** Seed every delivery model in this college's own workbook pack. */ cnaAll?: keyof CnaPacks }
interface InstitutionDef { name: string; short: string; kind: string; city: string; serviceArea: string; families: FamilyDef[]; /** Drive-time bands in minutes (Core / Ring 1 / Ring 2 edges); the workspace default is 30 / 60 / 90. */ rings?: { core: number; one: number; two: number } }

const RN = { soc: "29-1141", occupation: "Registered Nurses" };
const ELECTRICIAN = { soc: "47-2111", occupation: "Electricians" };
const MA = { soc: "31-9092", occupation: "Medical Assistants" };
const MOA = { soc: "43-6013", occupation: "Medical Secretaries and Administrative Assistants" };
const NA = { soc: "31-1131", occupation: "Nursing Assistants" };
const MACHINIST = { soc: "51-4041", occupation: "Machinists" };
const THIS_YEAR = new Date().getUTCFullYear();
/** A flat-then-stairstep North-Star goal starting this year: base, base, +10%, +20%, +20%. */
export const goals = (base: number) => ({ [THIS_YEAR]: base, [THIS_YEAR + 1]: base, [THIS_YEAR + 2]: Math.round(base * 1.1), [THIS_YEAR + 3]: Math.round(base * 1.2), [THIS_YEAR + 4]: Math.round(base * 1.2) });
/** A stated annual goal held flat across the planning horizon (the partner's own number, not a stairstep). */
export const flatGoal = (base: number) => ({ [THIS_YEAR]: base, [THIS_YEAR + 1]: base, [THIS_YEAR + 2]: base, [THIS_YEAR + 3]: base, [THIS_YEAR + 4]: base });
/** Serialize a goal set the way the goal planner stores it. `goal` is the
 *  family's default talent-pipeline health rates (the ladder every new
 *  launching cohort inherits at lock-in); omit it to use the benchmarks. */
export const goalPlanJson = (g: Record<number, number>, goal?: Record<string, number>) => { const years = Object.keys(g).map(Number).sort(); return JSON.stringify({ anchor: "northstar", years, goalsByYear: Object.fromEntries(Object.entries(g).map(([y, v]) => [String(y), v])), selectedYear: years[1] ?? years[0], ...(goal ? { goal } : {}) }); };

const nursingFamily = (description: string, base: number, programs: ProgramDef[]): FamilyDef => ({ name: "Nursing (prelicensure RN)", ...RN, description, goals: goals(base), programs });
const adn = (entry: "Fall" | "Spring", seats = 40, note?: string): ProgramDef => ({ name: `ADN — ${entry} Entry`, type: "Traditional Full Time", credential: "AAS", terms: () => adnTerms(entry), launch: entry.toUpperCase(), seats, months: 6, note });
const lpnTransition = (entry: "Fall" | "Spring" | "Summer", note?: string, seats = 20): ProgramDef => ({ name: `LPN-to-ADN Transition — ${entry} Entry`, type: "Transition (LPN)", credential: "AAS", terms: () => transitionTerms(entry, "NUR 214", "Nursing Transition Concepts"), launch: entry.toUpperCase(), seats, months: 6, note });

/** Brunswick Community College's three RN pathways — template packs built by scripts/build-brunswick-packs.mjs
 *  from the college's information sheets (sequence, hours, credits) and its published course sections
 *  (days, times, rooms, seats). Every NUR course runs once a year in a fixed term and the LPN and paramedic
 *  cohorts join the second-year ADN cohort for NUR 113, 211, 212 and 213: the college lists one meeting with a
 *  section per cohort, carried under each program here. */
const TEMPLATE_PENDING = "Sessions are the college's published Fall 2026 – Summer 2027 sections; the college's own program-structure workbook replaces them when it arrives.";
export const BRUNSWICK_PROGRAMS: PackProgramDef[] = [
  { pack: "brunswick-adn.json", launch: "SUMMER", months: 6, note: `${TEMPLATE_PENDING} Admitted in the Dec–Jan window (TEAS ≥ 59, GPA ≥ 2.5); NUR 117 in the summer, NUR 111 in the fall. Class size from the college's sections (NUR 111: 51 seats; NUR 112 and 114: 50).` },
  { pack: "brunswick-lpn-adn.json", launch: "SUMMER", months: 6, joins: { program: "Associate Degree Nursing (A45110)", atTermIndex: 1, hostTermIndex: 4 }, note: `${TEMPLATE_PENDING} Before applying: BIO 168, BIO 169, ENG 111, PSY 150, PSY 241 (17 credits); NUR 111, 112, 114 and 117 (20 credits) credited for the LPN license after NUR 212. Application Dec 1 – Jan 31, ATI PN predictor in April, classes begin with the summer term. Class size from the college's sections (20 seats).` },
  { pack: "brunswick-paramedic-adn.json", launch: "SPRING", months: 6, joins: { program: "Associate Degree Nursing (A45110)", atTermIndex: 2, hostTermIndex: 4 }, note: `${TEMPLATE_PENDING} Before applying: BIO 168, BIO 169, ENG 111, PSY 150 (14 credits); NUR 215 with a B or better converts to credit for NUR 111, 112, 114 and 117 (20 credits). Application Jul 1 – Aug 30 (TEAS ≥ 59, GPA ≥ 2.5), classes begin with the spring term. Class size from the college's sections (10 seats).` },
];

/** Southeastern Community College's RN pathways — template packs built by scripts/build-southeastern-packs.mjs
 *  (2026-10-28) from what the college publishes (the ADN and LPN-to-ADN admission pages, the NC Board of Nursing's
 *  approval and 140-student cap, the campus facilities list, the 2026–27 calendar) with the course hours, credits
 *  and sequence from the NCCCS A45110 standard, since the catalog's program of study could not be read. Class sizes
 *  are derived from the Board's cap at the owner's request. */
const SCC_PENDING = "Hours and credits from the NCCCS standard; the term placement, the eight-week sessions, the hospital-only rotations, the clinical group of ten, the NUR 111 lab split and the preceptorship design are what the program told the owner on 2026-10-28 — its course-sequence document, Fall 2026 schedule and clinical calendars (due Dec 4) replace the assumptions that remain (the order of the spring eight-week courses, the rotate-out days, the simulation weeks).";
export const SOUTHEASTERN_PROGRAMS: PackProgramDef[] = [
  { pack: "southeastern-adn.json", launch: "FALL", months: 6, note: `${SCC_PENDING} Fall entry: application Dec 1 – Mar 1, acceptance notices Apr 1, orientation in June (2026 cycle); TEAS ≥ 59, SCC GPA ≥ 2.5, NUR 117 Pharmacology within five years before admission; ACA 122, ENG 111/112, BIO 168/169, PSY 150/241 and PHI 240 encouraged beforehand. Class size 60: the program's own figure (2026-10-28) — physical resources (the testing lab, classroom seating) support about 60 traditional admissions, 60 to 70 is what it aspires to admit, and NUR 111 has 42 students in Fall 2026; the NC Board of Nursing's approved maximum of 140 (2024 list, full approval) is the ADN program's total enrollment at any one time across both years, not an admission number, so each fall's intake depends on second-year retention.` },
  { pack: "southeastern-lpn-adn.json", launch: "SUMMER", months: 6, joins: { program: "Associate Degree Nursing (A45110)", atTermIndex: 2, hostTermIndex: 4 }, note: `${SCC_PENDING} The accelerated LPN-to-ADN bridge the college launched in Summer 2026 (grant-funded): three semesters in HyFlex format — class in person, live online or recorded; labs on campus; clinicals at sites. Application Feb 15 – Apr 15, orientation in early May (2026 cycle); a current unencumbered NC or compact LPN license, GPA ≥ 2.0, the ATI Comprehensive Predictor; NUR 117 waived for LPNs. Class size 20: the program admitted 20 to the inaugural Summer 2026 cohort after planning 10 and doubling on the applicant pool (2026-10-28); the number will move with second-year retention and applications. The program's Fall 2026 schedule lists the transition course as NUR 221 — its code, hours, term and dates come with the Dec 4 sequence document, so the pack keeps NUR 214 as the workspace carries it until then.` },
];

/** UNC Wilmington's three prelicensure BSN tracks — template packs built by scripts/build-uncw-packs.mjs (2026-12-04)
 *  from the School of Nursing's own answers in the owner's schedule data request (returned 2026-12-02: every course's
 *  days, clock times, weeks, sections, faculty and assistants, for the BSN and the ABSN), its Workload Policy for
 *  Full-Time Faculty (percent effort per course, Appendix A), the published plan of study and catalogue credit splits,
 *  McNeill Hall and the registrar's 2026–27 calendar. No room numbers or clinical site names are given. */
const UNCW_PENDING = "Every session is the School of Nursing's own answer in the owner's schedule data request (returned 2026-12-02): the day and clock times of each class, lab, simulation and clinical, the weeks they run, the sections and students per section, the faculty per section and the lab and simulation assistants. A session's length is its stated clock window, not scaled to the catalogue's credit hours (each course's description gives both), and each session's notes say what the answer left out and what was read into it. Still not given: room numbers, the names of the clinical sites and units, the weeks of several rotations, and the length of the NSG 313 and NSG 434 simulations (not carried). The three cohorts share no courses. Each session also carries Appendix A's percent of effort from the school's Workload Policy for Full-Time Faculty (April 2026 revision), as work hours a contact hour.";
export const UNCW_PROGRAMS: PackProgramDef[] = [
  { pack: "uncw-bsn-fall.json", launch: "FALL", months: 6, note: `${UNCW_PENDING} Fall cycle: application by Nov 15 (another UNCW page says Dec 15) after the prerequisites, TEAS and a combined GPA ≥ 2.7; CCNE-accredited, NC BON-approved; three-year NCLEX-RN first-time average 91.55 % (2022–2024). Class size 80 — the figure on every course of the program's schedule answers (2026-12-02) and the planned state: the program said on 2026-10-28 that BSN cohorts were 60, are 70 now (Fall 2026) and go to 80 from Fall 2027; growth adds clinical sections, didactic courses stay one section until the faculty decide between co-teaching and whole-course loads.` },
  { pack: "uncw-bsn-spring.json", launch: "SPRING", months: 6, note: `${UNCW_PENDING} Spring cycle: application by Jul 1 after the prerequisites, TEAS and a combined GPA ≥ 2.7. Class size 80 — the planned state: the spring entry follows the fall's pattern (the program, 2026-10-28) — 70 in Spring 2027, 80 read as from Spring 2028 (an assumption on the spring's step).` },
  { pack: "uncw-absn.json", launch: "SUMMER", months: 6, note: `${UNCW_PENDING} The Accelerated BSN for holders of a bachelor's degree: four semesters from the summer (Summer → Fall → Spring → Summer), the summers as the program's 12-week term (the registrar's 2027 summer runs May 17 – Jul 21; the ABSN term's own dates are not given), admitted once a year (application Dec 1 – Jan 6 for the next summer; combined GPA ≥ 3.0, prerequisites with a B or better); the first class graduated 11 in 2026 and the next cohort more than doubled. Class size 24, the program's figure (2026-10-28), with no increase decided.` },
];

/** Rowan-Cabarrus Community College's Electrical Systems Technology — the eight credentials the college lists under
 *  program 35130 and the NCAEC electrician apprenticeship its Continuing Education hosts — template packs built by
 *  scripts/build-rccc-packs.mjs from the college's 2026–27 catalog (sequence, hours, credits, requisites), its
 *  published Fall 2026 – Summer 2027 sections (days, times, rooms at the Cabarrus Business & Technology Center,
 *  seat caps) and the NCAEC handbook. No clinical component. The college's workbook templates replace the
 *  sessions when they arrive. */
const RCCC_TEMPLATE = "Sessions are the college's published 2026–27 day sections; the college's own program-structure workbook replaces them when it arrives.";
export const RCCC_PROGRAMS: PackProgramDef[] = [
  { pack: "rccc-est-aas.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-est-diploma.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-est-diploma-ccpp.json", launch: "FALL", months: 3, note: "High-school (Career & College Promise) cohort at A.L. Brown HS; days and times not yet on record. The college's workbook replaces the sessions when it arrives." },
  { pack: "rccc-est-cert-basic.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-est-cert-ccpp.json", launch: "FALL", months: 3, note: "High-school (Career & College Promise) cohort at A.L. Brown HS; days and times not yet on record. The college's workbook replaces the sessions when it arrives." },
  { pack: "rccc-est-cert-mtc1.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-est-cert-motor-control.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-est-cert-wiring-nec.json", launch: "FALL", months: 3, note: RCCC_TEMPLATE },
  { pack: "rccc-electrician-apprenticeship.json", launch: "FALL", months: 0, note: "NCAEC four-year registered apprenticeship (ApprenticeshipNC #29076) hosted by RCCC Corporate & Continuing Education: one 3-hour class a week for 28 weeks a year from September, full-time work for the sponsoring contractor between. 17 apprentices a year (the owner's figure, 2026-10-20); the night, start date and room for the current cohort are not published; on-the-job hours are recorded on each level, not scheduled." },
];

/** Cape Fear Community College's Electrical Systems Technology: the four credentials under program 35130 and the
 *  college's registered Electrical Apprenticeship, as template packs built by scripts/build-cape-fear-packs.mjs
 *  (2026-10-22). The college's credentials, credit totals, evening sections, calendar and workload handbook are its
 *  own; course hours are the NCCCS standard's; each sequence is the standard laid out to the college's credit total
 *  until the catalog's program of study can be read. No clinical component. */
const CAPE_FEAR_TEMPLATE = "Sequence from the NCCCS standard laid out to the college's published credit total; ELC 112 and ELC 113 sit on the college's announced fall 2026 evening sections at the North Campus, every other course carries its hours with no section on record. The catalog's program of study and the Class Finder's sections replace them when they can be read.";
export const CAPE_FEAR_PROGRAMS: PackProgramDef[] = [
  { pack: "cape-fear-est-cert.json", launch: "FALL", months: 3, note: CAPE_FEAR_TEMPLATE },
  { pack: "cape-fear-est-cert-ctep.json", launch: "FALL", months: 3, note: "Career & College Promise high-school cohort (C35130CP, New Hanover and Pender county schools); where and when it meets is not published. The catalog's program of study replaces the sequence when it can be read." },
  { pack: "cape-fear-est-diploma.json", launch: "FALL", months: 3, note: CAPE_FEAR_TEMPLATE },
  { pack: "cape-fear-est-aas.json", launch: "FALL", months: 3, note: CAPE_FEAR_TEMPLATE },
  { pack: "cape-fear-electrical-apprenticeship.json", launch: "FALL", months: 0, note: "The college's four-year registered Electrical Apprenticeship (ApprenticeshipNC, CFCC Job Training): evening classes from late August to spring from the Mike Holt curriculum, about 624 classroom hours over four levels, full-time work for a sponsoring employer between. Nights, room, start date and class size are not published." },
];

/** Pitt Community College's Electrical Systems Technology: the AAS, the diploma, five certificates, the high-school Technical
 *  Academy sequence, the summer Careers Electric Academy and the Pitt-sponsored electrician apprenticeship, as template packs
 *  built by scripts/build-pitt-packs.mjs (2026-11-10). The college's credentials, course lists, the AAS's 68 credits, the
 *  Technical Academy block, the calendar and the apprenticeship directory entry are its own; course hours are the NCCCS
 *  standard's; each sequence is the college's course list laid out to its total until the catalog's program of study can be
 *  read. No clinical component; no workload policy or class size published (defaults and a stand-in of 16). */
const PITT_TEMPLATE = "Sequence laid out from the college's published course lists to its published total; no day section or room number is published, so every course carries its hours with no day or time in the Vernon E. White Building. The catalog's program of study and the class search's sections replace them when they can be read.";
export const PITT_PROGRAMS: PackProgramDef[] = [
  { pack: "pitt-est-aas.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-diploma.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-cert-basic.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-cert-intro.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-cert-plc.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-cert-controls.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-cert-pv.json", launch: "FALL", months: 3, note: PITT_TEMPLATE },
  { pack: "pitt-est-hs-academy.json", launch: "FALL", months: 3, note: "The Career & College Promise Technical Academy sequence for Pitt County high-school students as the college's high-school options page gives it (dated about 2019): four semesters, every class Mon–Fri 9:00–11:00 AM; the 2025–26 CIP list's Commercial Pathway certificate (C35130H5) likely supersedes it — its course list was not read." },
  { pack: "pitt-careers-electric-academy.json", launch: "SUMMER", months: 3, note: "The summer Careers Electric Academy pre-apprenticeship for high-school students (with Pitt County Schools, ApprenticeshipNC-recognized): June 11 – August 4, ELC 113, ELC 118 and ISC 121 with OSHA 30; partners Greenville Utilities and Thomas Electric. Days, times and the cohort size are not published." },
  { pack: "pitt-electrician-apprenticeship.json", launch: "FALL", months: 0, note: "The electrician apprenticeship the college sponsors (NCCCS apprenticeship directory #97754): time-based, an 8,000-hour term over four years, 1:1 ratio, through Thomas Electrical Solutions and the City of Greenville; related instruction carried at the US DOL / ApprenticeshipNC minimum of 144 hours a year because the college publishes none. Nights, room, start date and class size are not published; on-the-job hours are recorded on each year, not scheduled." },
];

/** Forsyth Tech's electrical offerings: the Electrical Systems Technology diploma and certificate, the Career & College
 *  Promise certificate pathway, the Careers Electric summer academy, the Forsyth County Electrical Contractors Association
 *  (FCECA) electrician apprenticeship taught at the college and the Installation/Troubleshooting continuing-education
 *  course, as template packs built by scripts/build-forsyth-packs.mjs (2026-11-18). The college's credentials, the
 *  diploma's 39 credits and term lines, the apprenticeship's published evenings, the CE course's section, the calendar and
 *  the places are its own; course hours are the NCCCS standard's. No AAS is listed. No clinical component; no workload
 *  policy or class size published (defaults and a stand-in of 16). */
const FORSYTH_TEMPLATE = "The 2025–26 catalog's table (the 2026–27 catalog marks the diploma REVISED; its table was not read); no day section or lab building is published, so every course carries its hours with no day or time at the Main Campus. The 2026–27 program of study and the course schedule's sections replace them when they can be read.";
export const FORSYTH_PROGRAMS: PackProgramDef[] = [
  { pack: "forsyth-est-diploma.json", launch: "FALL", months: 3, note: FORSYTH_TEMPLATE },
  { pack: "forsyth-est-cert.json", launch: "FALL", months: 3, note: FORSYTH_TEMPLATE },
  { pack: "forsyth-est-ccp.json", launch: "FALL", months: 3, note: "The Career & College Promise certificate pathway (C35130P1) as the college's 2023 CCP booklet gives it: the certificate's four courses for high-school juniors and seniors (the booklet's snippet also shows ELC 117 — not resolved); the Technical Career Path page also offers the diploma to high-school students. School, block, days and size are not published." },
  { pack: "forsyth-careers-electric-academy.json", launch: "SUMMER", months: 3, note: "The paid seven-week Careers Electric summer academy with Winston-Salem/Forsyth County Schools (launched 2026; NCBCE, Siemens Foundation): one or two electrical courses for credit, industry credentials, a registered pre-apprenticeship, a $2,000 completion stipend; counts as one year of the four-year apprenticeship. Carried at the standard's 144 hours because its courses, hours, dates and size are not published." },
  { pack: "forsyth-electrician-apprenticeship.json", launch: "FALL", months: 0, note: "The four-year FCECA electrician apprenticeship taught at the college on its published evenings at the Robert L. Strickland Center (Level 1 Tue/Thu 7:00–9:30 PM, Level 2 Mon/Wed 6:30–9:00 PM, Level 4 Tue/Thu 6:00–8:30 PM; Level 3 not published): 80 fall hours and 87.5 spring hours a level, 2,000 on-the-job hours a year recorded on each level, not scheduled; $240 a semester. The employers, class size and ApprenticeshipNC number are not published." },
  { pack: "forsyth-electrical-install-troubleshoot.json", launch: "SPRING", months: 0, note: "The non-credit evening course at West Campus on its published section (Mon/Wed 6:00–9:00 PM, 01/20–05/12/2027, 33 evenings, 99 hours, $210); whether a fall section runs is not published." },
];

/** Gaston College's Computer-Integrated Machining: the diploma, the three certificates, the College Now pre-apprentice
 *  pathway and the continuing-education Machining Applications I section, as template packs built by
 *  scripts/build-gaston-packs.mjs (2026-12-01). The credentials, credit totals, the diploma's term table, course hours and
 *  requisites are the college's own (its 2024–25 catalog PDF, the newest readable; the current program page lists the same
 *  credentials); the certificates' term layout, the 10-week summer and the CAM rooms on the credit courses are the model's.
 *  No AAS is offered. No clinical component; no workload policy or class size published (defaults and a stand-in of 16). */
const GASTON_TEMPLATE = "The 2024–25 catalog's courses and hours (the 2026–27 catalog's pages were blocked on 2026-12-01; the program page lists the same credential); no day section is published, so every course carries its hours with no day or time in the Center for Advanced Manufacturing. The 2026–27 program of study and the course search's sections replace them when they can be read.";
export const GASTON_PROGRAMS: PackProgramDef[] = [
  { pack: "gaston-cim-diploma.json", launch: "FALL", months: 3, note: GASTON_TEMPLATE },
  { pack: "gaston-cim-cert-turning.json", launch: "FALL", months: 3, note: `${GASTON_TEMPLATE} The catalog gives the certificate no term sequence; carried as one fall term, the season the diploma gives each course.` },
  { pack: "gaston-cim-cert-milling.json", launch: "SPRING", months: 3, note: `${GASTON_TEMPLATE} The catalog gives the certificate no term sequence; carried as one spring term, the season the diploma gives each course.` },
  { pack: "gaston-cim-cert-general.json", launch: "FALL", months: 3, note: `${GASTON_TEMPLATE} The catalog gives the certificate no term sequence; carried fall then spring, as the diploma places the four courses.` },
  { pack: "gaston-cim-college-now.json", launch: "FALL", months: 3, note: "The College Now (Career & College Promise) pre-apprentice pathway C50210P as the 2025–26 College Now Handbook gives it: MAC 122, 124, 141 and 142, 12 credits, for high-school juniors and seniors. The handbook prints no sequence, school, block or class size — to confirm with the college." },
  { pack: "gaston-machining-applications-ce.json", launch: "FALL", months: 0, note: "The non-credit Machining Applications I on its published Fall 2026 section (8/25–12/15, TTh evenings, CAM 103 and CAM 101, 110.67 hours, $300). Its hours equal MAC 141's, so it very likely sits in the curriculum evening class — not confirmed, and carried separately. Whether a spring section runs is not published." },
];

/** College of The Albemarle's Medical Office Administration: the hybrid AAS as its program coordinator filled the owner's
 *  Program Planning Template (received 2026-11-12), built by scripts/build-albemarle-packs.mjs through the template reader
 *  scripts/planning-template.mjs into prisma/templates/albemarle-moa-aas.json. The college's session rows, hours, class
 *  sizes and policies are its own; credits are the NCCCS standard's; no clinical component (WBL 111 is named in the
 *  workbook's notes with no rows). */
const ALBEMARLE_NOTE = "The 2026–27 catalog's sequence (received 2026-11-12); the core courses on the program coordinator's own session rows from the Program Planning Template, the catalog's other courses at their printed hours with no section on record.";
export const ALBEMARLE_PROGRAMS: PackProgramDef[] = [
  { pack: "albemarle-moa-aas.json", launch: "FALL", months: 3, note: `${ALBEMARLE_NOTE} WBL 111 is carried as a 160-hour work-based term with an approved employer (the owner's call over CTS 130, 2026-11-12); placements and sites are not on record.` },
  { pack: "albemarle-moa-diploma.json", launch: "FALL", months: 3, note: `${ALBEMARLE_NOTE} Fall, spring and the 10-week summer — the workbook's "three semester" program.` },
  { pack: "albemarle-moa-cert-patient-rep.json", launch: "FALL", months: 3, note: `${ALBEMARLE_NOTE} The college lists the certificate as fully online.` },
  { pack: "albemarle-moa-ccp.json", launch: "FALL", months: 3, note: "The Career and College Promise pathway (C25310H) the catalog marks on the program's pages: six courses for high-school students, placed as the AAS places them; the catalog gives no sequence, class size or school — to confirm with the college." },
];
/** COA's earlier placeholder families (a Nurse Aide I copied from Carteret's model, a generic coded Medical Assisting
 *  diploma) — kept here, not seeded, until the college's own data arrives (the owner's call, 2026-11-12). */
export const COA_PLACEHOLDER_FAMILIES: FamilyDef[] = [
  { name: "Nurse Aide (CNA)", ...NA, description: "Nurse Aide I.", goals: goals(60), programs: [], cna: true },
  { name: "Medical Assisting", ...MA, description: "Medical Assisting diploma / AAS.", goals: goals(20), programs: [{ name: "Medical Assisting", type: "Traditional Full Time", credential: "Diploma", terms: (h) => h.genTerms("MED", 52, 2, true), launch: "FALL", seats: 24, months: 3 }] },
];

export const INSTITUTIONS: InstitutionDef[] = [
  { name: "Rowan-Cabarrus Community College", short: "Rowan-Cabarrus CC", kind: "Community college", city: "Salisbury", serviceArea: "Rowan & Cabarrus Counties, NC", families: [
    { name: "Electrical Systems Technology", ...ELECTRICIAN, goals: goals(20), programs: RCCC_PROGRAMS,
      description: "Rowan-Cabarrus lists eight stacked credentials under Electrical Systems Technology (program 35130): the 64-credit AAS, the 40-credit diploma and its Career & College Promise version, and five certificates (Basic, CCPP, MTC 1, Industrial Motor Control, Wiring and the NEC) — every one starting in the fall with ELC 112, taught at the Cabarrus Business & Technology Center — plus the NCAEC four-year electrician apprenticeship hosted by Continuing Education. Labs, no clinicals. The North-Star goal of 20 a year is a placeholder, not the college's figure." },
  ] },

  // Brunswick's three prelicensure RN pathways from the college's own publications (2026-10-12): the
  // template packs above. The North-Star goal is the owner's figure (190 a year).
  { name: "Brunswick Community College", short: "Brunswick CC", kind: "Community college", city: "Bolivia", serviceArea: "Brunswick County, NC", families: [
    { name: "Nursing (prelicensure RN)", ...RN, goals: flatGoal(190), programs: BRUNSWICK_PROGRAMS,
      description: "Brunswick's prelicensure RN pathways: the Associate Degree Nursing program (A45110, admitted for fall with NUR 117 in the summer before), the LPN-to-ADN Transition (A45110T, summer entry) and the Paramedic-to-ADN Bridge (A45110M, spring entry). Every NUR course runs once a year in a fixed term, so the LPN and paramedic cohorts join the second-year ADN cohort for NUR 113, 211, 212 and 213. Sequences and hours from the college's information sheets; sessions and class sizes from its published Fall 2026 – Summer 2027 sections." },
  ] },
  { name: "Cape Fear Community College", short: "Cape Fear CC", kind: "Community college", city: "Wilmington", serviceArea: "New Hanover & Pender Counties, NC", families: [
    // Cape Fear's four nursing tracks at the owner's cohort enrollment caps (2026-11-19): ADN Fall Entry 80, ADN Spring Entry 75,
    // LPN-to-ADN 40, Nursing Transition 10 — the transition sits with the fall-entry class from its second semester (lib/cohortjoin).
    nursingFamily("Cape Fear's prelicensure RN tracks, at the college's cohort enrollment caps (the owner, 2026-11-19): the ADN Fall Entry (80) and ADN Spring Entry (75) on the five-semester NCCCS sequence (NUR 111 · 112/114 · 113 · 211/212 · 213 — the fall sequence from the college's 2025 information packet; the spring entry's order of the same courses is an inference), the LPN-to-ADN (40; a three-semester hybrid — NUR 214 the summer before entry, NUR 221 in the fall, NUR 223 in the spring, from the 2025 packet and the current page's \"three semesters\"; application window Nov 19, 2026 – Feb 18, 2027; program director Allison Gilbert), and the Nursing Transition (10, the \"balancing act\"): a spring-entry group that sits with the ADN Fall Entry class from that class's second semester (NUR 112/114) through NUR 213 — one meeting, both classes' students in it, staffed once (the shared-section join). The college's sequences past the 2025 packet, class rooms and sections, and faculty load are not on record. The North-Star goal of 90 a year is the earlier placeholder.", 90, [
      adn("Fall", 80, "Cohort enrollment cap 80 (the owner, 2026-11-19). The fall sequence from the Fall 2025 ADN information packet (NUR 112 and NUR 114 as eight-week halves of the spring; NUR 211 and 212 of the second fall); hours are the NCCCS standard's. The Nursing Transition class joins this class from the second semester."),
      adn("Spring", 75, "Cohort enrollment cap 75 (the owner, 2026-11-19). The same five course sets from a spring entry — spring, summer, fall, spring, summer — an inference: the college's spring-entry plan of study was not read."),
      { name: "LPN-to-ADN", type: "Transition (LPN)", credential: "AAS", terms: lpnToAdnTerms, launch: "SUMMER", seats: 40, months: 6, note: "Cohort enrollment cap 40 (the owner, 2026-11-19; the 2025 packet: up to 40 conditionally admitted). A three-semester hybrid (online and in-class, with clinicals): NUR 214 Nursing Transition Concepts the summer before entry (the packet: required before the fall), NUR 221 LPN to ADN Concepts I in the fall, NUR 223 LPN to ADN Concepts II in the spring; NUR 223's hour split was not read (carried as NUR 221's). Application Nov 19, 2026 – Feb 18, 2027; information session Jan 14, 2027. Runs its own sections — it does not join the ADN class." },
      { name: "Nursing Transition", type: "Transition", credential: "AAS", terms: transitionJoinTerms, launch: "SPRING", seats: 10, months: 6, joins: { program: "ADN — Fall Entry", atTermIndex: 1, hostTermIndex: 2 }, note: "Cohort enrollment cap 10 (the owner, 2026-11-19) — \"a balancing act\": the group that sits with the ADN Fall Entry class from that class's second semester (NUR 112/114 in the spring) through NUR 213, refilling the fall class after first-semester attrition. Every course is held in the fall-entry class's sections (the join); who is admitted to it is not on record." },
    ]),
    { name: "Electrical Systems Technology", ...ELECTRICIAN, goals: goals(24), programs: CAPE_FEAR_PROGRAMS,
      description: "Cape Fear's Electrical Systems Technology (program 35130, taught at the North Campus in Castle Hayne): the 15-credit certificate (C35130) and its Career & College Promise CTE pathway (C35130CP), the 40-credit diploma (D35130) and the 71-credit AAS (A35130) — the college's credentials and credit totals (2024–25 list), with the course sequences laid out from the NCCCS standard until the catalog's program-of-study pages can be read — plus the college's four-year registered Electrical Apprenticeship (Job Training, Mike Holt curriculum, evenings). Fall 2026 brought evening sections of ELC 112 and ELC 113 at the North Campus under a $250,000 Careers Electric grant that funds a second instructor. No clinical component. The North-Star goal of 24 a year is the earlier placeholder, not the college's figure." },
  ] },
  { name: "James Sprunt Community College", short: "James Sprunt CC", kind: "Community college", city: "Kenansville", serviceArea: "Duplin County, NC", families: [
    nursingFamily("James Sprunt's prelicensure RN pathways.", 30, [
      adn("Fall", 30),
      { name: "LPN Advanced Placement Option — Fall Entry", type: "Advanced Placement (LPN)", credential: "AAS", terms: () => transitionTerms("Fall", "NUR 214", "Nursing Transition Concepts"), launch: "FALL", seats: 12, months: 6, note: "Confirm: a distinct program offering, or advanced placement into the ADN cohort?" },
    ]),
  ] },
  // Southeastern's two RN pathways from the college's publications and the NCCCS standard (2026-10-28): the packs
  // above. Drive-time bands 45 / 60 / 90 so "Core" is the owner's 45-minute clinical radius from the Whiteville campus.
  { name: "Southeastern Community College", short: "Southeastern CC", kind: "Community college", city: "Whiteville", serviceArea: "Columbus County, NC, and the Horry County, SC labor shed (about half of graduates work for McLeod Health)", rings: { core: 45, one: 60, two: 90 }, families: [
    { name: "Nursing (prelicensure RN)", ...RN, goals: goals(36), rates: { completionRate: 0.86, licensureRate: 0.84 }, programs: SOUTHEASTERN_PROGRAMS,
      description: "Southeastern's prelicensure RN pathways, taught in the R Building (nursing and allied-health classrooms, labs and offices; the simulation lab, enlarged into an emergency-room setting under a 2020 Golden LEAF grant) on the Whiteville campus: the Associate Degree Nursing program (A45110, fall entry; NC Board of Nursing full approval, 140 students at any one time; NCLEX-RN first-time pass 89 % in 2020, 84 % in 2021, 68 % in 2022, 100 % in 2023) and the accelerated LPN-to-ADN Transition launched in Summer 2026 (three semesters, HyFlex). What the program told the owner on 2026-10-28: traditional NUR courses run as eight-week sessions except NUR 111 and NUR 213; clinicals are hospital medical-surgical units every time, with rotate-out days to OB, pediatrics, critical care and the emergency department and a group in the simulation lab when it is staffed; about half of clinical is at McLeod Loris and McLeod Seacoast in South Carolina; the final-semester preceptorship is fifteen 12-hour shifts 1:1 with a hospital RN plus 60 hours of simulation; six full-time faculty cover three programs with two positions open about a year; preceptor availability is the program's largest constraint. The default health rates carry the program's stated retention of 86 % in the prior reporting period and its three-year NCLEX average of 84 %. The North-Star goal of 36 a year is the earlier placeholder — the program's 2027–2030 targets are due Dec 4." },
  ] },
  // UNCW's three prelicensure BSN tracks from the school's own plan of study (2026-10-28): the packs above. Drive-time
  // bands 45 / 60 / 90 so "Core" is the owner's 45-minute clinical radius from McNeill Hall.
  { name: "University of North Carolina Wilmington", short: "UNC-W", kind: "University", city: "Wilmington", serviceArea: "Southeastern North Carolina", rings: { core: 45, one: 60, two: 90 }, families: [
    { name: "Nursing (prelicensure BSN)", ...RN, goals: goals(150), programs: UNCW_PROGRAMS,
      description: "UNCW's prelicensure BSN tracks, taught in McNeill Hall (601 S College Rd — the School of Nursing's classrooms and its 10,000-square-foot Simulation Learning Center): the four-semester prelicensure BSN with a fall and a spring entry and the Accelerated BSN for second-degree students (summer entry, four semesters, first class graduated 2026); CCNE-accredited, NC Board of Nursing-approved; three-year NCLEX-RN first-time average 91.55 % (2022–2024). The RN-to-BSN is not a prelicensure track and is not carried. What the program told the owner on 2026-10-28 (Patricia Suplee, Melissa Scott): the online sequences are accurate and the three cohorts share no courses; BSN cohorts were 60, are 70 now and go to 80 from Fall 2027 (modeled at 80), the ABSN is 24 — a planned intake of 164 a year now and 184 from Fall 2027; growth adds clinical sections, not didactic ones; faculty is not the constraint (88 full-time and about 70 temps across the school) — clinical-site availability and competition for high-demand units is, and the university is also capped by classroom space; workload is percentage effort. What the program sent on 2026-12-02 (its answers in the schedule data request, and the School of Nursing Workload Policy for Full-Time Faculty with a sample workload sheet): each course's days, times, weeks, sections and staffing for the BSN and the ABSN, now on every session — NSG 302 has seven lab weeks, then six clinical days in acute care or long-term care with an alternative simulation; didactic courses meet as one section of 80 except the writing-intensive NSG 304 and NSG 317 (four sections of 20, hybrid); the capstone is a 120-hour preceptorship with one preceptor a student; the ABSN's summers are 12-week terms. The policy counts a 3-credit lecture a semester as 10 % of the year and gives the clinical track 80 % teaching — 12 lecture-equivalent hours a week, the full-time load the tracks are modeled on. The North-Star goal of 150 a year is the earlier placeholder — the program's 2027–2030 targets were not in the Dec 2 files." },
  ] },
  // Pitt's Electrical Systems Technology from the college's publications and the NCCCS standard (2026-11-10): the packs above.
  { name: "Pitt Community College", short: "Pitt CC", kind: "Community college", city: "Winterville", serviceArea: "Pitt County, NC", families: [
    { name: "Electrical Systems Technology", ...ELECTRICIAN, goals: goals(20), programs: PITT_PROGRAMS,
      description: "Pitt's Electrical Systems Technology (program 35130, Construction and Industrial Technology division), taught in the Vernon E. White Building on the Winterville campus (1958 Pitt Tech Rd — the wiring lab with residential, commercial and industrial bays; department chair Steven Reynolds, instructors Joseph Strickland and Jeff Hudson): the 68-credit AAS (A35130, five semesters), the diploma (D3513001), the Basic Electrical (C3513001), Introduction to Electrical (C3513008), Programmable Logic Controller (C3513002), Industrial Controls (C3513003) and Photovoltaic Systems (C3513004) certificates, the high-school Technical Academy sequence (the CIP list's Commercial Pathway C35130H5), the summer Careers Electric Academy pre-apprenticeship with Pitt County Schools, and the electrician apprenticeship the college sponsors (ApprenticeshipNC #97754: 8,000 hours over four years through Thomas Electrical Solutions and the City of Greenville; other electrical employer partners Coastline Electrical, Hemby Electrical, Pitt Electric, Sharpes Electrical, Greenville Utilities). Students can earn NCCER, NC3 and OSHA 30 credentials. The college's course lists, credit totals, calendar and places are its own; course hours are the NCCCS standard's; sequences are laid out to the totals until the catalog's program-of-study pages can be read. Not published: day sections, room numbers, class sizes (\"small\"), the faculty load (the workspace default stands) and the apprenticeship's related-instruction hours (the standard's 144 a year stands). No clinical component. The North-Star goal of 20 a year is the earlier placeholder, not the college's figure." },
  ] },
  // Forsyth Tech's electrical offerings from the college's publications and the NCCCS standard (2026-11-18): the packs above.
  { name: "Forsyth Technical Community College", short: "Forsyth Tech", kind: "Community college", city: "Winston-Salem", serviceArea: "Forsyth & Stokes Counties, NC", families: [
    { name: "Electrical Systems Technology", ...ELECTRICIAN, goals: goals(20), programs: FORSYTH_PROGRAMS,
      description: "Forsyth Tech's Electrical Systems Technology (program 35130, day classes at the Main Campus, 2100 Silas Creek Pkwy — the lab building is not published): the 39-credit diploma (D35130, three terms over one year; marked REVISED in the 2026–27 catalog, its table not read) and the 15-credit certificate (C35130, 1–2 semesters, part-time) — no AAS is listed — the Career & College Promise certificate pathway (C35130P1; the diploma is also offered to high-school students), the paid seven-week Careers Electric summer academy with Winston-Salem/Forsyth County Schools (launched 2026 as one of NCBCE's twelve; the college is also one of the ten Careers Electric Training Network colleges, with $250,000 from the Siemens Foundation to grow EST enrollment 20 % in three years), the four-year Forsyth County Electrical Contractors Association electrician apprenticeship taught by Workforce Continuing Education on published evenings at the Robert L. Strickland Center (80 fall and 87.5 spring hours a level, 2,000 on-the-job hours a year, a Journeyman's Card from the NC Department of Labor; $240 a semester; contact James Mitchell), and the Electrical: Installation/Troubleshooting evening course at West Campus (Mon/Wed 6–9 PM, 99 hours, $210). The college's course lists, credit totals, term lines, sections, calendar and places are its own; course hours are the NCCCS standard's. Not published: curriculum day sections, the lab building, class sizes (a stand-in of 16), the faculty load (the workspace default stands), the academy's courses and hours (carried at the standard's 144), Level 3's evenings, the apprenticeship's employers and registration number. No clinical component. The North-Star goal of 20 a year is the earlier placeholder, not the college's figure." },
  ] },
  // Gaston College's Computer-Integrated Machining from the college's own catalog and pages (2026-12-01): the packs above.
  { name: "Gaston College", short: "Gaston College", kind: "Community college", city: "Dallas", serviceArea: "Gaston & Lincoln Counties, NC", families: [
    { name: "Computer-Integrated Machining", ...MACHINIST, goals: goals(20), programs: GASTON_PROGRAMS,
      description: "Gaston College's Computer-Integrated Machining (program 50210, Engineering and Industrial Technologies), taught in the Center for Advanced Manufacturing on the Dallas Campus (CAM, 870 Gastonia Technology Pkwy, built 2017, about 21,100 square feet; a college news item seen only in a search result says the machining equipment moved there from the Pharr Trade and Industrial building at the start of 2021; program chair and instructor Joshua Walker, CAM-110 — no other machining instructor is listed): the 43-credit diploma (D50210, six terms over two years), the CNC and Manual Turning Operator certificate (C50210A, 15 credits), the CNC and Manual Milling Operator certificate (C50210B, 13), the General Machine Operator certificate (C50210C, 12) and its College Now high-school version, marked a pre-apprentice pathway (C50210P, 12), plus the continuing-education Machining Applications I evening section (110.67 hours, $300). No AAS is offered: none is in the catalog or on the program page, though the diploma's note and the work-based learning page still name an A50210. The credentials, totals, the diploma's term table, and every course's hours and requisites are the college's own, from its 2024–25 catalog — the newest that could be read; the 2026–27 catalog's pages were blocked and the current program page lists the same credentials. The certificates' terms are laid out by the diploma's seasons because the catalog gives them no sequence. The program teaches manual and CNC turning and milling, print reading, inspection and CAM (Fusion 360, HSM Edit; a Fanuc series 0 control); graduates may sit for machining certification examinations (none is named). What the college's July 2026 Fact Book reports for major 50210: 29 students and 13 awards in the year (one at the highest level; certificates may be awarded automatically), 18.63 curriculum FTE in 2025–26 (11.53 the year before), and diploma fall-to-fall retention of new students of 25 % (Fall 2024) and 43 % (Fall 2025). The college's registered apprenticeship, Apprenticeship 321 (RA-001347; 25 employers, 116 enrolled and 325 completed as of November 2025), lists Tool & Die Maker, Machine Set-Up Operator and Machine Operator I among its occupations (Keystone Powdered Metal sponsors the set-up operator); it is not carried as a program because the hours of each occupation are in an appendix that is not published. Not published: day sections, class sizes (a stand-in of 16), the faculty load (the workspace default stands), the lab's machines and seats, employer partners of the program itself, a regional demand figure. No clinical component. The North-Star goal of 20 a year is a placeholder, not the college's figure." },
  ] },
  ...[["Davidson-Davie Community College", "Davidson-Davie CC", "Thomasville", "Davidson & Davie Counties, NC"], ["Beaufort County Community College", "Beaufort County CC", "Washington", "Beaufort, Hyde, Tyrrell & Washington Counties, NC"]].map(([name, short, city, area]): InstitutionDef => ({
    name, short, kind: "Community college", city, serviceArea: area, families: [
      { name: "Electrical Systems Technology", ...ELECTRICIAN, description: "Electrical Systems Technology AAS." + (/Davidson|Beaufort/.test(name) ? " (Program assumed from the inventory list — confirm.)" : ""), goals: goals(20), programs: [{ name: "Electrical Systems Technology", type: "Traditional Full Time", credential: "AAS", terms: electricalTerms, launch: "FALL", seats: 24, months: 3 }] },
    ],
  })),
  // COA's Medical Office Administration from the college's own Program Planning Template (2026-11-12): the pack above.
  // The Nurse Aide and Medical Assisting placeholders (COA_PLACEHOLDER_FAMILIES) stay out until the college's data arrives.
  { name: "College of The Albemarle", short: "COA", kind: "Community college", city: "Elizabeth City", serviceArea: "Camden, Chowan, Currituck, Dare, Gates, Pasquotank & Perquimans Counties, NC", families: [
    // The owner's figure (2026-11-12): 56 medical-office workers a year, carried by the AAS and the Diploma (seed-offerings.ts).
    { name: "Medical Office Administration", ...MOA, goals: flatGoal(56), programs: ALBEMARLE_PROGRAMS,
      description: "COA's Medical Office Administration in its four credentials from the 2026–27 catalog (pp. 196–200, received 2026-11-12): the hybrid AAS (A25310MO, 64 credits with WBL 111 — four 16-week terms), the Diploma (D25310MO, 38 credits — fall, spring and the 10-week summer, the workbook's \"three semester\" program), the fully online Patient Representative Certificate (C25310PR, 18 credits — two semesters) and the Career and College Promise pathway (C25310H — the six highlighted courses, 16 credits, for high-school students). The twelve core courses (MED 110, 121, 122, 118, 130, 131; OST 164, 247, 148, 136, 248, 249) sit on the session rows the program coordinator (Rebecca Walker, Program Coordinator, Medical Office Administration and Medical Assisting, Owens Center 101) filled into the Program Planning Template: online with asynchronous weekly sessions except the Tuesday 9a–12:50p labs of MED 130 and MED 131 in room 211 of the Dr. Zack D. Owens Health Sciences Center at Elizabeth City; the catalog's general-education and business courses carry their printed hours with no section on record. Class sizes 25 (20 on the coding courses, which cap the AAS and diploma cohorts at 20; 30 on MED 118). Faculty load as the workbook states it: full-time 18 contact hours of a 40-hour week (2.22 work hours a contact hour), adjuncts 1:1. WBL 111 (about 160 hours with an approved medical or health-related office, one student per workplace supervisor) is the AAS's work-based term — the owner's call over the catalog's CTS 130 alternative; placements and sites are not on record. Printed conflicts carried with a note: OST 164's \"5\" credits (3), MED 118's three hour lines (2-0-2), CIS 111's certificate line (1-2-2), OST 148's 3-0-3 against the workbook's labs. MED 121 is also run as a 12-week and a summer-only 8-week format. The North-Star goal is the owner's 56 a year, carried by three AAS and three Diploma classes of 19 a year (seed-offerings.ts)." },
  ] },
  // Roanoke-Chowan's Medical Assisting is the continuing-education MED 3300 from the college's
  // program-structure workbook (prisma/templates/ma-roanoke-chowan.json): 720 hours in two terms —
  // Part 1 in the fall (class and lab, Tue/Thu 5:30–9p plus online, up to 10 students) and Part 2
  // in the spring (class plus a precepted community-health clinical, one student per preceptor).
  // Stated North-Star goal: 9 medical assistants a year fully productive.
  { name: "Roanoke-Chowan Community College", short: "Roanoke-Chowan CC", kind: "Community college", city: "Ahoskie", serviceArea: "Hertford, Bertie, Gates & Northampton Counties, NC", families: [
    { name: "Medical Assisting", ...MA, description: "Medical Assisting (MED 3300 continuing education) from the college's program-structure workbook: 720 hours as Part 1 in the fall (class and lab, Tue/Thu evenings plus online) and Part 2 in the spring (class plus a precepted community-health clinical).", goals: flatGoal(9), programs: [], cnaAll: "roanokeChowan" },
  ] },
  // Craven's Nurse Aide Level I from the contractor's validated workbook (Craven_NA1_templates_v2_3.xlsx, 2026-10-29, after the
  // Oct 29 call with the program): five tracks — scripts/import-cna-pack.mjs → prisma/templates/cna-craven.json. The earlier
  // two-version pack is superseded. Drive-time bands 45 / 60 / 90 from the New Bern campus.
  { name: "Craven Community College", short: "Craven CC", kind: "Community college", city: "New Bern", serviceArea: "Craven, Pamlico & Jones Counties, NC", rings: { core: 45, one: 60, two: 90 }, families: [
    { name: "Nurse Aide (CNA)", ...NA, goals: goals(50), programs: [], cna: true, cnaAll: "craven",
      description: "Nurse Aide Level I (NAS 3240 day and NAS 3420 evening continuing education; the CCP high-school section's code not on record) in the five delivery models of the contractor's validated workbook (v2.3, 2026-10-29, after the Oct 29 call with the program): a 16-week day class and a 16-week night class of 16 (Katie: 16 is the real cap, 22 a one-time exception), a 16-week CCP high-school class of 10, and 13-week summer day and night classes of 16. Each adult track is 159.5 hours — 25 class and 25 lab sessions of 1.75 hours (two instructors on the module days Katie named, one otherwise; 4-hour days in the summer, the tests folded into module days), twelve 4-hour long-term-care clinical shifts of ten students with one instructor (the summer: nine 5-hour days and a 3-hour one), then a 1-hour final exam and 23 hours of post-clinical skills lab on campus — the college counts the exam and the skills lab in its 72-hour clinical bucket; the model carries them as class and lab on campus, not as site demand. The CCP track is 171 hours: 40 site hours and 19.5 hours of weekly asynchronous online work (day a placeholder; Katie alone teaches it). Faculty load from the rows' own policy: 29 of 40 on the adult tracks (the adjunct cap) and 40 of 40 on CCP (Katie's week). Still to confirm with Katie (the workbook's Findings sheet): day 9's instructor count, the night track's Tue/Wed/Thu, whether a Test 3 exists, the summer merge points and 3-hour final clinical day, the summer night times, whether the online hours count toward staffing; a 16-week name whose sessions end week 15 (weeks exclude holidays). The North-Star goal of 50 a year is the earlier placeholder; cohorts a year are not on record." },
  ] },
  // Lenoir's stated North-Star goal: 80 nurse aides a year reaching full productivity. Its Nurse Aide
  // Level I (NAS 3240 continuing ed) runs in the six delivery models of the college's program-structure
  // workbook (prisma/templates/cna-lenoir.json): Monday & Wednesday or Tuesday & Thursday, as a 20-week
  // evening class (5:30–9:30p), an 18-week or a 16-week daytime class (8a–2:30p / 8:30a–3p), each
  // class and lab up to 14 students and clinical groups of ten with an instructor. The college's real
  // cohort schedule — dates, days, times and rooms on campus and at the county centers — is in
  // seed-lenoir.ts, each cohort on the model it matches.
  { name: "Lenoir Community College", short: "Lenoir CC", kind: "Community college", city: "Kinston", serviceArea: "Lenoir, Greene & Jones Counties, NC", families: [
    { name: "Nurse Aide (CNA)", ...NA, description: "Nurse Aide Level I (NAS 3240 continuing education) in six delivery models from the college's program-structure workbook: Monday & Wednesday and Tuesday & Thursday classes run as 20-week evening, 18-week daytime and 16-week daytime offerings — on the Kinston campus and at the La Grange, Jones County and Greene County centers.", goals: flatGoal(80), programs: [], cna: true, cnaAll: "lenoir" },
  ] },
  // Carteret's workbook pack: all six Nurse Aide Level I delivery models from the college's
  // program-structure workbook (NAS 111 curriculum / NAS 3240 continuing ed). Stated goal: 55 a year fully productive.
  { name: "Carteret Community College", short: "Carteret CC", kind: "Community college", city: "Morehead City", serviceArea: "Carteret County, NC", families: [
    { name: "Nurse Aide (CNA)", ...NA, description: "Nurse Aide Level I (NAS 111 curriculum / NAS 3240 continuing education) in six delivery models from the college's program-structure workbook: 5-week and 6-week daytime, 8-week summer evening, 11-week daytime (Fri/Sat) and nighttime, and the 14-week high-school pre-apprenticeship.", goals: flatGoal(55), programs: [], cna: true, cnaAll: "carteret" },
  ] },
];

/** Institutions kept out of the workspace for now (definitions stay above so they can be
 *  switched back on by removing them from this list). */
export const PAUSED_INSTITUTIONS = new Set([
  "Beaufort County Community College", "Davidson-Davie Community College",
  "James Sprunt Community College",
]);

export async function seedInstitutions(prisma: PrismaClient, h: Helpers) {
  let institutions = 0, families = 0, programs = 0;
  for (const def of INSTITUTIONS.filter((d) => !PAUSED_INSTITUTIONS.has(d.name))) {
    const inst = await prisma.institution.create({ data: { name: def.name, shortName: def.short, kind: def.kind, city: def.city, state: "NC", serviceArea: def.serviceArea, ...(def.rings ? { ringCoreMinutes: def.rings.core, ringOneMinutes: def.rings.one, ringTwoMinutes: def.rings.two } : {}) } });
    institutions++;
    for (const f of def.families) {
      const occ = await prisma.occupation.upsert({ where: { institutionId_socCode: { institutionId: inst.id, socCode: f.soc } }, update: {}, create: { institutionId: inst.id, socCode: f.soc, title: f.occupation } });
      const goalPlan = goalPlanJson(f.goals, f.rates);
      const fam = await prisma.programFamily.create({ data: { institutionId: inst.id, occupationId: occ.id, name: f.name, description: f.description, goalPlan, clinicalModel: /Nurs/.test(f.name) ? "hours" : "hours" } });
      families++;
      if (f.cnaAll) {
        // Every delivery model in the college's own workbook pack, name for name.
        for (const tpl of h.cnaPacks[f.cnaAll]) { await h.createCnaProgram(inst.id, occ.id, fam.id, tpl); programs++; }
      } else if (f.cna) {
        // The standard Nurse Aide I term (the 6-week day model from Carteret's workbook pack).
        const tpl = h.cnaPacks.carteret.find((t) => /6-Week/i.test(t.name)) ?? h.cnaPacks.carteret[0];
        await h.createCnaProgram(inst.id, occ.id, fam.id, { ...tpl, name: "Nurse Aide I" });
        programs++;
      }
      const madeIds = new Map<string, string>();
      for (const p of f.programs) {
        if (isPack(p)) {
          // A template pack: the program, its class size, terms, courses and sessions as the file gives them.
          const prog = await h.createPackProgram(h.loadPack(p.pack), { institutionId: inst.id, occupationId: occ.id, familyId: fam.id, launchCadence: "ANNUAL", launchTerms: p.launch, monthsToFullProductivity: p.months ?? 6 });
          await prisma.program.update({ where: { id: prog.id }, data: { inventoryNote: p.note ?? null } });
          madeIds.set(prog.name, prog.id);
          programs++;
          continue;
        }
        const prog = await h.createProgram({ institutionId: inst.id, occupationId: occ.id, name: p.name, programType: p.type, credential: p.credential, terms: p.terms(h) });
        await prisma.program.update({ where: { id: prog.id }, data: { familyId: fam.id, launchCadence: "ANNUAL", launchTerms: p.launch, termSlots: "FALL,SPRING,SUMMER", defaultCohortSeats: p.seats, monthsToFullProductivity: p.months ?? 6, inventoryNote: p.note ?? null } });
        madeIds.set(p.name, prog.id);
        programs++;
      }
      // The join hints: a program whose offerings join another program's by default (the host listed in the same family).
      for (const p of f.programs) {
        if (!p.joins) continue;
        const own = madeIds.get(isPack(p) ? h.loadPack(p.pack).name : p.name); const host = madeIds.get(p.joins.program);
        if (!own || !host) throw new Error(`${f.name} at ${def.name}: the join hint names ${p.joins.program}, which is not a program of the family`);
        await prisma.program.update({ where: { id: own }, data: { joinsProgramId: host, joinsAtTermIndex: p.joins.atTermIndex, joinsHostTermIndex: p.joins.hostTermIndex } });
      }
    }
  }
  return { institutions, families, programs };
}
