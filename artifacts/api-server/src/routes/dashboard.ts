import { Router, type IRouter } from "express";
import { and, eq, gte, lte, sum } from "drizzle-orm";
import {
  db,
  employeesTable,
  providersTable,
  initialBalancesTable,
  facturesTable,
  remboursementsTable,
  deductionsTable,
} from "@workspace/db";
import {
  GetDashboardKpisQueryParams,
  GetDashboardMatrixQueryParams,
  GetDrilldownQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/kpis", async (req, res): Promise<void> => {
  const query = GetDashboardKpisQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { cycle, employeeId, providerId, dateFrom, dateTo } = query.data;

  // Factures conditions
  const factureConditions = [];
  if (employeeId)
    factureConditions.push(eq(facturesTable.employeeId, employeeId));
  if (providerId)
    factureConditions.push(eq(facturesTable.providerId, providerId));
  if (dateFrom) factureConditions.push(gte(facturesTable.date, dateFrom));
  if (dateTo) factureConditions.push(lte(facturesTable.date, dateTo));

  // Remboursements conditions
  const rembConditions = [];
  if (employeeId)
    rembConditions.push(eq(remboursementsTable.employeeId, employeeId));
  if (providerId)
    rembConditions.push(eq(remboursementsTable.providerId, providerId));
  if (dateFrom) rembConditions.push(gte(remboursementsTable.date, dateFrom));
  if (dateTo) rembConditions.push(lte(remboursementsTable.date, dateTo));

  // Deductions conditions
  const dedConditions = [];
  if (employeeId)
    dedConditions.push(eq(deductionsTable.employeeId, employeeId));
  if (providerId)
    dedConditions.push(eq(deductionsTable.providerId, providerId));
  if (dateFrom) dedConditions.push(gte(deductionsTable.date, dateFrom));
  if (dateTo) dedConditions.push(lte(deductionsTable.date, dateTo));

  // Total factures
  const [factureSum] = await db
    .select({ total: sum(facturesTable.amount) })
    .from(facturesTable)
    .where(
      factureConditions.length > 0 ? and(...factureConditions) : undefined,
    );

  // Remboursements cycle 10
  const remb10Conditions = [
    ...rembConditions,
    eq(remboursementsTable.cycle, 10),
  ];
  if (cycle && cycle !== 10)
    remb10Conditions.push(eq(remboursementsTable.cycle, cycle));
  const [remb10Sum] = await db
    .select({ total: sum(remboursementsTable.amount) })
    .from(remboursementsTable)
    .where(
      and(
        ...(cycle && cycle !== 10
          ? [eq(remboursementsTable.cycle, cycle)]
          : [eq(remboursementsTable.cycle, 10)]),
        ...rembConditions,
      ),
    );

  // Remboursements cycle 25
  const [remb25Sum] = await db
    .select({ total: sum(remboursementsTable.amount) })
    .from(remboursementsTable)
    .where(
      and(
        ...(cycle && cycle !== 25
          ? [eq(remboursementsTable.cycle, cycle)]
          : [eq(remboursementsTable.cycle, 25)]),
        ...rembConditions,
      ),
    );
  const initialBalances = await db.select().from(initialBalancesTable);

  const totalInitialBalances = initialBalances.reduce(
    (sum, r) => sum + Number(r.amount),
    0,
  );
  // Total deductions
  const finalDedConditions = [...dedConditions];
  if (cycle) finalDedConditions.push(eq(deductionsTable.cycle, cycle));
  const [dedSum] = await db
    .select({ total: sum(deductionsTable.amount) })
    .from(deductionsTable)
    .where(
      finalDedConditions.length > 0 ? and(...finalDedConditions) : undefined,
    );

  const totalFactures = Number(factureSum?.total ?? 0);
  const totalRemboursementsCycle10 =
    cycle && cycle !== 10 ? 0 : Number(remb10Sum?.total ?? 0);
  const totalRemboursementsCycle25 =
    cycle && cycle !== 25 ? 0 : Number(remb25Sum?.total ?? 0);
  const totalDeductions = Number(dedSum?.total ?? 0);
  const globalExposure = Math.max(
    0,
    totalInitialBalances +
      totalFactures -
      totalRemboursementsCycle10 -
      totalRemboursementsCycle25 -
      totalDeductions,
  );

  res.json({
    totalFactures,
    totalRemboursementsCycle10,
    totalRemboursementsCycle25,
    totalDeductions,
    globalExposure,
  });
});

router.get("/dashboard/matrix", async (req, res): Promise<void> => {
  const query = GetDashboardMatrixQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { cycle, dateFrom, dateTo } = query.data;

  const employees = await db
    .select()
    .from(employeesTable)
    .orderBy(employeesTable.id);
  const providers = await db
    .select()
    .from(providersTable)
    .orderBy(providersTable.id);
  const initialBalances = await db.select().from(initialBalancesTable);

  // Factures per (employee, provider)
  const factureConditions = [];
  if (dateFrom) factureConditions.push(gte(facturesTable.date, dateFrom));
  if (dateTo) factureConditions.push(lte(facturesTable.date, dateTo));
  const factureRows = await db
    .select({
      employeeId: facturesTable.employeeId,
      providerId: facturesTable.providerId,
      total: sum(facturesTable.amount),
    })
    .from(facturesTable)
    .where(factureConditions.length > 0 ? and(...factureConditions) : undefined)
    .groupBy(facturesTable.employeeId, facturesTable.providerId);

  // Remboursements per (employee, provider) — optionally filtered by cycle
  const rembConditions = [];
  if (cycle) rembConditions.push(eq(remboursementsTable.cycle, cycle));
  if (dateFrom) rembConditions.push(gte(remboursementsTable.date, dateFrom));
  if (dateTo) rembConditions.push(lte(remboursementsTable.date, dateTo));
  const rembRows = await db
    .select({
      employeeId: remboursementsTable.employeeId,
      providerId: remboursementsTable.providerId,
      total: sum(remboursementsTable.amount),
    })
    .from(remboursementsTable)
    .where(rembConditions.length > 0 ? and(...rembConditions) : undefined)
    .groupBy(remboursementsTable.employeeId, remboursementsTable.providerId);

  // Deductions per (employee, provider) — optionally filtered by cycle
  const dedConditions = [];
  if (cycle) dedConditions.push(eq(deductionsTable.cycle, cycle));
  if (dateFrom) dedConditions.push(gte(deductionsTable.date, dateFrom));
  if (dateTo) dedConditions.push(lte(deductionsTable.date, dateTo));
  const dedRows = await db
    .select({
      employeeId: deductionsTable.employeeId,
      providerId: deductionsTable.providerId,
      total: sum(deductionsTable.amount),
    })
    .from(deductionsTable)
    .where(dedConditions.length > 0 ? and(...dedConditions) : undefined)
    .groupBy(deductionsTable.employeeId, deductionsTable.providerId);

  // Build maps
  const factureMap = new Map<string, number>();
  for (const r of factureRows) {
    factureMap.set(`${r.employeeId}:${r.providerId}`, Number(r.total ?? 0));
  }
  const rembMap = new Map<string, number>();
  for (const r of rembRows) {
    rembMap.set(`${r.employeeId}:${r.providerId}`, Number(r.total ?? 0));
  }
  const dedMap = new Map<string, number>();
  for (const r of dedRows) {
    dedMap.set(`${r.employeeId}:${r.providerId}`, Number(r.total ?? 0));
  }
  const initMap = new Map<string, number>();
  for (const r of initialBalances) {
    initMap.set(`${r.employeeId}:${r.providerId}`, Number(r.amount));
  }

  const cells = [];
  for (const emp of employees) {
    for (const prov of providers) {
      const key = `${emp.id}:${prov.id}`;
      const initBalance = initMap.get(key) ?? 0;
      const factures = factureMap.get(key) ?? 0;
      const remboursements = rembMap.get(key) ?? 0;
      const deductions = dedMap.get(key) ?? 0;
      const balance = Math.max(
        0,
        initBalance + factures - remboursements - deductions,
      );
      cells.push({ employeeId: emp.id, providerId: prov.id, balance });
    }
  }

  res.json({
    employees: employees.map((e) => ({
      ...e,
      displayId: String(e.id).padStart(3, "0"),
    })),
    providers: providers.map((p) => ({
      ...p,
      displayId: String(p.id).padStart(2, "0"),
    })),
    cells,
  });
});

router.get("/dashboard/drilldown", async (req, res): Promise<void> => {
  const query = GetDrilldownQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const { employeeId, providerId, cycle, dateFrom, dateTo } = query.data;

  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, employeeId));
  const [provider] = await db
    .select()
    .from(providersTable)
    .where(eq(providersTable.id, providerId));

  if (!employee || !provider) {
    res.status(404).json({ error: "Employee or provider not found" });
    return;
  }

  const [initRow] = await db
    .select()
    .from(initialBalancesTable)
    .where(
      and(
        eq(initialBalancesTable.employeeId, employeeId),
        eq(initialBalancesTable.providerId, providerId),
      ),
    );
  const initialBalance = Number(initRow?.amount ?? 0);

  const factureConditions = [
    eq(facturesTable.employeeId, employeeId),
    eq(facturesTable.providerId, providerId),
  ];
  if (dateFrom) factureConditions.push(gte(facturesTable.date, dateFrom));
  if (dateTo) factureConditions.push(lte(facturesTable.date, dateTo));

  const rembConditions = [
    eq(remboursementsTable.employeeId, employeeId),
    eq(remboursementsTable.providerId, providerId),
  ];
  if (cycle) rembConditions.push(eq(remboursementsTable.cycle, cycle));
  if (dateFrom) rembConditions.push(gte(remboursementsTable.date, dateFrom));
  if (dateTo) rembConditions.push(lte(remboursementsTable.date, dateTo));

  const dedConditions = [
    eq(deductionsTable.employeeId, employeeId),
    eq(deductionsTable.providerId, providerId),
  ];
  if (cycle) dedConditions.push(eq(deductionsTable.cycle, cycle));
  if (dateFrom) dedConditions.push(gte(deductionsTable.date, dateFrom));
  if (dateTo) dedConditions.push(lte(deductionsTable.date, dateTo));

  const factures = await db
    .select()
    .from(facturesTable)
    .where(and(...factureConditions));
  const remboursements = await db
    .select()
    .from(remboursementsTable)
    .where(and(...rembConditions));
  const deductions = await db
    .select()
    .from(deductionsTable)
    .where(and(...dedConditions));

  const transactions = [
    ...factures.map((f) => ({
      id: f.id,
      type: "facture" as const,
      date: f.date,
      amount: Number(f.amount),
      cycle: null,
    })),
    ...remboursements.map((r) => ({
      id: r.id,
      type: "remboursement" as const,
      date: r.date,
      amount: Number(r.amount),
      cycle: r.cycle,
    })),
    ...deductions.map((d) => ({
      id: d.id,
      type: "deduction" as const,
      date: d.date,
      amount: Number(d.amount),
      cycle: d.cycle,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const totalFactures = factures.reduce((s, f) => s + Number(f.amount), 0);
  const totalRemboursements = remboursements.reduce(
    (s, r) => s + Number(r.amount),
    0,
  );
  const totalDeductions = deductions.reduce((s, d) => s + Number(d.amount), 0);
  const balance = Math.max(
    0,
    initialBalance + totalFactures - totalRemboursements - totalDeductions,
  );

  res.json({
    employee: { ...employee, displayId: String(employee.id).padStart(3, "0") },
    provider: { ...provider, displayId: String(provider.id).padStart(2, "0") },
    initialBalance,
    balance,
    transactions,
  });
});

export default router;
