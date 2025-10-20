import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("Families", () => {
  const token = makeToken();
  let userId: string;
  let familyId: string;

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();
    // cria user para ser admin
    const u = await api.post("/users").send({ email: "admin@fam.com", name: "Admin" });
    userId = u.body.id;
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /families - cria família e adiciona admin", async () => {
    const res = await api
      .post("/families")
      .set(bearer(token))
      .send({ name: "Fam E2E", adminUserId: userId, timezone: "America/Sao_Paulo" });
    expect(res.status).toBe(201);
    expect(res.body.family.name).toBe("Fam E2E");
    familyId = res.body.family.id;
  });

  it("GET /families/:id/members - lista membros", async () => {
    const res = await api
      .get(`/families/${familyId}/members`)
      .set(bearer(token));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });
});
