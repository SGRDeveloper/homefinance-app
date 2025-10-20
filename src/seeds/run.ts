// src/seeds/run.ts
import "dotenv/config";
import { db, withFamily } from "../db/index.js";
import { users } from "../db/schema/users.js";
import { families, familyMembers } from "../db/schema/families.js";
import { categories } from "../db/schema/categories.js";
import { incomeSources, personalIncomes } from "../db/schema/incomes.js";
import { personalExpenses, houseExpenses } from "../db/schema/expenses.js";
import { houseExpenseShares } from "../db/schema/sharing.js";

import { eq, and } from "drizzle-orm";
import { seedUsers, seedCategories, currentMonthFirstDay } from "./data.js";
import { createFamilyWithAdmin } from "../modules/families/families.repo.js";
import { createHouseExpenseWithShares } from "../modules/expenses/house-expenses.repo.js";
import { generateExpectedIncomesForMonth } from "../modules/incomes/personal-incomes.repo.js";

async function up() {
  console.log("===> Seeding started");

  // 1) Cria/garante usuários
  const createdUsers: { id: string; email: string; name: string }[] = [];
  for (const u of seedUsers) {
    const found = await db.query.users.findFirst({ where: (t, { eq }) => eq(t.email, u.email) });
    if (found) {
      createdUsers.push(found);
    } else {
      const [row] = await db.insert(users).values(u).returning();
      if (!row) throw new Error(`Failed to create user: ${u.email}`);
      createdUsers.push(row);
    }
  }
  console.log(`Users ready: ${createdUsers.map(u => u.email).join(", ")}`);

  // 2) Cria família com o primeiro usuário como admin
  const adminUser = createdUsers[0];
  if (!adminUser) throw new Error("No admin user available");
  
  const familyName = "Família Seed";
  let fam = await db.query.families.findFirst({ where: (t, { eq }) => eq(t.name, familyName) });

  if (!fam) {
    const res = await createFamilyWithAdmin({ name: familyName, adminUserId: adminUser.id, timezone: "America/Sao_Paulo" });
    fam = res.family;
  }
  if (!fam) throw new Error("Failed to ensure family");

  console.log(`Family ready: ${fam.name} (${fam.id})`);

  // 3) Garante membros (demais usuários viram membros)
  for (const u of createdUsers) {
    const exists = await db.query.familyMembers.findFirst({
      where: (t, { and, eq }) => and(eq(t.familyId, fam.id), eq(t.userId, u.id))
    });
    if (!exists) {
      await db.insert(familyMembers).values({
        familyId: fam.id,
        userId: u.id,
        role: u.id === adminUser.id ? "HOUSE_ADMIN" : "HOUSE_MEMBER"
      });
    }
  }
  const members = await db.query.familyMembers.findMany({ where: (t, { eq }) => eq(t.familyId, fam.id) });
  console.log(`Members ready: ${members.length}`);

  // 4) Categorias padrão (INCOME/PERSONAL/HOUSE)
  const ensureCategory = async (kind: "INCOME" | "EXPENSE", name: string, isHouse: boolean) => {
    const found = await db.query.categories.findFirst({
      where: (t, { and, eq }) => and(eq(t.familyId, fam.id), eq(t.name, name), eq(t.kind, kind), eq(t.isHouse, isHouse))
    });
    if (found) return found;
    const [row] = await db.insert(categories).values({
      familyId: fam.id,
      name,
      kind,
      isHouse
    }).returning();
    return row;
  };

  for (const c of seedCategories.income) {
    await ensureCategory("INCOME", c.name, c.isHouse);
  }
  for (const c of seedCategories.expensePersonal) {
    await ensureCategory("EXPENSE", c.name, c.isHouse);
  }
  for (const c of seedCategories.expenseHouse) {
    await ensureCategory("EXPENSE", c.name, c.isHouse);
  }
  console.log("Categories ready");

  // 5) Fontes de renda (uma para cada membro)
  //    - Alice/Bruno/Carol com salários diferentes, recorrência MONTHLY
  const salaryAmounts = ["8000.00", "6000.00", "5000.00"];
  for (let i = 0; i < members.length && i < salaryAmounts.length; i++) {
    const m = members[i];
    if (!m) continue;
    
    const name = "Salário";
    const exists = await db.query.incomeSources.findFirst({
      where: (t, { and, eq }) => and(eq(t.familyId, fam.id), eq(t.memberId, m.id), eq(t.name, name))
    });
    if (!exists) {
      await db.insert(incomeSources).values({
        familyId: fam.id,
        memberId: m.id,
        name,
        baseAmount: salaryAmounts[i] as any,
        recurrence: "MONTHLY",
        payDay: 5
      });
    }
  }
  console.log("Income sources ready");

  // 6) Gera lançamentos esperados para a competência atual
  const month = currentMonthFirstDay(fam.timezone ?? "America/Sao_Paulo");
  const generated = await withFamily(fam.id, () => generateExpectedIncomesForMonth(fam.id, month));
  console.log(`Generated incomes for ${month}: ${generated.length}`);

  // 7) Cria algumas despesas pessoais e da casa com rateio
  const [catAluguel] = await db.select().from(categories).where(and(
    eq(categories.familyId, fam.id),
    eq(categories.name, "Aluguel/Financiamento"),
    eq(categories.isHouse, true),
  )).limit(1);

  const [catMercado] = await db.select().from(categories).where(and(
    eq(categories.familyId, fam.id),
    eq(categories.name, "Mercado da Casa"),
    eq(categories.isHouse, true),
  )).limit(1);

  // Despesa de Casa: Aluguel rateado fixo
  if (catAluguel && members.length >= 3) {
    await withFamily(fam.id, async () => {
      const res = await createHouseExpenseWithShares(fam.id, {
        categoryId: catAluguel.id,
        description: "Aluguel Outubro",
        competency: month,
        amount: "3000.00",
        shares: members.slice(0, 3).map(m => ({
          memberId: m.id,
          methodApplied: "FIXED" as const,
          shareAmount: "1000.00"
        }))
      });
      console.log(`House expense created: ${res.expense.description} (${res.shares.length} shares)`);
    });
  }

  // Despesa de Casa: Mercado rateado por percentual
  if (catMercado && members.length >= 3) {
    await withFamily(fam.id, async () => {
      const res = await createHouseExpenseWithShares(fam.id, {
        categoryId: catMercado.id,
        description: "Mercado do mês",
        competency: month,
        amount: "1200.00",
        shares: [
          { memberId: members[0]!.id, methodApplied: "PERCENT", shareAmount: "600.00" },
          { memberId: members[1]!.id, methodApplied: "PERCENT", shareAmount: "360.00" },
          { memberId: members[2]!.id, methodApplied: "PERCENT", shareAmount: "240.00" }
        ]
      });
      console.log(`House expense created: ${res.expense.description} (${res.shares.length} shares)`);
    });
  }

  // Despesas pessoais simples
  const [catLazer] = await db.select().from(categories).where(and(
    eq(categories.familyId, fam.id),
    eq(categories.name, "Lazer"),
    eq(categories.isHouse, false)
  )).limit(1);

  if (catLazer) {
    const someMember = members[1] ?? members[0];
    if (someMember) {
      const exists = await db.query.personalExpenses.findFirst({
        where: (t, { and, eq }) => and(eq(t.familyId, fam.id), eq(t.memberId, someMember.id), eq(t.description, "Cinema e pizza"))
      });
      if (!exists) {
        await db.insert(personalExpenses).values({
          familyId: fam.id,
          memberId: someMember.id,
          categoryId: catLazer.id,
          description: "Cinema e pizza",
          competency: month as any,
          amount: "180.00" as any
        });
      }
    }
  }

  console.log("===> Seeding finished ✅");
}

up().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});