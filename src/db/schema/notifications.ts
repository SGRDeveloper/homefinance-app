import { pgTable, uuid, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { families, familyMembers } from "./families";

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").references(() => familyMembers.id),
  channel: text("channel").notNull(), // EMAIL|PUSH|WHATSAPP
  kind: text("kind").notNull(),
  payload: jsonb("payload").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});