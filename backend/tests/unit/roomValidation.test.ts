import { roomQuerySchema } from "../../src/validation/rooms";

describe("Validation des filtres de salles", () => {
  it("TU60 accepte une requête sans filtre et une requête avec filtres valides", () => {
    expect(roomQuerySchema.parse({})).toEqual({});
    expect(roomQuerySchema.parse({ minCapacity: "10", amenity: " vidéoprojecteur " })).toEqual({
      minCapacity: 10,
      amenity: "vidéoprojecteur",
    });
  });

  it("TU61 refuse une capacité minimale non entière, nulle ou négative", () => {
    expect(roomQuerySchema.safeParse({ minCapacity: "abc" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ minCapacity: "0" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ minCapacity: "-3" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ minCapacity: "2.5" }).success).toBe(false);
  });

  it("TU62 refuse un filtre inconnu ou un équipement vide", () => {
    expect(roomQuerySchema.safeParse({ roomId: "x" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ amenity: "   " }).success).toBe(false);
  });

  it("TU63 convertit les dates d'un créneau valide", () => {
    expect(
      roomQuerySchema.parse({ startAt: "2030-01-02T10:00:00Z", endAt: "2030-01-02T11:00:00Z" }),
    ).toEqual({
      startAt: new Date("2030-01-02T10:00:00Z"),
      endAt: new Date("2030-01-02T11:00:00Z"),
    });
  });

  it("TU64 refuse un créneau incomplet, inversé ou sans fuseau horaire", () => {
    const startAt = "2030-01-02T10:00:00Z";

    expect(roomQuerySchema.safeParse({ startAt }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ endAt: startAt }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ startAt, endAt: "2030-01-02T09:00:00Z" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ startAt, endAt: "2030-01-02T11:00:00" }).success).toBe(false);
  });
});
