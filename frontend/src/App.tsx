import { useState } from 'react'
import './App.css'
import { clearSession, getSession, saveSession, type SessionUser } from './auth/session'
import type { AuthResponse } from './api/auth'
import type { Room } from './api/rooms'
import { NavBar, type Page } from './components/NavBar'
import type { SlotSelection } from './lib/slots'
import { LoginPage } from './pages/LoginPage'
import { SignupPage } from './pages/SignupPage'
import { RoomsPage } from './pages/RoomsPage'
import { BookingPage } from './pages/BookingPage'
import { MyBookingsPage } from './pages/MyBookingsPage'

type View = Page | 'login' | 'signup'

function App() {
  const [user, setUser] = useState<SessionUser | null>(() => getSession()?.user ?? null)
  const [view, setView] = useState<View>('rooms')
  const [selection, setSelection] = useState<{ room: Room; slot: SlotSelection } | null>(null)

  function handleAuthenticated(auth: AuthResponse) {
    saveSession(auth)
    setUser(auth.user)
    setView('rooms')
  }

  function handleLogout() {
    clearSession()
    setUser(null)
    setSelection(null)
    setView('login')
  }

  function navigateTo(page: Page) {
    if (page !== 'booking') {
      setSelection(null)
    }
    setView(page)
  }

  function openBooking(room: Room, slot: SlotSelection) {
    setSelection({ room, slot })
    setView('booking')
  }

  if (!user) {
    return (
      <main className="app-shell">
        <h1>MoyenBooking</h1>
        {view === 'signup' ? (
          <SignupPage onAuthenticated={handleAuthenticated} onSwitchToLogin={() => setView('login')} />
        ) : (
          <LoginPage onAuthenticated={handleAuthenticated} onSwitchToSignup={() => setView('signup')} />
        )}
      </main>
    )
  }

  // Une fois connecté, les vues d'authentification ne sont plus atteignables.
  const currentPage: Page = view === 'bookings' ? 'bookings' : 'rooms'

  return (
    <div className="app-layout">
      <NavBar activePage={currentPage} user={user} onNavigate={navigateTo} onLogout={handleLogout} />

      <main className="app-content">
        {view === 'booking' && selection ? (
          <BookingPage
            room={selection.room}
            initialSlot={selection.slot}
            onBack={() => navigateTo('rooms')}
            onBooked={() => navigateTo('bookings')}
          />
        ) : view === 'bookings' ? (
          <MyBookingsPage />
        ) : (
          <RoomsPage onBookRoom={openBooking} />
        )}
      </main>
    </div>
  )
}

export default App
