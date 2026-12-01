import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link>
          {' | '}
          {user ? (
            <>
              <Link to="/dashboard">Dashboard</Link>
              {' | '}
              <button type="button" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              {' | '}
              <Link to="/signup">Sign up</Link>
            </>
          )}
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}
