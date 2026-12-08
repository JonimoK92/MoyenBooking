import { randomUUID } from "node:crypto";
import { createBookingSchema } from "../../src/validation/bookings";

const roomId = randomUUID();

function parse(body: unknown) {
  return createBookingSchema.safeParse(body);
}

describe("Booking request validation", () => {
  it("TU30 accepts a valid slot and converts the dates to Date objects", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00+01:00",
      endAt: "2030-01-02T11:00:00+01:00",
    });

    expect(result.success).toBe(true);
    expect(result.data?.startAt.toISOString()).toBe("2030-01-02T09:00:00.000Z");
    expect(result.data?.endAt.toISOString()).toBe("2030-01-02T10:00:00.000Z");
  });

  it("TU31 rejects a zero-length slot", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T10:00:00Z",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["endAt"]);
  });

  it("TU32 rejects a slot that ends before it starts", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T11:00:00Z",
      endAt: "2030-01-02T10:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("TU33 rejects a date without a time zone offset", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00",
      endAt: "2030-01-02T11:00:00",
    });

    expect(result.success).toBe(false);
  });

  it("TU34 rejects a room id that is not a UUID", () => {
    const result = parse({
      roomId: "42",
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T11:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("TU35 rejects a userId field so the booker cannot be chosen by the client", () => {
    const result = parse({
      roomId,
      userId: randomUUID(),
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T11:00:00Z",
    });

    expect(result.success).toBe(false);
  });
});
