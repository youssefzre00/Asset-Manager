import { Router, type IRouter } from "express";
import { and, eq, gte, lte } from "drizzle-orm";
import { db, remboursementsTable, employeesTable, providersTable } from "@workspace/db";
import {
  CreateRemboursementBody,
  DeleteRemboursementParams,
  ListRemboursementsQueryParams,
  ImportRemboursementsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/remboursements", async (req, res): Promise<void> => {
  const query = ListRemboursementsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { cycle, employeeId, providerId, dateFrom, dateTo } = query.data;

  const conditions = [];
  if (cycle) conditions.push(eq(remboursementsTable.cycle, cycle));
  if (employeeId) conditions.push(eq(remboursementsTable.employeeId, employeeId));
  if (providerId) conditions.push(eq(remboursementsTable.providerId, providerId));
  if (dateFrom) conditions.push(gte(remboursementsTable.date, dateFrom));
  if (dateTo) conditions.push(lte(remboursementsTable.date, dateTo));

  const rows = await db
    .select({
      id: remboursementsTable.id,
      date: remboursementsTable.date,
      cycle: remboursementsTable.cycle,
      employeeId: remboursementsTable.employeeId,
      providerId: remboursementsTable.providerId,
      amount: remboursementsTable.amount,
      employeeName: employeesTable.name,
      providerName: providersTable.name,
    })
    .from(remboursementsTable)
    .leftJoin(employeesTable, eq(remboursementsTable.employeeId, employeesTable.id))
    .leftJoin(providersTable, eq(remboursementsTable.providerId, providersTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(remboursementsTable.date);

  res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
});

router.post("/remboursements", async (req, res): Promise<void> => {
  const parsed = CreateRemboursementBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [remboursement] = await db
    .insert(remboursementsTable)
    .values({ ...parsed.data, amount: String(parsed.data.amount) })
    .returning();

  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, remboursement.employeeId));
  const [prov] = await db.select().from(providersTable).where(eq(providersTable.id, remboursement.providerId));

  res.status(201).json({
    ...remboursement,
    amount: Number(remboursement.amount),
    employeeName: emp?.name,
    providerName: prov?.name,
  });
});

router.post("/remboursements/import", async (req, res): Promise<void> => {
  const parsed = ImportRemboursementsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { remboursements } = parsed.data;
  const errors: string[] = [];
  let imported = 0;
  for (const r of remboursements) {
    try {
      await db.insert(remboursementsTable).values({ ...r, amount: String(r.amount) });
      imported++;
    } catch (e: unknown) {
      errors.push(`Row failed: ${String(e)}`);
    }
  }
  res.json({ imported, errors });
});

router.put("/remboursements/:id", async (req, res): Promise<void> => {
  const params = DeleteRemboursementParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateRemboursementBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [remboursement] = await db
    .update(remboursementsTable)
    .set({ ...parsed.data, amount: String(parsed.data.amount) })
    .where(eq(remboursementsTable.id, params.data.id))
    .returning();
  if (!remboursement) {
    res.status(404).json({ error: "Remboursement not found" });
    return;
  }
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, remboursement.employeeId));
  const [prov] = await db.select().from(providersTable).where(eq(providersTable.id, remboursement.providerId));
  res.json({
    ...remboursement,
    amount: Number(remboursement.amount),
    employeeName: emp?.name,
    providerName: prov?.name,
  });
});

router.delete("/remboursements/:id", async (req, res): Promise<void> => {
  const params = DeleteRemboursementParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [remboursement] = await db
    .delete(remboursementsTable)
    .where(eq(remboursementsTable.id, params.data.id))
    .returning();
  if (!remboursement) {
    res.status(404).json({ error: "Remboursement not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
