import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { families } from "./families";

export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id").notNull().references(() => families.id, { onDelete: "cascade" }),
  storageUrl: text("storage_url").notNull(),
  contentType: text("content_type"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});