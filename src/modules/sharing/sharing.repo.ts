import { db } from "../../db";
import { sharingRules } from "../../db/schema/sharing";
import { and, eq, gt } from "drizzle-orm";

export type RateMethod = "PERCENT" | "FIXED" | "PRO_RATA_INCOME";
export type Scope = "GLOBAL" | "CATEGORY" | "ITEM";

export interface CreateSharingRuleInput {
  familyId: string;
  scope: Scope;
  categoryId?: string | null;
  expenseId?: string | null;
  method: RateMethod;
  details: any;     // validado na camada de rota
  active?: boolean;
}

export interface UpdateSharingRuleInput {
  // familyId vem separado para RLS/check
  scope?: Scope;
  categoryId?: string | null;
  expenseId?: string | null;
  method?: RateMethod;
  details?: any;
  active?: boolean;
}

export async function createSharingRule(input: CreateSharingRuleInput) {
  const [row] = await db.insert(sharingRules).values({
    familyId: input.familyId,
    scope: input.scope,
    categoryId: input.categoryId ?? null,
    expenseId: input.expenseId ?? null,
    method: input.method as any,
    details: input.details,
    active: input.active ?? true
  }).returning();
  return row;
}

export async function getSharingRule(familyId: string, id: string) {
  const [row] = await db.select().from(sharingRules)
    .where(and(eq(sharingRules.familyId, familyId), eq(sharingRules.id, id)));
  return row ?? null;
}

export async function listSharingRules(params: {
  familyId: string;
  limit: number;
  cursor?: string | null;
  scope?: Scope;
  categoryId?: string | null;
  expenseId?: string | null;
  active?: boolean | null;
}) {
  const { familyId, limit, cursor, scope, categoryId, expenseId, active } = params;
  const rows = await db.query.sharingRules.findMany({
    where: (t, { and, eq, gt, isNull }) => and(
      eq(t.familyId, familyId),
      scope ? eq(t.scope, scope) : undefined,
      categoryId !== undefined
        ? (categoryId === null ? isNull(t.categoryId) : eq(t.categoryId, categoryId))
        : undefined,
      expenseId !== undefined
        ? (expenseId === null ? isNull(t.expenseId) : eq(t.expenseId, expenseId))
        : undefined,
      active === null || active === undefined ? undefined : eq(t.active, active),
      cursor ? gt(t.id, cursor) : undefined
    ),
    orderBy: (t, { asc }) => asc(t.id),
    limit
  });
  return rows;
}

export async function updateSharingRule(familyId: string, id: string, patch: UpdateSharingRuleInput) {
  const [row] = await db.update(sharingRules)
    .set({
      scope: patch.scope ?? undefined,
      categoryId: patch.categoryId ?? undefined,
      expenseId: patch.expenseId ?? undefined,
      method: (patch.method as any) ?? undefined,
      details: patch.details ?? undefined,
      active: patch.active ?? undefined
    })
    .where(and(eq(sharingRules.id, id), eq(sharingRules.familyId, familyId)))
    .returning();
  return row ?? null;
}

export async function deleteSharingRule(familyId: string, id: string) {
  const [row] = await db.delete(sharingRules)
    .where(and(eq(sharingRules.familyId, familyId), eq(sharingRules.id, id)))
    .returning();
  return !!row;
}
