import { useState, type FormEvent } from "react";
import { login, type AuthResponse } from "../api/auth";
import { ApiError } from "../api/client";

interface LoginPageProps {
  onAuthenticated: (auth: AuthResponse) => void;
  onSwitchToSignup: () => void;
}

export function LoginPage({ onAuthenticated, onSwitchToSignup }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setGlobalError(null);
    setSubmitting(true);

    try {
      const result = await login({ email: email.trim(), password });
      onAuthenticated(result);
    } catch (error) {
      setGlobalError(
        error instanceof ApiError
          ? error.message
          : "Une erreur inattendue est survenue.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <h2 id="login-title">Connexion</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">Adresse e-mail</label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
          />
        </div>

        <div className="field">
          <label htmlFor="login-password">Mot de passe</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </div>

        {globalError && (
          <p className="form-error" role="alert">
            {globalError}
          </p>
        )}

        <button type="submit" className="primary-button" disabled={submitting}>
          {submitting ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>

      <p className="auth-switch">
        Pas encore de compte ?{" "}
        <button type="button" className="link-button" onClick={onSwitchToSignup}>
          Créer un compte
        </button>
      </p>
    </section>
  );
}
