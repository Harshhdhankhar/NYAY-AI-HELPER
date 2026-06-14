import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, casesTable } from "@workspace/db";
import {
  CreateCaseBody,
  UpdateCaseBody,
  UpdateCaseParams,
  UpdateCaseResponse,
  ListCasesResponse,
  DeleteCaseParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/cases", async (_req, res): Promise<void> => {
  const cases = await db
    .select()
    .from(casesTable)
    .orderBy(casesTable.createdAt);

  res.json(
    ListCasesResponse.parse(
      cases.map((c) => ({
        ...c,
        deadline: c.deadline ?? null,
        notes: c.notes ?? null,
        documents: c.documents ?? [],
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))
    )
  );
});

router.post("/cases", async (req, res): Promise<void> => {
  const parsed = CreateCaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [newCase] = await db
    .insert(casesTable)
    .values({
      title: parsed.data.title,
      type: parsed.data.type,
      status: parsed.data.status ?? "draft",
      deadline: parsed.data.deadline ?? null,
      notes: parsed.data.notes ?? null,
      documents: parsed.data.documents ?? [],
    })
    .returning();

  res.status(201).json({
    ...newCase,
    deadline: newCase.deadline ?? null,
    notes: newCase.notes ?? null,
    documents: newCase.documents ?? [],
    createdAt: newCase.createdAt.toISOString(),
    updatedAt: newCase.updatedAt.toISOString(),
  });
});

router.patch("/cases/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const paramsResult = UpdateCaseParams.safeParse({ id: parseInt(rawId, 10) });
  if (!paramsResult.success) {
    res.status(400).json({ error: "Invalid case ID" });
    return;
  }

  const bodyResult = UpdateCaseBody.safeParse(req.body);
  if (!bodyResult.success) {
    res.status(400).json({ error: bodyResult.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (bodyResult.data.title !== undefined) updateData.title = bodyResult.data.title;
  if (bodyResult.data.type !== undefined) updateData.type = bodyResult.data.type;
  if (bodyResult.data.status !== undefined) updateData.status = bodyResult.data.status;
  if (bodyResult.data.deadline !== undefined) updateData.deadline = bodyResult.data.deadline;
  if (bodyResult.data.notes !== undefined) updateData.notes = bodyResult.data.notes;
  if (bodyResult.data.documents !== undefined) updateData.documents = bodyResult.data.documents;

  const [updated] = await db
    .update(casesTable)
    .set(updateData)
    .where(eq(casesTable.id, paramsResult.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Case not found" });
    return;
  }

  res.json(
    UpdateCaseResponse.parse({
      ...updated,
      deadline: updated.deadline ?? null,
      notes: updated.notes ?? null,
      documents: updated.documents ?? [],
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    })
  );
});

router.delete("/cases/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const paramsResult = DeleteCaseParams.safeParse({ id: parseInt(rawId, 10) });
  if (!paramsResult.success) {
    res.status(400).json({ error: "Invalid case ID" });
    return;
  }

  const [deleted] = await db
    .delete(casesTable)
    .where(eq(casesTable.id, paramsResult.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Case not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
