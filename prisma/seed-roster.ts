// Dummy roster so assignments can be made on day one: campus rooms and labs,
// a full instructor / support-staff bench, preceptors attached to real
// partner sites (with agreement statuses set), and a handful of locked-in,
// calendarized offerings whose sections are waiting for people, rooms and sites.
// Every name here is invented.

import type { PrismaClient, Prisma } from "@prisma/client";
import { alignOffering } from "../src/lib/termalign";
import { DEFAULT_POLICIES } from "../src/lib/workload";
import { BENCHMARK_RATES, familyRatesOf } from "../src/lib/northstar";
import { solveLadder, type PlannedCounts } from "../src/lib/pipelinecounts";
import { STAGES } from "../src/lib/funnel";
import { planMeetings } from "../src/lib/calendarize";
import { parseHoursText } from "../src/lib/rooms";
import { sessionDate } from "../src/lib/term";
import { isOnlineSession } from "../src/lib/capacitymodel";
import { holidayMap } from "../src/lib/academiccalendar";
import { resolveHoliday, isHolidayRule, DEFAULT_HOLIDAY_RULE } from "../src/lib/holidayrule";
import { NOT_ARCHIVED, cohortStatusOn } from "../src/lib/cohortscope";
import { pickGrade, gpaOf } from "../src/lib/cohorthistory";
import { ENROLLED_AND_BEYOND } from "../src/lib/learners";
import { offeringName, shortTermProgram, campusLabel, programDetail, classYearNaming } from "../src/lib/offeringname";
import { joinedTermDates, bookingJoins, type JoinSpec } from "../src/lib/cohortjoin";
import { clinicalHostsFor } from "../src/lib/hosts";

const FIRST = ["Maria", "James", "Aisha", "Daniel", "Priya", "Marcus", "Elena", "Thomas", "Keisha", "Robert", "Sofia", "William", "Nadia", "Andre", "Grace", "Samuel", "Lena", "Victor", "Hannah", "Omar", "Claire", "Jordan", "Renee", "Miguel", "Tasha", "Peter", "Yolanda", "Chris", "Ingrid", "Devon", "Beatriz", "Nathan", "Carmen", "Louis", "Farah", "Isaac", "Monica", "Trevor", "Dana", "Kwame"];
const LAST = ["Alvarez", "Bennett", "Chen", "Dawson", "Ellis", "Foster", "Garcia", "Hughes", "Ibrahim", "Jenkins", "Kim", "Lopez", "Mitchell", "Nguyen", "Owens", "Patel", "Quinn", "Reyes", "Sullivan", "Torres", "Underwood", "Vance", "Walker", "Xiong", "Young", "Zimmerman", "Abbott", "Brooks", "Castillo", "Duncan", "Espinoza", "Franklin", "Grant", "Holloway", "Ivey", "Jacobs", "Kessler", "Lawson", "Morales", "Norris"];

function rng(seed: number) { let a = seed >>> 0; return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const emailOf = (name: string, domain: string) => name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".") + "@" + domain;

export async function seedRoster(prisma: PrismaClient, institutionId: string) {
  const rand = rng(20260817);
  const used = new Set<string>();
  const nextName = () => { for (;;) { const n = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`; if (!used.has(n)) { used.add(n); return n; } } };
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  // ── Campus rooms & labs ───────────────────────────────────────────────────
  const ROOMS: { name: string; kind: string; building: string; capacity: number; areaSqft: number; equipment?: string }[] = [
    ...[101, 102, 104, 108, 112, 120, 125, 130].map((n) => ({ name: `Kennedy Hall ${n}`, kind: "CLASSROOM", building: "Kennedy Hall", capacity: n % 3 === 0 ? 40 : 30, areaSqft: 780, equipment: "projector, whiteboard" })),
    ...[201, 204, 210, 215].map((n) => ({ name: `Blue Hall ${n}`, kind: "CLASSROOM", building: "Blue Hall", capacity: 24, areaSqft: 620, equipment: "projector, whiteboard" })),
    { name: "Health Sciences Lecture Hall", kind: "CLASSROOM", building: "Health Sciences", capacity: 90, areaSqft: 2100, equipment: "lecture capture, dual projectors" },
    { name: "Nursing Skills Lab A", kind: "LAB", building: "Health Sciences", capacity: 12, areaSqft: 1400, equipment: "8 hospital beds, med carts, task trainers" },
    { name: "Nursing Skills Lab B", kind: "LAB", building: "Health Sciences", capacity: 12, areaSqft: 1400, equipment: "8 hospital beds, IV trainers" },
    { name: "Simulation Suite 1", kind: "SIM", building: "Health Sciences", capacity: 8, areaSqft: 900, equipment: "high-fidelity manikin, control room, debrief room" },
    { name: "Simulation Suite 2", kind: "SIM", building: "Health Sciences", capacity: 8, areaSqft: 900, equipment: "birthing simulator, pediatric manikin" },
    { name: "Mock OR 1", kind: "LAB", building: "Health Sciences", capacity: 10, areaSqft: 1000, equipment: "OR table, back tables, sterile core, scrub sinks" },
    { name: "Mock OR 2", kind: "LAB", building: "Health Sciences", capacity: 10, areaSqft: 1000, equipment: "OR table, laparoscopic tower" },
    { name: "Sterile Processing Lab", kind: "LAB", building: "Health Sciences", capacity: 12, areaSqft: 800, equipment: "autoclave, ultrasonic cleaner, instrument sets" },
    { name: "Radiography Energized Lab", kind: "LAB", building: "Health Sciences", capacity: 8, areaSqft: 1200, equipment: "energized x-ray room, phantoms, CR/DR readers" },
    { name: "Radiography Positioning Lab", kind: "LAB", building: "Health Sciences", capacity: 12, areaSqft: 900, equipment: "non-energized tube stands, positioning aids" },
    { name: "Computer Lab 1", kind: "OTHER", building: "Kennedy Hall", capacity: 28, areaSqft: 900, equipment: "28 workstations, EHR sandbox" },
    { name: "Computer Lab 2", kind: "OTHER", building: "Blue Hall", capacity: 24, areaSqft: 800, equipment: "24 workstations" },
    { name: "Anatomy & Physiology Lab", kind: "LAB", building: "Van Dusen Hall", capacity: 24, areaSqft: 1300, equipment: "anatomical models, microscopes" },
    { name: "Van Dusen Hall 140", kind: "CLASSROOM", building: "Van Dusen Hall", capacity: 36, areaSqft: 850, equipment: "projector" },
    { name: "Van Dusen Hall 142", kind: "CLASSROOM", building: "Van Dusen Hall", capacity: 36, areaSqft: 850, equipment: "projector" },
    // The rooms the program sheets actually name (Kennedy Hall 102 / 104 are above).
    { name: "Kennedy Hall 147", kind: "LAB", building: "Kennedy Hall", capacity: 26, areaSqft: 1100, equipment: "radiography positioning lab" },
    { name: "Kennedy Hall 148", kind: "CLASSROOM", building: "Kennedy Hall", capacity: 24, areaSqft: 700, equipment: "projector, whiteboard" },
    { name: "Kennedy Hall Lab 129", kind: "LAB", building: "Kennedy Hall", capacity: 20, areaSqft: 900, equipment: "surgical technology lab" },
  ];
  // Campus → buildings → rooms. Open hours are structured per weekday (not
  // free text), and each room's fixed equipment is its own inventory row.
  const campus = (await prisma.campus.findFirst({ where: { institutionId }, orderBy: { createdAt: "asc" } })) ?? (await prisma.campus.create({ data: { institutionId, name: "Main Campus", city: "Pinehurst", state: "NC", isMain: true } }));
  const buildingIds = new Map<string, string>();
  for (const [name, code] of [["Kennedy Hall", "KH"], ["Blue Hall", "BH"], ["Health Sciences", "HS"], ["Van Dusen Hall", "VD"]] as const) {
    const b = await prisma.building.create({ data: { institutionId, campusId: campus.id, name, code } });
    buildingIds.set(name, b.id);
  }
  const HOURS_TEXT = "Mon–Fri 7:30a–9:30p · Sat 8a–2p";
  const spans = parseHoursText(HOURS_TEXT);
  const EQUIP_OF: Record<string, { name: string; category: string; mobility: string; quantity?: number }[]> = {
    "Nursing Skills Lab A": [{ name: "Hospital bed", category: "Medical device", mobility: "fixed", quantity: 8 }, { name: "Medication cart", category: "Medical device", mobility: "mobile", quantity: 2 }, { name: "Task trainer set", category: "Simulation", mobility: "portable", quantity: 4 }],
    "Nursing Skills Lab B": [{ name: "Hospital bed", category: "Medical device", mobility: "fixed", quantity: 8 }, { name: "IV trainer arm", category: "Simulation", mobility: "portable", quantity: 6 }],
    "Simulation Suite 1": [{ name: "High-fidelity adult manikin", category: "Simulation", mobility: "mobile" }, { name: "Sim control-room AV", category: "AV / IT", mobility: "fixed" }],
    "Simulation Suite 2": [{ name: "Birthing simulator", category: "Simulation", mobility: "mobile" }, { name: "Pediatric manikin", category: "Simulation", mobility: "mobile" }],
    "Mock OR 1": [{ name: "OR table", category: "Medical device", mobility: "fixed" }, { name: "Back table", category: "Furniture", mobility: "mobile", quantity: 2 }, { name: "Scrub sink", category: "Sterile processing", mobility: "fixed", quantity: 2 }],
    "Mock OR 2": [{ name: "OR table", category: "Medical device", mobility: "fixed" }, { name: "Laparoscopic tower", category: "Medical device", mobility: "mobile" }],
    "Sterile Processing Lab": [{ name: "Autoclave", category: "Sterile processing", mobility: "fixed" }, { name: "Ultrasonic cleaner", category: "Sterile processing", mobility: "fixed" }, { name: "Instrument set", category: "Sterile processing", mobility: "portable", quantity: 12 }],
    "Radiography Energized Lab": [{ name: "Energized x-ray unit", category: "Imaging", mobility: "fixed" }, { name: "Radiographic phantom", category: "Imaging", mobility: "portable", quantity: 3 }, { name: "CR/DR reader", category: "Imaging", mobility: "fixed" }],
    "Radiography Positioning Lab": [{ name: "Non-energized tube stand", category: "Imaging", mobility: "fixed", quantity: 2 }, { name: "Positioning aids kit", category: "Imaging", mobility: "portable", quantity: 4 }],
    "Computer Lab 1": [{ name: "Workstation", category: "Computing", mobility: "fixed", quantity: 28 }],
    "Computer Lab 2": [{ name: "Workstation", category: "Computing", mobility: "fixed", quantity: 24 }],
    "Anatomy & Physiology Lab": [{ name: "Anatomical model set", category: "Lab bench", mobility: "portable", quantity: 6 }, { name: "Microscope", category: "Lab bench", mobility: "portable", quantity: 24 }],
    "Health Sciences Lecture Hall": [{ name: "Lecture-capture system", category: "AV / IT", mobility: "fixed" }, { name: "Projector", category: "AV / IT", mobility: "fixed", quantity: 2 }],
  };
  for (const r of ROOMS) {
    const num = /(\d+)$/.exec(r.name)?.[1] ?? null;
    const f = await prisma.facility.create({ data: {
      institutionId, ...r, buildingId: buildingIds.get(r.building) ?? null, roomNumber: num, floor: num ? String(num[0]) : null,
      hours: HOURS_TEXT, availability: "open for scheduling", status: "active",
      openHours: { create: spans.map((s) => ({ dayOfWeek: s.dayOfWeek, openTime: s.openTime, closeTime: s.closeTime })) },
    } });
    const eq = EQUIP_OF[r.name] ?? (r.equipment?.includes("projector") ? [{ name: "Projector", category: "AV / IT", mobility: "fixed" }, { name: "Whiteboard", category: "Furniture", mobility: "fixed" }] : []);
    for (const e of eq) await prisma.equipment.create({ data: { institutionId, name: e.name, category: e.category, mobility: e.mobility, quantity: e.quantity ?? 1, homeFacilityId: f.id, buildingId: buildingIds.get(r.building) ?? null, status: "in service" } });
  }
  // A couple of shared mobile units that live at the building level and get placed per term.
  const hsId = buildingIds.get("Health Sciences") ?? null;
  const portableXray = await prisma.equipment.create({ data: { institutionId, name: "Portable x-ray unit", category: "Imaging", mobility: "mobile", quantity: 1, buildingId: hsId, status: "in service" } });
  await prisma.equipment.create({ data: { institutionId, name: "Ultrasound cart", category: "Imaging", mobility: "mobile", quantity: 1, buildingId: hsId, status: "in service" } });
  const rooms = await prisma.facility.findMany({ where: { institutionId, status: "active" }, select: { id: true, name: true, kind: true, capacity: true } });
  const energized = rooms.find((r) => r.name === "Radiography Energized Lab");
  if (energized) await prisma.equipmentAssignment.create({ data: { equipmentId: portableXray.id, facilityId: energized.id, quantity: 1, note: "Parked here between clinical demos." } });

  // ── Partner sites: agreement statuses & slots ─────────────────────────────
  const employers = await prisma.employer.findMany({ where: { institutionId }, include: { units: { select: { unitCategory: true } }, assets: { select: { settingCode: true } } } });
  // Asset setting → the unit category its preceptors are titled by (new sites carry assets, not units).
  const CAT_OF_SETTING: Record<string, string> = { GEN: "Imaging", CT: "Imaging", MRI: "Imaging", US: "Imaging", MAMMO: "Imaging", FLUORO: "Imaging", PORT: "Imaging", ED: "Emergency", OR: "Surgical", BEDS: "Inpatient beds", ICU: "Inpatient beds", OB: "Inpatient beds", PEDS: "Inpatient beds", LTC: "Long-term care beds", ALF: "Adult care beds", BH: "Behavioral health", AMB: "Ambulatory office", DENT: "Ambulatory office", PHARM: "Ambulatory office", REHAB: "Ambulatory office", LAB: "Laboratory", PH: "Community", HH: "Community", HOSP: "Community", EMS: "Community", DIAL: "Ambulatory office" };
  const isHospital = (e: typeof employers[number]) => (e.licensedBeds ?? 0) > 0 || (e.operatingRooms ?? 0) > 0;
  const isLtc = (e: typeof employers[number]) => (e.nursingHomeBeds ?? 0) > 0 || (e.adultCareBeds ?? 0) > 0;
  const hospitals = employers.filter((e) => e.status === "active" && isHospital(e)).sort((a, b) => (b.licensedBeds ?? 0) - (a.licensedBeds ?? 0));
  const ltcs = employers.filter((e) => e.status === "active" && !isHospital(e) && isLtc(e)).sort((a, b) => (b.nursingHomeBeds ?? 0) - (a.nursingHomeBeds ?? 0));
  const offices = employers.filter((e) => e.status === "active" && !isHospital(e) && !isLtc(e));
  const plan: { id: string; agreementStatus: string; wblSlots: number; notes: string }[] = [];
  hospitals.forEach((e, i) => plan.push({ id: e.id, agreementStatus: i < 5 ? "secured" : i < 8 ? "asked" : i < 11 ? "prospect" : "none", wblSlots: i < 5 ? 12 : 8, notes: i < 5 ? "Affiliation agreement on file through 2028." : i < 8 ? "Agreement sent to education dept.; awaiting signature." : "" }));
  ltcs.forEach((e, i) => plan.push({ id: e.id, agreementStatus: i < 6 ? "secured" : i < 9 ? "asked" : i < 12 ? "prospect" : "none", wblSlots: i < 6 ? 6 : 4, notes: i < 6 ? "NATCEP-eligible; agreement on file." : "" }));
  offices.forEach((e, i) => plan.push({ id: e.id, agreementStatus: i < 5 ? "secured" : i < 8 ? "asked" : i < 10 ? "prospect" : "none", wblSlots: i < 5 ? 3 : 2, notes: i < 5 ? "Hosts MA externs; agreement on file." : "" }));
  // A site that already carries an agreement (the Sandhills site seed sets them) keeps it; the plan only fills in the rest.
  for (const p of plan) {
    const cur = employers.find((x) => x.id === p.id)!;
    if (cur.agreementStatus && cur.agreementStatus !== "none") { p.agreementStatus = cur.agreementStatus; continue; }
    await prisma.employer.update({ where: { id: p.id }, data: { agreementStatus: p.agreementStatus, wblSlots: p.wblSlots, agreementNotes: p.notes || null } });
  }

  // ── Instructors & support staff ───────────────────────────────────────────
  const INSTRUCTORS: { title: string; count: number; types: string[] }[] = [
    { title: "Surgical Technology Instructor, CST", count: 4, types: ["full-time", "full-time", "part-time", "adjunct"] },
    { title: "Surgical Technology Clinical Coordinator, CST, CSFA", count: 1, types: ["full-time"] },
    { title: "Radiography Instructor, RT(R)", count: 5, types: ["full-time", "full-time", "full-time", "part-time", "adjunct"] },
    { title: "Radiography Clinical Coordinator, RT(R)(CT)", count: 1, types: ["full-time"] },
    { title: "Nursing Instructor, RN, MSN", count: 6, types: ["full-time", "full-time", "full-time", "part-time", "adjunct", "adjunct"] },
    { title: "Anatomy & Physiology Instructor", count: 2, types: ["full-time", "adjunct"] },
    { title: "Simulation Educator, RN", count: 2, types: ["full-time", "part-time"] },
    { title: "Clinical Placement Coordinator", count: 1, types: ["full-time"] },
  ];
  const people: { institutionId: string; name: string; role: string; title: string; email: string; employmentType: string; active: boolean; employerId?: string | null; startDate: Date }[] = [];
  for (const g of INSTRUCTORS) for (let i = 0; i < g.count; i++) {
    const name = nextName();
    people.push({ institutionId, name, role: /Coordinator/.test(g.title) ? "coordinator" : "instructor", title: g.title, email: emailOf(name, "sandhills.edu"), employmentType: g.types[i] ?? "adjunct", active: true, startDate: new Date(Date.UTC(2015 + Math.floor(rand() * 10), 7, 1)) });
  }
  const SUPPORT = ["Skills Lab Assistant", "Simulation Technician", "Sterile Processing Lab Technician", "Radiography Lab Technologist", "Health Sciences Lab Coordinator", "Academic Support Specialist"];
  for (const t of SUPPORT) { const name = nextName(); people.push({ institutionId, name, role: "support", title: t, email: emailOf(name, "sandhills.edu"), employmentType: pick(["full-time", "part-time"]), active: true, startDate: new Date(Date.UTC(2018 + Math.floor(rand() * 7), 0, 15)) }); }

  // ── Preceptors, attached to secured / asked sites, titled by what the site hosts ──
  const TITLE_BY_CATEGORY: Record<string, string[]> = {
    "Surgical": ["OR RN, Preceptor", "CST, Preceptor", "CSFA, Preceptor", "OR Charge Nurse"],
    "Inpatient beds": ["RN, Med-Surg", "RN, Telemetry", "RN, ICU", "RN, Pediatrics", "RN, Labor & Delivery"],
    "Emergency": ["RN, Emergency Department", "ED Charge Nurse"],
    "Imaging": ["Radiologic Technologist, RT(R)", "RT(R)(CT)", "Lead Radiographer", "MRI Technologist"],
    "Laboratory": ["MLT, Clinical Laboratory", "Phlebotomy Supervisor"],
    "Long-term care beds": ["LPN, Skilled Nursing", "RN, SNF Unit Manager", "Nurse Aide Preceptor, CNA II"],
    "Adult care beds": ["Resident Care Coordinator", "LPN, Adult Care"],
    "Behavioral health": ["RN, Behavioral Health"],
    "Ambulatory office": ["CMA (AAMA), Office Preceptor", "Office RN", "Practice Manager"],
    "Community": ["Community Health Nurse", "Public Health RN"],
  };
  const siteList = plan.filter((p) => p.agreementStatus === "secured" || p.agreementStatus === "asked");
  for (const p of siteList) {
    const e = employers.find((x) => x.id === p.id)!;
    const cats = [...new Set([...e.units.map((u) => u.unitCategory), ...e.assets.map((a) => CAT_OF_SETTING[a.settingCode]).filter((c): c is string => !!c)])];
    const n = p.agreementStatus === "secured" ? (isHospital(e) ? 6 : 3) : (isHospital(e) ? 3 : 2);
    for (let i = 0; i < n; i++) {
      const cat = cats.length ? cats[i % cats.length] : isHospital(e) ? "Inpatient beds" : isLtc(e) ? "Long-term care beds" : "Ambulatory office";
      const titles = TITLE_BY_CATEGORY[cat] ?? ["Preceptor"];
      const name = nextName();
      people.push({ institutionId, name, role: "preceptor", title: `${titles[i % titles.length]} — ${e.name}`, email: emailOf(name, e.organization ? e.organization.toLowerCase().replace(/[^a-z]/g, "").slice(0, 14) + ".org" : "partner.org"), employmentType: "preceptor", active: true, employerId: e.id, startDate: new Date(Date.UTC(2019 + Math.floor(rand() * 6), 2, 1)) });
    }
  }
  await prisma.person.createMany({ data: people });

  // ── Locked-in, calendarized offerings — sections waiting to be staffed ────
  // Each offering carries the family's whole-year North-Star goal and, exactly
  // like lock-in, inherits the family's talent-pipeline rates unless it states
  // its own — so the Fall 2026 cohorts land on the funnel's 41 and 19 enrolled.
  // Every class the goal ladders count on, each on the college's Fall first day.
  // Surgical Technology: the Classes of 2026 and 2027 (graduated / in program) are small — 8 enrolled,
  // 6 completing, 6 productive workers each (a 75% completion rate, everyone after that retained); from
  // the Class of 2028 on, 14 a year at the family's rates (19 seats), one class a year.
  // Radiography: the Classes of 2026 and 2027 (15 productive workers each; graduated / in program) and,
  // for the 30-a-year goals of 2028, 2029 and 2030, TWO Fall classes a year of 15 each at a 90% completion
  // rate (about 21 seats each): the program's maximum cohort is 23, so one class cannot carry 30.
  // The small Surgical Technology classes as the partner stated them, in counts: 8 enrolled → 6 completing → 6 licensed → 6 placed → 6 productive.
  const small: PlannedCounts = { enrolled: 8, completing: 6, licensed: 6, placed: 6, productive: 6 };
  const offerings = await seedOfferings(prisma, institutionId, [
    { program: "Surgical Technology", start: "2024-08-19", goal: 6, counts: small },
    { program: "Surgical Technology", start: "2025-08-18", goal: 6, counts: small },
    { program: "Surgical Technology", start: "2026-08-17", goal: 14 },
    { program: "Surgical Technology", start: "2027-08-16", goal: 14 },
    { program: "Surgical Technology", start: "2028-08-21", goal: 14 },
    { program: "Radiography", start: "2024-08-19", goal: 15 },
    { program: "Radiography", start: "2025-08-18", goal: 15 },
    { program: "Radiography", start: "2026-08-17", goal: 15, rates: { completionRate: 0.9 } },
    { program: "Radiography", start: "2026-08-17", goal: 15, rates: { completionRate: 0.9 } },
    { program: "Radiography", start: "2027-08-16", goal: 15, rates: { completionRate: 0.9 } },
    { program: "Radiography", start: "2027-08-16", goal: 15, rates: { completionRate: 0.9 } },
    { program: "Radiography", start: "2028-08-21", goal: 15, rates: { completionRate: 0.9 } },
    { program: "Radiography", start: "2028-08-21", goal: 15, rates: { completionRate: 0.9 } },
  ]);

  return {
    rooms: rooms.length,
    instructors: people.filter((p) => p.role === "instructor" || p.role === "coordinator").length,
    support: people.filter((p) => p.role === "support").length,
    preceptors: people.filter((p) => p.role === "preceptor").length,
    secured: plan.filter((p) => p.agreementStatus === "secured").length,
    asked: plan.filter((p) => p.agreementStatus === "asked").length,
    offerings,
  };
}

/** Lock in offerings of an institution's programs, exactly like the lock-in action: a planned
 *  cohort per entry, dated on the institution's calendar (term starts and ends, course windows),
 *  with its funnel stage targets derived from the goal through the family's pipeline rates.
 *  `seats` pins the planned seats (a Nurse Aide I class is capped by its template) — otherwise
 *  the capacity the goal works back to. Named "Class of <end year>" (numbered when repeated). */
/** Instructors for a college whose clinical sessions are instructor-led (the Nurse Aide colleges): per program family, as
 *  many as the classes that have started ever needed at once — the peak of their clinical sections meeting on the same
 *  weekday and start time in overlapping terms — and never fewer than four, titled so the family's staffing filters match,
 *  on a full-time / part-time / adjunct mix. Projected classes are not sized for: where they outrun the bench the scheduler
 *  and the exception queue say so, as they would for a real college. A college that already has an active instructor, or none of whose clinical sessions needs a
 *  whole instructor, is left alone. Every name is invented and never repeats one already at the college (a shared dummy
 *  name would merge two people in every report). */
export async function seedInstructors(prisma: PrismaClient, institutionId: string): Promise<number> {
  const inst = await prisma.institution.findUnique({ where: { id: institutionId }, select: { name: true, shortName: true, people: { where: { role: "instructor", active: true }, select: { id: true } } } });
  if (!inst || inst.people.length) return 0;
  const families = await prisma.programFamily.findMany({
    where: { institutionId, programs: { some: { terms: { some: { courses: { some: { sessions: { some: { kind: "CLINICAL", facultyNeeded: { gte: 1 } } } } } } } } } },
    orderBy: { name: "asc" }, select: { id: true, name: true },
  });
  if (!families.length) return 0;
  const used = new Set((await prisma.person.findMany({ where: { institutionId }, select: { name: true } })).map((p) => p.name));
  const rand = rng([...institutionId].reduce((a, ch) => a + ch.charCodeAt(0), 7));
  const nextName = () => { for (;;) { const n = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`; if (!used.has(n)) { used.add(n); return n; } } };
  const domain = (inst.shortName ?? inst.name).toLowerCase().replace(/community college/g, "cc").replace(/[^a-z]/g, "") + ".edu";
  const credential = (family: string) => (/nurse aide|nursing/i.test(family) ? "RN" : /medical assist/i.test(family) ? "CMA (AAMA)" : null);
  const types = ["full-time", "full-time", "part-time", "adjunct"];
  // Peak concurrency per family: every started offering's instructor-led clinical sessions, each with the sections its
  // roster sits in, on the dated term the session's course runs in; sections on the same weekday and start time whose
  // terms overlap need distinct instructors.
  const offerings = await prisma.cohort.findMany({
    where: { program: { institutionId }, ...NOT_ARCHIVED, startDate: { lte: new Date() } },
    select: { cohortTerms: { select: { termId: true, startDate: true, endDate: true } }, students: { select: { sections: { where: { kind: "CLINICAL" }, select: { courseId: true, sectionIndex: true } } } }, program: { select: { familyId: true, terms: { select: { id: true, courses: { select: { id: true, sessions: { where: { kind: "CLINICAL", facultyNeeded: { gte: 1 } }, select: { dayOfWeek: true, startTime: true, deliveryMode: true, location: true } } } } } } } } },
  });
  const peakOf = new Map<string, number>();
  const bySlot = new Map<string, { start: number; end: number }[]>();
  for (const co of offerings) {
    const fam = co.program.familyId; if (!fam) continue;
    for (const t of co.program.terms) {
      const ct = co.cohortTerms.find((x) => x.termId === t.id);
      if (!ct?.startDate || !ct.endDate) continue;
      for (const c of t.courses) {
        const sections = Math.max(1, new Set(co.students.flatMap((s) => s.sections.filter((x) => x.courseId === c.id).map((x) => x.sectionIndex))).size);
        // A course's weekly sessions on the same weekday and start time fall on different dates: one slot per course, not one per week.
        for (const slot of new Set(c.sessions.filter((s) => s.dayOfWeek && !isOnlineSession(s.deliveryMode, s.location)).map((s) => `${s.dayOfWeek}|${s.startTime ?? ""}`))) {
          const k = `${fam}|${slot}`;
          const l = bySlot.get(k) ?? []; for (let i = 0; i < sections; i++) l.push({ start: ct.startDate.getTime(), end: ct.endDate.getTime() }); bySlot.set(k, l);
        }
      }
    }
  }
  for (const [k, list] of bySlot) {
    const fam = k.split("|")[0];
    const events = list.flatMap((w) => [{ t: w.start, d: 1 }, { t: w.end, d: -1 }]).sort((a, b) => a.t - b.t || a.d - b.d);
    let open = 0, peak = 0; for (const e of events) { open += e.d; peak = Math.max(peak, open); }
    peakOf.set(fam, Math.max(peakOf.get(fam) ?? 0, peak));
  }
  const rows = families.flatMap((f) => Array.from({ length: Math.max(types.length, peakOf.get(f.id) ?? 0) }, (_, i) => {
    const name = nextName(); const cred = credential(f.name);
    return { institutionId, name, role: "instructor", title: `${f.name} Instructor${cred ? `, ${cred}` : ""}`, email: emailOf(name, domain), employmentType: types[i] ?? (i % 2 ? "adjunct" : "part-time"), active: true, startDate: new Date(Date.UTC(2016 + Math.floor(rand() * 9), 7, 1)) };
  }));
  await prisma.person.createMany({ data: rows });
  return rows.length;
}

/** One offering to seed: the program by name, its first day, its goal share, and what the college or the plan states for the class. */
export type OfferingSpec = { program: string; start: string; goal: number; seats?: number; /** This offering's own talent-pipeline rates, over the family's (a planned class at a 90% completion rate). */ rates?: Partial<typeof BENCHMARK_RATES>; /** The counts stated for the class by pipeline stage (enrolled, completing, …); the rest derives. */ counts?: PlannedCounts; /** Where it meets: a campus of the college by name (default: the main campus). */ campus?: string; locationNote?: string; code?: string;
  /** Shared sections (lib/cohortjoin): the offering of another program of the family this one joins — by program name and first day, listed before it — from which of its terms, onto which of the host's. */
  joins?: { program: string; start: string; atTermIndex: number; hostTermIndex: number } };
export async function seedOfferings(prisma: PrismaClient, institutionId: string, offerings: OfferingSpec[]): Promise<number> {
  const inst = await prisma.institution.findUnique({ where: { id: institutionId }, select: { springStart: true, summerStart: true, fallStart: true, academicEvents: { select: { date: true, endDate: true, label: true, kind: true, season: true } } } });
  const anchors = { springStart: inst?.springStart ?? "01-08", summerStart: inst?.summerStart ?? "05-28", fallStart: inst?.fallStart ?? "08-15" };
  // The college's coded calendar dates the terms (semester ends, session starts, holidays), exactly as lock-in does.
  const events = (inst?.academicEvents ?? []).map((e) => ({ iso: e.date.toISOString().slice(0, 10), endIso: e.endDate?.toISOString().slice(0, 10) ?? null, label: e.label, kind: e.kind, season: e.season }));
  const campuses = await prisma.campus.findMany({ where: { institutionId }, orderBy: [{ isMain: "desc" }, { createdAt: "asc" }], select: { id: true, name: true, city: true, isMain: true } });
  let made = 0;
  // The offerings made here, by program and first day, so a later spec can join one (a host is listed before its joiners).
  const madeByKey = new Map<string, { id: string; terms: { index: number; startIso: string; endIso: string | null }[] }>();
  for (const o of offerings) {
    const program = await prisma.program.findFirst({ where: { institutionId, name: o.program }, include: { family: { select: { goalPlan: true } }, terms: { orderBy: { index: "asc" } }, cohorts: { select: { name: true } } } });
    if (!program) continue;
    // A joiner's shared terms take the host's dates; its courses the host also carries are the host's sections.
    let join: JoinSpec | null = null; let joinedDates: Record<string, { startIso: string; endIso: string | null }> = {};
    if (o.joins) {
      const key = `${o.joins.program}|${o.joins.start}`;
      let host = madeByKey.get(key);
      if (!host) {
        const row = await prisma.cohort.findFirst({ where: { program: { institutionId, name: o.joins.program }, startDate: new Date(o.joins.start + "T00:00:00Z") }, select: { id: true, cohortTerms: { select: { startDate: true, endDate: true, term: { select: { index: true } } } } } });
        if (row) host = { id: row.id, terms: row.cohortTerms.filter((ct) => ct.startDate).map((ct) => ({ index: ct.term.index, startIso: ct.startDate!.toISOString().slice(0, 10), endIso: ct.endDate?.toISOString().slice(0, 10) ?? null })) };
      }
      if (!host) throw new Error(`${o.program} ${o.start} joins ${o.joins.program} ${o.joins.start}, which must be seeded before it`);
      join = { hostCohortId: host.id, atTermIndex: o.joins.atTermIndex, hostTermIndex: o.joins.hostTermIndex };
      const jt = joinedTermDates(join, program.terms.map((t) => ({ id: t.id, index: t.index })), host.terms);
      if (jt.missing.length) throw new Error(`${o.program} ${o.start}: its term${jt.missing.length > 1 ? "s" : ""} ${jt.missing.join(", ")} run past ${o.joins.program}'s last term`);
      joinedDates = jt.dates;
    }
    // Names are unique across the family (one delivery model per program at the Nurse Aide colleges), the model's label telling two same-month runs apart.
    const familyNames = program.familyId ? (await prisma.cohort.findMany({ where: { program: { familyId: program.familyId } }, select: { name: true } })).map((c) => c.name) : program.cohorts.map((c) => c.name);
    const campus = (o.campus ? campuses.find((c) => c.name === o.campus) : null) ?? campuses.find((c) => c.isMain) ?? campuses[0] ?? null;
    let rates = familyRatesOf(program.family?.goalPlan);
    if (o.rates) rates = { ...rates, ...o.rates };
    // Planned the way lock-in plans: the counts stated for the class stand, the rest derives from the family's rates.
    const solved = solveLadder({ goal: o.goal, rates, counts: o.counts, numTerms: Math.max(1, program.terms.length) });
    const t = solved.ladder;
    const capacity = o.seats ?? t.enrolled;
    // Same alignment engine as lock-in: term starts/ends and course windows on the institution's calendar.
    const courses = await prisma.course.findMany({ where: { term: { programId: program.id } }, select: { id: true, code: true, name: true, termId: true, sessions: { select: { week: true } } } });
    const aligned = alignOffering({ startIso: o.start, terms: program.terms.map((t) => ({ id: t.id, index: t.index, name: t.name, semester: t.semester, startWeek: t.startWeek, endWeek: t.endWeek })), courses, anchors, events, manual: joinedDates, calendarMode: program.calendarMode === "continuous" ? "continuous" : "semester" });
    // A joiner whose first term is the host's starts on the host's day.
    const startIso = aligned.terms[0] && joinedDates[aligned.terms[0].termId] ? aligned.terms[0].startIso : o.start;
    const lastEnd = aligned.terms.map((t) => t.endIso).sort().at(-1)!;
    // Named the way lock-in names an offering: by class year, or by start month and place for a short-term program.
    const spanWeeks = program.terms.reduce((n, t) => n + ((t.endWeek ?? 16) - (t.startWeek ?? 1) + 1), 0);
    // A family that runs more than one class-year program names each class by its credential too (Albemarle's AAS and
    // Diploma), or by its track where the siblings share a credential (Cape Fear's four AAS nursing tracks).
    const siblings = program.familyId ? await prisma.program.findMany({ where: { familyId: program.familyId, id: { not: program.id } }, select: { launchCadence: true, credential: true, terms: { select: { startWeek: true, endWeek: true } } } }) : [];
    const naming = classYearNaming(program, siblings.map((s) => ({ credential: s.credential, shortTerm: shortTermProgram({ launchCadence: s.launchCadence, spanWeeks: s.terms.reduce((n, t) => n + ((t.endWeek ?? 16) - (t.startWeek ?? 1) + 1), 0) }) })));
    const name = offeringName({ shortTerm: shortTermProgram({ launchCadence: program.launchCadence, spanWeeks }), startIso, endIso: lastEnd, campus: campusLabel(campus), detail: programDetail(program.name), ...naming, existing: familyNames });
    const startD = new Date(startIso + "T00:00:00Z");
    // An offering whose first day has passed is running, one whose last day has passed is completed; one still ahead is planned (recruiting).
    const endIso = aligned.terms.map((t) => t.endIso).sort().at(-1)!;
    const status = cohortStatusOn(startIso, endIso, new Date().toISOString().slice(0, 10));
    const cohort = await prisma.cohort.create({ data: { programId: program.id, name, status, startDate: startD, entryYear: startD.getUTCFullYear(), isExplicit: true, plannedSeats: Math.round(capacity), pipelineRates: JSON.stringify({ goal: solved.goal, rates: solved.rates, ownRates: o.rates ?? {}, termOverrides: o.seats != null ? [o.seats] : [], counts: o.counts ?? {} }), campusId: campus?.id ?? null, locationNote: o.locationNote ?? null, code: o.code ?? null, joinsCohortId: join?.hostCohortId ?? null, joinsAtTermIndex: join?.atTermIndex ?? null, joinsHostTermIndex: join?.hostTermIndex ?? null } });
    const stageTargets: Record<string, number> = { interested: t.interested, qualified: t.qualified, offered: t.offered, enrolled: capacity, completing: t.completing, licensed: t.licensed, placed: t.placed, productive: t.productive };
    await prisma.funnelStage.createMany({ data: STAGES.map((s, i) => ({ cohortId: cohort.id, stageKey: s.key, sortOrder: i, label: s.label, targetNumber: stageTargets[s.key] ?? 0 })) });
    await prisma.cohortTerm.createMany({ data: aligned.terms.map((t) => ({ cohortId: cohort.id, termId: t.termId, startDate: new Date(t.startIso + "T00:00:00Z"), endDate: new Date(t.endIso + "T00:00:00Z"), source: joinedDates[t.termId] ? "joined" : t.startSource, semester: t.semester.split(" ")[0] })) });
    await prisma.cohortCourseDates.createMany({ data: aligned.courses.map((c) => ({ cohortId: cohort.id, courseId: c.courseId, startDate: new Date(c.startIso + "T00:00:00Z"), endDate: new Date(c.endIso + "T00:00:00Z"), auto: true })) });
    program.cohorts.push({ name });
    madeByKey.set(`${o.program}|${o.start}`, { id: cohort.id, terms: aligned.terms.map((t) => ({ index: t.index, startIso: t.startIso, endIso: t.endIso })) });
    made++;
  }
  return made;
}

/** Calendarize every planned / active offering of the institution: one weekly booking
 *  per course × session type × section, in campus rooms and at partner sites. Runs
 *  AFTER the clinical models load, so clinical sections are placed against the
 *  families' FINAL site agreements — never against a transient status. Re-plans
 *  from scratch (existing bookings are replaced). */
export async function seedOfferingMeetings(prisma: PrismaClient, institutionId: string) {
  const rooms = await prisma.facility.findMany({ where: { institutionId, status: "active" }, select: { id: true, name: true, kind: true, capacity: true } });
  const cohorts = await prisma.cohort.findMany({
    where: { program: { institutionId }, ...NOT_ARCHIVED },
    include: {
      cohortTerms: { select: { termId: true, startDate: true, endDate: true } },
      program: { select: { familyId: true, defaultCohortSeats: true, terms: { orderBy: { index: "asc" }, include: { courses: { include: { sessions: { select: { kind: true, maxStudents: true, lengthHours: true, dayOfWeek: true, startTime: true, endTime: true, sectionTimes: true, deliveryMode: true, clinicalMode: true, location: true, rotationType: true } } } } } } } },
    },
  });
  const secured = (await prisma.employer.findMany({ where: { institutionId, status: "active", agreementStatus: "secured" }, select: { id: true } })).map((e) => e.id);
  // Shared sections: a host's sections are sized for the students sitting in from its joiners; a joiner books nothing for
  // the courses the host holds (lib/cohortjoin).
  const joins = await bookingJoins(prisma, { program: { institutionId }, ...NOT_ARCHIVED });
  let meetings = 0, offerings = 0;
  for (const co of cohorts) {
    if (!co.cohortTerms.length) continue;
    const { hosts, rotations } = await clinicalHostsFor(institutionId, co.program.familyId);
    const ctById = new Map(co.cohortTerms.map((ct) => [ct.termId, ct]));
    const rows = planMeetings({
      cohortId: co.id, seats: Math.round(co.plannedSeats ?? co.program.defaultCohortSeats ?? 30), cohortStartMs: co.startDate?.getTime() ?? null,
      seatsByTerm: joins.get(co.id)?.seatsByTerm, skipCourseIds: joins.get(co.id)?.skipCourseIds,
      terms: co.program.terms.map((t) => ({ id: t.id, index: t.index, startWeek: t.startWeek, endWeek: t.endWeek, startMs: ctById.get(t.id)?.startDate?.getTime() ?? null, endMs: ctById.get(t.id)?.endDate?.getTime() ?? null, courses: t.courses })),
      rooms, hostIds: secured, hosts, rotations,
    });
    await prisma.meetingPattern.deleteMany({ where: { cohortId: co.id } });
    for (let i = 0; i < rows.length; i += 400) await prisma.meetingPattern.createMany({ data: rows.slice(i, i + 400) });
    meetings += rows.length; offerings++;
  }
  return { offerings, meetings };
}

// ── Workload policies (every institution) and demo shift assignments ────────

/** The built-in policy set, coded per institution so the People page shows
 *  real rows to edit (Sandhills' own numbers: FT 16/40 → 2.5, adjunct 18/40, support 1:1, preceptor 1:1). */
/** What a college publishes about its faculty load, when it is not the workbook figure: the note on its
 *  full-time row says where the number stands. */
const POLICY_NOTES: Record<string, Partial<Record<string, string>>> = {
  "University of North Carolina Wilmington": {
    "full-time": "The School of Nursing Workload Policy for Full-Time Faculty (the April 2026 revision of the policy its Faculty Council endorsed on 3/1/2024, in Faculty Council review; given to the workspace 2026-12-04) assigns workload as a percentage of effort that sums to 100 % a year, not as contact hours. Its one equivalence: a 3-credit lecture course in one semester is 10 % of the academic year. This row is the clinical track (all ranks), the track on nearly every prelicensure course in the program's schedule answers: 80 % teaching, 10 % research, 10 % service as the standard nine-month load (teaching may range 20–95 %). The contact hours are the workspace's arithmetic on the policy's figures: ten 3-credit lectures a year would be 100 %, so 100 % is 15 lecture hours a week and 80 % is 12 — 12 of a 40-hour week, 3.33 work hours a contact hour, and at most 14.25 (95 %). The term is 15 weeks and the year 30. What contact hours cannot say: Appendix A sets each course's percent by its kind and size — a didactic course of 80 students is 15–20 %, the same course for the ABSN's 24 is 10 %, and one lab or clinical section of 10 is 5 % a credit (about half a lecture hour's credit for a clinical clock hour); each UNCW template session carries its own figure as work hours a contact hour. Other rules: team teaching counts when it is at least 25 % of a course's delivery; large sections earn a commensurate increase; advising is 2.5 % a semester; the Undergraduate Honors Liaison is 10 % of service a year; directed independent study is usually under 5 % and not counted; program and assistant program coordinators receive course downloads each semester. The anonymized Spring sample workload sheet (82 full-time faculty: 43 clinical track, 25 tenured, 9 tenure track, 5 lecturers) shows the practice: a semester is 50 %, and anything above it is overload; course coordination is mostly 5 % a course (28 of 55 entries; 2.5 % to 25 % across course and program coordinators); advising 2.5 % (23 faculty); alternative-simulation assignments 2.5 % to 15 % (NSG 302, 311, 314, 422); Simulation Learning Center roles 10 % and 20 %; research 5 % a semester for the clinical track and 10–20 % for tenured and tenure-track faculty; service 5 % and 10 %; new faculty 10 %. Its Fall totals run from 40 % to 67.5 %: 40 of the 82 above 50 %, 29 at 50 %, 13 below. The sheet's instructional column points at a workbook that was not sent, so teaching percentages by person are not known. The school has 88 full-time faculty and about 70 temps across all its programs, and faculty is not its constraint (the program, 2026-10-28). UNCW's Policy on Faculty Workload is 03.250 under UNC System Policy 400.3.4.",
    "adjunct": "The School of Nursing's workload policy covers full-time faculty only; it states no load for part-time or temporary faculty, who teach lab and clinical sections alongside full-time faculty in the program's schedule answers (2026-12-02). The workspace default stands on this row until the school gives a figure.",
    "part-time": "The School of Nursing's workload policy covers full-time faculty only; it states no load for part-time faculty. The workspace default stands on this row until the school gives a figure.",
  },
  "Southeastern Community College": { "full-time": "Nursing's own load, as the program stated it to the owner on 2026-10-28: nursing instructors are instructional staff on campus 8 to 5 (a 40-hour week) with a direct-contact load of 20 to 24 contact hours a week of class, lab and clinical — down from 22 to 26 the year before (a later remark put regular full-time faculty at 20 to 26; the Dec 4 data package settles the range). The simulation-lab coordinator carries 18 to 20 and the program coordinator 18 to 22 (their own rows below); there is no clinical coordinator, and placement, test-review and check-off help carry no workload credit. Six full-time nursing faculty cover the ADN, the LPN-to-ADN transition and the PN program, two positions have been open about a year with no applicants, and adjunct clinical faculty fill in. The college-wide FTE basis in its 2023 orientation guide is 512 contact hours a year (16 a week × 16 weeks × 2 semesters) under Procedure 3.1.3.2 Instructional Employees Workload, whose text is not published." },
  "Craven Community College": { "full-time": "From the validated Nurse Aide workbook (v2.3, 2026-10-29): the CCP track's rows carry a policy of 1.0 — Katie's 40-hour week, taught by the program's full-time instructor alone — so this row is 40 contact hours of 40; whether that is a load figure or the workbook's accounting is to be confirmed. The adult tracks' rows carry 1.379 (40 ÷ 29): the 29-hour cap for adjuncts, on the adjunct row. Katie also teaches adult sections when short-staffed, which the model attributes at the adjunct rate.", "adjunct": "The 29-hour contact cap for adjuncts on Craven's adult Nurse Aide tracks (Vincent, Oct 29 call; the workbook's 1.379 policy = 40 ÷ 29)." },
  "Rowan-Cabarrus Community College": { "full-time": "The owner's figure (2026-10-22): Rowan-Cabarrus's full-time faculty load for Electrical Systems Technology is 20 contact hours a week of a 40-hour week — 2 work hours credited per contact hour. The college publishes no contact-hour load itself; its postings give full-time faculty a 40-hour week (instruction, preparation, student hours, committees, advising)." },
  "College of The Albemarle": { "full-time": "The workbook's own line on every course block (the Medical Office Administration coordinator's Program Planning Template, 2026-11-12): \"FT = 18/20 = 2.22\" — 18 contact hours of a 40-hour week, 2.22 work hours a contact hour (40 ÷ 18), carried on every session at 2.22 unless the sheet says an adjunct teaches it. The college's Procedure 3.1.3.1 (Full-Time Instructional Working Hours and Workloads) exists; its text was not read.", "adjunct": "The workbook's \"Adjunct = 1\" (1:1): one work hour a contact hour, on the sessions the sheet says an adjunct teaches (OST 148's labs, OST 136's class, MED 121's summer format)." },
  "Forsyth Technical Community College": { "full-time": "Forsyth Tech publishes no faculty load (its catalog defines only the credit hour, 50 minutes a week per credit hour; no workload policy page was found on 2026-11-18 — an \"AA_105 Faculty Workload\" document that search surfaced, 15 credit hours or 30 contact hours a week, is Louisiana Delta Community College's and is not Forsyth's); the workspace default — 16 contact hours of a 40-hour week, 2.5 work hours a contact hour — stands on this row and on every Forsyth template session until the college's figure arrives." },
  "Gaston College": { "full-time": "Gaston College publishes no faculty load (no faculty handbook, policy manual or workload policy was found on 2026-12-01, and its catalog has no faculty-load text — a \"Faculty Handbook Updated August 2026\" that search surfaced, with nine instructional load hours for part-time faculty and a 37.5-hour week, is Galveston College's in Texas and is not Gaston's); the workspace default — 16 contact hours of a 40-hour week, 2.5 work hours a contact hour — stands on this row and on every Computer-Integrated Machining template session until the college's figure arrives. What the college does publish (Quick Facts and Fact Book, July 2026): a student-to-faculty ratio of 18:1 and full-time faculty teaching 81 % of contact hours." },
  "Pitt Community College": { "full-time": "Pitt publishes no faculty load (no handbook, policy or workload page was found on 2026-11-10); the workspace default — 16 contact hours of a 40-hour week, 2.5 work hours a contact hour — stands on this row and on every Electrical Systems Technology template session until the college's figure arrives." },
  "Cape Fear Community College": { "full-time": "Cape Fear's employee handbook (Work Schedules policy, read 2026-10-22): full-time faculty work a 40-hour week over five days, 30 of them on campus over at least four days including five student hours; faculty whose regular teaching load is under 25 contact hours owe service hours, those at 25 or more are exempt. The policy and the Electrical Systems Technology templates are anchored to that published 25-hour threshold (the owner's call, 2026-10-22): 1.6 work hours a contact hour." },
};
/** A college's own figure for a policy row, where it publishes one (the note says its source). */
const POLICY_FIGURES: Record<string, Partial<Record<string, { contactHoursPerWeek?: number; workWeekHours?: number; hoursPerContactHour?: number | null; maxContactHoursPerWeek?: number | null; termWeeks?: number; annualWeeks?: number }>>> = {
  "Southeastern Community College": { "full-time": { contactHoursPerWeek: 20, workWeekHours: 40, hoursPerContactHour: 2, maxContactHoursPerWeek: 24 } },
  "Craven Community College": { "full-time": { contactHoursPerWeek: 40, workWeekHours: 40, hoursPerContactHour: 1 }, "adjunct": { contactHoursPerWeek: 29, workWeekHours: 40, hoursPerContactHour: null } }, // the validated workbook's own policies: CCP 1.0 (40 of 40), adult tracks 1.379 (the adjunct 29-hour cap) // the program's stated range, 20–24 (2026-10-28)
  "College of The Albemarle": { "full-time": { contactHoursPerWeek: 18, workWeekHours: 40, hoursPerContactHour: null }, "adjunct": { contactHoursPerWeek: 40, workWeekHours: 40, hoursPerContactHour: 1 } }, // the workbook's line: FT = 18/20 = 2.22 (40 ÷ 18); Adjunct = 1 (1:1)
  "Rowan-Cabarrus Community College": { "full-time": { contactHoursPerWeek: 20, workWeekHours: 40, hoursPerContactHour: 2 } }, // the owner's figure: 20 of 40, 2 to 1
  "Cape Fear Community College": { "full-time": { contactHoursPerWeek: 25, workWeekHours: 40, hoursPerContactHour: null } }, // the handbook's published threshold: 40 ÷ 25 = 1.6 work hours a contact hour
  "University of North Carolina Wilmington": { "full-time": { contactHoursPerWeek: 12, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 14.25, termWeeks: 15, annualWeeks: 30 } }, // the School of Nursing policy's clinical track: 80 % teaching of a 15-lecture-hour full effort (a 3-credit lecture a semester = 10 % of the year); 95 % at most
};
/** Position-specific loads a college states beyond its employment types: a row whose `title` matches the person's
 *  title (the workload resolver prefers a title row over the employment-type row). */
export const EXTRA_POLICIES: Record<string, { role: string; employmentType: string | null; title: string; label: string; contactHoursPerWeek: number; workWeekHours: number; hoursPerContactHour: number | null; maxContactHoursPerWeek: number | null; termWeeks?: number; annualWeeks?: number; notes: string }[]> = {
  "Southeastern Community College": [
    { role: "instructor", employmentType: "full-time", title: "Simulation Lab Coordinator", label: "Simulation lab coordinator", contactHoursPerWeek: 18, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 20, notes: "The program's stated load for its simulation-lab coordinator, 18 to 20 contact hours a week (2026-10-28); the coordinator also teaches classes and clinical groups, so the simulation lab is open only when that teaching allows — it has closed for whole eight-week sessions." },
    { role: "instructor", employmentType: "full-time", title: "Program Coordinator", label: "Program coordinator", contactHoursPerWeek: 18, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 22, notes: "The program's stated load for its program coordinator, 18 to 22 contact hours a week (2026-10-28)." },
  ],
  // UNC Wilmington School of Nursing: the policy's Table 1 (nine-month) and Table 2 (twelve-month clinical track) standard loads by track.
  "University of North Carolina Wilmington": [
    { role: "instructor", employmentType: "full-time", title: "Tenure-Line Faculty (Tenured)", label: "Tenure-line faculty, tenured", contactHoursPerWeek: 7.5, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 14.25, termWeeks: 15, annualWeeks: 30, notes: "Table 1: teaching 50 % (range 20–95 %), research 30 % (5–70 %), service 20 % (0–40 %) as the standard nine-month load — 7.5 lecture-equivalent hours a week, 14.25 at most. Contact hours are the workspace's arithmetic on the School of Nursing Workload Policy for Full-Time Faculty (April 2026 revision): a 3-credit lecture a semester is 10 % of the year, so 100 % is 15 lecture hours a week." },
    { role: "instructor", employmentType: "full-time", title: "Tenure-Line Faculty (Non-Tenured)", label: "Tenure-line faculty, non-tenured", contactHoursPerWeek: 7.5, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 9.75, termWeeks: 15, annualWeeks: 30, notes: "Table 1: teaching 50 % (range 20–65 %), research 30 % (30–70 %), service 20 % (5–20 %) as the standard nine-month load — 7.5 lecture-equivalent hours a week, 9.75 at most. Contact hours are the workspace's arithmetic on the School of Nursing Workload Policy for Full-Time Faculty (April 2026 revision): a 3-credit lecture a semester is 10 % of the year, so 100 % is 15 lecture hours a week." },
    { role: "instructor", employmentType: "full-time", title: "Lecturer", label: "Lecturer", contactHoursPerWeek: 13.5, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: 14.25, termWeeks: 15, annualWeeks: 30, notes: "Table 1: teaching 90 % (range 40–95 %), research 0 % (0–20 %; lecturers are not required to do research), service 10 % (5–40 %) as the standard nine-month load — 13.5 lecture-equivalent hours a week, 14.25 at most. Contact hours are the workspace's arithmetic on the School of Nursing Workload Policy for Full-Time Faculty (April 2026 revision): a 3-credit lecture a semester is 10 % of the year, so 100 % is 15 lecture hours a week." },
    { role: "instructor", employmentType: "full-time", title: "Clinical Track Faculty (12-month)", label: "Clinical track, twelve-month", contactHoursPerWeek: 11, workWeekHours: 40, hoursPerContactHour: null, maxContactHoursPerWeek: null, termWeeks: 15, annualWeeks: 45, notes: "Table 2: a twelve-month clinical-track faculty member's standard load is teaching 80 % as 11 courses a calendar year, research 10 %, service 10 % — the load for faculty on the ABSN's calendar-year format with summer courses. Eleven 3-credit courses over three terms are 11 lecture-equivalent hours a week (the workspace's arithmetic, with the three terms counted at 15 weeks each; the ABSN's summer term is 12)." },
  ],
};
export async function seedWorkloadPolicies(prisma: PrismaClient) {
  const institutions = await prisma.institution.findMany({ select: { id: true, name: true } });
  let n = 0;
  for (const inst of institutions) for (const d of DEFAULT_POLICIES) {
    const note = POLICY_NOTES[inst.name]?.[d.employmentType ?? ""];
    const own = POLICY_FIGURES[inst.name]?.[d.employmentType ?? ""] ?? {};
    await prisma.workloadPolicy.create({ data: { institutionId: inst.id, employerId: null, role: d.role, employmentType: d.employmentType, title: d.title, label: d.label ?? null, contactHoursPerWeek: own.contactHoursPerWeek ?? d.contactHoursPerWeek, workWeekHours: own.workWeekHours ?? d.workWeekHours, termWeeks: own.termWeeks ?? d.termWeeks, annualWeeks: own.annualWeeks ?? d.annualWeeks, hoursPerContactHour: "hoursPerContactHour" in own ? own.hoursPerContactHour : d.hoursPerContactHour, maxContactHoursPerWeek: own.maxContactHoursPerWeek ?? d.maxContactHoursPerWeek, notes: note ?? (d.role === "instructor" && d.employmentType === "full-time" ? "FT = 16/40 = 2.5 (program workbook)" : d.role === "instructor" && d.employmentType === "adjunct" ? "adjunct = 18/40 = 2.25 (program workbook)" : d.role === "support" ? "support = 1:1 (program workbook)" : null) } });
    n++;
  }
  for (const inst of institutions) for (const x of EXTRA_POLICIES[inst.name] ?? []) {
    await prisma.workloadPolicy.create({ data: { institutionId: inst.id, employerId: null, role: x.role, employmentType: x.employmentType, title: x.title, label: x.label, contactHoursPerWeek: x.contactHoursPerWeek, workWeekHours: x.workWeekHours, termWeeks: x.termWeeks ?? 16, annualWeeks: x.annualWeeks ?? 32, hoursPerContactHour: x.hoursPerContactHour, maxContactHoursPerWeek: x.maxContactHoursPerWeek, notes: x.notes } });
    n++;
  }
  return n;
}

/** Dummy staffing for the seeded offerings: each course's class and lab
 *  sessions covered in full by the program's own instructors (round-robin per
 *  shift), and a bench of preceptors of the right discipline at every secured
 *  site that can host the program — the scheduler's plan puts them on the
 *  clinical shifts it places (seed-plan). Adjust any shift on the design page. */
export async function seedShiftAssignments(prisma: PrismaClient, institutionId: string) {
  const cohorts = await prisma.cohort.findMany({
    where: { program: { institutionId }, ...NOT_ARCHIVED },
    include: { program: { include: { terms: { include: { courses: { include: { sessions: { select: { id: true, kind: true, lengthHours: true, maxStudents: true, facultyNeeded: true, preceptorsNeeded: true, rotationType: true } } } } } } } }, meetings: { select: { courseId: true, kind: true, sectionIndex: true, employerId: true } }, _count: { select: { students: true } } },
  });
  const people = await prisma.person.findMany({ where: { institutionId, active: true }, select: { id: true, role: true, title: true, employerId: true, name: true } });
  // Every site that hosts a clinical section has preceptors in that discipline — an RT
  // at each imaging site, a CST / OR RN at each surgical site — so no section is
  // precepted by someone from another field or left without a preceptor.
  const DISCIPLINE: { test: RegExp; title: RegExp; titles: string[] }[] = [
    { test: /Radiograph/i, title: /Radiolog|RT\(R\)|Radiograph|MRI/i, titles: ["Radiologic Technologist, RT(R)", "RT(R)(CT)", "Lead Radiographer"] },
    { test: /Surgical/i, title: /Surg|OR |CST|CSFA|Operating/i, titles: ["CST, Preceptor", "OR RN, Preceptor", "CSFA, Preceptor"] },
    { test: /Nurse Aide/i, title: /Nurse Aide|CNA|LPN|SNF|RN,/i, titles: ["LPN, Skilled Nursing", "Nurse Aide Preceptor, CNA II"] },
    { test: /Nursing|A45110|ADN|LPN-to-ADN/i, title: /\bRN\b|Nurse Educator|Clinical Nurse|Charge Nurse/i, titles: ["RN, Clinical Nurse Educator", "RN, Charge Nurse Preceptor", "RN, BSN — Unit Preceptor"] },
  ];
  const prand = rng(20260909);
  const usedNames = new Set(people.map((p) => p.name));
  const nextName = () => { for (;;) { const n = `${FIRST[Math.floor(prand() * FIRST.length)]} ${LAST[Math.floor(prand() * LAST.length)]}`; if (!usedNames.has(n)) { usedNames.add(n); return n; } } };
  const employerName = new Map((await prisma.employer.findMany({ where: { institutionId }, select: { id: true, name: true, organization: true } })).map((e) => [e.id, e]));
  // Preceptors at EVERY secured site whose assets serve the program's settings — not only the sites
  // its weekly pattern named — because the scheduler places each shift wherever a secured seat is
  // free (seed-plan), and a shift there needs someone of the discipline to precept it.
  const hostsByFamily = new Map<string | null, Awaited<ReturnType<typeof clinicalHostsFor>>>();
  for (const co of cohorts) {
    const disc = DISCIPLINE.find((d) => d.test.test(co.program.name));
    if (!disc) continue;
    let hf = hostsByFamily.get(co.program.familyId ?? null);
    if (!hf) { hf = await clinicalHostsFor(institutionId, co.program.familyId ?? null); hostsByFamily.set(co.program.familyId ?? null, hf); }
    const rotationSetting = new Map(hf.rotations.map((r) => [r.rotationType.trim().toLowerCase(), r.settingCode]));
    const settings = new Set<string>();
    for (const t of co.program.terms) for (const c of t.courses) for (const s of c.sessions) if (s.kind === "CLINICAL") { const code = rotationSetting.get((s.rotationType ?? "").trim().toLowerCase()); if (code) settings.add(code); }
    const secured = hf.hosts.filter((h) => h.rank === 0 && Object.entries(h.capacity).some(([code, n]) => n > 0 && (settings.size === 0 || settings.has(code)))).map((h) => h.employerId);
    const hostIds = [...new Set([...co.meetings.filter((m) => m.kind === "CLINICAL" && m.employerId).map((m) => m.employerId!), ...secured])];
    for (const eid of hostIds) {
      const have = people.filter((p) => p.role === "preceptor" && p.employerId === eid && disc.title.test(p.title ?? "")).length;
      const e = employerName.get(eid);
      for (let i = have; i < 2; i++) {
        const name = nextName();
        const row = await prisma.person.create({ data: { institutionId, name, role: "preceptor", title: `${disc.titles[i % disc.titles.length]} — ${e?.name ?? "partner site"}`, email: emailOf(name, e?.organization ? e.organization.toLowerCase().replace(/[^a-z]/g, "").slice(0, 14) + ".org" : "partner.org"), employmentType: "preceptor", active: true, employerId: eid, startDate: new Date(Date.UTC(2018 + Math.floor(prand() * 7), 2, 1)) }, select: { id: true, role: true, title: true, employerId: true, name: true } });
        people.push(row);
      }
    }
  }
  let made = 0;
  const staffRows: { cohortId: string; sessionId: string; personId: string; sectionIndex: number; role: string; contactHours: number; startOffsetMin: number; segment: string | null }[] = [];
  // Shared sections (lib/cohortjoin): a host's shared term has as many sections as its own seats and its joiners' need; a joiner staffs nothing for a course its host holds.
  const joins = await bookingJoins(prisma, { program: { institutionId }, ...NOT_ARCHIVED });
  for (const co of cohorts) {
    const key = /Radiograph/i.test(co.program.name) ? /Radiograph/i : /Surgical/i.test(co.program.name) ? /Surgical/i : /Nurse Aide/i.test(co.program.name) ? /Nurse Aide/i : /./;
    const instructors = people.filter((p) => p.role === "instructor" && key.test(p.title ?? ""));
    if (!instructors.length) continue;
    const enrolledOwn = Math.max(co._count.students, co.plannedSeats ?? 0, 1);
    const jn = joins.get(co.id);
    // Class and lab shifts rotate through the instructors so nobody carries a
    // whole course alone; clinical shifts get a preceptor at the booked site
    // (clinical faculty are left for someone to assign by hand).
    let rr = 0;
    const leadOf = new Map<string, (typeof instructors)[number]>();
    for (const t of co.program.terms) for (const c of t.courses) {
      if (jn?.skipCourseIds.has(c.id)) continue;
      const enrolled = Math.max(enrolledOwn, Math.round(jn?.seatsByTerm[t.index] ?? 0));
      for (const s of c.sessions) {
        const shifts = Math.max(1, Math.ceil(enrolled / Math.max(1, s.maxStudents)));
        // Clinical shifts are staffed by the scheduler's plan (seed-plan): the site's own preceptor
        // goes on each placed shift when it is written. Nothing is hand-assigned here.
        if (s.kind === "CLINICAL") continue;
        for (let sec = 1; sec <= shifts; sec++) {
          // One lead instructor per course × kind × section for the whole term (a course is
          // taught by the same person all term); courses and sections are dealt across the
          // bench so the load spreads. A second instructor only where the sheet needs two.
          const leadKey = `${c.id}|${s.kind}|${sec}`;
          let who = leadOf.get(leadKey);
          if (!who) { who = instructors[rr++ % instructors.length]; leadOf.set(leadKey, who); }
          staffRows.push({ cohortId: co.id, sessionId: s.id, personId: who.id, sectionIndex: sec, role: "instructor", contactHours: s.lengthHours, startOffsetMin: 0, segment: null });
          made++;
          if (s.facultyNeeded >= 2) { const second = instructors[(instructors.indexOf(who) + 1) % instructors.length]; if (second.id !== who.id) { staffRows.push({ cohortId: co.id, sessionId: s.id, personId: second.id, sectionIndex: sec, role: "instructor", contactHours: s.lengthHours, startOffsetMin: 0, segment: "co-teaching" }); made++; } }
        }
      }
    }
  }
  for (let i = 0; i < staffRows.length; i += 500) await prisma.sessionInstructor.createMany({ data: staffRows.slice(i, i + 500) });
  return made;
}

// ── The running record: what has actually happened for each learner so far ──
/** For every offering already under way, write the learner records a registrar
 *  would have by today: an in-progress course record for each current-term
 *  course, attendance for every dated class / lab / clinical occurrence on or
 *  before today (a small deterministic share missed, some excused), and the
 *  clinical log — each past shift completed with its hours and the section's
 *  preceptor, or absent. Nothing in the future is touched: those shifts stay
 *  "scheduled" until someone logs them. Offerings that have started flip to active. */
export async function seedLearnerRecords(prisma: PrismaClient, institutionId: string, today = new Date()) {
  const todayIso = today.toISOString().slice(0, 10);
  const instRule = await prisma.institution.findUnique({ where: { id: institutionId }, select: { holidayRule: true } });
  const holidayRule = (() => { const r = instRule?.holidayRule; return isHolidayRule(r) ? r : DEFAULT_HOLIDAY_RULE; })();
  const holidays = holidayMap((await prisma.academicEvent.findMany({ where: { institutionId, kind: "holiday" }, select: { date: true, endDate: true, label: true, kind: true } }))
    .map((e) => ({ iso: e.date.toISOString().slice(0, 10), endIso: e.endDate?.toISOString().slice(0, 10) ?? null, label: e.label, kind: e.kind })));
  const rotations = new Map((await prisma.rotationSetting.findMany({ where: { institutionId }, select: { rotationType: true, settingCode: true } })).map((r) => [r.rotationType.toLowerCase(), r.settingCode]));
  const cohorts = await prisma.cohort.findMany({
    where: { program: { institutionId }, ...NOT_ARCHIVED, startDate: { lte: today } },
    include: {
      cohortTerms: { select: { termId: true, startDate: true, endDate: true } },
      courseDates: { select: { courseId: true, startDate: true } },
      program: { select: { terms: { orderBy: { index: "asc" }, select: { id: true, index: true, startWeek: true, endWeek: true, courses: { select: { id: true, code: true, sessions: { select: { id: true, kind: true, title: true, week: true, dayOfWeek: true, lengthHours: true, deliveryMode: true, location: true, rotationType: true, facultyNeeded: true, startTime: true } } } } } } } },
      students: { select: { id: true, name: true, status: true, sectionIndex: true, sections: { select: { courseId: true, kind: true, sectionIndex: true } } } },
      sessionStaff: { where: { role: { in: ["preceptor", "instructor"] } }, select: { sessionId: true, sectionIndex: true, personId: true, role: true } },
      studentShifts: { select: { id: true, studentId: true, sessionId: true, sectionIndex: true, asset: { select: { settingCode: true } } } },
    },
  });
  // The college's instructors, for the sections the scheduler never staffed (a shift that was not placed still happened
  // and somebody taught it): the least-loaded instructor free at that date and start time takes the section.
  const instructors = await prisma.person.findMany({ where: { institutionId, role: "instructor", active: true }, orderBy: { name: "asc" }, select: { id: true } });
  const instructorLoad = new Map<string, number>(instructors.map((i) => [i.id, 0]));
  const instructorBusy = new Map<string, Set<string>>(); // `${date}|${startTime}` → instructor ids on a section then
  const busyAt = (k: string) => { let b = instructorBusy.get(k); if (!b) { b = new Set(); instructorBusy.set(k, b); } return b; };
  let records = 0, attended = 0, missed = 0, logged = 0, instructorsFilled = 0;
  // Every dated clinical session × section of an offering the template gives faculty time to: a whole instructor present
  // (facultyNeeded ≥ 1, exclusive — the scheduler's own rule) or a fraction of one as oversight on a precepted rotation
  // (the instructor of record, who oversees many learners at once and is never tied up by it).
  const ledSectionsOf = (co: (typeof cohorts)[number]) => {
    const ctByTerm = new Map(co.cohortTerms.map((ct) => [ct.termId, ct]));
    const courseStart = new Map(co.courseDates.map((c) => [c.courseId, c.startDate]));
    const out: { sessionId: string; sec: number; iso: string; startTime: string; lengthHours: number; whole: boolean; hours: number }[] = [];
    for (const t of co.program.terms) {
      const ct = ctByTerm.get(t.id); if (!ct?.startDate) continue;
      const tplWeeks = t.startWeek != null && t.endWeek != null && t.endWeek >= t.startWeek ? t.endWeek - t.startWeek + 1 : null;
      for (const c of t.courses) for (const s of c.sessions) {
        if (s.kind !== "CLINICAL" || !(s.facultyNeeded > 0) || !s.dayOfWeek || isOnlineSession(s.deliveryMode, s.location)) continue;
        const d = sessionDate({ termStart: ct.startDate, termEnd: ct.endDate, templateWeeks: tplWeeks, courseStart: courseStart.get(c.id) ?? null }, s.week, s.dayOfWeek);
        if (!d) continue;
        // A session whose pattern date is a coded holiday still runs (the calendar moves it off the holiday); its section still needs its instructor.
        const iso = d.toISOString().slice(0, 10);
        const whole = s.facultyNeeded >= 1, hours = (s.lengthHours ?? 0) * (whole ? Math.ceil(s.facultyNeeded) : s.facultyNeeded);
        for (const sec of [...new Set(co.studentShifts.filter((sh) => sh.sessionId === s.id).map((sh) => sh.sectionIndex))].sort((x, y) => x - y)) out.push({ sessionId: s.id, sec, iso, startTime: s.startTime ?? "", lengthHours: s.lengthHours ?? 0, whole, hours });
      }
    }
    return out;
  };
  // Shared sections (lib/cohortjoin): a joiner's students' shifts on the host's sessions count toward the host's sections.
  const joinerShifts = await prisma.studentShift.findMany({ where: { cohort: { joinsCohortId: { in: cohorts.map((co) => co.id) }, ...NOT_ARCHIVED } }, select: { id: true, studentId: true, sessionId: true, sectionIndex: true, cohort: { select: { joinsCohortId: true } }, asset: { select: { settingCode: true } } } });
  for (const sh of joinerShifts) { const host = cohorts.find((co) => co.id === sh.cohort.joinsCohortId); if (host && host.program.terms.some((t) => t.courses.some((c) => c.sessions.some((s) => s.id === sh.sessionId)))) host.studentShifts.push({ id: sh.id, studentId: sh.studentId, sessionId: sh.sessionId, sectionIndex: sh.sectionIndex, asset: sh.asset }); }
  const instructorOfBy = new Map(cohorts.map((co) => [co.id, new Map(co.sessionStaff.filter((a) => a.role === "instructor").map((a) => [`${a.sessionId}#${a.sectionIndex}`, a.personId]))]));
  const ledBy = new Map(cohorts.map((co) => [co.id, ledSectionsOf(co)]));
  // Pass 1: the plan's own instructors occupy their date × start time across every offering (a whole person only), so a fill can never double-book one; load is the hours each carries.
  for (const co of cohorts) for (const s of ledBy.get(co.id)!) { const have = instructorOfBy.get(co.id)!.get(`${s.sessionId}#${s.sec}`); if (have) { if (s.whole) busyAt(`${s.iso}|${s.startTime}`).add(have); instructorLoad.set(have, (instructorLoad.get(have) ?? 0) + s.hours); } }
  // Pass 2: every section still without one gets the least-loaded instructor free then, written as history (never the plan's
  // note, so a re-plan cannot delete it). A slot where every instructor is already on a section stays unstaffed, and the audit says so.
  if (instructors.length) for (const co of cohorts) {
    const instructorOf = instructorOfBy.get(co.id)!;
    const fills: { cohortId: string; sessionId: string; personId: string; sectionIndex: number; role: string; contactHours: number; startOffsetMin: number; note: string }[] = [];
    for (const s of ledBy.get(co.id)!) {
      const key = `${s.sessionId}#${s.sec}`, slot = `${s.iso}|${s.startTime}`;
      if (instructorOf.get(key)) continue;
      const pick = instructors.filter((i) => !s.whole || !busyAt(slot).has(i.id)).sort((x, y) => (instructorLoad.get(x.id) ?? 0) - (instructorLoad.get(y.id) ?? 0))[0];
      if (!pick) continue;
      if (s.whole) busyAt(slot).add(pick.id); instructorLoad.set(pick.id, (instructorLoad.get(pick.id) ?? 0) + s.hours); instructorOf.set(key, pick.id);
      fills.push({ cohortId: co.id, sessionId: s.sessionId, personId: pick.id, sectionIndex: s.sec, role: "instructor", contactHours: s.hours, startOffsetMin: 0, note: "seed:history" });
    }
    if (fills.length) { await prisma.sessionInstructor.createMany({ data: fills }); instructorsFilled += fills.length; }
  }
  for (const co of cohorts) {
    // The offering's lifecycle from its dates (lib/cohortscope): a class whose last day has passed is graduated, never flipped back to running.
    const lastEnd = co.cohortTerms.map((ct) => ct.endDate).filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const lifecycle = cohortStatusOn(co.startDate?.toISOString().slice(0, 10), lastEnd?.toISOString().slice(0, 10), todayIso);
    if (co.status !== lifecycle) await prisma.cohort.update({ where: { id: co.id }, data: { status: lifecycle } });
    const ended = lifecycle === "completed";
    const ctByTerm = new Map(co.cohortTerms.map((ct) => [ct.termId, ct]));
    const courseStart = new Map(co.courseDates.map((c) => [c.courseId, c.startDate]));
    const preceptorOf = new Map(co.sessionStaff.filter((a) => a.role === "preceptor").map((a) => [`${a.sessionId}#${a.sectionIndex}`, a.personId]));
    const instructorOf = instructorOfBy.get(co.id)!;
    const shiftOf = new Map(co.studentShifts.map((sh) => [`${sh.studentId}|${sh.sessionId}`, sh]));
    // Current term = the dated term whose window holds today (else the latest one that has started); a graduated class has none.
    const started = co.program.terms.filter((t) => { const ct = ctByTerm.get(t.id); return ct?.startDate && ct.startDate <= today; });
    const current = ended ? null : started.find((t) => { const ct = ctByTerm.get(t.id)!; return !ct.endDate || ct.endDate >= today; }) ?? started.at(-1) ?? null;
    const h = [...co.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const mix = (a: number, b: number) => { let t = (h * 2654435761 + a * 40503 + b * 97) >>> 0; t ^= t >>> 16; t = Math.imul(t, 0x45d9f3b) >>> 0; t ^= t >>> 16; return (t >>> 0) % 1000; };
    const logGroups = new Map<string, { ids: string[]; data: { status: string; hoursLogged: number | null; preceptorId: string | null; instructorId: string | null; settingCode: string | null; loggedAt: Date } }>();
    const studentCounts: { id: string; attendedCount: number; missedCount: number; gpa: number | null }[] = [];
    for (const [si, st] of co.students.entries()) {
      // Course records for every term that has started: a finished term carries a letter grade and its points (the demo grade
      // bank, deterministic per learner and course), the current term is in progress, a withdrawn learner's are withdrawn.
      const points: number[] = [];
      const gradeRows = started.flatMap((t) => t.courses.map((c, ci) => {
        const ct = ctByTerm.get(t.id)!;
        if (st.status === "withdrawn") return { studentId: st.id, courseId: c.id, termIndex: t.index, status: "withdrawn" };
        if (t.id === current?.id) return { studentId: st.id, courseId: c.id, termIndex: t.index, status: "in_progress" };
        const g = pickGrade(mix(si * 17 + t.index * 5 + ci, 9)); points.push(g.points);
        return { studentId: st.id, courseId: c.id, termIndex: t.index, status: "completed", grade: g.grade, gradePoints: g.points, completedDate: ct.endDate ?? null };
      }));
      if (gradeRows.length) { await prisma.studentCourseGrade.createMany({ data: gradeRows }); records += gradeRows.length; }
      if (st.status === "withdrawn") continue;
      let att = 0, miss = 0;
      const absences: { studentId: string; date: Date; courseCode: string | null; sessionTitle: string | null; excused: boolean }[] = [];
      const shiftUpdates: { id: string; status: string; hoursLogged: number | null; preceptorId: string | null; instructorId: string | null; settingCode: string | null; date: Date }[] = [];
      for (const t of started) {
        const ct = ctByTerm.get(t.id)!;
        const tplWeeks = t.startWeek != null && t.endWeek != null && t.endWeek >= t.startWeek ? t.endWeek - t.startWeek + 1 : null;
        for (const c of t.courses) {
          for (const [k, s] of c.sessions.entries()) {
            const online = isOnlineSession(s.deliveryMode, s.location);
            if (online || !s.dayOfWeek) continue; // no fixed day → nothing to attend on a date
            const sec = st.sections.find((x) => x.courseId === c.id && x.kind === s.kind)?.sectionIndex ?? null;
            if (sec == null) continue; // not in a section of this kind
            const d0 = sessionDate({ termStart: ct.startDate, termEnd: ct.endDate, templateWeeks: tplWeeks, courseStart: courseStart.get(c.id) ?? null }, s.week, s.dayOfWeek);
            if (!d0) continue;
            // A session on a coded holiday is held on the day the college's holiday rule moves it to (the same rule the
            // calendar and the roster's shift dates follow); only one the rule cannot move is not held.
            const moved = resolveHoliday(d0.toISOString().slice(0, 10), holidays, { rule: holidayRule });
            if (moved.unresolved) continue;
            const iso = moved.dateIso; const d = new Date(iso + "T00:00:00Z");
            if (iso > todayIso) continue; // future — nothing to log yet
            // A small, deterministic share of occurrences missed (about one in twenty), a third of them excused.
            const roll = mix(si * 131 + k, s.week ?? 0);
            const absent = roll % 100 < 5;
            if (absent) { miss++; absences.push({ studentId: st.id, date: d, courseCode: c.code, sessionTitle: s.title, excused: roll % 3 === 0 }); } else att++;
            if (s.kind === "CLINICAL") {
              const sh = shiftOf.get(`${st.id}|${s.id}`);
              if (sh) shiftUpdates.push({ id: sh.id, status: absent ? (roll % 3 === 0 ? "excused" : "absent") : "completed", hoursLogged: absent ? 0 : s.lengthHours, preceptorId: preceptorOf.get(`${s.id}#${sh.sectionIndex}`) ?? null, instructorId: instructorOf.get(`${s.id}#${sh.sectionIndex}`) ?? null, settingCode: sh.asset?.settingCode ?? rotations.get((s.rotationType ?? "").trim().toLowerCase()) ?? null, date: d });
            }
          }
        }
      }
      studentCounts.push({ id: st.id, attendedCount: att, missedCount: miss, gpa: gpaOf(points) });
      if (absences.length) await prisma.studentAbsence.createMany({ data: absences });
      // A logged shift's row: every learner on the same section on the same date logs the same values, so the writes are grouped by value.
      for (const u of shiftUpdates) { const k = `${u.status}|${u.hoursLogged}|${u.preceptorId ?? ""}|${u.instructorId ?? ""}|${u.settingCode ?? ""}|${u.date.toISOString()}`; const g = logGroups.get(k) ?? { ids: [], data: { status: u.status, hoursLogged: u.hoursLogged, preceptorId: u.preceptorId, instructorId: u.instructorId, settingCode: u.settingCode, loggedAt: u.date } }; g.ids.push(u.id); logGroups.set(k, g); }
      attended += att; missed += miss; logged += shiftUpdates.length;
    }
    // The writes, batched: one updateMany per distinct logged value set, the learners' counters in transactions of a hundred.
    for (const g of logGroups.values()) for (let i = 0; i < g.ids.length; i += 500) await prisma.studentShift.updateMany({ where: { id: { in: g.ids.slice(i, i + 500) } }, data: g.data });
    for (let i = 0; i < studentCounts.length; i += 100) await prisma.$transaction(studentCounts.slice(i, i + 100).map((c) => prisma.student.update({ where: { id: c.id }, data: { attendedCount: c.attendedCount, missedCount: c.missedCount, gpa: c.gpa } })));
    // Every scheduled (future) clinical shift carries the setting its hours will count toward and its section's preceptor and instructor, so the ledger can be checked before the shift happens.
    const sessById = new Map(co.program.terms.flatMap((t) => t.courses.flatMap((c) => c.sessions.map((s) => [s.id, s] as const))));
    const pinGroups = new Map<string, { ids: string[]; data: { settingCode: string | null; preceptorId: string | null; instructorId: string | null } }>();
    for (const sh of co.studentShifts) {
      const s = sessById.get(sh.sessionId); if (!s) continue;
      const settingCode = sh.asset?.settingCode ?? rotations.get((s.rotationType ?? "").trim().toLowerCase()) ?? null;
      const preceptorId = preceptorOf.get(`${sh.sessionId}#${sh.sectionIndex}`) ?? null;
      const instructorId = instructorOf.get(`${sh.sessionId}#${sh.sectionIndex}`) ?? null;
      const k = `${settingCode ?? ""}|${preceptorId ?? ""}|${instructorId ?? ""}`;
      const g = pinGroups.get(k) ?? { ids: [], data: { settingCode, preceptorId, instructorId } }; g.ids.push(sh.id); pinGroups.set(k, g);
    }
    for (const g of pinGroups.values()) for (let i = 0; i < g.ids.length; i += 500) await prisma.studentShift.updateMany({ where: { id: { in: g.ids.slice(i, i + 500) }, status: "scheduled" }, data: g.data });
  }
  return { offerings: cohorts.length, courseRecords: records, attended, missed, shiftsLogged: logged, instructorsFilled };
}


/** Demo competency / case log: for every completed clinical shift, one or two entries against requirement
 *  items whose settings match the shift's setting, at the shift's site with the shift's preceptor — so the
 *  standing pages have something to show. Deterministic and deliberately partial (a running cohort is
 *  never done); surgical cases carry a role (mostly First Scrub, some Second Scrub, a few observations). */
export async function seedRequirementLogs(prisma: PrismaClient, institutionId: string) {
  const r = rng(20260910);
  const fams = await prisma.programFamily.findMany({ where: { institutionId, requirementSets: { some: {} } }, select: { id: true, requirementSets: { select: { kind: true, items: { select: { id: true, category: true, mandatory: true, settingCodes: true, role: true } } } } } });
  let entries = 0;
  const logRows: Prisma.StudentRequirementLogCreateManyInput[] = [];
  for (const f of fams) {
    const set = f.requirementSets[0]; if (!set) continue;
    const items = set.items.map((i) => ({ ...i, settings: i.settingCodes.split(",").map((x) => x.trim()).filter(Boolean) }));
    const students = await prisma.student.findMany({ where: { program: { familyId: f.id }, cohortId: { not: null }, status: { in: [...ENROLLED_AND_BEYOND] } }, select: { id: true, cohortId: true, shifts: { where: { status: "completed" }, orderBy: { loggedAt: "asc" }, select: { id: true, loggedAt: true, preceptorId: true, settingCode: true, sectionIndex: true, asset: { select: { employerId: true } }, session: { select: { courseId: true } } } } } });
    const meetings = await prisma.meetingPattern.findMany({ where: { kind: "CLINICAL", cohortId: { in: [...new Set(students.map((x) => x.cohortId!))] } }, select: { cohortId: true, courseId: true, sectionIndex: true, employerId: true } });
    const siteOf = (cohortId: string, courseId: string, sectionIndex: number) => meetings.find((m) => m.cohortId === cohortId && m.courseId === courseId && m.sectionIndex === sectionIndex)?.employerId ?? null;
    for (const st of students) {
      const done = new Set<string>();
      for (const sh of st.shifts) {
        const setting = sh.settingCode; if (!setting || !sh.loggedAt) continue;
        const pool = items.filter((i) => i.settings.includes(setting) && (set.kind === "cases" || !done.has(i.id)));
        if (!pool.length) continue;
        const n = set.kind === "cases" ? 1 : r() < 0.6 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          // required first, then electives; a little randomness so students differ
          const ranked = [...pool].sort((a, b) => Number(b.mandatory) - Number(a.mandatory) || r() - 0.5);
          const pick = ranked[Math.floor(r() * Math.min(3, ranked.length))]; if (!pick) break;
          const cases = set.kind === "cases";
          const role = cases ? (r() < 0.7 ? "first scrub" : r() < 0.85 ? "second scrub" : "observation") : null;
          logRows.push({ studentId: st.id, itemId: pick.id, shiftId: sh.id, employerId: sh.asset?.employerId ?? siteOf(st.cohortId!, sh.session.courseId, sh.sectionIndex), preceptorId: sh.preceptorId, date: sh.loggedAt, outcome: !cases && r() < 0.1 ? "attempted" : "competent", role, simulated: !cases && r() < 0.05 && !/pediatric/i.test(pick.category), count: cases ? 1 + Math.floor(r() * 2) : 1, flags: /geriatric/i.test(pick.category) ? "geriatric" : /pediatric/i.test(pick.category) ? "pediatric" : /trauma/i.test(pick.category) ? "trauma" : "", verifiedById: r() < 0.8 ? sh.preceptorId : null, verifiedAt: r() < 0.8 ? sh.loggedAt : null, notes: "demo entry derived from a completed shift" });
          if (!cases) done.add(pick.id);
          entries++;
        }
      }
    }
  }
  for (let i = 0; i < logRows.length; i += 500) await prisma.studentRequirementLog.createMany({ data: logRows.slice(i, i + 500) });
  return { entries };
}
