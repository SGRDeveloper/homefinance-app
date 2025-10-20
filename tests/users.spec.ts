import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("Users", () => {
  const token = makeToken();

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /users - cria usuário", async () => {
    const res = await api.post("/users").send({ email: "e2e@example.com", name: "E2E" });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe("e2e@example.com");
  });

  it("GET /users/by-email - encontra usuário", async () => {
    const res = await api.get("/users/by-email").query({ email: "e2e@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("E2E");
  });
});
