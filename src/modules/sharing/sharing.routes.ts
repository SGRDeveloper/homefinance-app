import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { withFamily } from "../../db";
import {
  createSharingRule,
  listSharingRules,
  getSharingRule,
  updateSharingRule,
  deleteSharingRule
} from "./sharing.repo";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";

const PercentDetails = z.object({
  percents: z.record(z.string().uuid(), z.number().min(0).max(100))
}).strict();

const FixedDetails = z.object({
  amounts: z.record(z.string().uuid(), z.string().regex(/^\d+(\.\d{1,2})?$/))
}).strict();

const ProRataDetails = z.object({}).strict();

const Method = z.enum(["PERCENT", "FIXED", "PRO_RATA_INCOME"]);
const Scope = z.enum(["GLOBAL", "CATEGORY", "ITEM"]);

const BaseRule = z.object({
  id: z.string().uuid(),
  familyId: z.string().uuid(),
  scope: Scope,
  categoryId: z.string().uuid().nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  method: Method,
  details: z.union([PercentDetails, FixedDetails, ProRataDetails]).or(z.any()),
  active: z.boolean(),
  createdAt: z.string().datetime().optional().or(z.any()),
  updatedAt: z.string().datetime().optional().or(z.any())
});

const createBody = z.object({
  familyId: z.string().uuid(),
  scope: Scope,
  categoryId: z.string().uuid().nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  method: Method,
  details: z.union([PercentDetails, FixedDetails, ProRataDetails]),
  active: z.boolean().optional()
}).superRefine((val, ctx) => {
  if (val.scope === "GLOBAL") {
    if (val.categoryId ?? val.expenseId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GLOBAL não deve ter categoryId/expenseId" });
    }
  } else if (val.scope === "CATEGORY") {
    if (!val.categoryId) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CATEGORY requer categoryId" });
    if (val.expenseId !== undefined && val.expenseId !== null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CATEGORY não deve ter expenseId" });
  } else if (val.scope === "ITEM") {
    if (!val.expenseId) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "ITEM requer expenseId" });
  }
});

const patchBody = z.object({
  familyId: z.string().uuid(),
  scope: Scope.optional(),
  categoryId: z.string().uuid().nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  method: Method.optional(),
  details: z.union([PercentDetails, FixedDetails, ProRataDetails]).optional(),
  active: z.boolean().optional()
}).superRefine((val, ctx) => {
  if (!("scope" in val)) return;
  if (val.scope === "GLOBAL") {
    if (val.categoryId !== undefined && val.categoryId !== null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GLOBAL não deve ter categoryId" });
    if (val.expenseId !== undefined && val.expenseId !== null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GLOBAL não deve ter expenseId" });
  } else if (val.scope === "CATEGORY") {
    if (val.categoryId === undefined || val.categoryId === null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CATEGORY requer categoryId" });
    if (val.expenseId !== undefined && val.expenseId !== null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CATEGORY não deve ter expenseId" });
  } else if (val.scope === "ITEM") {
    if (val.expenseId === undefined || val.expenseId === null)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "ITEM requer expenseId" });
  }
});

const ListQuery = z.object({
  familyId: z.string().uuid(),
  scope: Scope.optional(),
  categoryId: z.string().uuid().nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  active: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().positive().max(200).optional(),
  cursor: z.string().uuid().optional()
});

export async function registerSharingRoutes(app: FastifyInstance) {
  // CREATE
  app.post(
    "/sharing/rules",
    {
      preHandler: [app.authenticate],
      schema: { body: createBody, response: { 201: BaseRule.or(z.any()) } }
    },
    async (req, reply) => {
      const body = createBody.parse(req.body);
      const input = {
        ...body,
        categoryId: body.categoryId === undefined ? null : body.categoryId,
        expenseId: body.expenseId === undefined ? null : body.expenseId,
        active: body.active === undefined ? false : body.active
      };
      const row = await withFamily(body.familyId, () => createSharingRule(input));
      return reply.code(201).send(row);
    }
  );

  // LIST
  app.get(
    "/sharing/rules",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(BaseRule.or(z.any())),
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit, cursor } = parsePageParams(q as any);

      const activeBool = q.active === undefined ? undefined : q.active === "true";

      const items = await withFamily(q.familyId, () =>
        listSharingRules({
          familyId: q.familyId,
          limit: limit ?? 50,
          ...(cursor !== undefined ? { cursor } : {}),
          ...(q.scope !== undefined ? { scope: q.scope } : {}),
          ...(q.categoryId !== undefined ? { categoryId: q.categoryId } : {}),
          ...(q.expenseId !== undefined ? { expenseId: q.expenseId } : {}),
          ...(activeBool !== undefined ? { active: activeBool } : {})
        })
      );

      return { items, nextCursor: makeNextCursor(items, limit ?? 50, (x) => x.id) };
    }
  );

  // GET
  app.get(
    "/sharing/rules/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        querystring: z.object({ familyId: z.string().uuid() }),
        response: { 200: BaseRule.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const { familyId } = (req.query as any) as { familyId: string };
      const row = await withFamily(familyId, () => getSharingRule(familyId, id));
      if (!row) return reply.code(404).send({ error: { message: "sharing rule not found" } });
      return row;
    }
  );

  // PATCH
  app.patch(
    "/sharing/rules/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: patchBody,
        response: { 200: BaseRule.or(z.any()), 404: z.object({ error: z.object({ message: z.string() }) }) }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = patchBody.parse(req.body);

      const updateData = {
        familyId: body.familyId,
        ...(body.scope !== undefined ? { scope: body.scope } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.expenseId !== undefined ? { expenseId: body.expenseId } : {}),
        ...(body.method !== undefined ? { method: body.method } : {}),
        ...(body.details !== undefined ? { details: body.details } : {}),
        ...(body.active !== undefined ? { active: body.active } : {})
      };

      const row = await withFamily(body.familyId, () => updateSharingRule(body.familyId, id, updateData));
      if (!row) return reply.code(404).send({ error: { message: "sharing rule not found" } });
      return row;
    }
  );

  // DELETE
  app.delete(
    "/sharing/rules/:id",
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
      const fam = (b.success ? b.data.familyId : undefined) ?? (q.success ? q.data.familyId : undefined);
      const familyId = z.string().uuid().parse(fam);

      const ok = await withFamily(familyId, () => deleteSharingRule(familyId, id));
      if (!ok) return reply.code(404).send({ error: { message: "sharing rule not found" } });
      return reply.code(204).send(null);
    }
  );
}
