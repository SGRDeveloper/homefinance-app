import type { FastifyInstance } from "fastify";
import supertest, { type SuperTest, type Test } from "supertest";
import crypto from "node:crypto";
import { buildApp } from "../../src/app";

export let app: FastifyInstance;
export let api: SuperTest<Test>;

export async function startTestApp() {
  app = await buildApp();
  await app.ready();

  // Explicitly cast to SuperTest<Test>
  api = supertest(app.server) as unknown as SuperTest<Test>;

  return { app, api };
}

export async function stopTestApp() {
  if (app) await app.close();
}


// Authorization header helper
export function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// Cria um JWT HS256 "válido" para os testes usando a mesma secret do .env.test
export function makeToken(payload: Record<string, any> = {}) {
  const secret = process.env.JWT_SECRET!;
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  ).toString("base64url");

  const now = Math.floor(Date.now() / 1000);
  const body = { sub: "test-user", iat: now, ...payload };
  const payloadB64 = Buffer.from(JSON.stringify(body)).toString("base64url");
  const toSign = `${header}.${payloadB64}`;

  const signature = crypto
    .createHmac("sha256", secret)
    .update(toSign)
    .digest("base64url");

  return `${toSign}.${signature}`;
}
