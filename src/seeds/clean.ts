// src/seeds/clean.ts
import "dotenv/config";
import { db, withFamily } from "../db/index.js";
import { families, familyMembers } from "../db/schema/families.js";
import { categories } from "../db/schema/categories.js";
import { incomeSources, personalIncomes } from "../db/schema/incomes.js";
import { personalExpenses, houseExpenses } from "../db/schema/expenses.js";
import { houseExpenseShares } from "../db/schema/sharing.js";
import { attachments } from "../db/schema/attachments.js";
import { notifications } from "../db/schema/notifications.js";
import { settlements, memberCompensations } from "../db/schema/settlements.js";
import { eq } from "drizzle-orm";

async function clean() {
  const fam = await db.query.families.findFirst({ where: (t, { eq }) => eq(t.name, "Família Seed") });
  if (!fam) {
    console.log("Nada para limpar (família seed não encontrada).");
    return;
  }

  await withFamily(fam.id, async (scoped) => {
    // ordem: shares -> expenses -> personalIncomes -> incomeSources -> categories
    await scoped.delete(houseExpenseShares).where(eq(houseExpenseShares.familyId, fam.id));
    await scoped.delete(houseExpenses).where(eq(houseExpenses.familyId, fam.id));
    await scoped.delete(personalExpenses).where(eq(personalExpenses.familyId, fam.id));
    await scoped.delete(personalIncomes).where(eq(personalIncomes.familyId, fam.id));
    await scoped.delete(incomeSources).where(eq(incomeSources.familyId, fam.id));
    await scoped.delete(categories).where(eq(categories.familyId, fam.id));
    await scoped.delete(attachments).where(eq(attachments.familyId, fam.id));
    await scoped.delete(notifications).where(eq(notifications.familyId, fam.id));
    await scoped.delete(memberCompensations).where(eq(memberCompensations.familyId, fam.id));
    await scoped.delete(settlements).where(eq(settlements.familyId, fam.id));
  });

  // por fim, remove membros e a família (sem RLS nessas tabelas)
  await db.delete(familyMembers).where(eq(familyMembers.familyId, fam.id));
  await db.delete(families).where(eq(families.id, fam.id));

  console.log("Dados da 'Família Seed' removidos.");
}

clean().catch((e) => {
  console.error(e);
  process.exit(1);
});
