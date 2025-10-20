import request from "supertest";
import { buildApp } from "../../src/app";

test("GET /health", async () => {
  const app = await buildApp();
  const res = await request(app.server).get("/health");
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
  await app.close();
});
