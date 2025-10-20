import { pgEnum } from "drizzle-orm/pg-core";

export const scopeEnum = pgEnum("scope_enum", ["PERSONAL", "HOUSE"]);
export const rateMethodEnum = pgEnum("rate_method_enum", ["PERCENT", "FIXED", "PRO_RATA_INCOME"]);
export const settlementStatusEnum = pgEnum("settlement_status_enum", ["OPEN", "CLOSED"]);
export const investMoveEnum = pgEnum("invest_move_enum", ["DEPOSIT", "WITHDRAW", "YIELD"]);