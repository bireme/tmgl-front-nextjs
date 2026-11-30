import { DefaultResourceDto, DefaultResourceItemDto } from "../types/defaultResource";
import { FilterItem, queryType } from "../types/resources";
import { applyDefaultResourceFilters } from "./utils";

/** Keep the collection scope mandatory when adding search constraints. */
export function repositoryQuery(scope: string, items: queryType[] = []): string {
  return [scope, ...items.map(({ parameter, query }) =>
    `${parameter}:"${query.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
  )].join(" AND ");
}

/** Follow numFound even when the upstream caps the requested page size. */
export async function loadAllResources(
  load: (count: number, start: number) => Promise<DefaultResourceDto>
): Promise<DefaultResourceItemDto[]> {
  const resources: DefaultResourceItemDto[] = [];
  const ids = new Set<string>();
  let total: number;
  do {
    const page = await load(1000, resources.length);
    total = page.totalFound;
    if (!Number.isSafeInteger(total) || total < resources.length ||
        (!page.data.length && resources.length < total)) {
      throw new Error("Incomplete collection response");
    }
    for (const item of page.data) {
      // Detect ignored offsets or changes during pagination instead of hiding gaps.
      if (ids.has(item.id)) throw new Error("Repeated record during collection pagination");
      ids.add(item.id);
      resources.push(item);
    }
    if (resources.length > total) throw new Error("Inconsistent collection total");
  } while (resources.length < total);
  return resources;
}

/** Derive facets from the complete, displayable collection, not truncated API facets. */
export function collectionPage(
  resources: DefaultResourceItemDto[],
  count: number,
  start: number,
  queryItems: queryType[] = []
): DefaultResourceDto & { hasNext: boolean } {
  const ordered = resources.slice().sort((a, b) =>
    (Number.parseInt(b.year || "0", 10) || 0) - (Number.parseInt(a.year || "0", 10) || 0) ||
    a.id.localeCompare(b.id)
  );
  const filtered = applyDefaultResourceFilters(queryItems, ordered);
  const facet = (values: (item: DefaultResourceItemDto) => (string | undefined)[]): FilterItem[] => {
    const counts = new Map<string, number>();
    for (const item of resources) {
      for (const value of new Set(values(item).filter((v): v is string => Boolean(v?.trim())))) {
        counts.set(value, (counts.get(value) || 0) + 1);
      }
    }
    return Array.from(counts, ([type, count]) => ({ type, count }))
      .sort((a, b) => a.type.localeCompare(b.type));
  };
  const size = Math.max(0, count);
  const offset = Math.max(0, start);
  return {
    data: filtered.slice(offset, offset + size),
    totalFound: filtered.length,
    hasNext: offset + size < filtered.length,
    countryFilter: facet((item) => [item.country]),
    regionFilter: facet((item) => [item.region]),
    documentTypeFilter: facet((item) => [item.documentType]),
    thematicAreaFilter: facet((item) => item.thematicArea || []),
    yearFilter: facet((item) => [item.year]).sort((a, b) => Number(b.type) - Number(a.type)),
    eventFilter: [],
    languageFilter: facet((item) => item.languages || []),
  };
}
