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
});
