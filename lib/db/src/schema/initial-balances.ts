import { pgTable, integer, numeric, primaryKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";
import { providersTable } from "./providers";

export const initialBalancesTable = pgTable(
  "initial_balances",
  {
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employeesTable.id, { onDelete: "cascade" }),
    providerId: integer("provider_id")
      .notNull()
      .references(() => providersTable.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
  },
  (table) => [primaryKey({ columns: [table.employeeId, table.providerId] })],
);

export const insertInitialBalanceSchema = createInsertSchema(initialBalancesTable);
export type InsertInitialBalance = z.infer<typeof insertInitialBalanceSchema>;
export type InitialBalance = typeof initialBalancesTable.$inferSelect;
