// src/db/schema/sharing.ts
import {
  pgTable,
  uuid,
  boolean,
  timestamp,
  jsonb,
  text,
  numeric,
} from "drizzle-orm/pg-core";

import { families, familyMembers } from "./families";
import { categories } from "./categories";
import { rateMethodEnum } from "./enums";
import { houseExpenses } from "./expenses";

export const sharingRules = pgTable("sharing_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  // escopo validado em nível de negócio / migration (CHECK), mantido como text.
  scope: text("scope").notNull(), // 'GLOBAL' | 'CATEGORY' | 'ITEM'
  categoryId: uuid("category_id").references(() => categories.id),
  expenseId: uuid("expense_id").references(() => houseExpenses.id),
  method: rateMethodEnum("method").notNull(),
  details: jsonb("details").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const houseExpenseShares = pgTable("house_expense_shares", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  houseExpenseId: uuid("house_expense_id")
    .notNull()
    .references(() => houseExpenses.id, { onDelete: "cascade" }),
  memberId: uuid("member_id")
    .notNull()
    .references(() => familyMembers.id, { onDelete: "restrict" }),
  methodApplied: rateMethodEnum("method_applied").notNull(),
  shareAmount: numeric("share_amount", { precision: 14, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
