import { index, jsonb, numeric, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Offer, RiskBand } from "@/features/quotes/pricing";

export const roleEnum = pgEnum("role", ["user", "admin"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("user"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

const money = (name: string) =>
  numeric(name, { precision: 12, scale: 2, mode: "number" }).notNull();

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    address: text("address").notNull(),
    monthlyConsumptionKwh: numeric("monthly_consumption_kwh", {
      precision: 10,
      scale: 2,
      mode: "number",
    }).notNull(),
    systemSizeKw: numeric("system_size_kw", { precision: 6, scale: 2, mode: "number" }).notNull(),
    downPayment: money("down_payment"),
    systemPrice: money("system_price"),
    principal: money("principal"),
    riskBand: text("risk_band").$type<RiskBand>().notNull(),
    offers: jsonb("offers").$type<Offer[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("quotes_user_id_idx").on(table.userId),
    index("quotes_created_at_idx").on(table.createdAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type QuoteRow = typeof quotes.$inferSelect;
