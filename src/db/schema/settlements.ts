import { pgTable, uuid, date, timestamp, text, jsonb, numeric } from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";
import { settlementStatusEnum } from "./enums";

export const settlements = pgTable("settlements", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  month: date("month").notNull(), // 1º dia do mês
  status: settlementStatusEnum("status").notNull().default("OPEN"),
  results: jsonb("results").notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  reopenedAt: timestamp("reopened_at", { withTimezone: true }),
  reopenedReason: text("reopened_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const memberCompensations = pgTable("member_compensations", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  settlementId: uuid("settlement_id").notNull().references(() => settlements.id, { onDelete: "cascade" }),
  fromMemberId: uuid("from_member_id").notNull().references(() => familyMembers.id, { onDelete: "restrict" }),
  toMemberId: uuid("to_member_id").notNull().references(() => familyMembers.id, { onDelete: "restrict" }),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
