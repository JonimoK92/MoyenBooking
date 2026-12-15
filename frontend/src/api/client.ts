import { getSession } from "../auth/session";

const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export interface ApiErrorDetail {
  path: string;
  message: string;
}

/** Erreur renvoyée par l'API : statut HTTP, code machine et message affichable à l'utilisateur. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "DELETE";
  body?: unknown;
}

/**
 * Point d'accès unique à l'API : sérialisation JSON, en-tête Authorization avec le jeton
 * de la session en cours, et traduction des réponses d'erreur en ApiError.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const session = getSession();
  if (session) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Impossible de joindre le serveur. Réessayez plus tard.");
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; details?: ApiErrorDetail[] } } | null)
      ?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "UNKNOWN",
      error?.message ?? "Une erreur est survenue.",
      error?.details ?? [],
    );
  }

  return payload as T;
}
