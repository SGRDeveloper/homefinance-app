import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("House Expenses", () => {
  const token = makeToken();
  let familyId: string;
  let memberId: string;
  let categoryId: string;
  let expenseId: string;

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();

    const u = await api.post("/users").send({ email: "house@e2e.com", name: "House" });
    const fam = await api.post("/families").set(bearer(token)).send({ name: "FamHouse", adminUserId: u.body.id });
    familyId = fam.body.family.id;

    const members = await api.get(`/families/${familyId}/members`).set(bearer(token));
    memberId = members.body[0].id;

    const cat = await api.post("/categories").set(bearer(token)).send({
      familyId, name: "Condomínio", kind: "EXPENSE", isHouse: true
    });
    categoryId = cat.body.id;
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /house/expenses - cria com shares", async () => {
    const res = await api.post("/house/expenses").set(bearer(token)).send({
      familyId,
      categoryId,
      description: "Condomínio Outubro",
      competency: "2025-10-01",
      amount: "500.00",
      shares: [{ memberId, methodApplied: "FIXED", shareAmount: "500.00" }]
    });
    expect(res.status).toBe(201);
    expect(res.body.expense.description).toBe("Condomínio Outubro");
    expect(res.body.shares.length).toBe(1);
    expenseId = res.body.expense.id;
  });

  it("GET /house/expenses/:id - retorna com shares", async () => {
    const res = await api.get(`/house/expenses/${expenseId}`).set(bearer(token)).query({ familyId });
    expect(res.status).toBe(200);
    expect(res.body.expense.id).toBe(expenseId);
    expect(Array.isArray(res.body.shares)).toBe(true);
  });
});
