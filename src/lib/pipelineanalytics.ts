// Talent-pipeline analytics across offerings — the math behind the Capacity workspace's "Talent pipeline" tab.
//
// One offering's funnel is eight stages, each with a required count (the target) and an actual read from its
// learner records. This file answers what one offering cannot: how several offerings read TOGETHER — merged into
// one funnel, grouped by college, family, program, year or campus, compared over time, split by who the learners
// are, and set against the family's North Star goal.
//
// The rule that keeps a merged funnel honest: MISSING IS NOT ZERO. An offering that has not reached a stage has
// no actual there (blank, never 0). A merged stage therefore compares the actuals of the offerings that report it
// with the targets of THOSE SAME offerings — never a partial actual against everyone's target — and says how many
// offerings report. Conversion rates between two stages use only the offerings that report both.
// Pure functions, no I/O.

import { STAGES, STAGE_INDEX, type StageKey } from "./funnel";
import { reachedIndex } from "./stagereach";
import { SMALL_CELL, dimensionValue, type Dimension, type LearnerLite } from "./learners";

export type StageNumbers = Record<StageKey, number | null>;

/** One offering as the analytics read it. */
export interface CohortFunnel {
  id: string; name: string;
  institutionId: string; institution: string;
  familyId: string; family: string;
  programId: string; program: string; credential: string | null;
  /** planned | active | completed — from the offering's dates. */
  status: string;
  startIso: string | null; endIso: string | null;
  /** The year the offering ends — the year its graduates count toward the family's goal. */
  goalYear: number | null;
  /** Fall | Spring | Summer of its first day. */
  season: string | null;
  campus: string | null;
  /** Seats in term 1: the offering's own planned seats, else the program's maximum cohort. */
  seats: number | null;
  /** Seats the plan needs: the enrolled target ÷ the enrollment rate. */
  capacityTarget: number | null;
  target: StageNumbers;
  actual: StageNumbers;
  /** Shared sections: the offering whose sections this one joins. */
  joinsCohortId: string | null;
}

export interface MergedStage {
  key: StageKey; label: string;
  /** Sum of the targets of every offering that has one. */
  target: number | null;
  /** Sum of the actuals of the offerings that report this stage; null when none does. */
  actual: number | null;
  /** How many offerings report an actual here, and how many are in the set. */
  reporting: number; of: number;
  /** Sum of the targets of the offerings that report — the like-for-like comparison for `actual`. */
  targetOfReporting: number | null;
  /** actual ÷ targetOfReporting. */
  attainment: number | null;
  /** actual − targetOfReporting (negative = behind plan). */
  gap: number | null;
  /** Conversion into this stage from the one above: the plan's, and the actual over offerings reporting both. Null on the first stage. */
  targetRate: number | null; actualRate: number | null;
  /** The people who arrived at the stage above, in the offerings that report both stages (the actual rate's denominator). */
  arrived: number | null;
}

export interface MergedFunnel {
  cohortIds: string[];
  stages: MergedStage[];
  /** Seats in term 1 across the set, and the seats the plan needs. */
  seats: number | null; capacityTarget: number | null;
  /** Regional pipeline utilization: fully productive ÷ enrollment capacity. The actual is over the offerings that report productive. */
  utilization: { target: number | null; actual: number | null; reporting: number };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const ratio = (a: number | null, b: number | null) => (a != null && b != null && b !== 0 ? a / b : null);
const sumOrNull = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? sum(v) : null; };

/** Merge any set of offerings into one funnel, like for like at every stage. */
export function mergeFunnels(cohorts: CohortFunnel[]): MergedFunnel {
  const stages: MergedStage[] = STAGES.map((st, i) => {
    const k = st.key, prev = i > 0 ? STAGES[i - 1].key : null;
    const reporting = cohorts.filter((c) => c.actual[k] != null);
    const actual = reporting.length ? sum(reporting.map((c) => c.actual[k] as number)) : null;
    const targetOfReporting = sumOrNull(reporting.map((c) => c.target[k]));
    // The plan's rate: over the offerings that plan both stages. The actual rate: over the offerings that report both.
    const planBoth = prev ? cohorts.filter((c) => c.target[k] != null && c.target[prev] != null) : [];
    const both = prev ? cohorts.filter((c) => c.actual[k] != null && c.actual[prev] != null) : [];
    const arrived = both.length ? sum(both.map((c) => c.actual[prev!] as number)) : null;
    return {
      key: k, label: st.label,
      target: sumOrNull(cohorts.map((c) => c.target[k])), actual, reporting: reporting.length, of: cohorts.length,
      targetOfReporting, attainment: ratio(actual, targetOfReporting), gap: actual != null && targetOfReporting != null ? actual - targetOfReporting : null,
      targetRate: prev && planBoth.length ? ratio(sum(planBoth.map((c) => c.target[k] as number)), sum(planBoth.map((c) => c.target[prev] as number))) : null,
      actualRate: prev && both.length ? ratio(sum(both.map((c) => c.actual[k] as number)), arrived) : null,
      arrived,
    };
  });
  const planned = cohorts.filter((c) => c.target.productive != null && c.capacityTarget != null);
  const landed = cohorts.filter((c) => c.actual.productive != null && c.seats != null);
  return {
    cohortIds: cohorts.map((c) => c.id), stages,
    seats: sumOrNull(cohorts.map((c) => c.seats)), capacityTarget: sumOrNull(cohorts.map((c) => c.capacityTarget)),
    utilization: {
      target: planned.length ? ratio(sum(planned.map((c) => c.target.productive as number)), sum(planned.map((c) => c.capacityTarget as number))) : null,
      actual: landed.length ? ratio(sum(landed.map((c) => c.actual.productive as number)), sum(landed.map((c) => c.seats as number))) : null,
      reporting: landed.length,
    },
  };
}

// ── Leaks ────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Leak {
  key: StageKey; label: string; fromLabel: string;
  targetRate: number; actualRate: number;
  /** People short of the plan at this step, given who actually arrived at the step above: (plan rate − actual rate) × arrived. Negative = ahead. */
  peopleShort: number;
  /** What those people would have become at the plan's rates the rest of the way: fully productive workers lost. */
  workersShort: number;
  reporting: number;
}

/** Every step where both a plan rate and an actual rate exist, the costliest first. */
export function leaks(m: MergedFunnel): Leak[] {
  const out: Leak[] = [];
  m.stages.forEach((s, i) => {
    if (i === 0 || s.targetRate == null || s.actualRate == null || s.arrived == null) return;
    const peopleShort = (s.targetRate - s.actualRate) * s.arrived;
    const downstream = m.stages.slice(i + 1).reduce((p, d) => p * (d.targetRate ?? 1), 1);
    out.push({ key: s.key, label: s.label, fromLabel: m.stages[i - 1].label, targetRate: s.targetRate, actualRate: s.actualRate, peopleShort, workersShort: peopleShort * downstream, reporting: Math.min(s.reporting, m.stages[i - 1].reporting) });
  });
  return out.sort((a, b) => b.workersShort - a.workersShort);
}

// ── Grouping ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type GroupBy = "cohort" | "host" | "program" | "family" | "institution" | "goalYear" | "start" | "status" | "campus" | "credential";
export const GROUP_BYS: { key: GroupBy; label: string }[] = [
  { key: "cohort", label: "Offering" }, { key: "host", label: "Offering, joined offerings with their host" }, { key: "program", label: "Program" },
  { key: "family", label: "Program family" }, { key: "institution", label: "College" }, { key: "goalYear", label: "Year the offering ends" },
  { key: "start", label: "Starting semester" }, { key: "status", label: "Planned, running or graduated" }, { key: "campus", label: "Campus" }, { key: "credential", label: "Credential" },
];
export const STATUS_LABEL: Record<string, string> = { planned: "Planned", active: "Running", completed: "Graduated" };
const SEASON_ORDER = ["Spring", "Summer", "Fall"];

export interface CohortGroup { key: string; label: string; sub: string | null; sort: string; cohorts: CohortFunnel[] }

/** Group offerings by one dimension. `many` (more than one college in scope) puts the college in a group's label where a name alone would be ambiguous. */
export function groupCohorts(cohorts: CohortFunnel[], by: GroupBy, many = false): CohortGroup[] {
  const byId = new Map(cohorts.map((c) => [c.id, c]));
  const where = (c: CohortFunnel) => (many ? `${c.institution} · ` : "");
  const of = (c: CohortFunnel): { key: string; label: string; sub: string | null; sort: string } => {
    switch (by) {
      case "cohort": return { key: c.id, label: c.name, sub: `${where(c)}${c.program}`, sort: `${c.institution}|${c.family}|${c.startIso ?? "9"}|${c.name}` };
      case "host": { const h = (c.joinsCohortId && byId.get(c.joinsCohortId)) || c; return { key: h.id, label: h.name, sub: `${where(h)}${h.program}`, sort: `${h.institution}|${h.family}|${h.startIso ?? "9"}|${h.name}` }; }
      case "program": return { key: c.programId, label: c.program, sub: `${where(c)}${c.family}`, sort: `${c.institution}|${c.family}|${c.program}` };
      case "family": return { key: c.familyId, label: c.family, sub: many ? c.institution : null, sort: `${c.institution}|${c.family}` };
      case "institution": return { key: c.institutionId, label: c.institution, sub: null, sort: c.institution };
      case "goalYear": return { key: String(c.goalYear ?? "none"), label: c.goalYear != null ? String(c.goalYear) : "No end date", sub: null, sort: String(c.goalYear ?? 9999) };
      case "start": { const y = c.startIso?.slice(0, 4) ?? null; return y && c.season ? { key: `${y}-${c.season}`, label: `${c.season} ${y}`, sub: null, sort: `${y}-${SEASON_ORDER.indexOf(c.season)}` } : { key: "none", label: "No start date", sub: null, sort: "9999" }; }
      case "status": return { key: c.status, label: STATUS_LABEL[c.status] ?? c.status, sub: null, sort: String(["completed", "active", "planned"].indexOf(c.status)) };
      case "campus": return { key: `${c.institutionId}|${c.campus ?? ""}`, label: c.campus ?? "No campus set", sub: many ? c.institution : null, sort: `${c.institution}|${c.campus ? `0${c.campus}` : "1"}` };
      case "credential": return { key: c.credential ?? "none", label: c.credential ?? "No credential set", sub: null, sort: c.credential ? `0${c.credential}` : "1" };
    }
  };
  const groups = new Map<string, CohortGroup>();
  for (const c of cohorts) {
    const g = of(c); const cur = groups.get(g.key);
    if (cur) cur.cohorts.push(c); else groups.set(g.key, { ...g, cohorts: [c] });
  }
  const out = [...groups.values()].sort((a, b) => a.sort.localeCompare(b.sort) || a.label.localeCompare(b.label));
  // A host row says how many offerings join it.
  if (by === "host") for (const g of out) if (g.cohorts.length > 1) g.sub = `${g.sub ?? ""} · with ${g.cohorts.length - 1} joined offering${g.cohorts.length === 2 ? "" : "s"}`;
  return out;
}

// ── Goal coverage ────────────────────────────────────────────────────────────────────────────────────────────────

export interface FamilyGoal { familyId: string; family: string; institution: string; goalsByYear: Record<number, number> }
export interface GoalCoverageRow {
  familyId: string; family: string; institution: string; year: number;
  /** The North Star goal for the year; null when the family has none for it. */
  goal: number | null;
  /** Offerings ending that year, their seats, and what they plan to deliver (the sum of their fully productive targets). */
  cohorts: number; seats: number | null; planned: number | null;
  /** Fully productive so far, over the offerings that report it. */
  actual: number | null; reporting: number;
  /** planned ÷ goal. */
  plannedShare: number | null;
}

/** Each family's goal by year against what the offerings ending that year plan and have delivered. */
export function goalCoverage(goals: FamilyGoal[], cohorts: CohortFunnel[]): GoalCoverageRow[] {
  const rows: GoalCoverageRow[] = [];
  for (const g of goals) {
    const mine = cohorts.filter((c) => c.familyId === g.familyId);
    const years = [...new Set([...Object.keys(g.goalsByYear).map(Number), ...mine.map((c) => c.goalYear).filter((y): y is number => y != null)])].sort((a, b) => a - b);
    for (const year of years) {
      const cs = mine.filter((c) => c.goalYear === year);
      const goal = g.goalsByYear[year] ?? null;
      if (goal == null && !cs.length) continue;
      const m = mergeFunnels(cs); const p = m.stages[STAGE_INDEX.productive];
      rows.push({ familyId: g.familyId, family: g.family, institution: g.institution, year, goal, cohorts: cs.length, seats: m.seats, planned: p.target, actual: p.actual, reporting: p.reporting, plannedShare: ratio(p.target, goal) });
    }
  }
  return rows;
}

// ── Who moves through: the funnel by a learner dimension ─────────────────────────────────────────────────────────

/** A learner record as the pipeline reads it: the usual coded fields plus the offerings it touches. */
export interface PipelineLearner extends LearnerLite { cohortId: string | null; applicationCohortId: string | null }

export interface LearnerSlice {
  value: string;
  /** Learners in the slice. */
  n: number;
  /** How many reached each stage, among the learners whose offering reports that stage; null when none of their offerings does. */
  reached: (number | null)[];
  /** Conversion into each stage from the one above, over the learners whose offering reports the stage; null when
   *  nobody is eligible or fewer than SMALL_CELL arrived at the stage above (a rate of a few people is noise and can identify them). */
  rates: (number | null)[];
  /** The rates' denominators. */
  arrived: (number | null)[];
  /** True where a rate was withheld for a small cell. */
  suppressed: boolean[];
}

/** The offering a learner record belongs to: where they enrolled, else where they applied. */
export const learnerCohort = (l: { cohortId: string | null; applicationCohortId: string | null }) => l.cohortId ?? l.applicationCohortId;

/** Split the learners of a set of offerings by one dimension and walk each slice down the funnel. */
export function learnerFunnel(learners: PipelineLearner[], cohorts: CohortFunnel[], dim: Dimension, today: string): LearnerSlice[] {
  const reports = new Map(cohorts.map((c) => [c.id, STAGES.map((s) => c.actual[s.key] != null)]));
  const inScope = learners.filter((l) => { const id = learnerCohort(l); return id != null && reports.has(id); });
  const slices = new Map<string, PipelineLearner[]>();
  for (const l of inScope) { const v = dimensionValue(l, dim, today); const a = slices.get(v) ?? []; a.push(l); slices.set(v, a); }
  return [...slices.entries()].map(([value, ls]) => {
    const at = ls.map((l) => ({ reached: reachedIndex(l), reports: reports.get(learnerCohort(l)!)! }));
    const reached: (number | null)[] = [], rates: (number | null)[] = [], arrived: (number | null)[] = [], suppressed: boolean[] = [];
    STAGES.forEach((_, i) => {
      const eligible = at.filter((x) => x.reports[i]);
      reached.push(eligible.length ? eligible.filter((x) => x.reached >= i).length : null);
      if (i === 0 || !eligible.length) { rates.push(null); arrived.push(null); suppressed.push(false); return; }
      const came = eligible.filter((x) => x.reached >= i - 1).length;
      const small = came < SMALL_CELL;
      arrived.push(came); suppressed.push(small && came > 0);
      rates.push(small || came === 0 ? null : eligible.filter((x) => x.reached >= i).length / came);
    });
    return { value, n: ls.length, reached, rates, arrived, suppressed };
  }).sort((a, b) => b.n - a.n || a.value.localeCompare(b.value));
}

/** Why learners in the set withdrew, most common first. */
export function withdrawalReasons(learners: PipelineLearner[], cohorts: CohortFunnel[]): { reason: string; n: number }[] {
  const ids = new Set(cohorts.map((c) => c.id));
  const m = new Map<string, number>();
  for (const l of learners) { const id = learnerCohort(l); if (!id || !ids.has(id) || l.status !== "withdrawn") continue; const r = l.withdrawalReason || "not recorded"; m.set(r, (m.get(r) ?? 0) + 1); }
  return [...m.entries()].map(([reason, n]) => ({ reason, n })).sort((a, b) => b.n - a.n || a.reason.localeCompare(b.reason));
}

// ── Export ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The comparison table as rows for a file: one row per group, target / actual / offerings reporting per stage. */
export function comparisonRows(groups: CohortGroup[]): (string | number | null)[][] {
  const head: (string | number | null)[] = ["Group", "Detail", "Offerings", "Seats", ...STAGES.flatMap((s) => [`${s.label} — target`, `${s.label} — actual`, `${s.label} — offerings reporting`, `${s.label} — target of those reporting`]), "Utilization — target", "Utilization — actual"];
  const r6 = (v: number | null) => (v == null ? null : Math.round(v * 1e6) / 1e6);
  return [head, ...groups.map((g) => { const m = mergeFunnels(g.cohorts); return [g.label, g.sub, g.cohorts.length, r6(m.seats), ...m.stages.flatMap((s) => [r6(s.target), s.actual, s.reporting, r6(s.targetOfReporting)]), r6(m.utilization.target), r6(m.utilization.actual)]; })];
}
