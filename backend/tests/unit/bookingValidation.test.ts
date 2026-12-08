import { randomUUID } from "node:crypto";
import { createBookingSchema } from "../../src/validation/bookings";

const roomId = randomUUID();

function parse(body: unknown) {
  return createBookingSchema.safeParse(body);
}

describe("Validation des demandes de réservation", () => {
  it("TU30 accepte un créneau valide et convertit les dates en objets Date", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00+01:00",
      endAt: "2030-01-02T11:00:00+01:00",
    });

    expect(result.success).toBe(true);
    expect(result.data?.startAt.toISOString()).toBe("2030-01-02T09:00:00.000Z");
    expect(result.data?.endAt.toISOString()).toBe("2030-01-02T10:00:00.000Z");
  });

  it("TU31 refuse un créneau de durée nulle", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T10:00:00Z",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["endAt"]);
  });

  it("TU32 refuse un créneau qui finit avant de commencer", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T11:00:00Z",
      endAt: "2030-01-02T10:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("TU33 refuse une date sans fuseau horaire", () => {
    const result = parse({
      roomId,
      startAt: "2030-01-02T10:00:00",
      endAt: "2030-01-02T11:00:00",
    });

    expect(result.success).toBe(false);
  });

  it("TU34 refuse un identifiant de salle qui n'est pas un UUID", () => {
    const result = parse({
      roomId: "42",
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T11:00:00Z",
    });

    expect(result.success).toBe(false);
  });

  it("TU35 refuse un champ userId pour que le client ne puisse pas choisir qui réserve", () => {
    const result = parse({
      roomId,
      userId: randomUUID(),
      startAt: "2030-01-02T10:00:00Z",
      endAt: "2030-01-02T11:00:00Z",
    });

    expect(result.success).toBe(false);
  });
});
