import { Router, type IRouter } from "express";
import { and, eq, gte, lte } from "drizzle-orm";
import { db, facturesTable, employeesTable, providersTable } from "@workspace/db";
import {
  CreateFactureBody,
  DeleteFactureParams,
  ListFacturesQueryParams,
  ImportFacturesBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/factures", async (req, res): Promise<void> => {
  const query = ListFacturesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { employeeId, providerId, dateFrom, dateTo } = query.data;

  const conditions = [];
  if (employeeId) conditions.push(eq(facturesTable.employeeId, employeeId));
  if (providerId) conditions.push(eq(facturesTable.providerId, providerId));
  if (dateFrom) conditions.push(gte(facturesTable.date, dateFrom));
  if (dateTo) conditions.push(lte(facturesTable.date, dateTo));

  const rows = await db
    .select({
      id: facturesTable.id,
      date: facturesTable.date,
      employeeId: facturesTable.employeeId,
      providerId: facturesTable.providerId,
      amount: facturesTable.amount,
      employeeName: employeesTable.name,
      providerName: providersTable.name,
    })
    .from(facturesTable)
    .leftJoin(employeesTable, eq(facturesTable.employeeId, employeesTable.id))
    .leftJoin(providersTable, eq(facturesTable.providerId, providersTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(facturesTable.date);

  res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
});

router.post("/factures", async (req, res): Promise<void> => {
  const parsed = CreateFactureBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [facture] = await db
    .insert(facturesTable)
    .values({ ...parsed.data, amount: String(parsed.data.amount) })
    .returning();

  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, facture.employeeId));
  const [prov] = await db.select().from(providersTable).where(eq(providersTable.id, facture.providerId));

  res.status(201).json({
    ...facture,
    amount: Number(facture.amount),
    employeeName: emp?.name,
    providerName: prov?.name,
  });
});

router.post("/factures/import", async (req, res): Promise<void> => {
  const parsed = ImportFacturesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { factures } = parsed.data;
  const errors: string[] = [];
  let imported = 0;
  for (const f of factures) {
    try {
      await db.insert(facturesTable).values({ ...f, amount: String(f.amount) });
      imported++;
    } catch (e: unknown) {
      errors.push(`Row failed: ${String(e)}`);
    }
  }
  res.json({ imported, errors });
});

router.delete("/factures/:id", async (req, res): Promise<void> => {
  const params = DeleteFactureParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [facture] = await db
    .delete(facturesTable)
    .where(eq(facturesTable.id, params.data.id))
    .returning();
  if (!facture) {
    res.status(404).json({ error: "Facture not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
