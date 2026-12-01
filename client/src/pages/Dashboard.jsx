import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import ToggleSwitch from '../components/ToggleSwitch.jsx';
import ProfileForm, { emptyProfileForm } from '../components/ProfileForm.jsx';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

function hasProfileContent(form) {
  return Boolean(
    form.name.trim() ||
      form.school.trim() ||
      form.grade.trim() ||
      form.headline.trim() ||
      form.bio.trim() ||
      form.skills.length > 0 ||
      form.subjects.length > 0 ||
      form.projects.length > 0 ||
      form.links.length > 0
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(() => emptyProfileForm());
  const [loading, setLoading] = useState(true);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentMessage, setConsentMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // AI extraction state
  const [resumeFile, setResumeFile] = useState(null);
  const [projectsText, setProjectsText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiWarning, setAiWarning] = useState('');
  const [draftBackup, setDraftBackup] = useState(null);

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

  function handleFileChange(e) {
    setAiError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setResumeFile(null);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setAiError('Resume PDF must be 5 MB or smaller.');
      e.target.value = '';
      setResumeFile(null);
      return;
    }
    setResumeFile(file);
  }

  async function handleExtract(e) {
    e.preventDefault();
    setAiError('');
    setAiWarning('');

    if (!resumeFile && !projectsText.trim()) {
      setAiError('Please upload a PDF resume or paste your projects.');
      return;
    }

    if (hasProfileContent(form)) {
      const confirmed = window.confirm(
        'Your profile already has content. Replace the current form fields with an AI-generated draft? Nothing will be saved until you click Save.'
      );
      if (!confirmed) return;
    }

    setExtracting(true);
    try {
      const body = new FormData();
      if (resumeFile) body.append('resume', resumeFile);
      if (projectsText.trim()) body.append('projectsText', projectsText.trim());

      const data = await apiFetch('/api/profile/extract', {
        method: 'POST',
        body,
      });

      setDraftBackup((prev) => prev ?? form);
      setForm((prev) => ({
        ...emptyProfileForm(data.draft),
        contactEmail: prev.contactEmail,
        hideSchool: prev.hideSchool,
        hideEmail: prev.hideEmail,
      }));
      if (data.warning) {
        setAiWarning(data.warning);
      }
      setSuccess('');
      setError('');
    } catch (err) {
      setAiError(err.message);
    } finally {
      setExtracting(false);
    }
  }

  function handleDiscardDraft() {
    if (!draftBackup) return;
    setForm(draftBackup);
    setDraftBackup(null);
    setAiWarning('');
    setAiError('');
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
      setDraftBackup(null);
      setAiWarning('');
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
        {consentSaving && (
          <p className="helper-text" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            Saving...
          </p>
        )}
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
            <Link to={`/students/${profile.slug}`}>/students/{profile.slug}</Link>
          )}
        </div>
        {!profile?.consent && profile?.published && (
          <p className="helper-text" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            Your profile is hidden because directory consent is turned off.
          </p>
        )}
      </section>

      {/* AI resume extraction card */}
      <section className="card">
        <h2>Build my profile with AI</h2>
        <p className="helper-text">
          Upload your resume PDF or describe your projects to draft your profile. Nothing is saved or published automatically.
        </p>
        <form onSubmit={handleExtract}>
          <div className="field">
            <label className="field-label" htmlFor="ai-resume-pdf">
              Resume PDF (max 5 MB)
            </label>
            <div className="action-bar">
              <input
                ref={fileInputRef}
                id="ai-resume-pdf"
                className="input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                disabled={extracting}
              />
              {resumeFile && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setResumeFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  disabled={extracting}
                >
                  Clear file
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="ai-projects-text">
              Or paste/describe your projects (links welcome)
            </label>
            <textarea
              id="ai-projects-text"
              className="textarea"
              maxLength={6000}
              placeholder="Describe projects, research, tools, and include any http(s) links..."
              value={projectsText}
              onChange={(e) => setProjectsText(e.target.value)}
              disabled={extracting}
            />
          </div>

          {aiError && (
            <div className="alert alert-error" role="alert">
              {aiError}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={extracting || saving || (!resumeFile && !projectsText.trim())}
          >
            {extracting ? 'Reading your resume...' : 'Generate profile'}
          </button>
        </form>
      </section>

      {/* 3, 4, 5. Edit form, privacy controls, and Save / Publish actions */}
      <form onSubmit={handleSave} className="stack">
        <section className="card">
          <h2>Profile Details</h2>
          {draftBackup && (
            <div className="draft-banner" role="status">
              <span>
                AI drafted this from your upload. Review and edit everything, then click Save. AI can make mistakes.
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleDiscardDraft}>
                Discard draft
              </button>
            </div>
          )}
          {aiWarning && (
            <div className="alert alert-warning" role="alert">
              {aiWarning}
            </div>
          )}
          <ProfileForm
            value={form}
            onChange={setForm}
            disabled={saving || extracting}
            highlightEmpty={Boolean(draftBackup)}
          />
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
            <button type="submit" className="btn btn-primary" disabled={saving || publishing || extracting}>
              {saving ? 'Saving...' : 'Save profile'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleTogglePublish}
              disabled={!profile?.consent || saving || publishing || extracting}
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
