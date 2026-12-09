import { defaultInstitution } from "@/lib/queries";
import { getPipelineAnalytics } from "@/lib/pipelinequery";
import { PipelineAnalytics } from "@/components/PipelineAnalytics";
import { PageHeader } from "@/components/PageHeader";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

// TALENT PIPELINE (Capacity workspace): target against actual down the pipeline for every offering in scope —
// merged, grouped, compared, trended, split by learner and set against the North Star goal.
export default async function TalentPipelinePage({ searchParams }: { searchParams: { inst?: string } }) {
  const all = searchParams.inst === "all";
  const instId = all ? undefined : searchParams.inst || (await defaultInstitution())?.id;
  const data = await getPipelineAnalytics(instId);
  const reporting = data.cohorts.filter((c) => Object.values(c.actual).some((v) => v != null)).length;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Talent pipeline"
        lede={<>Target against actual at every stage, from interested candidates to fully productive workers — for one offering, a program, a family, or any set you merge.</>}
        meta={<>{data.scope?.name ?? "All colleges"} · {fmt.num(data.cohorts.length)} offerings ({fmt.num(reporting)} with actuals) · {fmt.num(data.learners.length)} learner records · targets from each offering&apos;s plan, actuals counted from learner records</>}
      />
      <PipelineAnalytics cohorts={data.cohorts} goals={data.goals} learners={data.learners} today={data.today} many={!data.scope} />
    </div>
  );
}
