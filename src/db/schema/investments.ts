// src/db/schema/investments.ts
import {
  pgTable,
  uuid,
  text,
  timestamp,
  numeric,
  jsonb,
} from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";
import { scopeEnum, investMoveEnum } from "./enums";

export const investmentAccounts = pgTable("investment_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  scope: scopeEnum("scope").notNull(),
  ownerMemberId: uuid("owner_member_id"),
  name: text("name").notNull(),
  broker: text("broker"),
  class: text("class"), // FIXED_INCOME | EQUITY | FUND | CRYPTO | MANUAL
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const investmentMoves = pgTable("investment_moves", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  accountId: uuid("account_id")
    .notNull()
    .references(() => investmentAccounts.id, { onDelete: "cascade" }),
  memberId: uuid("member_id"),
  moveType: investMoveEnum("move_type").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  meta: jsonb("meta"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
