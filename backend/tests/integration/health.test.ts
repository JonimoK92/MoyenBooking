import request from "supertest";
import { createTestApp } from "../helpers/app";

describe("TI01 health endpoint", () => {
  it("returns the API status without starting a server", async () => {
    const response = await request(createTestApp()).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
