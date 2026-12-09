import { describe, expect, it } from "vitest";
import { STAGES, type StageKey } from "../src/lib/funnel";
import { comparisonRows, goalCoverage, groupCohorts, leaks, learnerFunnel, mergeFunnels, withdrawalReasons, type CohortFunnel, type PipelineLearner, type StageNumbers } from "../src/lib/pipelineanalytics";
import { reachedIndex, stageActuals } from "../src/lib/stagereach";
import { reachedIndex as viaActuals } from "../src/lib/pipelineactuals";

// The Capacity workspace's "Talent pipeline" tab: offerings merged, grouped, trended, split by learner and set
// against the goal — like for like wherever an offering has not reached a stage yet.

const nums = (xs: (number | null)[]): StageNumbers => Object.fromEntries(STAGES.map((s, i) => [s.key, xs[i] ?? null])) as StageNumbers;
const cohort = (id: string, o: Partial<CohortFunnel> & { t: (number | null)[]; a: (number | null)[] }): CohortFunnel => ({
  id, name: `Class ${id}`, institutionId: "i1", institution: "Sandhills", familyId: "f1", family: "Radiography", programId: "p1", program: "Radiography AAS", credential: "AAS",
  status: "completed", startIso: "2024-08-19", endIso: "2026-05-08", goalYear: 2026, season: "Fall", campus: "Main", seats: 20, capacityTarget: o.t[3], joinsCohortId: null,
  ...o, target: nums(o.t), actual: nums(o.a),
});
// A graduated class on plan but for completion, and a running class that has only enrolled.
const done = cohort("A", { t: [40, 30, 25, 20, 18, 16, 15, 15], a: [45, 31, 27, 20, 14, 13, 12, 12] });
const running = cohort("B", { t: [40, 30, 25, 20, 18, 16, 15, 15], a: [50, 28, 24, 18, null, null, null, null], status: "active", startIso: "2025-08-18", endIso: "2027-05-07", goalYear: 2027 });
const stage = (m: ReturnType<typeof mergeFunnels>, k: StageKey) => m.stages.find((s) => s.key === k)!;

describe("merging offerings into one funnel", () => {
  it("sums targets and actuals stage by stage while every offering reports", () => {
    const m = mergeFunnels([done, running]);
    expect([stage(m, "interested").target, stage(m, "interested").actual, stage(m, "interested").reporting, stage(m, "interested").of]).toEqual([80, 95, 2, 2]);
    expect([stage(m, "enrolled").target, stage(m, "enrolled").actual, stage(m, "enrolled").attainment]).toEqual([40, 38, 0.95]);
    expect(stage(m, "qualified").actualRate).toBeCloseTo(59 / 95, 10); // qualified ÷ interested, both classes
    expect(stage(m, "qualified").targetRate).toBe(0.75);
  });
  it("missing is not zero: a stage only some offerings report is compared with THEIR targets", () => {
    const s = stage(mergeFunnels([done, running]), "completing");
    // The running class has no completions yet: 14 actual against the graduated class's 18, not against 36.
    expect([s.actual, s.reporting, s.of, s.target, s.targetOfReporting, s.gap]).toEqual([14, 1, 2, 36, 18, -4]);
    expect(s.attainment).toBeCloseTo(14 / 18, 10);
    // The conversion uses only the class that reports both stages: 14 of its 20 enrolled, not of 38.
    expect([s.actualRate, s.arrived]).toEqual([0.7, 20]);
    expect(s.targetRate).toBe(0.9);
  });
  it("a stage nobody has reached is blank, with its target kept", () => {
    const s = stage(mergeFunnels([running]), "productive");
    expect([s.actual, s.reporting, s.target, s.targetOfReporting, s.attainment, s.actualRate]).toEqual([null, 0, 15, null, null, null]);
  });
  it("regional pipeline utilization is fully productive ÷ enrollment capacity, the actual over offerings that report it", () => {
    const m = mergeFunnels([done, running]);
    expect([m.seats, m.capacityTarget]).toEqual([40, 40]);
    expect(m.utilization).toEqual({ target: 30 / 40, actual: 12 / 20, reporting: 1 });
    expect(mergeFunnels([running]).utilization).toEqual({ target: 0.75, actual: null, reporting: 0 });
    expect(mergeFunnels([]).stages.every((s) => s.target === null && s.actual === null)).toBe(true);
  });
});

describe("leaks", () => {
  it("ranks each step by the fully productive workers it costs at the plan's later rates", () => {
    const ls = leaks(mergeFunnels([done]));
    // Completion: plan 90 %, actual 70 % of 20 enrolled = 4 people short; × 16/18 × 15/16 × 15/15 downstream = 3.33 workers.
    expect(ls[0].key).toBe("completing");
    expect(ls[0].peopleShort).toBeCloseTo(4, 10);
    expect(ls[0].workersShort).toBeCloseTo(4 * (16 / 18) * (15 / 16), 10);
    expect([ls[0].fromLabel, ls[0].reporting]).toEqual(["Enrolled (Term 1)", 1]);
    // A step ahead of plan is negative and sorts last: productive 12 of 12 placed against a plan of 100 % is on plan; licensure 13/14 beats 16/18.
    expect(ls.find((l) => l.key === "licensed")!.peopleShort).toBeLessThan(0);
    expect(ls.at(-1)!.workersShort).toBeLessThanOrEqual(ls[0].workersShort);
    expect(leaks(mergeFunnels([running])).map((l) => l.key)).toEqual(expect.not.arrayContaining(["completing", "licensed", "placed", "productive"]));
  });
});

describe("grouping", () => {
  const other = cohort("C", { t: [15, 12, 11, 10, 7, 6, 5, 5], a: [16, 12, 11, 10, null, null, null, null], institutionId: "i2", institution: "Lenoir", familyId: "f2", family: "Nurse Aide", programId: "p2", program: "Nurse Aide I", credential: null, status: "planned", startIso: "2027-01-11", endIso: "2027-05-07", goalYear: 2027, season: "Spring", campus: null });
  const joiner = cohort("D", { t: [8, 6, 5, 4, 3, 3, 2, 2], a: [8, 6, 5, 4, null, null, null, null], joinsCohortId: "B", status: "active", goalYear: 2027, startIso: "2026-01-12", season: "Spring" });
  const all = [done, running, other, joiner];
  it("groups by program, family, college, year, starting semester, status, campus and credential", () => {
    expect(groupCohorts(all, "family", true).map((g) => [g.label, g.sub, g.cohorts.length])).toEqual([["Nurse Aide", "Lenoir", 1], ["Radiography", "Sandhills", 3]]);
    expect(groupCohorts(all, "institution").map((g) => g.label)).toEqual(["Lenoir", "Sandhills"]);
    expect(groupCohorts(all, "goalYear").map((g) => [g.label, g.cohorts.length])).toEqual([["2026", 1], ["2027", 3]]);
    expect(groupCohorts(all, "start").map((g) => g.label)).toEqual(["Fall 2024", "Fall 2025", "Spring 2026", "Spring 2027"]);
    expect(groupCohorts(all, "status").map((g) => [g.label, g.cohorts.length])).toEqual([["Graduated", 1], ["Running", 2], ["Planned", 1]]);
    expect(groupCohorts(all, "campus").map((g) => g.label)).toEqual(["No campus set", "Main"]);
    expect(groupCohorts(all, "credential").map((g) => g.label)).toEqual(["AAS", "No credential set"]);
    expect(groupCohorts(all, "cohort")).toHaveLength(4);
    expect(groupCohorts([{ ...done, goalYear: null, startIso: null, season: null }], "start")[0].label).toBe("No start date");
  });
  it("reads a joined offering with its host when asked, and alone otherwise", () => {
    const hosts = groupCohorts(all, "host");
    expect(hosts).toHaveLength(3);
    const host = hosts.find((g) => g.key === "B")!;
    expect([host.label, host.cohorts.map((c) => c.id), host.sub]).toEqual(["Class B", ["B", "D"], "Radiography AAS · with 1 joined offering"]);
    expect(stage(mergeFunnels(host.cohorts), "enrolled").actual).toBe(22);
    // A joiner whose host is not in view stands alone.
    expect(groupCohorts([joiner], "host").map((g) => g.key)).toEqual(["D"]);
  });
  it("writes the comparison as rows for a file", () => {
    const rows = comparisonRows(groupCohorts([done, running], "goalYear"));
    expect(rows[0].slice(0, 8)).toEqual(["Group", "Detail", "Offerings", "Seats", "Interested candidates — target", "Interested candidates — actual", "Interested candidates — offerings reporting", "Interested candidates — target of those reporting"]);
    expect(rows[0]).toHaveLength(4 + 8 * 4 + 2);
    expect(rows[2].slice(0, 8)).toEqual(["2027", null, 1, 20, 40, 50, 1, 40]);
    expect(rows[2].slice(-2)).toEqual([0.75, null]); // no fully productive graduates yet: blank, not zero
  });
});

describe("the goal against the offerings", () => {
  it("sets each year's goal beside what the offerings ending that year plan and have delivered", () => {
    const rows = goalCoverage([{ familyId: "f1", family: "Radiography", institution: "Sandhills", goalsByYear: { 2026: 15, 2027: 30, 2028: 30 } }], [done, running]);
    expect(rows.map((r) => [r.year, r.goal, r.cohorts, r.seats, r.planned, r.actual, r.reporting, r.plannedShare])).toEqual([
      [2026, 15, 1, 20, 15, 12, 1, 1],
      [2027, 30, 1, 20, 15, null, 0, 0.5],
      [2028, 30, 0, null, null, null, 0, null], // a goal with no offering yet is a row, not a gap in the table
    ]);
    // An offering in a year with no goal still shows.
    expect(goalCoverage([{ familyId: "f1", family: "Radiography", institution: "Sandhills", goalsByYear: {} }], [done]).map((r) => [r.year, r.goal, r.planned])).toEqual([[2026, null, 15]]);
  });
});

describe("who moves through", () => {
  const learner = (id: string, cohortId: string | null, applicationCohortId: string | null, status: string, sex: string, withdrawalReason: string | null = null): PipelineLearner => ({
    id, name: "", status, stageKey: null, entryYear: null, institution: "Sandhills", program: "Radiography AAS", cohort: null, cohortId, applicationCohortId,
    dob: null, sex, raceEthnicity: null, county: null, city: null, zip: null, residency: null, priorEducation: null, employmentStatus: null, firstGeneration: null, veteran: null, pellEligible: null, disability: null, withdrawalReason, gpa: null,
  });
  // Graduated class A: 6 women enrolled, 4 completed (2 withdrew); 3 men enrolled. Running class B: 5 women enrolled.
  const ls = [
    ...["productive", "placed", "licensed", "completed"].map((s, i) => learner(`w${i}`, "A", "A", s, "Female")),
    learner("w4", "A", "A", "withdrawn", "Female", "financial"), learner("w5", "A", "A", "withdrawn", "Female", "academic"),
    ...["completed", "completed", "withdrawn"].map((s, i) => learner(`m${i}`, "A", "A", s, "Male", s === "withdrawn" ? "financial" : null)),
    ...[0, 1, 2, 3, 4].map((i) => learner(`b${i}`, "B", "B", "enrolled", "Female")),
    learner("x", null, "A", "applicant", "Female"), learner("elsewhere", "Z", "Z", "enrolled", "Female"),
  ];
  it("walks each slice down the funnel, counting a learner only at stages their offering reports", () => {
    const rows = learnerFunnel(ls, [done, running], "sex", "2026-12-09");
    const f = rows.find((r) => r.value === "Female")!, m = rows.find((r) => r.value === "Male")!;
    expect([f.n, m.n]).toEqual([12, 3]); // the learner in an offering out of view is not counted
    expect(f.reached).toEqual([12, 12, 11, 11, 4, 3, 2, 1]);
    // Completion among women: 4 of the 6 who enrolled in the class that has graduated — the 5 still enrolled are not in the denominator.
    expect([f.arrived[4], f.rates[4]]).toEqual([6, 4 / 6]);
    expect(f.rates[3]).toBe(1);
  });
  it("withholds a rate when fewer than five arrived at the stage above", () => {
    const m = learnerFunnel(ls, [done, running], "sex", "2026-12-09").find((r) => r.value === "Male")!;
    expect([m.reached[4], m.arrived[4], m.rates[4], m.suppressed[4]]).toEqual([2, 3, null, true]);
    const f = learnerFunnel(ls, [done, running], "sex", "2026-12-09").find((r) => r.value === "Female")!;
    expect([f.arrived[6], f.rates[6], f.suppressed[6]]).toEqual([3, null, true]);
  });
  it("a slice whose offerings have not reached a stage is blank there", () => {
    const rows = learnerFunnel(ls, [running], "sex", "2026-12-09");
    expect(rows).toHaveLength(1);
    expect(rows[0].reached).toEqual([5, 5, 5, 5, null, null, null, null]);
  });
  it("counts withdrawal reasons in the set", () => {
    expect(withdrawalReasons(ls, [done, running])).toEqual([{ reason: "financial", n: 2 }, { reason: "academic", n: 1 }]);
    expect(withdrawalReasons(ls, [running])).toEqual([]);
  });
  it("the stage a record has reached is one function, in the browser and on the server", () => {
    expect(viaActuals).toBe(reachedIndex);
    expect([reachedIndex({ status: "withdrawn", stageKey: null, cohortId: "A" }), reachedIndex({ status: "withdrawn", stageKey: null, cohortId: null }), reachedIndex({ status: "prospect", stageKey: null, cohortId: null })]).toEqual([3, 1, 0]);
    expect(stageActuals([{ status: "enrolled", stageKey: null, cohortId: "A" }]).completing).toBeNull();
  });
});
