export async function paginate<T>(
  fetchPage: (offset: number) => Promise<T[]>,
  pageSize: number,
): Promise<T[]> {
  if (pageSize <= 0) {
    throw new Error(`paginate: pageSize must be > 0 (got ${pageSize})`);
  }

  const results: T[] = [];
  let offset = 0;

  while (true) {
    const batch = await fetchPage(offset);
    results.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return results;
}
