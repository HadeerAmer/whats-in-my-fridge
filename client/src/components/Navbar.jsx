import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const MAIN_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/cook', label: 'What Can I Cook?' },
  { to: '/recipes', label: 'Recipes' },
  { to: '/community', label: 'Community' },
  { to: '/about', label: 'About' },
];

const KITCHEN_LINKS = [
  { to: '/fridge', label: 'My Fridge', icon: 'bi-snow' },
  { to: '/shopping', label: 'Shopping List', icon: 'bi-cart3' },
  { to: '/saved', label: 'Saved Recipes', icon: 'bi-bookmark-heart' },
  { to: '/share', label: 'Share a Recipe', icon: 'bi-plus-circle' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);       // mobile menu
  const [menuOpen, setMenuOpen] = useState(false); // "My Kitchen" dropdown
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Close menus whenever the page changes.
  useEffect(() => { setOpen(false); setMenuOpen(false); }, [location.pathname]);

  // Close the dropdown when clicking outside it.
  useEffect(() => {
    const onClick = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const kitchenActive = KITCHEN_LINKS.some((l) => location.pathname.startsWith(l.to));
  const initials = user ? user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase() : '';

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar navbar-expand-xl app-navbar">
      <div className="container">
        <Link to="/" className="brand navbar-brand">
          <span className="brand-mark"><i className="bi bi-basket2-fill" /></span>
          What's in My Fridge?
        </Link>

        <button className="navbar-toggler" type="button" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <i className={`bi ${open ? 'bi-x-lg' : 'bi-list'} fs-3`} />
        </button>

        <div className={`collapse navbar-collapse ${open ? 'show' : ''}`}>
          <ul className="navbar-nav mx-auto gap-xl-1">
            {MAIN_LINKS.map((l) => (
              <li className="nav-item" key={l.to}>
                <NavLink to={l.to} end={l.end} className="nav-link">{l.label}</NavLink>
              </li>
            ))}
            <li className="nav-item nav-dropdown" ref={menuRef}>
              <button
                type="button"
                className={`nav-link btn btn-link border-0 w-100 text-start ${kitchenActive ? 'active' : ''}`}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
              >
                My Kitchen <i className={`bi bi-chevron-${menuOpen ? 'up' : 'down'} small ms-1`} />
              </button>
              {menuOpen && (
                <div className="nav-dropdown-menu">
                  {KITCHEN_LINKS.map((l) => (
                    <NavLink key={l.to} to={l.to} className="dropdown-item">
                      <i className={`bi ${l.icon}`} /> {l.label}
                      {!user && <i className="bi bi-lock ms-auto text-muted" title="Login required" />}
                    </NavLink>
                  ))}
                </div>
              )}
            </li>
          </ul>

          <div className="d-flex align-items-center gap-2 mt-3 mt-xl-0">
            {user ? (
              <>
                <span className="d-inline-flex align-items-center gap-2 me-1" title={user.email}>
                  <span className="avatar">{initials}</span>
                  <span className="fw-semibold small">{user.name.split(' ')[0]}</span>
                </span>
                <button type="button" className="btn btn-light-outline btn-sm" onClick={handleLogout}>
                  <i className="bi bi-box-arrow-right me-1" /> Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-light-outline btn-sm">Log in</NavLink>
                <NavLink to="/register" className="btn btn-primary btn-sm">Sign up</NavLink>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
