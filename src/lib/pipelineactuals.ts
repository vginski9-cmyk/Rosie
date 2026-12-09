// The talent-pipeline ACTUALS of an offering, read from its learner records —
// never typed in beside the targets. Every person who applied to the offering
// or enrolled in it is counted at every stage they reached: a prospect at
// "interested"; an applicant at "interested" and "qualified"; someone enrolled at
// the four stages down to "enrolled"; someone who later withdrew still counts as
// having enrolled (that is where the leak shows). Stages nobody has reached yet
// and that lie beyond the furthest stage anyone has reached stay blank, not zero.

import { prisma } from "./db";
import { type StageKey } from "./funnel";

export { STATUS_STAGE, reachedIndex, stageActuals } from "./stagereach";
import { stageActuals } from "./stagereach";

/** Recompute and store an offering's stage actuals from its learner records. */
export async function syncCohortActuals(cohortId: string): Promise<Record<StageKey, number | null>> {
  const records = await prisma.student.findMany({ where: { OR: [{ cohortId }, { applicationCohortId: cohortId }] }, select: { status: true, stageKey: true, cohortId: true } });
  const actuals = stageActuals(records);
  const stages = await prisma.funnelStage.findMany({ where: { cohortId }, select: { id: true, stageKey: true } });
  for (const st of stages) {
    if (!(st.stageKey in actuals)) continue;
    await prisma.funnelStage.update({ where: { id: st.id }, data: { actualNumber: actuals[st.stageKey as StageKey] } });
  }
  return actuals;
}

/** Resync every offering a learner touches (their application and their enrollment). */
export async function syncActualsForStudent(studentId: string): Promise<void> {
  const s = await prisma.student.findUnique({ where: { id: studentId }, select: { cohortId: true, applicationCohortId: true } });
  for (const id of new Set([s?.cohortId, s?.applicationCohortId].filter((x): x is string => !!x))) await syncCohortActuals(id);
}
