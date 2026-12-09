// How far a learner record has come down the talent pipeline — pure, so pages in the browser can use it too
// (lib/pipelineactuals writes the counts to the database and re-exports these).

import { STAGES, STAGE_INDEX, type StageKey } from "./funnel";

/** Lifecycle status → the funnel stage it stands for (one map for actions, actuals and the seeds). */
export const STATUS_STAGE: Record<string, StageKey | null> = {
  prospect: "interested", applicant: "qualified", admitted: "offered", enrolled: "enrolled",
  completed: "completing", licensed: "licensed", placed: "placed", productive: "productive", withdrawn: null,
};

/** The furthest funnel stage a learner record has reached (index into STAGES), or -1. */
export function reachedIndex(s: { status: string; stageKey: string | null; cohortId: string | null }): number {
  const key = (s.stageKey && s.stageKey in STAGE_INDEX ? (s.stageKey as StageKey) : null) ?? STATUS_STAGE[s.status] ?? null;
  if (key) return STAGE_INDEX[key];
  // Withdrawn: they had enrolled if they sat in the offering, else they had at least applied.
  if (s.status === "withdrawn") return s.cohortId ? STAGE_INDEX.enrolled : STAGE_INDEX.qualified;
  return -1;
}

/** Stage counts for a set of learner records: how many reached each stage. */
export function stageActuals(records: { status: string; stageKey: string | null; cohortId: string | null }[]): Record<StageKey, number | null> {
  const reached = records.map(reachedIndex);
  const furthest = Math.max(-1, ...reached);
  const out = {} as Record<StageKey, number | null>;
  for (const st of STAGES) { const i = STAGE_INDEX[st.key]; out[st.key] = i <= furthest ? reached.filter((r) => r >= i).length : null; }
  return out;
}
