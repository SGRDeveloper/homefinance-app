import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { users } from "../../db/schema/users";
import { db } from "../../db";

export async function registerUserRoutes(app: FastifyInstance) {
  const CreateBody = z.object({
    email: z.string().email(),
    name: z.string().min(1)
  });

  const UserResp = z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    name: z.string(),
    createdAt: z.string().datetime().optional().or(z.any())
  });

  app.post(
    "/users",
    { schema: { body: CreateBody, response: { 201: UserResp } } },
    async (req, reply) => {
      const { email, name } = CreateBody.parse(req.body);
      const [u] = await db.insert(users).values({ email, name }).returning();
      return reply.code(201).send(u);
    }
  );

  app.get(
    "/users/by-email",
    {
      schema: {
        querystring: z.object({ email: z.string().email() }),
        response: {
          200: UserResp.nullable(),
          404: z.object({ error: z.object({ message: z.string() }) })
        }
      }
    },
    async (req, reply) => {
      const { email } = req.query as any;
      const found = await db.query.users.findFirst({
        where: (t, { eq }) => eq(t.email, email)
      });
      // duas opções: retornar 200 com null (padrão do seu exemplo)
      // ou 404 — mantive 200|null como no topo, mas, se preferir 404, descomente abaixo:
      // if (!found) return reply.code(404).send({ error: { message: "user not found" } });
      return found ?? null;
    }
  );
}
