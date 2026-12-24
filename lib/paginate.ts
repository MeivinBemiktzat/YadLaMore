/** Splits measured blocks into pages; returns the block indexes of each page. */
export function paginate(heights: number[], keepWithNext: boolean[], pageHeight: number): number[][] {
  const pages: number[][] = [];
  let page: number[] = [];
  let used = 0;
  const close = () => {
    if (page.length) pages.push(page);
    page = [];
    used = 0;
  };
  for (let i = 0; i < heights.length; ) {
    // A heading and what follows it travel together.
    const group = [i];
    while (keepWithNext[group[group.length - 1]] && group[group.length - 1] + 1 < heights.length) {
      group.push(group[group.length - 1] + 1);
    }
    const height = group.reduce((sum, k) => sum + heights[k], 0);
    if (used + height > pageHeight) close();
    page.push(...group);
    used += height;
    i = group[group.length - 1] + 1;
  }
  close();
  return pages;
}
