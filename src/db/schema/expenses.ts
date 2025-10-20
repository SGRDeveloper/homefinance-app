import { pgTable, uuid, text, numeric, smallint, timestamp, date, jsonb } from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";
import { categories } from "./categories";

export const personalExpenses = pgTable("personal_expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => familyMembers.id, { onDelete: "restrict" }),
  categoryId: uuid("category_id").references(() => categories.id),
  description: text("description").notNull(),
  competency: date("competency").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  dueDay: smallint("due_day"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  recurrence: text("recurrence"), // NONE | MONTHLY | WEEKLY | ANNUAL
  installmentsTotal: smallint("installments_total"),
  installmentIndex: smallint("installment_index"),
  attachmentId: uuid("attachment_id"),
  meta: jsonb("meta"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const houseExpenses = pgTable("house_expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").references(() => categories.id),
  description: text("description").notNull(),
  competency: date("competency").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  dueDay: smallint("due_day"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  recurrence: text("recurrence"),
  installmentsTotal: smallint("installments_total"),
  installmentIndex: smallint("installment_index"),
  attachmentId: uuid("attachment_id"),
  meta: jsonb("meta"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});