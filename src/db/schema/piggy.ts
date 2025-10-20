import { pgTable, uuid, text, numeric, integer, jsonb, date, timestamp } from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";
import { scopeEnum } from "./enums";

export const piggyBanks = pgTable("piggy_banks", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  scope: scopeEnum("scope").notNull(),
  ownerMemberId: uuid("owner_member_id"), // nulo quando HOUSE
  name: text("name").notNull(),
  targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
  targetDate: date("target_date"),
  priority: integer("priority").notNull().default(5),
  fundingRule: jsonb("funding_rule"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const piggyContributions = pgTable("piggy_contributions", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  piggyId: uuid("piggy_id").notNull().references(() => piggyBanks.id, { onDelete: "cascade" }),
  memberId: uuid("member_id"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  source: text("source"), // AUTO | MANUAL | SWEEP
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
