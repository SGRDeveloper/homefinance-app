import { startTestApp, stopTestApp, api, bearer, makeToken } from "./utils/test-app";
import { truncateAll, closePool } from "./utils/test-db";

describe("Categories", () => {
  const token = makeToken();
  let familyId: string;

  beforeAll(async () => {
    await startTestApp();
    await truncateAll();
    const u = await api.post("/users").send({ email: "cat@e2e.com", name: "Cat" });
    const fam = await api.post("/families").set(bearer(token)).send({ name: "FamCat", adminUserId: u.body.id });
    familyId = fam.body.family.id;
  });

  afterAll(async () => {
    await stopTestApp();
    await closePool();
  });

  it("POST /categories - cria categoria", async () => {
    const res = await api.post("/categories").set(bearer(token)).send({
      familyId, name: "Lazer", kind: "EXPENSE", isHouse: false
    });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Lazer");
  });

  it("GET /categories - lista categorias", async () => {
    const res = await api.get("/categories").set(bearer(token)).query({ familyId, kind: "EXPENSE", limit: 10 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
  });
});
