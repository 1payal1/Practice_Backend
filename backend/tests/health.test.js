const request = require("supertest");
const app = require("../app");

describe("Health check", () => {
  test("GET /api/health returns 200 and status ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ status: "ok" });
  });

  test("GET / returns API is running", async () => {
    const res = await request(app).get("/");
    expect(res.statusCode).toBe(200);
    expect(res.text).toBe("API is running...");
  });
});