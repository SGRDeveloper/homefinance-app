import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import { loadEnv } from "./config/env";
import {
  ZodTypeProvider,
  serializerCompiler,
  validatorCompiler,
} from "fastify-type-provider-zod";

import { registerErrorHandler } from "./plugins/errors";
import { registerUserRoutes } from "./modules/users/users.routes";
import { registerFamilyRoutes } from "./modules/families/families.routes";
import { registerCategoryRoutes } from "./modules/categories/categories.routes";
import { registerHouseExpensesRoutes } from "./modules/expenses/house-expenses.routes";
import { registerPersonalExpensesRoutes } from "./modules/expenses/personal-expenses.routes";
import { registerSharingRoutes } from "./modules/sharing/sharing.routes";
import { registerIncomeSourcesRoutes } from "./modules/incomes/income-sources.routes";
import { registerPersonalIncomesRoutes } from "./modules/incomes/personal-incomes.routes";


declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>;
  }
}

export async function buildApp() {
  const env = loadEnv();

  const isDev = env.NODE_ENV !== "production";
  const app = Fastify({
    logger: isDev
      ? {
          level: process.env.LOG_LEVEL ?? "info",
          transport: {
            target: "pino-pretty",
            options: { colorize: true, translateTime: "HH:MM:ss.l" }
          }
        }
      : {
          level: process.env.LOG_LEVEL ?? "info"
        },
    allowErrorHandlerOverride: true,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, { origin: true });
  await app.register(helmet);
  await app.register(jwt, { secret: env.JWT_SECRET });

  app.setErrorHandler((err, req, reply) => {
    req.log.error({ err }, "unhandled");
    const status = (err as any).status ?? 500;
    reply.code(status).send({ error: err.message, code: (err as any).code });
  });
  
  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.send(err);
    }
  });

  app.get("/health", async () => ({ ok: true }));
  app.get("/me", { onRequest: [app.authenticate] }, async (req: any) => {
    return { user: req.user };
  });
  const r = app.withTypeProvider<ZodTypeProvider>();

  await registerUserRoutes(app);
  await registerFamilyRoutes(app);
  await registerCategoryRoutes(app);
  await registerHouseExpensesRoutes(app);
  await registerPersonalExpensesRoutes(app);
  await registerSharingRoutes(app);
  await registerIncomeSourcesRoutes(app);
  await registerPersonalIncomesRoutes(app);

  await registerErrorHandler(app);
  return app;
}
