import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="page-shell">
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand">
            Buildemics Student Directory
          </Link>
          <nav className="nav-links" aria-label="Main navigation">
            <Link to="/">Directory</Link>
            {user ? (
              <>
                <Link to="/dashboard">Dashboard</Link>
                {user.isAdmin && <Link to="/admin">Admin</Link>}
                <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Log in</Link>
                <Link to="/signup" className="btn btn-primary btn-sm">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="container page-main">{children}</main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <span>Built for Buildemics</span>
          <a href="https://buildemics.com" target="_blank" rel="noopener noreferrer">
            buildemics.com
          </a>
        </div>
      </footer>
    </div>
  );
}
