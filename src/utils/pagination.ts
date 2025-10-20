export type PageParams = { limit?: number; cursor?: string | null };
export type PageResult<T> = { items: T[]; nextCursor: string | null };

export function parsePageParams(q: any): PageParams {
  const limit = Math.min(Math.max(Number(q?.limit ?? 20), 1), 100);
  const cursor = typeof q?.cursor === "string" ? q.cursor : null;
  return { limit, cursor };
}

export function makeNextCursor<T>(items: T[], limit: number, key: (x: T) => string): string | null {
  if (items.length < limit) return null;
  const lastItem = items[items.length - 1];
  if (lastItem === undefined) return null;
  return key(lastItem);
}
