import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="card">
      <h1>Buildemics Directory</h1>
      <p className="helper-text">
        A student builder and researcher directory. Public directory view is coming next.
      </p>
      <div className="action-bar">
        {user ? (
          <Link to="/dashboard" className="btn btn-primary">
            Go to Dashboard
          </Link>
        ) : (
          <>
            <Link to="/signup" className="btn btn-primary">
              Create your profile
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Log in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
