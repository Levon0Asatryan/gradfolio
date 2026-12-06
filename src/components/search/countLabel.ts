const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

/**
 * The count above a list. With another page (before or after) it is this page's count, and
 * says so: "Results: 12" over a list with "Next page" reads as the total (GF-QA-003).
 */
export const countLabel = (
  s: { showingResults: string; showingOnPage: string },
  count: number,
  pager?: { firstHref?: string; nextHref?: string },
) =>
  fill(pager?.firstHref || pager?.nextHref ? s.showingOnPage : s.showingResults, {
    count: String(count),
  });
