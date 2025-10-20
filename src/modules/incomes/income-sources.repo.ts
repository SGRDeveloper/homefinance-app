import { db } from "../../db";
import { incomeSources } from "../../db/schema/incomes";
import { and, eq, gt, isNull, sql } from "drizzle-orm";

export type Recurrence = "MONTHLY" | "WEEKLY" | "BIWEEKLY" | "ONE_OFF";

export interface CreateIncomeSourceInput {
  familyId: string;
  memberId: string;
  name: string;
  baseAmount: string;              // numeric como string
  recurrence: Recurrence;
  payDay?: number | null;          // 1..31, opcional
  taxesSchema?: unknown;           // JSON com sua regra
}

export interface UpdateIncomeSourceInput {
  name?: string;
  baseAmount?: string;
  recurrence?: Recurrence;
  payDay?: number | null;
  taxesSchema?: unknown;
}

export async function createIncomeSource(input: CreateIncomeSourceInput) {
  const [row] = await db.insert(incomeSources).values({
    familyId: input.familyId,
    memberId: input.memberId,
    name: input.name,
    baseAmount: input.baseAmount as any,
    recurrence: input.recurrence,
    payDay: (input.payDay as any) ?? null,
    taxesSchema: (input.taxesSchema as any) ?? null
  }).returning();
  return row;
}

export async function getIncomeSource(familyId: string, id: string) {
  const [row] = await db.select().from(incomeSources)
    .where(and(eq(incomeSources.familyId, familyId), eq(incomeSources.id, id)));
  return row ?? null;
}

export async function listIncomeSources(params: {
  familyId: string;
  limit: number;
  cursor?: string | null;
  memberId?: string | null;
}) {
  const { familyId, limit, cursor, memberId } = params;
  const rows = await db.query.incomeSources.findMany({
    where: (t, { and, eq, gt, isNull }) => and(
      eq(t.familyId, familyId),
      memberId !== undefined
        ? (memberId === null ? isNull(t.memberId) : eq(t.memberId, memberId))
        : undefined,
      cursor ? gt(t.id, cursor) : undefined
    ),
    orderBy: (t, { asc }) => asc(t.id),
    limit
  });
  return rows;
}

export async function updateIncomeSource(familyId: string, id: string, patch: UpdateIncomeSourceInput) {
  const [row] = await db.update(incomeSources).set({
    name: patch.name ?? undefined,
    baseAmount: (patch.baseAmount as any) ?? undefined,
    recurrence: patch.recurrence ?? undefined,
    payDay: (patch.payDay as any) ?? undefined,
    taxesSchema: (patch.taxesSchema as any) ?? undefined
  })
  .where(and(eq(incomeSources.id, id), eq(incomeSources.familyId, familyId)))
  .returning();
  return row ?? null;
}

export async function deleteIncomeSource(familyId: string, id: string) {
  // Se quiser impedir exclusão quando referenciado, coloque uma FK ON DELETE RESTRICT (já é o default se você definiu).
  const [row] = await db.delete(incomeSources)
    .where(and(eq(incomeSources.id, id), eq(incomeSources.familyId, familyId)))
    .returning();
  return !!row;
}
