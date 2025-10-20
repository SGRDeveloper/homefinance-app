import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { categories } from "../../db/schema/categories";
import { db } from "../../db";
import { and, eq, gt } from "drizzle-orm";
import { parsePageParams, makeNextCursor } from "../../utils/pagination";

export async function registerCategoryRoutes(app: FastifyInstance) {
  const Kind = z.enum(["INCOME", "EXPENSE"]);
  const Category = z.object({
    id: z.string().uuid(),
    familyId: z.string().uuid(),
    name: z.string(),
    kind: Kind,
    isHouse: z.boolean(),
    createdAt: z.string().datetime().optional().or(z.any()),
    updatedAt: z.string().datetime().optional().or(z.any())
  });

  const CreateBody = z.object({
    familyId: z.string().uuid(),
    name: z.string().min(1),
    kind: Kind,
    isHouse: z.boolean().default(false)
  });

  const ListQuery = z.object({
    familyId: z.string().uuid(),
    kind: Kind.optional(),
    limit: z.coerce.number().int().positive().max(200).optional(),
    cursor: z.string().uuid().optional()
  });

  const PatchBody = z.object({
    familyId: z.string().uuid(),
    name: z.string().min(1).optional(),
    kind: Kind.optional(),
    isHouse: z.boolean().optional()
  });

  const DeleteBodyOrQuery = z.object({
    familyId: z.string().uuid()
  });

  app.post(
    "/categories",
    {
      preHandler: [app.authenticate],
      schema: {
        body: CreateBody,
        response: { 201: Category }
      }
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);
      const [row] = await db
        .insert(categories)
        .values({
          familyId: body.familyId,
          name: body.name,
          kind: body.kind,
          isHouse: body.isHouse
        })
        .returning();
      return reply.code(201).send(row);
    }
  );

  app.get(
    "/categories",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: ListQuery,
        response: {
          200: z.object({
            items: z.array(Category),
            nextCursor: z.string().uuid().nullable().optional()
          })
        }
      }
    },
    async (req) => {
      const q = ListQuery.parse(req.query);
      const { limit, cursor } = parsePageParams(q as any);
      const rows = await db.query.categories.findMany({
        where: (t, { eq, and, gt }) =>
          and(
            eq(t.familyId, q.familyId),
            q.kind ? eq(t.kind, q.kind) : undefined,
            cursor ? gt(t.id, cursor) : undefined
          ),
        orderBy: (t, { asc }) => asc(t.id),
        limit
      });

      return {
        items: rows,
        nextCursor: makeNextCursor(rows, limit ?? 10, (x) => x.id)
      };
    }
  );

  app.patch(
    "/categories/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        body: PatchBody,
        response: {
          200: Category,
          404: z.object({ error: z.object({ message: z.string() }) })
        }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const body = PatchBody.parse(req.body);

      const [updated] = await db
        .update(categories)
        .set({
          // familyId não pode ser alterado
          name: body.name ?? undefined,
          kind: body.kind ?? undefined,
          isHouse: body.isHouse ?? undefined
        })
        .where(and(eq(categories.id, id), eq(categories.familyId, body.familyId)))
        .returning();

      if (!updated)
        return reply.code(404).send({ error: { message: "category not found" } });
      return updated;
    }
  );

  app.delete(
    "/categories/:id",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ id: z.string().uuid() }),
        // família pode vir no body ou query — validamos ambos
        body: DeleteBodyOrQuery.optional(),
        querystring: DeleteBodyOrQuery.optional(),
        response: { 404: z.null(), 204: z.null() }
      }
    },
    async (req, reply) => {
      const { id } = req.params as any;
      const parsedBody = DeleteBodyOrQuery.safeParse(req.body);
      const parsedQuery = DeleteBodyOrQuery.safeParse(req.query);
      const familyId = (parsedBody.success ? parsedBody.data.familyId : undefined)
        ?? (parsedQuery.success ? parsedQuery.data.familyId : undefined);
      const familyIdOk = z.string().uuid().parse(familyId);

      const [del] = await db
        .delete(categories)
        .where(and(eq(categories.id, id), eq(categories.familyId, familyIdOk)))
        .returning();

      if (!del)
        return reply.code(404).send({ error: { message: "category not found" } });
      return reply.code(204).send(null);
    }
  );
}
