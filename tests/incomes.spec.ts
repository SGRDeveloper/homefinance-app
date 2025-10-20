import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("Incomes", () => {
  const token = makeToken();
  let familyId: string;
  let memberId: string;
  let sourceId: string;

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();
    const u = await api.post("/users").send({ email: "inc@e2e.com", name: "Inc" });
    const fam = await api.post("/families").set(bearer(token)).send({ name: "FamInc", adminUserId: u.body.id });
    familyId = fam.body.family.id;
    const members = await api.get(`/families/${familyId}/members`).set(bearer(token));
    memberId = members.body[0].id;
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /incomes/sources - cria fonte", async () => {
    const res = await api.post("/incomes/sources").set(bearer(token)).send({
      familyId, memberId, name: "Salário", baseAmount: "7000.00", recurrence: "MONTHLY", payDay: 5
    });
    expect(res.status).toBe(201);
    sourceId = res.body.id;
  });

  it("POST /incomes/personal/generate - gera lançamentos do mês", async () => {
    const res = await api.post("/incomes/personal/generate")
      .set(bearer(token))
      .query({ familyId, month: "2025-10-01" });
    expect([200,201]).toContain(res.status);
    // lista deve retornar pelo menos 1
    const list = await api.get("/incomes/personal").set(bearer(token)).query({ familyId, month: "2025-10-01" });
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body.items)).toBe(true);
    expect(list.body.items.length).toBeGreaterThan(0);
  });
});
