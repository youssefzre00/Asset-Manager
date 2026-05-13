import { pgTable, serial, integer, numeric, date, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { sql } from "drizzle-orm";
import { employeesTable } from "./employees";
import { providersTable } from "./providers";

export const remboursementsTable = pgTable(
  "remboursements",
  {
    id: serial("id").primaryKey(),
    date: date("date").notNull(),
    cycle: integer("cycle").notNull(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => employeesTable.id, { onDelete: "cascade" }),
    providerId: integer("provider_id")
      .notNull()
      .references(() => providersTable.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [check("cycle_check", sql`${table.cycle} IN (10, 25)`)],
);

export const insertRemboursementSchema = createInsertSchema(remboursementsTable).omit({ id: true });
export type InsertRemboursement = z.infer<typeof insertRemboursementSchema>;
export type Remboursement = typeof remboursementsTable.$inferSelect;
