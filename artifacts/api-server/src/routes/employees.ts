import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, employeesTable } from "@workspace/db";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  UpdateEmployeeParams,
  DeleteEmployeeParams,
  ImportEmployeesBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatEmployeeId(employee: { id: number; customId?: number | null }): string {
  const idNum = employee.customId ?? employee.id;
  return String(idNum).padStart(3, "0");
}

router.get("/employees", async (_req, res): Promise<void> => {
  const rows = await db.select().from(employeesTable).orderBy(employeesTable.id);
  res.json(rows.map((e) => ({ ...e, displayId: formatEmployeeId(e) })));
});

router.post("/employees", async (req, res): Promise<void> => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [employee] = await db.insert(employeesTable).values(parsed.data).returning();
  res.status(201).json({ ...employee, displayId: formatEmployeeId(employee) });
});

router.post("/employees/import", async (req, res): Promise<void> => {
  const parsed = ImportEmployeesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { employees } = parsed.data;
  const errors: string[] = [];
  let imported = 0;
  for (const emp of employees) {
    try {
      if (emp.customId != null) {
        const existingById = await db
          .select()
          .from(employeesTable)
          .where(eq(employeesTable.customId, emp.customId));
        if (existingById.length > 0) continue;
      }

      const existingByName = await db
        .select()
        .from(employeesTable)
        .where(eq(employeesTable.name, emp.name));

      if (existingByName.length > 0) {
        if (emp.customId != null && existingByName[0].customId == null) {
          await db
            .update(employeesTable)
            .set({ customId: emp.customId })
            .where(eq(employeesTable.id, existingByName[0].id));
          imported++;
        }
        continue;
      }

      await db.insert(employeesTable).values({ name: emp.name, customId: emp.customId ?? null });
      imported++;
    } catch (e: unknown) {
      errors.push(`Failed to import employee "${emp.name}": ${String(e)}`);
    }
  }
  res.json({ imported, errors });
});

router.get("/employees/:id", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, params.data.id));
  if (!employee) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  res.json({ ...employee, displayId: formatEmployeeId(employee) });
});

router.put("/employees/:id", async (req, res): Promise<void> => {
  const params = UpdateEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [employee] = await db
    .update(employeesTable)
    .set(parsed.data)
    .where(eq(employeesTable.id, params.data.id))
    .returning();
  if (!employee) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  res.json({ ...employee, displayId: formatEmployeeId(employee) });
});

router.delete("/employees/:id", async (req, res): Promise<void> => {
  const params = DeleteEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [employee] = await db
    .delete(employeesTable)
    .where(eq(employeesTable.id, params.data.id))
    .returning();
  if (!employee) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
