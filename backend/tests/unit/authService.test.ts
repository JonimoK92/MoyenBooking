import { verifyPassword as mockVerifyPassword } from "../../src/auth/passwords";
import { HttpError } from "../../src/errors";
import type { UserRepository } from "../../src/repositories/userRepository";
import { createAuthService } from "../../src/services/authService";
import type { CreateUserResult } from "../../src/repositories/userRepository";

jest.mock("../../src/auth/passwords");

// clearMocks: true remet les implémentations à zéro : chaque test les redéfinit.
const mockedVerify = mockVerifyPassword as jest.Mock;

const storedUser = {
  id: "11111111-1111-4111-8111-111111111111",
  username: "alice",
  email: "alice@example.com",
  passwordHash: "hash-bcrypt-stocke",
};

function createRepository(overrides: {
  create?: () => Promise<CreateUserResult>;
  findByEmail?: () => Promise<unknown>;
} = {}): jest.Mocked<UserRepository> {
  const defaultCreate = async (): Promise<CreateUserResult> => ({
    status: "created",
    user: storedUser,
  });

  return {
    create: jest.fn(overrides.create ?? defaultCreate),
    findByEmail: jest.fn(overrides.findByEmail ?? (async () => null)),
  } as unknown as jest.Mocked<UserRepository>;
}

const registration = { username: "alice", email: "alice@example.com", password: "MotDePasse123" };

describe("Service d'authentification : inscription", () => {
  it("TU14 hache le mot de passe avec bcrypt avant de l'enregistrer", async () => {
    const { hashPassword } = jest.requireMock("../../src/auth/passwords") as {
      hashPassword: jest.Mock;
    };
    hashPassword.mockResolvedValue("hash-bcrypt-généré");
    const repository = createRepository();

    await createAuthService(repository, "secret-secret-secret-secret").register(registration);

    expect(hashPassword).toHaveBeenCalledWith("MotDePasse123");
    expect(repository.create).toHaveBeenCalledWith({
      username: "alice",
      email: "alice@example.com",
      passwordHash: "hash-bcrypt-généré",
    });
  });

  it("TU15 renvoie un jeton et l'utilisateur sans jamais exposer le hash", async () => {
    const repository = createRepository();

    const result = await createAuthService(repository, "secret-secret-secret-secret")
      .register(registration);

    expect(result.user).toEqual({ id: storedUser.id, username: "alice", email: storedUser.email });
    expect(JSON.stringify(result)).not.toContain("hash-bcrypt-stocke");
    expect(typeof result.token).toBe("string");
  });

  it("TU16 refuse un e-mail déjà utilisé avec 409 EMAIL_ALREADY_USED", async () => {
    const repository = createRepository({
      create: async () => ({ status: "email_taken" }),
    });

    await expect(
      createAuthService(repository, "secret-secret-secret-secret").register(registration),
    ).rejects.toMatchObject({ status: 409, code: "EMAIL_ALREADY_USED" } satisfies Partial<HttpError>);
  });

  it("TU17 refuse un nom d'utilisateur déjà pris avec 409 USERNAME_ALREADY_USED", async () => {
    const repository = createRepository({
      create: async () => ({ status: "username_taken" }),
    });

    await expect(
      createAuthService(repository, "secret-secret-secret-secret").register(registration),
    ).rejects.toMatchObject({
      status: 409,
      code: "USERNAME_ALREADY_USED",
    } satisfies Partial<HttpError>);
  });
});

describe("Service d'authentification : connexion", () => {
  it("TU18 vérifie le mot de passe contre le hash stocké et renvoie jeton et utilisateur", async () => {
    mockedVerify.mockResolvedValue(true);
    const repository = createRepository({ findByEmail: async () => storedUser });

    const result = await createAuthService(repository, "secret-secret-secret-secret").login({
      email: "Alice@Example.com",
      password: "MotDePasse123",
    });

    expect(repository.findByEmail).toHaveBeenCalledWith("Alice@Example.com");
    expect(mockedVerify).toHaveBeenCalledWith("MotDePasse123", "hash-bcrypt-stocke");
    expect(result.user.id).toBe(storedUser.id);
    expect(typeof result.token).toBe("string");
  });

  it("TU19 produit un jeton JWT dont le sujet est l'identifiant de l'utilisateur", async () => {
    mockedVerify.mockResolvedValue(true);
    const repository = createRepository({ findByEmail: async () => storedUser });

    const result = await createAuthService(repository, "secret-secret-secret-secret").login({
      email: "alice@example.com",
      password: "MotDePasse123",
    });

    const { verifyAccessToken } = jest.requireActual("../../src/auth/tokens") as {
      verifyAccessToken: (token: string, secret: string) => string | null;
    };
    expect(verifyAccessToken(result.token, "secret-secret-secret-secret")).toBe(storedUser.id);
  });

  it("TU20 refuse un mot de passe erroné avec 401 INVALID_CREDENTIALS", async () => {
    mockedVerify.mockResolvedValue(false);
    const repository = createRepository({ findByEmail: async () => storedUser });

    await expect(
      createAuthService(repository, "secret-secret-secret-secret").login({
        email: "alice@example.com",
        password: "MauvaisMotDePasse",
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    } satisfies Partial<HttpError>);
  });

  it("TU21 vérifie quand même le hash même quand l'e-mail est inconnu (temps de réponse identique)", async () => {
    mockedVerify.mockResolvedValue(false);
    const repository = createRepository({ findByEmail: async () => null });

    await expect(
      createAuthService(repository, "secret-secret-secret-secret").login({
        email: "inconnu@example.com",
        password: "MotDePasse123",
      }),
    ).rejects.toMatchObject({ status: 401 } satisfies Partial<HttpError>);

    // La comparaison bcrypt a tourné sur un hash factice : la latence ne révèle pas si l'e-mail existe.
    expect(mockedVerify).toHaveBeenCalledWith("MotDePasse123", expect.stringMatching(/^\$2/));
  });

  it("TU22 donne la même erreur pour e-mail inconnu et mot de passe erroné (pas d'énumération)", async () => {
    async function toHttpError(promise: Promise<unknown>): Promise<HttpError> {
      try {
        await promise;
        throw new Error("La promesse aurait dû être rejetée.");
      } catch (error) {
        return error as HttpError;
      }
    }

    mockedVerify.mockResolvedValue(false);
    const service = createAuthService(
      createRepository({ findByEmail: async () => null }),
      "secret-secret-secret-secret",
    );
    const serviceWithUser = createAuthService(
      createRepository({ findByEmail: async () => storedUser }),
      "secret-secret-secret-secret",
    );

    const unknownEmail = await toHttpError(
      service.login({ email: "inconnu@example.com", password: "MotDePasse123" }),
    );
    const wrongPassword = await toHttpError(
      serviceWithUser.login({ email: "alice@example.com", password: "Mauvais" }),
    );

    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.code).toBe(wrongPassword.code);
    expect(unknownEmail.message).toBe(wrongPassword.message);
  });
});
