import { pgTable, uuid, text, numeric, smallint, jsonb, timestamp, date, uniqueIndex } from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";

export const incomeSources = pgTable("income_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => familyMembers.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  baseAmount: numeric("base_amount", { precision: 14, scale: 2 }).notNull(),
  recurrence: text("recurrence").notNull(), // MONTHLY | WEEKLY | BIWEEKLY | ONE_OFF
  payDay: smallint("pay_day"),
  taxesSchema: jsonb("taxes_schema"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const personalIncomes = pgTable("personal_incomes", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => familyMembers.id, { onDelete: "restrict" }),
  incomeSourceId: uuid("income_source_id").references(() => incomeSources.id, { onDelete: "set null" }),
  competency: date("competency").notNull(), // 1º dia do mês
  expectedAmount: numeric("expected_amount", { precision: 14, scale: 2 }).notNull(),
  realizedAmount: numeric("realized_amount", { precision: 14, scale: 2 }),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  meta: jsonb("meta"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, (t) => ({
  uq: uniqueIndex("personal_incomes_uq")
    .on(t.familyId, t.memberId, t.incomeSourceId, t.competency)
}));