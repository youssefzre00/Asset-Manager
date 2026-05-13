import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, providersTable } from "@workspace/db";
import {
  CreateProviderBody,
  UpdateProviderBody,
  GetProviderParams,
  UpdateProviderParams,
  DeleteProviderParams,
  ImportProvidersBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatProviderId(id: number): string {
  return String(id).padStart(2, "0");
}

router.get("/providers", async (_req, res): Promise<void> => {
  const rows = await db.select().from(providersTable).orderBy(providersTable.id);
  res.json(rows.map((p) => ({ ...p, displayId: formatProviderId(p.id) })));
});

router.post("/providers", async (req, res): Promise<void> => {
  const parsed = CreateProviderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [provider] = await db.insert(providersTable).values(parsed.data).returning();
  res.status(201).json({ ...provider, displayId: formatProviderId(provider.id) });
});

router.post("/providers/import", async (req, res): Promise<void> => {
  const parsed = ImportProvidersBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { providers } = parsed.data;
  const errors: string[] = [];
  let imported = 0;
  for (const prov of providers) {
    try {
      await db.insert(providersTable).values({ name: prov.name });
      imported++;
    } catch (e: unknown) {
      errors.push(`Failed to import provider "${prov.name}": ${String(e)}`);
    }
  }
  res.json({ imported, errors });
});

router.get("/providers/:id", async (req, res): Promise<void> => {
  const params = GetProviderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [provider] = await db
    .select()
    .from(providersTable)
    .where(eq(providersTable.id, params.data.id));
  if (!provider) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }
  res.json({ ...provider, displayId: formatProviderId(provider.id) });
});

router.put("/providers/:id", async (req, res): Promise<void> => {
  const params = UpdateProviderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateProviderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [provider] = await db
    .update(providersTable)
    .set(parsed.data)
    .where(eq(providersTable.id, params.data.id))
    .returning();
  if (!provider) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }
  res.json({ ...provider, displayId: formatProviderId(provider.id) });
});

router.delete("/providers/:id", async (req, res): Promise<void> => {
  const params = DeleteProviderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [provider] = await db
    .delete(providersTable)
    .where(eq(providersTable.id, params.data.id))
    .returning();
  if (!provider) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
