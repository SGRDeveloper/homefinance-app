import { db } from "../../db/index";
import { houseExpenses } from "../../db/schema/expenses";
import { houseExpenseShares } from "../../db/schema/sharing";
import { eq, and, gt } from "drizzle-orm";

export async function createHouseExpenseWithShares(
  familyId: string,
  payload: {
    categoryId?: string | null;
    description: string;
    competency: string; // 'YYYY-MM-01'
    amount: string;     // use string para numeric seguro
    shares: Array<{ memberId: string; methodApplied: "PERCENT"|"FIXED"|"PRO_RATA_INCOME"; shareAmount: string }>;
  }
) {
  return await db.transaction(async (tx) => {
    const [exp] = await tx.insert(houseExpenses).values({
      familyId,
      categoryId: payload.categoryId ?? null,
      description: payload.description,
      competency: payload.competency as any,
      amount: payload.amount as any
    }).returning();

    if (!exp) throw new Error("Failed to create house expense.");

    if (!payload.shares?.length) return { expense: exp, shares: [] };

    const rows = payload.shares.map(s => ({
      familyId,
      houseExpenseId: exp.id,
      memberId: s.memberId,
      methodApplied: s.methodApplied as any,
      shareAmount: s.shareAmount as any
    }));

    const inserted = await tx.insert(houseExpenseShares).values(rows).returning();
    return { expense: exp, shares: inserted };
  });
};

export async function getHouseExpense(familyId: string, id: string) {
  const [exp] = await db.select().from(houseExpenses)
    .where(and(eq(houseExpenses.familyId, familyId), eq(houseExpenses.id, id)));
  if (!exp) return null;
  const shares = await db.select().from(houseExpenseShares)
    .where(and(eq(houseExpenseShares.familyId, familyId), eq(houseExpenseShares.houseExpenseId, id)));
  return { expense: exp, shares };
}

export async function listHouseExpenses(params: {
  familyId: string; limit: number; cursor?: string | null; categoryId?: string | null; month?: string | null;
}) {
  const { familyId, limit, cursor, categoryId, month } = params;
  const rows = await db.query.houseExpenses.findMany({
    where: (expenses) => and(
      eq(expenses.familyId, familyId),
      categoryId ? eq(expenses.categoryId, categoryId) : undefined,
      month ? eq(expenses.competency, month) : undefined,
      cursor ? gt(expenses.id, cursor) : undefined
    ),
    orderBy: (expenses) => expenses.id,
    limit
  });
  return rows;
}

export async function updateHouseExpense(
  familyId: string, id: string, patch: Partial<{
    categoryId: string | null; description: string; amount: string; dueDay: number | null; paidAt: string | null;
  }>,
  newShares?: Array<{ memberId: string; methodApplied: "PERCENT"|"FIXED"|"PRO_RATA_INCOME"; shareAmount: string }>
) {
  return await db.transaction(async (tx) => {
    const [updated] = await tx.update(houseExpenses)
      .set({
        categoryId: patch.categoryId ?? undefined,
        description: patch.description ?? undefined,
        amount: (patch.amount as any) ?? undefined,
        dueDay: (patch.dueDay as any) ?? undefined,
        paidAt: (patch.paidAt as any) ?? undefined
      })
      .where(and(eq(houseExpenses.id, id), eq(houseExpenses.familyId, familyId)))
      .returning();

    if (!updated) return null;

    if (newShares) {
      await tx.delete(houseExpenseShares)
        .where(and(eq(houseExpenseShares.familyId, familyId), eq(houseExpenseShares.houseExpenseId, id)));
      if (newShares.length) {
        await tx.insert(houseExpenseShares).values(newShares.map(s => ({
          familyId, houseExpenseId: id, memberId: s.memberId,
          methodApplied: s.methodApplied as any, shareAmount: s.shareAmount as any
        })));
      }
    }
    const shares = await tx.select().from(houseExpenseShares)
      .where(and(eq(houseExpenseShares.familyId, familyId), eq(houseExpenseShares.houseExpenseId, id)));
    return { expense: updated, shares };
  });
}

export async function deleteHouseExpense(familyId: string, id: string) {
  return await db.transaction(async (tx) => {
    await tx.delete(houseExpenseShares)
      .where(and(eq(houseExpenseShares.familyId, familyId), eq(houseExpenseShares.houseExpenseId, id)));
    const [del] = await tx.delete(houseExpenses)
      .where(and(eq(houseExpenses.familyId, familyId), eq(houseExpenses.id, id)))
      .returning();
    return !!del;
  });
}
