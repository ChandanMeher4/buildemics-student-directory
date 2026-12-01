import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import ResearcherBadge, { getInitials } from '../components/ResearcherBadge.jsx';

function setMetaDescription(content) {
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  meta.content = content;
}

export default function StudentProfile() {
  const { slug } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setError('');

    apiFetch(`/api/students/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        document.title = `${data.name} — Buildemics Student Directory`;
        setMetaDescription(
          data.headline || data.bio?.slice(0, 160) || 'Student profile on Buildemics Student Directory.'
        );
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 404) {
          setNotFound(true);
          document.title = 'Student Not Found — Buildemics Student Directory';
          setMetaDescription('This student profile could not be found.');
        } else {
          setError(err?.message || 'Unable to load profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile.name} — Buildemics Student Directory`,
          text: profile.headline || undefined,
          url,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable in non-secure contexts
    }
  }

  if (loading) {
    return (
      <div className="card">
        <p>Loading profile...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error" role="alert">
          {error}
        </div>
        <Link to="/" className="btn btn-secondary">
          Back to directory
        </Link>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="card">
        <h1>Profile not found</h1>
        <p className="helper-text">
          This student profile does not exist or is not currently public.
        </p>
        <Link to="/" className="btn btn-primary">
          Back to directory
        </Link>
      </div>
    );
  }

  const metaParts = [profile.grade, profile.school].filter(Boolean);

  return (
    <div className="stack">
      <div>
        <Link to="/">&larr; Back to directory</Link>
      </div>

      <section className="card">
        <div className="profile-header">
          <div className="profile-header-main">
            <span className="avatar avatar-lg" aria-hidden="true">
              {getInitials(profile.name)}
            </span>
            <div className="stack" style={{ gap: '0.45rem' }}>
              {profile.researcher && <ResearcherBadge />}
              <h1 style={{ marginBottom: 0 }}>{profile.name}</h1>
              {metaParts.length > 0 && (
                <p className="helper-text" style={{ marginBottom: 0 }}>
                  {metaParts.join(' · ')}
                </p>
              )}
              {profile.headline && <p style={{ marginBottom: 0 }}>{profile.headline}</p>}
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleShare}>
            Share
          </button>
        </div>
      </section>

      {profile.bio && (
        <section className="card">
          <h2>About</h2>
          <p style={{ whiteSpace: 'pre-line', marginBottom: 0 }}>{profile.bio}</p>
        </section>
      )}

      {(profile.skills?.length > 0 || profile.subjects?.length > 0) && (
        <section className="card stack">
          {profile.skills?.length > 0 && (
            <div>
              <h2>Skills</h2>
              <div className="chip-list">
                {profile.skills.map((skill) => (
                  <Link
                    key={skill}
                    to={`/?skill=${encodeURIComponent(skill)}`}
                    className="chip-link"
                  >
                    {skill}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {profile.subjects?.length > 0 && (
            <div>
              <h2>Subjects</h2>
              <div className="chip-list">
                {profile.subjects.map((subject) => (
                  <Link
                    key={subject}
                    to={`/?subject=${encodeURIComponent(subject)}`}
                    className="chip-link"
                  >
                    {subject}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {profile.projects?.length > 0 && (
        <section className="card">
          <h2>Projects</h2>
          <div className="projects-grid">
            {profile.projects.map((proj, idx) => (
              <div key={`${proj.title}-${idx}`} className="project-card">
                <div>
                  <h3 style={{ fontSize: '1rem' }}>{proj.title}</h3>
                  {proj.description && (
                    <p className="helper-text" style={{ marginBottom: 0 }}>
                      {proj.description}
                    </p>
                  )}
                </div>
                {proj.url && (
                  <div>
                    <a
                      href={proj.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      View project
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(profile.links?.length > 0 || profile.contactEmail) && (
        <section className="card stack">
          {profile.links?.length > 0 && (
            <div>
              <h2>Links</h2>
              <div className="action-bar">
                {profile.links.map((link, idx) => (
                  <a
                    key={`${link.label}-${idx}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          )}

          {profile.contactEmail && (
            <div>
              <h2>Contact</h2>
              <a href={`mailto:${profile.contactEmail}`}>{profile.contactEmail}</a>
            </div>
          )}
        </section>
      )}

      {copied && (
        <div className="toast" role="status">
          Link copied
        </div>
      )}
    </div>
  );
}
