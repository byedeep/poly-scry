import type { RawSport } from './types.js';

export async function fetchSports(
  baseUrl: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<RawSport[]> {
  const url = `${baseUrl}/sports`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Fetch failed: ${res.status} ${res.statusText} (${url})`);
    }
    return (await res.json()) as RawSport[];
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveSportName(
  _catalog: RawSport[],
  _name: string,
): Promise<string> {
  throw new Error('Not implemented');
}

export function fuzzyMatchSlug(_slug: string, _input: string): boolean {
  throw new Error('Not implemented');
}

export function fuzzyMatchLabel(_label: string, _input: string): boolean {
  throw new Error('Not implemented');
}
