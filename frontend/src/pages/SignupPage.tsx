import { useState, type FormEvent } from "react";
import { register, type AuthResponse } from "../api/auth";
import { ApiError } from "../api/client";

interface SignupPageProps {
  onAuthenticated: (auth: AuthResponse) => void;
  onSwitchToLogin: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validation côté client, miroir des règles serveur : retour immédiat avant l'appel API. */
function validate(username: string, email: string, password: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (username.trim().length < 3 || username.trim().length > 50) {
    errors.username = "Le nom d'utilisateur doit contenir entre 3 et 50 caractères.";
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = "Adresse e-mail invalide.";
  }
  if (password.length < 8) {
    errors.password = "Le mot de passe doit contenir au moins 8 caractères.";
  } else if (password.length > 72) {
    errors.password = "Le mot de passe doit contenir au plus 72 caractères.";
  }
  return errors;
}

export function SignupPage({ onAuthenticated, onSwitchToLogin }: SignupPageProps) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setGlobalError(null);

    const errors = validate(username, email, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({ username: username.trim(), email: email.trim(), password });
      onAuthenticated(result);
    } catch (error) {
      if (error instanceof ApiError) {
        const details = Object.fromEntries(error.details.map((d) => [d.path, d.message]));
        setFieldErrors(details);
        setGlobalError(error.message);
      } else {
        setGlobalError("Une erreur inattendue est survenue.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="signup-title">
      <h2 id="signup-title">Créer un compte</h2>

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="signup-username">Nom d'utilisateur</label>
          <input
            id="signup-username"
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
          />
          {fieldErrors.username && <p className="field-error">{fieldErrors.username}</p>}
        </div>

        <div className="field">
          <label htmlFor="signup-email">Adresse e-mail</label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
          />
          {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}
        </div>

        <div className="field">
          <label htmlFor="signup-password">Mot de passe</label>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
          />
          {fieldErrors.password && <p className="field-error">{fieldErrors.password}</p>}
        </div>

        {globalError && (
          <p className="form-error" role="alert">
            {globalError}
          </p>
        )}

        <button type="submit" className="primary-button" disabled={submitting}>
          {submitting ? "Création en cours…" : "Créer mon compte"}
        </button>
      </form>

      <p className="auth-switch">
        Déjà inscrit ?{" "}
        <button type="button" className="link-button" onClick={onSwitchToLogin}>
          Se connecter
        </button>
      </p>
    </section>
  );
}
