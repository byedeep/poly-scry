export async function paginate<T>(
  fetchPage: (offset: number) => Promise<T[]>,
  pageSize: number,
): Promise<T[]> {
  throw new Error('Not implemented');
}
