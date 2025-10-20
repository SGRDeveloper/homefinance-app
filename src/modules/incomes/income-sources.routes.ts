import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { withFamily } from "../../db";
import {
  createIncomeSource,
  listIncomeSources,
  getIncomeSource,
  updateIncomeSource,
  deleteIncomeSource
} from "./income-sources.repo";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";

const Recurrence = z.enum(["MONTHLY", "WEEKLY", "BIWEEKLY", "ONE_OFF"]);

const Source = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  memberId: z.string().uuid(),
  name: z.string(),
  baseAmount: z.string(),
  recurrence: Recurrence,
  payDay: z.number().int().min(1).max(31).nullable().optional(),
  taxesSchema: z.unknown().optional(),
  createdAt: z.string().datetime().optional().or(z.any()),
  updatedAt: z.string().datetime().optional().or(z.any())
});

const CreateBody = z.object({
  familyId: z.string().uuid(),
  memberId: z.string().uuid(),
  name: z.string().min(1),
  baseAmount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  recurrence: Recurrence,
  payDay: z.number().int().min(1).max(31).nullable().optional(),
  taxesSchema: z.unknown().optional()
}).strict();

const PatchBody = z.object({
  familyId: z.string().uuid(),
  name: z.string().min(1).optional(),
  baseAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  recurrence: Recurrence.optional(),
  payDay: z.number().int().min(1).max(31).nullable().optional(),
  taxesSchema: z.unknown().optional()
}).strict();

const ListQuery = z.object({
  familyId: z.string().uuid(),
  memberId: z.string().uuid().nullable().optional(),
  limit: z.coerce.number().int().positive().max(200).optional(),
  cursor: z.string().uuid().optional()
});

export async function registerIncomeSourcesRoutes(app: FastifyInstance) {
  // CREATE
  app.post(
    "/incomes/sources",
    {
      preHandler: [app.authenticate],
      schema: { body: CreateBody, response: { 201: Source } }
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);
      const createData = {
        familyId: body.familyId,
        memberId: body.memberId,
        name: body.name,
        baseAmount: body.baseAmount,
        recurrence: body.recurrence,
        ...(body.payDay !== undefined ? { payDay: body.payDay } : {}),
        ...(body.taxesSchema !== undefined ? { taxesSchema: body.taxesSchema } : {})
      };
      const row = await withFamily(body.familyId, () => createIncomeSource(createData));
      return reply.code(201).send(row);
    }
  );

  // LIST
  app.get(
    "/incomes/sources",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(Source.or(z.any())),
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit, cursor } = parsePageParams(q as any);
      const items = await withFamily(q.familyId, () =>
        listIncomeSources({
          familyId: q.familyId,
          limit: limit ?? 50,
          ...(cursor !== undefined ? { cursor } : {}),
          ...(q.memberId !== undefined ? { memberId: q.memberId } : {})
        })
      );
      return { items, nextCursor: makeNextCursor(items, limit ?? 50, (x) => x.id) };
    }
  );

  // GET
  app.get(
    "/incomes/sources/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        querystring: z.object({ familyId: z.string().uuid() }),
        response: { 200: Source.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const { familyId } = (req.query as any) as { familyId: string };
      const row = await withFamily(familyId, () => getIncomeSource(familyId, id));
      if (!row) return reply.code(404).send({ error: { message: "income source not found" } });
      return row;
    }
  );

  // PATCH
  app.patch(
    "/incomes/sources/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: PatchBody,
        response: { 200: Source.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = PatchBody.parse(req.body);
      const updateData = {
        familyId: body.familyId,
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.baseAmount !== undefined ? { baseAmount: body.baseAmount } : {}),
        ...(body.recurrence !== undefined ? { recurrence: body.recurrence } : {}),
        ...(body.payDay !== undefined ? { payDay: body.payDay } : {}),
        ...(body.taxesSchema !== undefined ? { taxesSchema: body.taxesSchema } : {})
      };
      const row = await withFamily(body.familyId, () => updateIncomeSource(body.familyId, id, updateData));
      if (!row) return reply.code(404).send({ error: { message: "income source not found" } });
      return row;
    }
  );

  // DELETE
  app.delete(
    "/incomes/sources/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: z.object({ familyId: z.string().uuid() }).optional(),
        querystring: z.object({ familyId: z.string().uuid() }).optional(),
        response: { 204: z.null(), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const b = z.object({ familyId: z.string().uuid() }).safeParse(req.body);
      const q = z.object({ familyId: z.string().uuid() }).safeParse(req.query);
      const familyId = (b.success ? b.data.familyId : undefined) ?? (q.success ? q.data.familyId : undefined);
      const fam = z.string().uuid().parse(familyId);

      const ok = await withFamily(fam, () => deleteIncomeSource(fam, id));
      if (!ok) return reply.code(404).send({ error: { message: "income source not found" } });
      return reply.code(204).send(null);
    }
  );
}
