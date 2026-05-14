import { Router, type IRouter } from "express";
import { and, eq, gte, lte } from "drizzle-orm";
import { db, deductionsTable, employeesTable, providersTable } from "@workspace/db";
import {
  CreateDeductionBody,
  DeleteDeductionParams,
  ListDeductionsQueryParams,
  ImportDeductionsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/deductions", async (req, res): Promise<void> => {
  const query = ListDeductionsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { cycle, employeeId, providerId, dateFrom, dateTo } = query.data;

  const conditions = [];
  if (cycle) conditions.push(eq(deductionsTable.cycle, cycle));
  if (employeeId) conditions.push(eq(deductionsTable.employeeId, employeeId));
  if (providerId) conditions.push(eq(deductionsTable.providerId, providerId));
  if (dateFrom) conditions.push(gte(deductionsTable.date, dateFrom));
  if (dateTo) conditions.push(lte(deductionsTable.date, dateTo));

  const rows = await db
    .select({
      id: deductionsTable.id,
      date: deductionsTable.date,
      cycle: deductionsTable.cycle,
      employeeId: deductionsTable.employeeId,
      providerId: deductionsTable.providerId,
      amount: deductionsTable.amount,
      employeeName: employeesTable.name,
      providerName: providersTable.name,
    })
    .from(deductionsTable)
    .leftJoin(employeesTable, eq(deductionsTable.employeeId, employeesTable.id))
    .leftJoin(providersTable, eq(deductionsTable.providerId, providersTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(deductionsTable.date);

  res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
});

router.post("/deductions", async (req, res): Promise<void> => {
  const parsed = CreateDeductionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [deduction] = await db
    .insert(deductionsTable)
    .values({ ...parsed.data, amount: String(parsed.data.amount) })
    .returning();

  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, deduction.employeeId));
  const [prov] = await db.select().from(providersTable).where(eq(providersTable.id, deduction.providerId));

  res.status(201).json({
    ...deduction,
    amount: Number(deduction.amount),
    employeeName: emp?.name,
    providerName: prov?.name,
  });
});

router.post("/deductions/import", async (req, res): Promise<void> => {
  const parsed = ImportDeductionsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { deductions } = parsed.data;
  const errors: string[] = [];
  let imported = 0;
  for (const d of deductions) {
    try {
      await db.insert(deductionsTable).values({ ...d, amount: String(d.amount) });
      imported++;
    } catch (e: unknown) {
      errors.push(`Row failed: ${String(e)}`);
    }
  }
  res.json({ imported, errors });
});

router.put("/deductions/:id", async (req, res): Promise<void> => {
  const params = DeleteDeductionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateDeductionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [deduction] = await db
    .update(deductionsTable)
    .set({ ...parsed.data, amount: String(parsed.data.amount) })
    .where(eq(deductionsTable.id, params.data.id))
    .returning();
  if (!deduction) {
    res.status(404).json({ error: "Deduction not found" });
    return;
  }
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, deduction.employeeId));
  const [prov] = await db.select().from(providersTable).where(eq(providersTable.id, deduction.providerId));
  res.json({
    ...deduction,
    amount: Number(deduction.amount),
    employeeName: emp?.name,
    providerName: prov?.name,
  });
});

router.delete("/deductions/:id", async (req, res): Promise<void> => {
  const params = DeleteDeductionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deduction] = await db
    .delete(deductionsTable)
    .where(eq(deductionsTable.id, params.data.id))
    .returning();
  if (!deduction) {
    res.status(404).json({ error: "Deduction not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
