"use client";

// Talent pipeline analytics (the Capacity workspace): target against actual down the eight pipeline stages for any
// set of offerings — a family, a program, one offering, or whatever is ticked and merged — with the steps that leak,
// the trend over time, who the learners are, and the family's goal against what its offerings plan and deliver.
// Every merged figure is like for like (lib/pipelineanalytics): an actual is compared with the targets of the
// offerings that report it, and the page says how many do.

import Link from "next/link";
import { useMemo, useState } from "react";
import { STAGES, type StageKey } from "@/lib/funnel";
import { DIMENSIONS, SMALL_CELL, type Dimension } from "@/lib/learners";
import { GROUP_BYS, STATUS_LABEL, comparisonRows, goalCoverage, groupCohorts, leaks, learnerFunnel, mergeFunnels, withdrawalReasons, type CohortFunnel, type FamilyGoal, type GroupBy, type MergedFunnel, type PipelineLearner } from "@/lib/pipelineanalytics";
import { csvCell } from "@/lib/csvsafe";
import { fmt } from "@/lib/format";

const ACCENTS = [
  { solid: "#1d9bd1", pale: "#b9e1f2", text: "text-sky-700", head: "bg-sky-50" },
  { solid: "#e2784a", pale: "#f4c9b6", text: "text-orange-700", head: "bg-orange-50" },
  { solid: "#3f9d6b", pale: "#bfe3cf", text: "text-emerald-700", head: "bg-emerald-50" },
  { solid: "#7c6bd1", pale: "#d3ccf2", text: "text-violet-700", head: "bg-violet-50" },
];
const LEARNER_DIMS: Dimension[] = ["raceEthnicity", "sex", "ageBand", "county", "residency", "priorEducation", "employmentStatus", "firstGeneration", "veteran", "pellEligible", "disability"];
const SHORT: Record<StageKey, string> = { interested: "Interested", qualified: "Qualified", offered: "Offered", enrolled: "Enrolled", completing: "Completing", licensed: "Licensed", placed: "Placed", productive: "Productive" };
const CONVERTS: Record<StageKey, string> = { interested: "", qualified: "qualify", offered: "offered admission", enrolled: "accept and enroll", completing: "complete on time", licensed: "pass licensure (1st time)", placed: "retained and placed regionally", productive: "reach full productivity" };
const heat = (a: number | null) => (a == null ? "" : a >= 1 ? "bg-emerald-50 text-emerald-800" : a >= 0.9 ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800");
const sel = "rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700";
const lbl = "mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400";
const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const reportingNote = (reporting: number, of: number) => (reporting === of ? `all ${of} offering${of === 1 ? "" : "s"} report` : `${reporting} of ${of} offerings report`);

/** One funnel, target against actual: a pale track for the target, a filled bar for the actual, the plan's conversion between rows. */
function FunnelCard({ title, sub, m, accent, onRemove, href }: { title: string; sub?: string | null; m: MergedFunnel; accent: (typeof ACCENTS)[number]; onRemove?: () => void; href?: string | null }) {
  const rows: { key: string; label: string; target: number | null; actual: number | null; rail: string; note?: string; convert?: string; rate?: number | null; actualRate?: number | null }[] = [];
  for (const s of m.stages) {
    if (s.key === "enrolled") rows.push({ key: "capacity", label: "Enrollment capacity (seats)", target: m.capacityTarget, actual: m.seats, rail: m.capacityTarget != null ? `plan needs ${fmt.atLeast(m.capacityTarget)}` : "", note: "Seats in term 1 across these offerings, against the seats their plans need (the enrolled target ÷ the enrollment rate)." });
    const likeForLike = s.actual != null && s.reporting < s.of;
    rows.push({
      key: s.key, label: s.label, target: s.target, actual: s.actual,
      rail: s.target != null ? `target ${fmt.atLeast(s.target)}` : "no target",
      note: s.actual == null ? `No offering has reached this stage yet (${s.of} in the set).` : `${reportingNote(s.reporting, s.of)} this stage: ${fmt.num(s.actual)} against a target of ${fmt.atLeast(s.targetOfReporting)} for those offerings${s.attainment != null ? ` — ${fmt.pct(s.attainment)}` : ""}.${likeForLike ? ` The bar is drawn against the whole set's target of ${fmt.atLeast(s.target)}.` : ""}`,
      convert: CONVERTS[s.key], rate: s.targetRate, actualRate: s.actualRate,
    });
  }
  const max = Math.max(1, ...rows.map((r) => Math.max(r.target ?? 0, r.actual ?? 0)));
  const w = (v: number | null) => `${Math.max(6, ((v ?? 0) / max) * 100)}%`;
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          <h3 className={`truncate text-lg font-bold uppercase tracking-wide ${accent.text}`}>{href ? <Link href={href} className="hover:underline">{title}</Link> : title}</h3>
          {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
        </div>
        {onRemove && <button onClick={onRemove} className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50">Remove</button>}
      </div>
      <div className={`mx-5 mt-3 flex items-center justify-between gap-4 rounded-lg px-4 py-2.5 ${accent.head}`}>
        <div>
          <div className={`text-[11px] font-semibold uppercase tracking-widest ${accent.text}`}>Regional pipeline utilization</div>
          <div className="text-xs text-slate-500">fully productive graduates ÷ enrollment capacity</div>
        </div>
        <div className="flex items-end gap-4 text-right">
          <div><div className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Target</div><div className="text-2xl font-bold tabular-nums text-slate-600">{fmt.pct(m.utilization.target)}</div></div>
          <div className="pb-1 text-slate-400">→</div>
          <div title={m.utilization.actual == null ? "No offering in the set reports fully productive graduates yet." : `Over the ${m.utilization.reporting} offering${m.utilization.reporting === 1 ? "" : "s"} that report fully productive graduates.`}>
            <div className={`text-[10px] font-semibold uppercase tracking-widest ${accent.text}`}>Actual</div>
            <div className={`text-2xl font-bold tabular-nums ${accent.text}`}>{m.utilization.actual == null ? <span className="text-base font-medium text-slate-400">no data</span> : fmt.pct(m.utilization.actual)}</div>
          </div>
        </div>
      </div>
      <div className="space-y-0.5 px-5 py-4">
        {rows.map((r) => (
          <div key={r.key}>
            {r.convert && r.rate != null && (
              <div className="ml-44 text-center text-[11px] text-slate-500">
                ↓ Target {fmt.pct(r.rate)} {r.convert}
                {r.actualRate != null && <span className={r.actualRate + 1e-9 < r.rate ? " font-medium text-rose-600" : " font-medium text-emerald-700"}> · actual {fmt.pct(r.actualRate)}</span>}
              </div>
            )}
            <div className="flex items-center gap-3" title={r.note}>
              <div className="w-44 shrink-0 text-right text-[13px] font-semibold leading-tight text-slate-800">{r.label}</div>
              <div className="relative h-9 flex-1">
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 rounded" style={{ width: w(r.target), background: accent.pale, opacity: r.target == null ? 0.35 : 1 }} />
                {r.actual != null
                  ? <div className="absolute inset-y-1 left-1/2 flex -translate-x-1/2 items-center justify-center rounded text-base font-bold tabular-nums text-white shadow-sm" style={{ width: w(r.actual), background: accent.solid }}>{fmt.num(r.actual)}</div>
                  : <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">— no data</div>}
              </div>
              <div className="w-32 shrink-0 text-xs text-slate-500">{r.rail}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-xs text-slate-600">
        <span className={`font-semibold uppercase tracking-wide ${accent.text}`}>Enrollment capacity · {m.cohortIds.length} offering{m.cohortIds.length === 1 ? "" : "s"}</span>
        <span className="ml-2">{m.seats != null ? `${fmt.num(m.seats)} seats` : "seats not set"}{m.capacityTarget != null ? ` · the plans need ${fmt.atLeast(m.capacityTarget)}` : ""}</span>
      </div>
    </section>
  );
}

interface PinnedSet { id: number; name: string; cohortIds: string[] }

export function PipelineAnalytics({ cohorts: all, goals, learners, today, many }: { cohorts: CohortFunnel[]; goals: FamilyGoal[]; learners: PipelineLearner[]; today: string; /** More than one college is in scope. */ many: boolean }) {
  const [fFamily, setFFamily] = useState(""); const [fYear, setFYear] = useState(""); const [fStatus, setFStatus] = useState<string[]>([]);
  const [by, setBy] = useState<GroupBy>("program");
  const [view, setView] = useState<"counts" | "rates">("counts");
  const [sortStage, setSortStage] = useState<StageKey | null>(null);
  const [find, setFind] = useState("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [sets, setSets] = useState<PinnedSet[]>([]);
  const [trendBy, setTrendBy] = useState<"goalYear" | "start">("goalYear");
  const [trendStage, setTrendStage] = useState<StageKey>("enrolled");
  const [dim, setDim] = useState<Dimension>("raceEthnicity");
  const [emptyYears, setEmptyYears] = useState(false);

  const families = useMemo(() => [...new Map(all.map((c) => [c.familyId, `${c.family}${many ? ` — ${c.institution}` : ""}`])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [all, many]);
  const years = useMemo(() => [...new Set(all.map((c) => c.goalYear).filter((y): y is number => y != null))].sort((a, b) => a - b), [all]);
  const cohorts = useMemo(() => all.filter((c) => (!fFamily || c.familyId === fFamily) && (!fYear || String(c.goalYear) === fYear) && (!fStatus.length || fStatus.includes(c.status))), [all, fFamily, fYear, fStatus]);
  const byId = useMemo(() => new Map(all.map((c) => [c.id, c])), [all]);
  const overall = useMemo(() => mergeFunnels(cohorts), [cohorts]);
  const familyCards = useMemo(() => groupCohorts(cohorts, "family", many), [cohorts, many]);
  const groups = useMemo(() => {
    const q = find.trim().toLowerCase();
    const gs = groupCohorts(cohorts, by, many).filter((g) => !q || `${g.label} ${g.sub ?? ""}`.toLowerCase().includes(q)).map((g) => ({ g, m: mergeFunnels(g.cohorts) }));
    if (sortStage) { const i = STAGES.findIndex((s) => s.key === sortStage); const v = (x: (typeof gs)[number]) => (view === "counts" ? x.m.stages[i].attainment : x.m.stages[i].actualRate != null && x.m.stages[i].targetRate != null ? x.m.stages[i].actualRate! - x.m.stages[i].targetRate! : null); gs.sort((a, b) => (v(a) ?? Infinity) - (v(b) ?? Infinity)); }
    return gs;
  }, [cohorts, by, many, find, sortStage, view]);
  const leakRows = useMemo(() => leaks(overall), [overall]);
  const trend = useMemo(() => groupCohorts(cohorts, trendBy, many).map((g) => ({ g, m: mergeFunnels(g.cohorts) })), [cohorts, trendBy, many]);
  const slices = useMemo(() => learnerFunnel(learners, cohorts, dim, today), [learners, cohorts, dim, today]);
  const reasons = useMemo(() => withdrawalReasons(learners, cohorts), [learners, cohorts]);
  const coverage = useMemo(() => goalCoverage(goals.filter((g) => !fFamily || g.familyId === fFamily), cohorts).filter((r) => !fYear || String(r.year) === fYear), [goals, cohorts, fFamily, fYear]);

  const tickedCohorts = groups.filter((x) => ticked.has(x.g.key)).flatMap((x) => x.g.cohorts);
  const tickedLabels = groups.filter((x) => ticked.has(x.g.key)).map((x) => x.g.label);
  const pin = (name: string, cs: CohortFunnel[]) => setSets((s) => [...s, { id: (s.at(-1)?.id ?? 0) + 1, name, cohortIds: cs.map((c) => c.id) }]);
  const mergeTicked = () => { if (!tickedCohorts.length) return; pin(tickedLabels.length <= 3 ? tickedLabels.join(" + ") : `${tickedLabels.slice(0, 2).join(" + ")} + ${tickedLabels.length - 2} more`, tickedCohorts); setTicked(new Set()); };
  const pinEach = () => { for (const x of groups.filter((y) => ticked.has(y.g.key))) pin(x.g.label, x.g.cohorts); setTicked(new Set()); };
  const download = () => {
    const csv = comparisonRows(groups.map((x) => x.g)).map((r) => r.map(csvCell).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `talent-pipeline-by-${by}-${today}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const toggleStatus = (s: string) => setFStatus((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  const trendIdx = STAGES.findIndex((s) => s.key === trendStage);
  const trendMax = Math.max(1, ...trend.map((x) => Math.max(x.m.stages[trendIdx].targetOfReporting ?? x.m.stages[trendIdx].target ?? 0, x.m.stages[trendIdx].actual ?? 0)));

  if (!all.length) return <p className={`${card} px-5 py-8 text-center text-sm text-slate-500`}>No offerings are scheduled here yet, so there is no pipeline to read. Offerings are created from a family&apos;s goal page.</p>;

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className={`${card} flex flex-wrap items-end gap-4 px-5 py-3`}>
        <label><span className={lbl}>Program family</span><select className={sel} value={fFamily} onChange={(e) => setFFamily(e.target.value)}><option value="">All families</option>{families.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label><span className={lbl}>Year the offering ends</span><select className={sel} value={fYear} onChange={(e) => setFYear(e.target.value)}><option value="">All years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
        <div><span className={lbl}>Offerings</span><div className="flex gap-1.5">{(["completed", "active", "planned"] as const).map((s) => <button key={s} onClick={() => toggleStatus(s)} className={`rounded-full border px-3 py-1 text-sm ${fStatus.includes(s) ? "border-rose-600 bg-rose-50 font-medium text-rose-700" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}>{STATUS_LABEL[s]}</button>)}</div></div>
        <div className="ml-auto text-right text-xs text-slate-500">
          <div><span className="text-base font-semibold tabular-nums text-slate-800">{fmt.num(cohorts.length)}</span> offering{cohorts.length === 1 ? "" : "s"} in view · {overall.seats != null ? `${fmt.num(overall.seats)} seats` : "seats not set"}</div>
          <div>{fStatus.length ? fStatus.map((s) => STATUS_LABEL[s]).join(" and ").toLowerCase() : "planned, running and graduated"}</div>
        </div>
      </div>

      <details className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">How to read this</summary>
        <div className="mt-2 max-w-4xl space-y-1.5">
          <p><b>Targets</b> are each offering&apos;s required counts from its plan; they round up on screen. <b>Actuals</b> are counts of real learner records and are never typed in.</p>
          <p><b>Missing is not zero.</b> An offering that has not reached a stage has no actual there. When offerings are merged, a stage&apos;s actual is compared with the targets of the offerings that report it — not with everyone&apos;s — and the figure says how many report. Hover any bar or cell for the detail.</p>
          <p><b>Conversion rates</b> between two stages use only the offerings that report both. <b>Regional pipeline utilization</b> is fully productive graduates ÷ enrollment capacity; its actual counts only offerings that report fully productive graduates.</p>
          <p>A joined offering keeps its own roster, goal and pipeline; grouping by &ldquo;Offering, joined offerings with their host&rdquo; reads the two together.</p>
        </div>
      </details>

      {/* Pinned sets */}
      {sets.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Pinned funnels <span className="ml-1 text-xs font-normal text-slate-500">the sets you merged or picked, side by side</span></h2>
          <div className="grid gap-5 xl:grid-cols-2">
            {sets.map((s, i) => { const cs = s.cohortIds.map((id) => byId.get(id)).filter((c): c is CohortFunnel => !!c); return <FunnelCard key={s.id} title={s.name} sub={`${cs.length} offering${cs.length === 1 ? "" : "s"} merged`} m={mergeFunnels(cs)} accent={ACCENTS[(i + 2) % ACCENTS.length]} onRemove={() => setSets((cur) => cur.filter((x) => x.id !== s.id))} />; })}
          </div>
        </section>
      )}

      {/* Target vs actual by family */}
      <section>
        <h2 className="mb-1 text-base font-semibold text-slate-900">Target against actual, by program family</h2>
        <p className="mb-3 text-xs text-slate-500">Pale track = the target · filled bar = the actual · between the rows, the conversion the plan assumes and the one achieved.</p>
        {cohorts.length === 0 ? <p className={`${card} px-5 py-6 text-sm text-slate-500`}>No offerings match these filters.</p> : (
          <div className="grid gap-5 xl:grid-cols-2">
            {familyCards.map((g, i) => <FunnelCard key={g.key} title={g.label} sub={[g.sub, `${g.cohorts.length} offering${g.cohorts.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")} m={mergeFunnels(g.cohorts)} accent={ACCENTS[i % 2]} href={g.key.startsWith("program:") ? null : `/families/${g.key}`} />)}
          </div>
        )}
      </section>

      {/* Compare and merge */}
      <section className={card}>
        <div className="flex flex-wrap items-end gap-4 border-b border-slate-100 px-5 py-3">
          <div className="mr-auto"><h2 className="text-base font-semibold text-slate-900">Compare and merge</h2><p className="text-xs text-slate-500">One row per group. Tick rows to merge them into one funnel or pin them side by side.</p></div>
          <label><span className={lbl}>One row per</span><select className={sel} value={by} onChange={(e) => { setBy(e.target.value as GroupBy); setTicked(new Set()); }}>{GROUP_BYS.filter((g) => many || g.key !== "institution").map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}</select></label>
          <label><span className={lbl}>Show</span><select className={sel} value={view} onChange={(e) => setView(e.target.value as "counts" | "rates")}><option value="counts">Counts: actual of target</option><option value="rates">Conversion rates: actual against plan</option></select></label>
          <label><span className={lbl}>Find</span><input className={sel} value={find} onChange={(e) => setFind(e.target.value)} placeholder="name contains…" /></label>
          <button onClick={download} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">Download CSV</button>
        </div>
        {ticked.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-rose-100 bg-rose-50/60 px-5 py-2 text-sm">
            <span className="text-slate-700">{ticked.size} row{ticked.size === 1 ? "" : "s"} ticked · {tickedCohorts.length} offering{tickedCohorts.length === 1 ? "" : "s"}</span>
            <button onClick={mergeTicked} className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700">Merge into one funnel</button>
            <button onClick={pinEach} className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-medium text-rose-700 hover:bg-rose-50">Pin each side by side</button>
            <button onClick={() => setTicked(new Set())} className="text-slate-500 hover:text-slate-700">Clear</button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Tick every row" checked={groups.length > 0 && groups.every((x) => ticked.has(x.g.key))} onChange={(e) => setTicked(e.target.checked ? new Set(groups.map((x) => x.g.key)) : new Set())} /></th>
                <th className="px-2 py-2">{GROUP_BYS.find((g) => g.key === by)?.label}</th>
                <th className="px-2 py-2 text-right">Offerings</th>
                <th className="px-2 py-2 text-right">Seats</th>
                {STAGES.map((s, i) => (view === "rates" && i === 0 ? null : <th key={s.key} className="px-2 py-2 text-right"><button className={`uppercase tracking-wide hover:text-slate-800 ${sortStage === s.key ? "text-rose-700" : ""}`} title="Sort: furthest behind first" onClick={() => setSortStage((cur) => (cur === s.key ? null : s.key))}>{SHORT[s.key]}{sortStage === s.key ? " ↑" : ""}</button></th>))}
                <th className="px-2 py-2 text-right" title="Fully productive graduates ÷ enrollment capacity">Utilization</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(({ g, m }) => (
                <tr key={g.key} className={`border-b border-slate-100 ${ticked.has(g.key) ? "bg-rose-50/40" : "hover:bg-slate-50/60"}`}>
                  <td className="px-3 py-1.5"><input type="checkbox" aria-label={`Tick ${g.label}`} checked={ticked.has(g.key)} onChange={() => setTicked((cur) => { const n = new Set(cur); if (n.has(g.key)) n.delete(g.key); else n.add(g.key); return n; })} /></td>
                  <td className="max-w-[22rem] px-2 py-1.5">
                    <div className="truncate font-medium text-slate-800" title={g.label}>{g.label}{by === "cohort" && g.cohorts[0].joinsCohortId && <span className="ml-1.5 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700" title="Shared sections: this offering's students sit in the host's sections.">joins {byId.get(g.cohorts[0].joinsCohortId)?.name ?? "another offering"}</span>}</div>
                    {g.sub && <div className="truncate text-[11px] text-slate-500" title={g.sub}>{g.sub}</div>}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{g.cohorts.length}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{m.seats != null ? fmt.num(m.seats) : "—"}</td>
                  {m.stages.map((s, i) => {
                    if (view === "rates") {
                      if (i === 0) return null;
                      const d = s.actualRate != null && s.targetRate != null ? s.actualRate - s.targetRate : null;
                      return <td key={s.key} className={`px-2 py-1.5 text-right tabular-nums ${d == null ? "" : d >= -1e-9 ? "bg-emerald-50 text-emerald-800" : d >= -0.05 ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800"}`} title={s.actualRate == null ? "No offering reports both stages yet." : `${fmt.num(s.arrived)} arrived at the stage above in the offerings that report both.`}>{s.actualRate != null ? <span className="font-semibold">{fmt.pct(s.actualRate)}</span> : <span className="text-slate-300">—</span>}<span className="ml-1 text-[11px] text-slate-500">/ {fmt.pct(s.targetRate)}</span></td>;
                    }
                    return <td key={s.key} className={`px-2 py-1.5 text-right tabular-nums ${heat(s.attainment)}`} title={s.actual == null ? `No actual yet · target ${fmt.atLeast(s.target)}` : `${reportingNote(s.reporting, s.of)}: ${fmt.num(s.actual)} of ${fmt.atLeast(s.targetOfReporting)} (${fmt.pct(s.attainment)})${s.reporting < s.of ? ` · whole set's target ${fmt.atLeast(s.target)}` : ""}`}>{s.actual != null ? <span className="font-semibold">{fmt.num(s.actual)}</span> : <span className="text-slate-300">—</span>}<span className="ml-1 text-[11px] text-slate-500">/ {fmt.atLeast(s.actual != null ? s.targetOfReporting : s.target)}{s.actual != null && s.reporting < s.of ? "*" : ""}</span></td>;
                  })}
                  <td className="px-2 py-1.5 text-right tabular-nums">{m.utilization.actual != null ? <span className="font-semibold text-slate-800">{fmt.pct(m.utilization.actual)}</span> : <span className="text-slate-300">—</span>}<span className="ml-1 text-[11px] text-slate-500">/ {fmt.pct(m.utilization.target)}</span></td>
                </tr>
              ))}
              {groups.length === 0 && <tr><td colSpan={13} className="px-5 py-6 text-center text-sm text-slate-500">Nothing matches.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-2 text-[11px] text-slate-500">{view === "counts" ? "Actual / target. * = only some of the row's offerings report that stage; the target shown is theirs. Green: at or above target · amber: within 10 % · red: further behind." : "Actual conversion into the stage / the plan's. Green: at or above plan · amber: within 5 points · red: further behind."} Click a column to put the furthest behind first.</p>
      </section>

      {/* Leaks */}
      <section className={card}>
        <div className="border-b border-slate-100 px-5 py-3"><h2 className="text-base font-semibold text-slate-900">Where the pipeline leaks</h2><p className="text-xs text-slate-500">Every step of the {fmt.num(cohorts.length)} offerings in view, the costliest first: the people short of plan at the step, and the fully productive workers that costs if the rest of the plan holds.</p></div>
        {leakRows.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No step has both a plan and an actual yet.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500"><th className="px-5 py-2">Step</th><th className="px-2 py-2 text-right">Plan</th><th className="px-2 py-2 text-right">Actual</th><th className="px-2 py-2 text-right">Offerings reporting</th><th className="px-2 py-2 text-right">People against plan</th><th className="px-5 py-2">Fully productive workers against plan</th></tr></thead>
            <tbody>{(() => { const top = Math.max(1e-9, ...leakRows.map((l) => Math.abs(l.workersShort))); return leakRows.map((l) => (
              <tr key={l.key} className="border-b border-slate-100">
                <td className="px-5 py-1.5"><span className="text-slate-500">{l.fromLabel} →</span> <span className="font-medium text-slate-800">{l.label}</span></td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{fmt.pct(l.targetRate)}</td>
                <td className={`px-2 py-1.5 text-right font-semibold tabular-nums ${l.actualRate + 1e-9 < l.targetRate ? "text-rose-700" : "text-emerald-700"}`}>{fmt.pct(l.actualRate)}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{l.reporting}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{Math.abs(l.peopleShort) < 0.05 ? "on plan" : l.peopleShort > 0 ? `${fmt.dec(l.peopleShort, 0, 1)} short` : `${fmt.dec(-l.peopleShort, 0, 1)} ahead`}</td>
                <td className="px-5 py-1.5"><div className="flex items-center gap-2"><div className="h-3 w-40 rounded bg-slate-100"><div className={`h-3 rounded ${l.workersShort > 0 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${(Math.abs(l.workersShort) / top) * 100}%` }} /></div><span className="tabular-nums text-slate-700">{Math.abs(l.workersShort) < 0.05 ? "on plan" : l.workersShort > 0 ? `${fmt.dec(l.workersShort, 0, 1)} short` : `${fmt.dec(-l.workersShort, 0, 1)} ahead`}</span></div></td>
              </tr>)); })()}</tbody>
          </table>
        )}
      </section>

      {/* Over time */}
      <section className={card}>
        <div className="flex flex-wrap items-end gap-4 border-b border-slate-100 px-5 py-3">
          <div className="mr-auto"><h2 className="text-base font-semibold text-slate-900">Over time</h2><p className="text-xs text-slate-500">One stage, period by period: the actual against the target of the offerings that report it, and the conversion into the stage.</p></div>
          <label><span className={lbl}>Period</span><select className={sel} value={trendBy} onChange={(e) => setTrendBy(e.target.value as "goalYear" | "start")}><option value="goalYear">Year the offering ends</option><option value="start">Starting semester</option></select></label>
          <label><span className={lbl}>Stage</span><select className={sel} value={trendStage} onChange={(e) => setTrendStage(e.target.value as StageKey)}>{STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500"><th className="px-5 py-2">Period</th><th className="px-2 py-2 text-right">Offerings</th><th className="px-2 py-2 text-right">Seats</th><th className="px-2 py-2">Actual against target</th><th className="px-2 py-2 text-right">Of target</th><th className="px-2 py-2 text-right">Conversion in</th><th className="px-5 py-2 text-right">Utilization</th></tr></thead>
          <tbody>{trend.map(({ g, m }) => { const s = m.stages[trendIdx]; const t = s.actual != null ? s.targetOfReporting : s.target; return (
            <tr key={g.key} className="border-b border-slate-100">
              <td className="px-5 py-1.5 font-medium text-slate-800">{g.label}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{g.cohorts.length}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{m.seats != null ? fmt.num(m.seats) : "—"}</td>
              <td className="px-2 py-1.5" title={s.actual == null ? "No offering in this period has reached the stage." : reportingNote(s.reporting, s.of)}>
                <div className="flex items-center gap-2"><div className="relative h-4 w-56"><div className="absolute inset-y-0 left-0 rounded bg-sky-100" style={{ width: `${((t ?? 0) / trendMax) * 100}%` }} />{s.actual != null && <div className="absolute inset-y-0.5 left-0 rounded bg-sky-600" style={{ width: `${(s.actual / trendMax) * 100}%` }} />}</div><span className="tabular-nums text-slate-700">{s.actual != null ? fmt.num(s.actual) : "—"} <span className="text-[11px] text-slate-500">/ {fmt.atLeast(t)}{s.actual != null && s.reporting < s.of ? "*" : ""}</span></span></div>
              </td>
              <td className={`px-2 py-1.5 text-right tabular-nums ${heat(s.attainment)}`}>{fmt.pct(s.attainment)}</td>
              <td className="px-2 py-1.5 text-right tabular-nums text-slate-700">{trendIdx === 0 ? "—" : <>{fmt.pct(s.actualRate)} <span className="text-[11px] text-slate-500">/ {fmt.pct(s.targetRate)}</span></>}</td>
              <td className="px-5 py-1.5 text-right tabular-nums text-slate-700">{fmt.pct(m.utilization.actual)} <span className="text-[11px] text-slate-500">/ {fmt.pct(m.utilization.target)}</span></td>
            </tr>); })}</tbody>
        </table>
      </section>

      {/* Who moves through */}
      <section className={card}>
        <div className="flex flex-wrap items-end gap-4 border-b border-slate-100 px-5 py-3">
          <div className="mr-auto"><h2 className="text-base font-semibold text-slate-900">Who moves through</h2><p className="text-xs text-slate-500">The learner records behind the actuals, split by a coded field: how many reached each stage and the conversion into it. A rate with fewer than {SMALL_CELL} people arriving is withheld.</p></div>
          <label><span className={lbl}>Split by</span><select className={sel} value={dim} onChange={(e) => setDim(e.target.value as Dimension)}>{DIMENSIONS.filter((d) => LEARNER_DIMS.includes(d.key)).map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
        </div>
        {slices.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No learner records in these offerings.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500"><th className="px-5 py-2">{DIMENSIONS.find((d) => d.key === dim)?.label}</th><th className="px-2 py-2 text-right">Learners</th>{STAGES.map((s) => <th key={s.key} className="px-2 py-2 text-right">{SHORT[s.key]}</th>)}</tr></thead>
            <tbody>{slices.map((r) => (
              <tr key={r.value} className="border-b border-slate-100">
                <td className="px-5 py-1.5 font-medium text-slate-800">{r.value}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{fmt.num(r.n)}</td>
                {STAGES.map((s, i) => <td key={s.key} className="px-2 py-1.5 text-right tabular-nums" title={r.reached[i] == null ? "None of these learners' offerings has reached this stage." : i > 0 && r.arrived[i] != null ? `${r.reached[i]} of the ${r.arrived[i]} who arrived at the stage above` : undefined}>{r.reached[i] == null ? <span className="text-slate-300">—</span> : <><span className="font-semibold text-slate-800">{fmt.num(r.reached[i])}</span>{i > 0 && <span className="ml-1 text-[11px] text-slate-500">{r.suppressed[i] ? "· few" : r.rates[i] != null ? fmt.pct(r.rates[i]) : ""}</span>}</>}</td>)}
              </tr>))}</tbody>
          </table></div>
        )}
        {reasons.length > 0 && <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-600"><span className="font-semibold uppercase tracking-wide text-slate-500">Why learners withdrew</span> {reasons.map((r) => `${r.reason} ${r.n}`).join(" · ")}</p>}
      </section>

      {/* Goal coverage */}
      <section className={card}>
        <div className="flex flex-wrap items-end gap-4 border-b border-slate-100 px-5 py-3"><div className="mr-auto"><h2 className="text-base font-semibold text-slate-900">The goal against the offerings</h2><p className="text-xs text-slate-500">Each family&apos;s North Star goal for a year, what the offerings ending that year plan to deliver, and the fully productive graduates on record so far.</p></div>{coverage.some((r) => !r.cohorts) && <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={emptyYears} onChange={(e) => setEmptyYears(e.target.checked)} /> Show the {coverage.filter((r) => !r.cohorts).length} goal years with no offering</label>}</div>
        {coverage.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No goal and no dated offering here.</p> : !emptyYears && coverage.every((r) => !r.cohorts) ? <p className="px-5 py-6 text-sm text-slate-500">No offering ends in a goal year yet.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500"><th className="px-5 py-2">Program family</th><th className="px-2 py-2 text-right">Year</th><th className="px-2 py-2 text-right">North Star goal</th><th className="px-2 py-2 text-right">Offerings</th><th className="px-2 py-2 text-right">Seats</th><th className="px-2 py-2 text-right">Planned fully productive</th><th className="px-2 py-2 text-right">Of the goal</th><th className="px-5 py-2 text-right">Fully productive so far</th></tr></thead>
            <tbody>{coverage.filter((r) => emptyYears || r.cohorts > 0).map((r) => (
              <tr key={`${r.familyId}-${r.year}`} className="border-b border-slate-100">
                <td className="px-5 py-1.5"><Link href={`/families/${r.familyId}`} className="font-medium text-slate-800 hover:text-rose-700 hover:underline">{r.family}</Link>{many && <span className="ml-1.5 text-[11px] text-slate-500">{r.institution}</span>}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{r.year}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.goal != null ? fmt.num(r.goal) : <span className="text-slate-400">no goal</span>}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{r.cohorts || <span className="text-slate-400">none</span>}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{r.seats != null ? fmt.num(r.seats) : "—"}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{r.planned != null ? fmt.dec(r.planned, 0, 1) : "—"}</td>
                <td className={`px-2 py-1.5 text-right tabular-nums ${heat(r.plannedShare)}`}>{fmt.pct(r.plannedShare)}</td>
                <td className="px-5 py-1.5 text-right tabular-nums" title={r.actual == null ? "No offering ending this year reports fully productive graduates yet." : `${r.reporting} of ${r.cohorts} offerings report`}>{r.actual != null ? <><span className="font-semibold text-slate-800">{fmt.num(r.actual)}</span>{r.reporting < r.cohorts && <span className="ml-1 text-[11px] text-slate-500">from {r.reporting} of {r.cohorts}</span>}</> : <span className="text-slate-400">no data</span>}</td>
              </tr>))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
