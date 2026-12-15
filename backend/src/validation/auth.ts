import { z } from "zod";

/** Nom d'utilisateur : les bornes reprennent la contrainte CHECK de la table users. */
export const usernameSchema = z
  .string({ error: "Nom d'utilisateur attendu." })
  .trim()
  .min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères.")
  .max(50, "Le nom d'utilisateur doit contenir au plus 50 caractères.");

export const emailSchema = z
  .string({ error: "Adresse e-mail attendue." })
  .trim()
  .toLowerCase()
  .max(254, "L'adresse e-mail est trop longue.")
  .pipe(z.email({ error: "Adresse e-mail invalide." }));

// 8 caractères minimum (exigence de sécurité) ; 72 est la limite traitée par bcrypt.
export const passwordSchema = z
  .string({ error: "Mot de passe attendu." })
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .max(72, "Le mot de passe doit contenir au plus 72 caractères.");

/** Corps de POST /api/auth/register. Les clés inconnues sont refusées. */
export const registerSchema = z.strictObject({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

/** Corps de POST /api/auth/login. Le mot de passe n'est pas borné ici : il est comparé tel quel. */
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string({ error: "Mot de passe attendu." }).min(1, "Mot de passe requis."),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
