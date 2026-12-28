import crypto from 'node:crypto';
import { count, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { aiReviewSummaries, searchQueryLogs } from '@/db/schema';

export interface SearchDemandGap {
  readonly query: string;
  readonly count: number;
  readonly lastSearchedAt: string;
}

export interface AdminSearchIntelligence {
  readonly totalSearches: number;
  readonly zeroResultSearches: number;
  readonly demandGaps: readonly SearchDemandGap[];
  readonly topQueries: readonly SearchDemandGap[];
}

export async function logSearchQuery(input: {
  readonly query: string;
  readonly locale: 'en' | 'bn';
  readonly resultCount: number;
  readonly extractedFilters: Record<string, unknown>;
}): Promise<void> {
  const db = getDb();
  await db.insert(searchQueryLogs).values({
    id: `sq_${crypto.randomUUID()}`,
    query: input.query.slice(0, 200),
    locale: input.locale,
    resultCount: input.resultCount,
    extractedFilters: input.extractedFilters,
  });
}

export async function queryAdminSearchIntelligence(): Promise<AdminSearchIntelligence> {
  const db = getDb();
  const [totalRow, zeroRow, gaps, top] = await Promise.all([
    db.select({ total: count() }).from(searchQueryLogs),
    db
      .select({ total: count() })
      .from(searchQueryLogs)
      .where(eq(searchQueryLogs.resultCount, 0)),
    db
      .select({
        query: searchQueryLogs.query,
        total: count(),
        lastSearchedAt: sql<string>`MAX(${searchQueryLogs.createdAt})::text`,
      })
      .from(searchQueryLogs)
      .where(eq(searchQueryLogs.resultCount, 0))
      .groupBy(searchQueryLogs.query)
      .orderBy(desc(count()))
      .limit(8),
    db
      .select({
        query: searchQueryLogs.query,
        total: count(),
        lastSearchedAt: sql<string>`MAX(${searchQueryLogs.createdAt})::text`,
      })
      .from(searchQueryLogs)
      .groupBy(searchQueryLogs.query)
      .orderBy(desc(count()))
      .limit(8),
  ]);

  return {
    totalSearches: totalRow[0]?.total ?? 0,
    zeroResultSearches: zeroRow[0]?.total ?? 0,
    demandGaps: gaps.map((g) => ({
      query: g.query,
      count: g.total,
      lastSearchedAt: g.lastSearchedAt,
    })),
    topQueries: top.map((t) => ({
      query: t.query,
      count: t.total,
      lastSearchedAt: t.lastSearchedAt,
    })),
  };
}

export async function queryCachedReviewSummary(productId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(aiReviewSummaries)
    .where(eq(aiReviewSummaries.productId, productId))
    .limit(1);
  return row ?? null;
}
