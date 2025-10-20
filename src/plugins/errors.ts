import type { FastifyInstance } from "fastify";

export async function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err, _req, reply) => {
    app.log.error({ err }, "request-error");
    const status = (err as any).statusCode ?? 500;
    const code = (err as any).code ?? "INTERNAL";
    const message =
      status === 400 ? "Bad Request" :
      status === 401 ? "Unauthorized" :
      status === 403 ? "Forbidden" :
      status === 404 ? "Not Found" :
      status === 409 ? "Conflict" : "Internal Server Error";

    reply.code(status).send({ error: { code, message, details: err.message } });
  });
}
