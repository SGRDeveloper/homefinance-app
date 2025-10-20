import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createFamilyWithAdmin } from "./families.repo";
import { familyMembers } from "../../db/schema/families";
import { db } from "../../db";
import { eq } from "drizzle-orm";

export async function registerFamilyRoutes(app: FastifyInstance) {
  const CreateBody = z.object({
    name: z.string().min(1),
    timezone: z.string().optional(),
    adminUserId: z.string().uuid(),
  });

  const Family = z.object({
    id: z.string().uuid(),
    name: z.string(),
    timezone: z.string().optional().or(z.any()),
    createdAt: z.string().datetime().optional().or(z.any()),
    updatedAt: z.string().datetime().optional().or(z.any()),
  });

  const CreateResponse201 = z.object({ family: Family });

  app.post(
    "/families",
    {
      preHandler: [app.authenticate],
      schema: { body: CreateBody, response: { 201: CreateResponse201 } },
    },
    async (req, reply) => {
      const body = CreateBody.parse(req.body);

      // exactOptionalPropertyTypes: inclua timezone só se existir
      const params =
        body.timezone !== undefined
          ? { name: body.name, adminUserId: body.adminUserId, timezone: body.timezone }
          : { name: body.name, adminUserId: body.adminUserId };

      const result = await createFamilyWithAdmin(params);
      return reply.code(201).send(result);
    }
  );

  app.get(
    "/families/:familyId/members",
    {
      preHandler: [app.authenticate],
      schema: {
        params: z.object({ familyId: z.string().uuid() }),
        response: { 200: z.array(z.any()) },
      },
    },
    async (req) => {
      const { familyId } = req.params as { familyId: string };
      return db.select().from(familyMembers).where(eq(familyMembers.familyId, familyId));
    }
  );
}
