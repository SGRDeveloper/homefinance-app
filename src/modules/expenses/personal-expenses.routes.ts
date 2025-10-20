import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { personalExpenses } from "../../db/schema/expenses";
import { db, withFamily } from "../../db";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";
import { and, eq, gt } from "drizzle-orm";

export async function registerPersonalExpensesRoutes(app: FastifyInstance) {
  const YYYYMM01 = /^\d{4}-\d{2}-01$/;

  const Expense = z.object({
    id: z.string().uuid(),
    familyId: z.string().uuid(),
    memberId: z.string().uuid(),
    categoryId: z.string().uuid().nullable(),
    description: z.string(),
    competency: z.string().regex(YYYYMM01),
    amount: z.string(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional(),
    createdAt: z.string().datetime().optional().or(z.any()),
    updatedAt: z.string().datetime().optional().or(z.any())
  });

  const CreateBody = z.object({
    familyId: z.string().uuid(),
    memberId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    description: z.string().min(1),
    competency: z.string().regex(YYYYMM01),
    amount: z.string(),
    dueDay: z.number().int().min(1).max(31).nullable().optional()
  });

  const ListQuery = z.object({
    familyId: z.string().uuid(),
    memberId: z.string().uuid().optional(),
    month: z.string().regex(YYYYMM01).optional(),
    limit: z.coerce.number().int().positive().max(200).optional(),
    cursor: z.string().uuid().optional()
  });

  const PatchBody = z.object({
    familyId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    description: z.string().min(1).optional(),
    amount: z.string().optional(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional()
  });

  const FamilyOnly = z.object({ familyId: z.string().uuid() });

  app.post(
    "/personal/expenses",
    {
      preHandler: [app.authenticate],
      schema: { body: CreateBody, response: { 201: Expense } }
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);
      const [row] = await withFamily(body.familyId, async () => {
        return db
          .insert(personalExpenses)
          .values({
            familyId: body.familyId,
            memberId: body.memberId,
            categoryId: body.categoryId ?? null,
            description: body.description,
            competency: body.competency as any,
            amount: body.amount as any,
            dueDay: body.dueDay as any
          })
          .returning();
      });
      return reply.code(201).send(row);
    }
  );

  app.get(
    "/personal/expenses",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(Expense),
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit, cursor } = parsePageParams(q as any);

      const rows = await withFamily(q.familyId, async () => {
        return db.query.personalExpenses.findMany({
          where: (t, { and, eq, gt }) =>
            and(
              eq(t.familyId, q.familyId),
              q.memberId ? eq(t.memberId, q.memberId) : undefined,
              q.month ? eq(t.competency, q.month) : undefined,
              cursor ? gt(t.id, cursor) : undefined
            ),
          orderBy: (t, { asc }) => asc(t.id),
          limit
        });
      });

      return { items: rows, nextCursor: makeNextCursor(rows, limit ?? 50, (x) => x.id) };
    }
  );

  app.patch(
    "/personal/expenses/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: PatchBody,
        response: { 200: Expense, 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = PatchBody.parse(req.body);

      const [updated] = await withFamily(body.familyId, async () => {
        return db
          .update(personalExpenses)
          .set({
            categoryId: body.categoryId ?? undefined,
            description: body.description ?? undefined,
            amount: (body.amount as any) ?? undefined,
            dueDay: (body.dueDay as any) ?? undefined,
            paidAt: (body.paidAt as any) ?? undefined
          })
          .where(and(eq(personalExpenses.id, id), eq(personalExpenses.familyId, body.familyId)))
          .returning();
      });

      if (!updated)
        return reply.code(404).send({ error: { message: "expense not found" } });
      return updated;
    }
  );

  app.delete(
    "/personal/expenses/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: FamilyOnly.optional(),
        querystring: FamilyOnly.optional(),
        response: { 204: z.null(), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const b = FamilyOnly.safeParse(req.body);
      const q = FamilyOnly.safeParse(req.query);
      const fam = (b.success ? b.data.familyId : undefined) ?? (q.success ? q.data.familyId : undefined);
      const familyId = z.string().uuid().parse(fam);

      const [del] = await withFamily(familyId, async () => {
        return db
          .delete(personalExpenses)
          .where(and(eq(personalExpenses.id, id), eq(personalExpenses.familyId, familyId)))
          .returning();
      });

      if (!del) return reply.code(404).send({ error: { message: "expense not found" } });
      return reply.code(204).send(null);
    }
  );
}
