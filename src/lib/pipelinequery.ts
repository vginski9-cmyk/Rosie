// Page data for the Capacity workspace's "Talent pipeline" tab: every offering of the college in scope (or of every
// college) with its eight stage targets and actuals, its seats, dates, campus and join; each family's North Star
// goal by year; and the learner records behind the actuals, for the demographic split.

import { prisma } from "./db";
import { NOT_ARCHIVED, cohortStatusOn, gradYearOf } from "./cohortscope";
import { STAGES, type StageKey } from "./funnel";
import { familyRatesOf } from "./northstar";
import type { CohortFunnel, FamilyGoal, PipelineLearner, StageNumbers } from "./pipelineanalytics";

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const SEASON_OF_CODE: Record<string, string> = { FALL: "Fall", SPRING: "Spring", SUMMER: "Summer" };
const seasonOf = (start: Date | null, code: string | null) => (start ? (start.getUTCMonth() + 1 >= 8 ? "Fall" : start.getUTCMonth() + 1 >= 5 ? "Summer" : "Spring") : code ? SEASON_OF_CODE[code] ?? null : null);

export interface PipelineAnalyticsData {
  scope: { id: string; name: string } | null;
  today: string;
  cohorts: CohortFunnel[];
  goals: FamilyGoal[];
  learners: PipelineLearner[];
}

/** `institutionId` undefined reads every college together. */
export async function getPipelineAnalytics(institutionId?: string, now = new Date()): Promise<PipelineAnalyticsData> {
  const today = iso(now)!;
  const scope = institutionId ? await prisma.institution.findUnique({ where: { id: institutionId }, select: { id: true, name: true } }) : null;
  const inScope = institutionId ? { institutionId } : {};
  const [rows, families] = await Promise.all([
    prisma.cohort.findMany({
      where: { ...NOT_ARCHIVED, program: inScope },
      select: {
        id: true, name: true, status: true, startDate: true, entryTermCode: true, entryYear: true, plannedSeats: true, pipelineRates: true, joinsCohortId: true,
        campus: { select: { name: true } },
        cohortTerms: { select: { startDate: true, endDate: true } },
        stages: { select: { stageKey: true, targetNumber: true, actualNumber: true } },
        program: { select: { id: true, name: true, credential: true, defaultCohortSeats: true, institution: { select: { id: true, name: true } }, family: { select: { id: true, name: true, goalPlan: true } } } },
      },
    }),
    prisma.programFamily.findMany({ where: inScope, orderBy: { name: "asc" }, select: { id: true, name: true, goalPlan: true, institution: { select: { name: true } } } }),
  ]);

  const cohorts: CohortFunnel[] = rows.map((c) => {
    const starts = [c.startDate, ...c.cohortTerms.map((t) => t.startDate)].filter((d): d is Date => !!d);
    const ends = c.cohortTerms.map((t) => t.endDate).filter((d): d is Date => !!d);
    const start = starts.length ? new Date(Math.min(...starts.map((d) => d.getTime()))) : null;
    const end = ends.length ? new Date(Math.max(...ends.map((d) => d.getTime()))) : null;
    const target = {} as StageNumbers, actual = {} as StageNumbers;
    for (const s of STAGES) { const row = c.stages.find((x) => x.stageKey === s.key); target[s.key as StageKey] = row?.targetNumber ?? null; actual[s.key as StageKey] = row?.actualNumber ?? null; }
    // The enrollment rate in force: the offering's own plan, else the family's default.
    let enrollmentRate = familyRatesOf(c.program.family?.goalPlan).enrollmentRate;
    try { const own = c.pipelineRates ? (JSON.parse(c.pipelineRates) as { rates?: { enrollmentRate?: number } }).rates?.enrollmentRate : null; if (typeof own === "number" && own > 0) enrollmentRate = own; } catch { /* the family's */ }
    const fam = c.program.family;
    return {
      id: c.id, name: c.name,
      institutionId: c.program.institution.id, institution: c.program.institution.name,
      familyId: fam?.id ?? `program:${c.program.id}`, family: fam?.name ?? c.program.name,
      programId: c.program.id, program: c.program.name, credential: c.program.credential,
      status: start || end ? cohortStatusOn(iso(start), iso(end), today) : c.status,
      startIso: iso(start), endIso: iso(end),
      goalYear: end ? end.getUTCFullYear() : gradYearOf(c.name),
      season: seasonOf(start, c.entryTermCode), campus: c.campus?.name ?? null,
      seats: c.plannedSeats ?? c.program.defaultCohortSeats ?? null,
      capacityTarget: target.enrolled != null && enrollmentRate > 0 ? target.enrolled / enrollmentRate : null,
      target, actual, joinsCohortId: c.joinsCohortId,
    };
  });

  const goals: FamilyGoal[] = families.map((f) => {
    const goalsByYear: Record<number, number> = {};
    try { const saved = f.goalPlan ? (JSON.parse(f.goalPlan) as { goalsByYear?: Record<string, number> }) : null; for (const [y, v] of Object.entries(saved?.goalsByYear ?? {})) if (typeof v === "number" && Number.isFinite(v)) goalsByYear[Number(y)] = v; } catch { /* no goals */ }
    return { familyId: f.id, family: f.name, institution: f.institution.name, goalsByYear };
  });

  const byId = new Map(cohorts.map((c) => [c.id, c]));
  const students = cohorts.length ? await prisma.student.findMany({
    where: { program: inScope },
    select: { id: true, status: true, stageKey: true, entryYear: true, cohortId: true, applicationCohortId: true, dob: true, sex: true, raceEthnicity: true, county: true, city: true, zip: true, residency: true, priorEducation: true, employmentStatus: true, firstGeneration: true, veteran: true, pellEligible: true, disability: true, withdrawalReason: true, gpa: true },
  }) : [];
  const learners: PipelineLearner[] = students.filter((s) => byId.has(s.cohortId ?? s.applicationCohortId ?? "")).map((s) => {
    const c = byId.get(s.cohortId ?? s.applicationCohortId ?? "")!;
    return {
      id: s.id, name: "", status: s.status, stageKey: s.stageKey, entryYear: s.entryYear, cohortId: s.cohortId, applicationCohortId: s.applicationCohortId,
      institution: c.institution, program: c.program, cohort: c.name, cohortEnds: c.endIso, gradYear: c.goalYear,
      dob: iso(s.dob), sex: s.sex, raceEthnicity: s.raceEthnicity, county: s.county, city: s.city, zip: s.zip, residency: s.residency, priorEducation: s.priorEducation, employmentStatus: s.employmentStatus,
      firstGeneration: s.firstGeneration, veteran: s.veteran, pellEligible: s.pellEligible, disability: s.disability, withdrawalReason: s.withdrawalReason, gpa: s.gpa,
    };
  });

  return { scope, today, cohorts, goals, learners };
}
