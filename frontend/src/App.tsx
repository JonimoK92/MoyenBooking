import { useState } from 'react'
import './App.css'
import { clearSession, getSession, saveSession, type SessionUser } from './auth/session'
import type { AuthResponse } from './api/auth'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'

type View = 'login' | 'signup'

function App() {
  const [user, setUser] = useState<SessionUser | null>(() => getSession()?.user ?? null)
  const [view, setView] = useState<View>('login')

  function handleAuthenticated(auth: AuthResponse) {
    saveSession(auth)
    setUser(auth.user)
  }

  function handleLogout() {
    clearSession()
    setUser(null)
    setView('login')
  }

  return (
    <main className="app-shell">
      <h1>MoyenBooking</h1>

      {user ? (
        <section className="auth-card" aria-labelledby="welcome-title">
          <h2 id="welcome-title">Bienvenue, {user.username} !</h2>
          <p>
            Votre compte est actif avec l&apos;adresse <strong>{user.email}</strong>.
          </p>
          <p className="hint">Les salles disponibles arriveront dans une prochaine version.</p>
          <button type="button" className="primary-button" onClick={handleLogout}>
            Se déconnecter
          </button>
        </section>
      ) : view === 'login' ? (
        <LoginPage onAuthenticated={handleAuthenticated} onSwitchToSignup={() => setView('signup')} />
      ) : (
        <SignupPage onAuthenticated={handleAuthenticated} onSwitchToLogin={() => setView('login')} />
      )}
    </main>
  )
}

export default App
