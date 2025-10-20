import { db } from "../../db";
import { incomeSources, personalIncomes } from "../../db/schema/incomes";
import { and, eq, gt, isNull, sql } from "drizzle-orm";

/** Gera lançamentos esperados para a competência, a partir das fontes. */
export async function generateExpectedIncomesForMonth(familyId: string, competency: string) {
  // Estratégia simples:
  // - Para cada fonte "MONTHLY": cria 1 lançamento se não existir (sourceId + memberId + competency únicos).
  // - Outras recorrências podem ser tratadas depois (deixamos de fora por ora).
  return await db.transaction(async (tx) => {
    const sources = await tx.query.incomeSources.findMany({
      where: (t, { eq }) => eq(t.familyId, familyId)
    });

    const created: any[] = [];
    for (const s of sources) {
      if (s.recurrence !== "MONTHLY") continue;

      const exists = await tx.query.personalIncomes.findFirst({
        where: (t, { and, eq }) => and(
          eq(t.familyId, familyId),
          eq(t.memberId, s.memberId),
          eq(t.incomeSourceId, s.id),
          eq(t.competency, competency as any)
        )
      });
      if (exists) continue;

      const [row] = await tx.insert(personalIncomes).values({
        familyId,
        memberId: s.memberId,
        incomeSourceId: s.id,
        competency: competency as any,
        expectedAmount: s.baseAmount as any
      }).returning();
      if (row) created.push(row);
    }
    return created;
  });
}

export async function createPersonalIncome(input: {
  familyId: string;
  memberId: string;
  incomeSourceId?: string | null;
  competency: string;                // 'YYYY-MM-01'
  expectedAmount: string;
  realizedAmount?: string | null;
  receivedAt?: string | null;        // ISO datetime
  meta?: unknown;
}) {
  const [row] = await db.insert(personalIncomes).values({
    familyId: input.familyId,
    memberId: input.memberId,
    incomeSourceId: input.incomeSourceId ?? null,
    competency: input.competency as any,
    expectedAmount: input.expectedAmount as any,
    realizedAmount: (input.realizedAmount as any) ?? null,
    receivedAt: (input.receivedAt as any) ?? null,
    meta: (input.meta as any) ?? null
  }).returning();
  return row;
}

export async function listPersonalIncomes(params: {
  familyId: string;
  limit: number;
  cursor?: string | null;
  memberId?: string | null;
  month?: string | null;  // 'YYYY-MM-01'
  sourceId?: string | null;
}) {
  const { familyId, limit, cursor, memberId, month, sourceId } = params;
  const rows = await db.query.personalIncomes.findMany({
    where: (t, { and, eq, gt, isNull }) => and(
      eq(t.familyId, familyId),
      memberId !== undefined
        ? (memberId === null ? isNull(t.memberId) : eq(t.memberId, memberId))
        : undefined,
      month !== undefined
        ? (month === null ? isNull(t.competency) : eq(t.competency, month as any))
        : undefined,
      sourceId !== undefined
        ? (sourceId === null ? isNull(t.incomeSourceId) : eq(t.incomeSourceId, sourceId))
        : undefined,
      cursor ? gt(t.id, cursor) : undefined
    ),
    orderBy: (t, { asc }) => asc(t.id),
    limit
  });
  return rows;
}

export async function getPersonalIncome(familyId: string, id: string) {
  const [row] = await db.select().from(personalIncomes)
    .where(and(eq(personalIncomes.familyId, familyId), eq(personalIncomes.id, id)));
  return row ?? null;
}

export async function updatePersonalIncome(
  familyId: string,
  id: string,
  patch: Partial<{
    expectedAmount: string;
    realizedAmount: string | null;
    receivedAt: string | null;
    incomeSourceId: string | null;
    meta: unknown;
  }>
) {
  const [row] = await db.update(personalIncomes).set({
    expectedAmount: (patch.expectedAmount as any) ?? undefined,
    realizedAmount: (patch.realizedAmount as any) ?? undefined,
    receivedAt: (patch.receivedAt as any) ?? undefined,
    incomeSourceId: (patch.incomeSourceId as any) ?? undefined,
    meta: (patch.meta as any) ?? undefined
  })
  .where(and(eq(personalIncomes.id, id), eq(personalIncomes.familyId, familyId)))
  .returning();
  return row ?? null;
}

export async function deletePersonalIncome(familyId: string, id: string) {
  const [row] = await db.delete(personalIncomes)
    .where(and(eq(personalIncomes.familyId, familyId), eq(personalIncomes.id, id)))
    .returning();
  return !!row;
}
