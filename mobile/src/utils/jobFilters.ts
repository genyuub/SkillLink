// Job filter state and how it maps to the API. Pure (no React Native imports) so it can be unit-tested.
export const ANY = "All";

export interface JobFilter { type: string; category: string; mode: string }
export const NO_FILTER: JobFilter = { type: ANY, category: ANY, mode: ANY };

/** Number of filters currently narrowing the results (shown as a badge on the filter button). */
export const activeCount = (f: JobFilter) => [f.type, f.category, f.mode].filter((v) => v !== ANY).length;

/** Query parameters for api.jobs(): "All" means "do not filter on this". */
export const toParams = (f: JobFilter) => ({
  type: f.type === ANY ? undefined : f.type,
  category: f.category === ANY ? undefined : f.category,
  mode: f.mode === ANY ? undefined : f.mode,
});

/** Human labels for the chips shown under the search bar. */
export const activeChips = (f: JobFilter): { key: keyof JobFilter; label: string }[] =>
  (["type", "mode", "category"] as const).filter((k) => f[k] !== ANY).map((k) => ({ key: k, label: f[k] }));
