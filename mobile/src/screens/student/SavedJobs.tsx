import { api } from "@/api";
import JobCard from "@/components/JobCard";
import { EmptyState, ErrorState, Loading, Screen } from "@/components/ui";
import { notify } from "@/utils";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";

export default function SavedJobs({ navigation }: Props<"SavedJobs">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.savedJobs());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const jobs = data?.jobs ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {jobs.length === 0 ? <EmptyState icon="bookmark-outline" title="No saved jobs" message="Tap the bookmark on a job to save it for later." /> : null}
      {jobs.map((j) => (
        <JobCard key={j.id} job={j} onPress={() => navigation.navigate("JobDetail", { jobId: j.id })} onToggleSave={async () => { try { await api.unsaveJob(j.id); void reload(); } catch (e) { notify("Couldn't update", (e as Error).message); } }} />
      ))}
    </Screen>
  );
}
