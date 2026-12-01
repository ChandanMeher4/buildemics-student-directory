import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import ToggleSwitch from '../components/ToggleSwitch.jsx';
import ProfileForm, { emptyProfileForm } from '../components/ProfileForm.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(() => emptyProfileForm());
  const [loading, setLoading] = useState(true);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentMessage, setConsentMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await apiFetch('/api/profile');
        if (!active) return;
        setProfile(data.profile);
        setForm(emptyProfileForm(data.profile));
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleConsentChange(nextConsent) {
    setError('');
    setConsentMessage('');
    setConsentSaving(true);
    try {
      const data = await apiFetch('/api/profile/consent', {
        method: 'PATCH',
        body: JSON.stringify({ consent: nextConsent }),
      });
      setProfile(data.profile);
      setConsentMessage(
        nextConsent ? 'Consent saved: directory listing enabled.' : 'Consent saved: profile is now private.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConsentSaving(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const data = await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setProfile(data.profile);
      setForm(emptyProfileForm(data.profile));
      setSuccess('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish() {
    if (!profile) return;
    setError('');
    setSuccess('');
    setPublishing(true);
    try {
      const nextPublished = !profile.published;
      const data = await apiFetch('/api/profile/publish', {
        method: 'POST',
        body: JSON.stringify({ published: nextPublished }),
      });
      setProfile(data.profile);
      setSuccess(nextPublished ? 'Profile published.' : 'Profile unpublished.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return (
      <div className="card">
        <p>Loading your profile...</p>
      </div>
    );
  }

  const isPublic = Boolean(profile?.consent && profile?.published);

  return (
    <div className="stack">
      <div>
        <h1>Dashboard</h1>
        <p className="helper-text">Signed in as {user?.email}</p>
      </div>

      {/* 1. Consent card */}
      <section className="card">
        <ToggleSwitch
          label="Show my profile in the Buildemics public directory."
          helper="Nothing is public without this. You can turn it off at any time."
          checked={Boolean(profile?.consent)}
          onChange={handleConsentChange}
          disabled={consentSaving}
        />
        {consentSaving && <p className="helper-text" style={{ marginTop: '0.5rem', marginBottom: 0 }}>Saving...</p>}
        {consentMessage && (
          <div className="alert alert-success" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
            {consentMessage}
          </div>
        )}
      </section>

      {/* 2. Profile status */}
      <section className="card">
        <div className="status-bar">
          <div className="action-bar">
            <strong>Profile status:</strong>
            <span className={`badge ${isPublic ? 'badge-public' : 'badge-private'}`}>
              {isPublic ? 'Public' : 'Private'}
            </span>
          </div>
          {isPublic && profile?.slug && (
            <Link to={`/students/${profile.slug}`}>
              /students/{profile.slug}
            </Link>
          )}
        </div>
        {!profile?.consent && profile?.published && (
          <p className="helper-text" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            Your profile is hidden because directory consent is turned off.
          </p>
        )}
      </section>

      {/* 3, 4, 5. Edit form, privacy controls, and Save / Publish actions */}
      <form onSubmit={handleSave} className="stack">
        <section className="card">
          <h2>Profile Details</h2>
          <ProfileForm value={form} onChange={setForm} disabled={saving} />
        </section>

        <section className="card stack">
          <h2>Privacy Controls</h2>
          <ToggleSwitch
            label="Hide my school name"
            checked={form.hideSchool}
            onChange={(val) => setForm({ ...form, hideSchool: val })}
            disabled={saving}
          />
          <ToggleSwitch
            label="Hide my email"
            checked={form.hideEmail}
            onChange={(val) => setForm({ ...form, hideEmail: val })}
            disabled={saving}
          />
        </section>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        {success && (
          <div className="alert alert-success" role="status">
            {success}
          </div>
        )}

        <section className="card">
          <div className="action-bar">
            <button type="submit" className="btn btn-primary" disabled={saving || publishing}>
              {saving ? 'Saving...' : 'Save profile'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleTogglePublish}
              disabled={!profile?.consent || saving || publishing}
            >
              {publishing
                ? 'Updating...'
                : profile?.published
                  ? 'Unpublish profile'
                  : 'Publish profile'}
            </button>
          </div>
          {!profile?.consent && (
            <p className="helper-text" style={{ marginTop: '0.6rem', marginBottom: 0 }}>
              Publishing is disabled until you turn on directory consent above.
            </p>
          )}
        </section>
      </form>
    </div>
  );
}
