import { loginSchema, registerSchema } from "../../src/validation/auth";

const validRegistration = {
  username: "alice",
  email: "Alice@Example.com",
  password: "MotDePasse123",
};

describe("Validation de l'inscription", () => {
  it("TU05 accepte une inscription valide et normalise l'e-mail (minuscules, sans espaces)", () => {
    const result = registerSchema.parse({
      ...validRegistration,
      email: "  Alice@Example.COM  ",
    });

    expect(result).toEqual({
      username: "alice",
      email: "alice@example.com",
      password: "MotDePasse123",
    });
  });

  it("TU06 refuse un nom d'utilisateur de moins de 3 caractères", () => {
    const result = registerSchema.safeParse({ ...validRegistration, username: "ab" });

    expect(result.success).toBe(false);
  });

  it("TU07 refuse un nom d'utilisateur de plus de 50 caractères", () => {
    const result = registerSchema.safeParse({ ...validRegistration, username: "a".repeat(51) });

    expect(result.success).toBe(false);
  });

  it("TU08 refuse une adresse e-mail au format invalide", () => {
    const result = registerSchema.safeParse({ ...validRegistration, email: "pas-un-email" });

    expect(result.success).toBe(false);
  });

  it("TU09 refuse un mot de passe de moins de 8 caractères", () => {
    const result = registerSchema.safeParse({ ...validRegistration, password: "court12" });

    expect(result.success).toBe(false);
  });

  it("TU10 refuse un mot de passe de plus de 72 caractères (limite bcrypt)", () => {
    const result = registerSchema.safeParse({ ...validRegistration, password: "a".repeat(73) });

    expect(result.success).toBe(false);
  });

  it("TU11 refuse un champ inconnu comme userId (le client ne choisit pas son identité)", () => {
    const result = registerSchema.safeParse({ ...validRegistration, userId: "quelconque" });

    expect(result.success).toBe(false);
  });
});

describe("Validation de la connexion", () => {
  it("TU12 accepte une connexion valide et normalise l'e-mail", () => {
    const result = loginSchema.parse({ email: "  Alice@Example.COM ", password: "x" });

    expect(result).toEqual({ email: "alice@example.com", password: "x" });
  });

  it("TU13 refuse un mot de passe vide", () => {
    const result = loginSchema.safeParse({ email: "alice@example.com", password: "" });

    expect(result.success).toBe(false);
  });
});
