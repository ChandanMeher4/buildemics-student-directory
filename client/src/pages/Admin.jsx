import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import ToggleSwitch from '../components/ToggleSwitch.jsx';

export default function Admin() {
  const [q, setQ] = useState('');
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Admin — Buildemics Student Directory';
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      const params = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      apiFetch(`/api/admin/profiles${params}`)
        .then((data) => {
          if (active) setProfiles(data.profiles || []);
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q]);

  async function toggleResearcher(profileId, nextVal) {
    setError('');
    setUpdatingId(profileId);
    try {
      const data = await apiFetch(`/api/admin/profiles/${profileId}/researcher`, {
        method: 'PATCH',
        body: JSON.stringify({ researcher: nextVal }),
      });
      setProfiles((prev) => prev.map((p) => (p.id === profileId ? data.profile : p)));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1>Admin</h1>
        <p className="helper-text">Manage Buildemics Researcher badges across profiles.</p>
      </div>

      <section className="card stack">
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor="admin-search">
            Search profiles
          </label>
          <input
            id="admin-search"
            className="input"
            type="search"
            placeholder="Filter by name, email, or slug..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="helper-text">Loading profiles...</p>
        ) : profiles.length === 0 ? (
          <p className="helper-text">No profiles found.</p>
        ) : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Slug</th>
                  <th>Consent</th>
                  <th>Published</th>
                  <th>Badge</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name || '—'}</td>
                    <td>{p.email}</td>
                    <td>{p.slug || '—'}</td>
                    <td>{p.consent ? 'Yes' : 'No'}</td>
                    <td>{p.published ? 'Yes' : 'No'}</td>
                    <td>
                      <ToggleSwitch
                        label="Buildemics Researcher"
                        checked={Boolean(p.researcher)}
                        onChange={(val) => toggleResearcher(p.id, val)}
                        disabled={updatingId === p.id}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
