import { Router } from "express";
import type { AuthService } from "../services/authService";
import { loginSchema, registerSchema } from "../validation/auth";

/** Routes publiques d'inscription et de connexion ; montées sans le middleware authenticate. */
export function createAuthRouter(service: AuthService): Router {
  const router = Router();

  router.post("/register", async (request, response) => {
    const body = registerSchema.parse(request.body);
    const result = await service.register(body);

    response.status(201).json(result);
  });

  router.post("/login", async (request, response) => {
    const body = loginSchema.parse(request.body);
    const result = await service.login(body);

    response.status(200).json(result);
  });

  return router;
}
