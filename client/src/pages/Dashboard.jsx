import { useAuth } from '../lib/AuthContext.jsx';

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <div>
      <h1>Dashboard</h1>
      <p>Signed in as {user?.email}</p>
      <button type="button" onClick={logout}>
        Log out
      </button>
    </div>
  );
}
