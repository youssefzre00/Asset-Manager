import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, initialBalancesTable } from "@workspace/db";
import { UpsertInitialBalanceBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/initial-balances", async (_req, res): Promise<void> => {
  const rows = await db.select().from(initialBalancesTable);
  res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
});

router.put("/initial-balances", async (req, res): Promise<void> => {
  const parsed = UpsertInitialBalanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { employeeId, providerId, amount } = parsed.data;

  const existing = await db
    .select()
    .from(initialBalancesTable)
    .where(
      and(
        eq(initialBalancesTable.employeeId, employeeId),
        eq(initialBalancesTable.providerId, providerId),
      ),
    );

  let row;
  if (existing.length > 0) {
    [row] = await db
      .update(initialBalancesTable)
      .set({ amount: String(amount) })
      .where(
        and(
          eq(initialBalancesTable.employeeId, employeeId),
          eq(initialBalancesTable.providerId, providerId),
        ),
      )
      .returning();
  } else {
    [row] = await db
      .insert(initialBalancesTable)
      .values({ employeeId, providerId, amount: String(amount) })
      .returning();
  }

  res.json({ ...row, amount: Number(row.amount) });
});

export default router;
