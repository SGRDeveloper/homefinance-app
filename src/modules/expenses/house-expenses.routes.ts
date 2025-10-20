import { type FastifyInstance } from "fastify";
import { z } from "zod";
import { withFamily } from "../../db";
import {
  createHouseExpenseWithShares,
  getHouseExpense,
  listHouseExpenses,
  updateHouseExpense,
  deleteHouseExpense
} from "./house-expenses.repo";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";

export async function registerHouseExpensesRoutes(app: FastifyInstance) {
  const YYYYMM01 = /^\d{4}-\d{2}-01$/;

  const Share = z.object({
    memberId: z.string().uuid(),
    methodApplied: z.enum(["PERCENT", "FIXED", "PRO_RATA_INCOME"]),
    shareAmount: z.string()
  });

  const CreateBody = z.object({
    familyId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    description: z.string().min(1),
    competency: z.string().regex(YYYYMM01),
    amount: z.string(),
    shares: z.array(Share).default([])
  }).strict();

  const Expense = z.object({
    id: z.string().uuid(),
    familyId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    description: z.string(),
    competency: z.string().regex(YYYYMM01),
    amount: z.string(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional(),
    createdAt: z.string().datetime().optional().or(z.any()),
    updatedAt: z.string().datetime().optional().or(z.any()),
    // payloads do repo podem anexar "shares" detalhadas
    shares: z.any().optional()
  });

  const ListQuery = z.object({
    familyId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    month: z.string().regex(YYYYMM01).nullable().optional(),
    limit: z.coerce.number().int().positive().max(200).optional(),
    cursor: z.string().uuid().nullable().optional()
  });

  const PatchBody = z.object({
    familyId: z.string().uuid(),
    categoryId: z.string().uuid().nullable().optional(),
    description: z.string().min(1).optional(),
    amount: z.string().optional(),
    dueDay: z.number().int().min(1).max(31).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional(),
    shares: z.array(Share).optional()
  }).strict();

    const ExpenseWithShares = z.object({
    expense: Expense,
    shares: z.array(z.any()),
  });

  const FamilyOnly = z.object({ familyId: z.string().uuid() });

  // CREATE
  app.post(
    "/house/expenses",
    {
      preHandler: [app.authenticate],
      schema: { body: CreateBody, response: { 201: ExpenseWithShares  } }
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);
      const result = await withFamily(body.familyId, async () =>
        createHouseExpenseWithShares(body.familyId, {
          description: body.description,
          competency: body.competency,
          amount: body.amount,
          shares: body.shares,
          ...(body.categoryId !== undefined && { categoryId: body.categoryId })
        })
      );
      return reply.code(201).send(result);
    }
  );

  // LIST
  app.get(
    "/house/expenses",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(Expense.or(z.any())), // repo pode enriquecer
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit: _limit, cursor } = parsePageParams(q as any);
      const limit = _limit ?? 50;

      const items = await withFamily(q.familyId, () =>
        listHouseExpenses({
          familyId: q.familyId,
          limit,
          cursor: (cursor ?? null) as any,
          categoryId: q.categoryId ?? null,
          month: q.month ?? null
        })
      );
      return { items, nextCursor: makeNextCursor(items, limit, (x) => x.id) };
    }
  );

  // GET by id
  app.get(
    "/house/expenses/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        querystring: FamilyOnly,
        response: {
          200: ExpenseWithShares,
          404: z.object({ error: z.object({ message: z.string() }) })
        }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const { familyId } = FamilyOnly.parse(req.query);
      const data = await withFamily(familyId, () => getHouseExpense(familyId, id));
      if (!data) return reply.code(404).send({ error: { message: "expense not found" } });
      return data;
    }
  );

  // PATCH
  app.patch(
    "/house/expenses/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: PatchBody,
        response: {
          200: Expense.or(z.any()),
          404: z.object({ error: z.object({ message: z.string() }) })
        }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = PatchBody.parse(req.body);
      
      // Build update object only with defined properties
      const updateData: Partial<{
        categoryId: string | null;
        description: string;
        amount: string;
        dueDay: number | null;
        paidAt: string | null;
      }> = {};
      
      if (body.categoryId !== undefined) updateData.categoryId = body.categoryId;
      if (body.description !== undefined) updateData.description = body.description;
      if (body.amount !== undefined) updateData.amount = body.amount;
      if (body.dueDay !== undefined) updateData.dueDay = body.dueDay;
      if (body.paidAt !== undefined) updateData.paidAt = body.paidAt;
      
      const result = await withFamily(body.familyId, () =>
        updateHouseExpense(
          body.familyId,
          id,
          updateData,
          body.shares
        )
      );
      if (!result) return reply.code(404).send({ error: { message: "expense not found" } });
      return result;
    }
  );

  // DELETE
  app.delete(
    "/house/expenses/:id",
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
      const parsedB = FamilyOnly.safeParse(req.body);
      const parsedQ = FamilyOnly.safeParse(req.query);
      const familyId = (parsedB.success ? parsedB.data.familyId : undefined)
        ?? (parsedQ.success ? parsedQ.data.familyId : undefined);
      const fam = z.string().uuid().parse(familyId);

      const ok = await withFamily(fam, () => deleteHouseExpense(fam, id));
      if (!ok) return reply.code(404).send({ error: { message: "expense not found" } });
      return reply.code(204).send(null);
    }
  );
}