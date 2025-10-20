import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { withFamily } from "../../db";
import {
  generateExpectedIncomesForMonth,
  createPersonalIncome,
  listPersonalIncomes,
  getPersonalIncome,
  updatePersonalIncome,
  deletePersonalIncome
} from "./personal-incomes.repo";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";

const money = z.string().regex(/^\d+(\.\d{1,2})?$/);
const YYYYMM01 = /^\d{4}-\d{2}-01$/;

const PersonalIncome = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  memberId: z.string().uuid(),
  incomeSourceId: z.string().uuid().nullable().optional(),
  competency: z.string().regex(YYYYMM01),
  expectedAmount: money,
  realizedAmount: money.nullable().optional(),
  receivedAt: z.string().datetime().nullable().optional(),
  meta: z.unknown().optional(),
  createdAt: z.string().datetime().optional().or(z.any()),
  updatedAt: z.string().datetime().optional().or(z.any())
});

const CreateBody = z.object({
  familyId: z.string().uuid(),
  memberId: z.string().uuid(),
  incomeSourceId: z.string().uuid().nullable().optional(),
  competency: z.string().regex(YYYYMM01),
  expectedAmount: money,
  realizedAmount: money.nullable().optional(),
  receivedAt: z.string().datetime().nullable().optional(),
  meta: z.unknown().optional()
}).strict();

const PatchBody = z.object({
  familyId: z.string().uuid(),
  expectedAmount: money.optional(),
  realizedAmount: money.nullable().optional(),
  receivedAt: z.string().datetime().nullable().optional(),
  incomeSourceId: z.string().uuid().nullable().optional(),
  meta: z.unknown().optional()
}).strict();

const GenQueryOrBody = z.object({
  familyId: z.string().uuid(),
  month: z.string().regex(YYYYMM01)
});

const ListQuery = z.object({
  familyId: z.string().uuid(),
  memberId: z.string().uuid().nullable().optional(),
  month: z.string().regex(YYYYMM01).nullable().optional(),
  sourceId: z.string().uuid().nullable().optional(),
  limit: z.coerce.number().int().positive().max(200).optional(),
  cursor: z.string().uuid().optional()
});

export async function registerPersonalIncomesRoutes(app: FastifyInstance) {
  // MASS GENERATE
  app.post(
    "/incomes/personal/generate",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: GenQueryOrBody.partial(),
        response: {
          201: z.object({ created: z.number().int().nonnegative() }),
          409: z.object({ error: z.object({ message: z.string() }) })
        }
      }
    },
    async (req, reply) => {
      const q = GenQueryOrBody.partial().parse((req.query ?? {}) as any);
      const b = GenQueryOrBody.partial().parse((req.body ?? {}) as any);
      const familyId = (q.familyId ?? b.familyId)!;
      const month = (q.month ?? b.month)!;

      try {
        const createdRows = await withFamily(familyId, () =>
          generateExpectedIncomesForMonth(familyId, month)
        );
        return reply.code(201).send({ created: createdRows.length });
      } catch (err: any) {
        if (/Month .* is closed /.test(String(err?.message ?? ""))) {
          return reply.code(409).send({ error: { message: "month is closed" } });
        }
        throw err;
      }
    }
  );

  // CREATE
  app.post(
    "/incomes/personal",
    {
      preHandler: [app.authenticate],
      schema: { body: CreateBody, response: { 201: PersonalIncome.or(z.any()), 409: z.any() } }
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);
      const createData = {
        familyId: body.familyId,
        memberId: body.memberId,
        competency: body.competency,
        expectedAmount: body.expectedAmount,
        ...(body.incomeSourceId !== undefined ? { incomeSourceId: body.incomeSourceId } : {}),
        ...(body.realizedAmount !== undefined ? { realizedAmount: body.realizedAmount } : {}),
        ...(body.receivedAt !== undefined ? { receivedAt: body.receivedAt } : {}),
        ...(body.meta !== undefined ? { meta: body.meta } : {})
      };
      try {
        const row = await withFamily(body.familyId, () => createPersonalIncome(createData));
        return reply.code(201).send(row);
      } catch (err: any) {
        if (/Month .* is closed /.test(String(err?.message ?? ""))) {
          return reply.code(409).send({ error: { message: "month is closed" } });
        }
        throw err;
      }
    }
  );

  // LIST
  app.get(
    "/incomes/personal",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(PersonalIncome.or(z.any())),
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit, cursor } = parsePageParams(q as any);

      const items = await withFamily(q.familyId, () =>
        listPersonalIncomes({
          familyId: q.familyId,
          limit: limit ?? 50,
          ...(cursor !== undefined ? { cursor } : {}),
          ...(q.memberId !== undefined ? { memberId: q.memberId } : {}),
          ...(q.month !== undefined ? { month: q.month } : {}),
          ...(q.sourceId !== undefined ? { sourceId: q.sourceId } : {})
        })
      );

      return { items, nextCursor: makeNextCursor(items, limit ?? 50, (x) => x.id) };
    }
  );

  // GET
  app.get(
    "/incomes/personal/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        querystring: z.object({ familyId: z.string().uuid() }),
        response: { 200: PersonalIncome.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const { familyId } = (req.query as any) as { familyId: string };
      const row = await withFamily(familyId, () => getPersonalIncome(familyId, id));
      if (!row) return reply.code(404).send({ error: { message: "personal income not found" } });
      return row;
    }
  );

  // PATCH
  app.patch(
    "/incomes/personal/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: PatchBody,
        response: { 200: PersonalIncome.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }), 409: z.any() }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = PatchBody.parse(req.body);
      const updateData = {
        ...(body.expectedAmount !== undefined ? { expectedAmount: body.expectedAmount } : {}),
        ...(body.realizedAmount !== undefined ? { realizedAmount: body.realizedAmount } : {}),
        ...(body.receivedAt !== undefined ? { receivedAt: body.receivedAt } : {}),
        ...(body.incomeSourceId !== undefined ? { incomeSourceId: body.incomeSourceId } : {}),
        ...(body.meta !== undefined ? { meta: body.meta } : {})
      };
      try {
        const row = await withFamily(body.familyId, () =>
          updatePersonalIncome(body.familyId, id, updateData)
        );
        if (!row) return reply.code(404).send({ error: { message: "personal income not found" } });
        return row;
      } catch (err: any) {
        if (/Month .* is closed /.test(String(err?.message ?? ""))) {
          return reply.code(409).send({ error: { message: "month is closed" } });
        }
        throw err;
      }
    }
  );

  // DELETE
  app.delete(
    "/incomes/personal/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: z.object({ familyId: z.string().uuid() }).optional(),
        querystring: z.object({ familyId: z.string().uuid() }).optional(),
        response: { 204: z.null(), 404: z.object({ error: z.object({ message: z.string() }) }), 409: z.any() }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const b = z.object({ familyId: z.string().uuid() }).safeParse(req.body);
      const q = z.object({ familyId: z.string().uuid() }).safeParse(req.query);
      const familyId = (b.success ? b.data.familyId : undefined) ?? (q.success ? q.data.familyId : undefined);
      const fam = z.string().uuid().parse(familyId);

      try {
        const ok = await withFamily(fam, () => deletePersonalIncome(fam, id));
        if (!ok) return reply.code(404).send({ error: { message: "personal income not found" } });
        return reply.code(204).send(null);
      } catch (err: any) {
        if (/Month .* is closed /.test(String(err?.message ?? ""))) {
          return reply.code(409).send({ error: { message: "month is closed" } });
        }
        throw err;
      }
    }
  );
}
