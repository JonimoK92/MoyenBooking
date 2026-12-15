import type { SessionUser } from "../auth/session";

export type Page = "rooms" | "booking" | "bookings";

interface NavBarProps {
  activePage: Page;
  user: SessionUser;
  onNavigate: (page: Page) => void;
  onLogout: () => void;
}

interface NavItem {
  page: Page;
  label: string;
  icon: string;
}

// Icônes SVG minimales (traits simples) pour rester sans dépendance externe.
const ICONS: Record<string, string> = {
  rooms:
    '<rect x="3" y="3" width="10" height="18" rx="1"/><circle cx="10.5" cy="12" r="1"/><path d="M16 8l5-2v12l-5-2"/>',
  bookings:
    '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h3M7 17h6"/>',
};

const NAV_ITEMS: NavItem[] = [
  { page: "rooms", label: "Salles", icon: "rooms" },
  { page: "bookings", label: "Mes réservations", icon: "bookings" },
];

export function NavBar({ activePage, user, onNavigate, onLogout }: NavBarProps) {
  return (
    <nav className="navbar" aria-label="Navigation principale">
      <div className="navbar-group">
        <span className="navbar-brand">MoyenBooking</span>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.page}
            type="button"
            className={`navbar-link${activePage === item.page ? " active" : ""}`}
            onClick={() => onNavigate(item.page)}
          >
            <svg
              className="navbar-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: ICONS[item.icon] }}
            />
            {item.label}
          </button>
        ))}
      </div>

      <div className="navbar-group">
        <span className="navbar-user">{user.username}</span>
        <button type="button" className="navbar-link" onClick={onLogout}>
          Se déconnecter
        </button>
      </div>
    </nav>
  );
}
