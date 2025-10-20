import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("Sharing Rules", () => {
  const token = makeToken();
  let familyId: string;
  let ruleId: string;

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();
    const u = await api.post("/users").send({ email: "share@e2e.com", name: "Share" });
    const fam = await api.post("/families").set(bearer(token)).send({ name: "FamShare", adminUserId: u.body.id });
    familyId = fam.body.family.id;
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /sharing/rules - cria GLOBAL PERCENT", async () => {
    const res = await api.post("/sharing/rules").set(bearer(token)).send({
      familyId,
      scope: "GLOBAL",
      method: "PERCENT",
      details: { percents: {} }
    });
    expect(res.status).toBe(201);
    ruleId = res.body.id;
  });

  it("GET /sharing/rules - lista", async () => {
    const res = await api.get("/sharing/rules").set(bearer(token)).query({ familyId, limit: 10 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
  });

  it("PATCH /sharing/rules/:id - inativa", async () => {
    const res = await api.patch(`/sharing/rules/${ruleId}`).set(bearer(token)).send({
      familyId, active: false
    });
    expect(res.status).toBe(200);
    expect(res.body.active).toBe(false);
  });
});
