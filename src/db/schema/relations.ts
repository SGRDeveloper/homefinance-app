import { relations } from "drizzle-orm";
import { users } from "./users";
import { families, familyMembers } from "./families";
import { categories } from "./categories";
import { incomeSources, personalIncomes } from "./incomes";
import { personalExpenses, houseExpenses } from "./expenses";
import { sharingRules, houseExpenseShares } from "./sharing";
import { piggyBanks, piggyContributions } from "./piggy";
import { investmentAccounts, investmentMoves } from "./investments";
import { settlements, memberCompensations } from "./settlements";

export const familiesRelations = relations(families, ({ many }) => ({
  members: many(familyMembers),
  categories: many(categories),
  houseExpenses: many(houseExpenses),
  settlements: many(settlements)
}));

export const membersRelations = relations(familyMembers, ({ one, many }) => ({
  family: one(families, { fields: [familyMembers.familyId], references: [families.id] }),
  incomes: many(incomeSources),
  personalIncomes: many(personalIncomes),
  personalExpenses: many(personalExpenses)
}));

export const houseExpenseRelations = relations(houseExpenses, ({ many }) => ({
  shares: many(houseExpenseShares)
}));

export const investmentRelations = relations(investmentAccounts, ({ many }) => ({
  moves: many(investmentMoves)
}));
