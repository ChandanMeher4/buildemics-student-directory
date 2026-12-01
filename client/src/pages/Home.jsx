import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import ProfileCard from '../components/ProfileCard.jsx';
import ToggleSwitch from '../components/ToggleSwitch.jsx';

const PAGE_SIZE = 12;
const EXAMPLE_QUERIES = [
  'climate research',
  'students who built robots',
  'AI for healthcare',
];

function setMetaDescription(content) {
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  meta.content = content;
}

export default function Home() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') || '';
  const mode = searchParams.get('mode') === 'keyword' ? 'keyword' : 'semantic';
  const skill = searchParams.get('skill') || '';
  const subject = searchParams.get('subject') || '';
  const grade = searchParams.get('grade') || '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [qInput, setQInput] = useState(urlQ);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [usedFallback, setUsedFallback] = useState(false);
  const [facets, setFacets] = useState({ skills: [], subjects: [], grades: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Buildemics Student Directory';
    setMetaDescription('Discover what Buildemics students have researched and built.');
  }, []);

  useEffect(() => {
    setQInput(urlQ);
  }, [urlQ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = qInput.trim();
      if (trimmed === urlQ) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('q', trimmed);
      } else {
        next.delete('q');
      }
      next.delete('page');
      setSearchParams(next, { replace: true });
    }, 400);
    return () => clearTimeout(timer);
  }, [qInput, urlQ, searchParams, setSearchParams]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/students/facets')
      .then((data) => {
        if (active) setFacets(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (urlQ) params.set('q', urlQ);
    params.set('mode', mode);
    if (skill) params.set('skill', skill);
    if (subject) params.set('subject', subject);
    if (grade) params.set('grade', grade);
    params.set('page', String(page));
    params.set('pageSize', String(PAGE_SIZE));

    apiFetch(`/api/students?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        setTotal(data.total || 0);
        setUsedFallback(Boolean(data.fallback));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [urlQ, mode, skill, subject, grade, page]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete('page');
    setSearchParams(next);
  }

  function handleSmartSearchToggle(checked) {
    const next = new URLSearchParams(searchParams);
    if (checked) {
      next.delete('mode');
    } else {
      next.set('mode', 'keyword');
    }
    next.delete('page');
    setSearchParams(next);
  }

  function applyExampleQuery(example) {
    setQInput(example);
    const next = new URLSearchParams(searchParams);
    next.set('q', example);
    next.delete('page');
    setSearchParams(next);
  }

  function clearFilters() {
    setQInput('');
    const next = new URLSearchParams();
    if (mode === 'keyword') {
      next.set('mode', 'keyword');
    }
    setSearchParams(next);
  }

  function goToPage(nextPage) {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(nextPage));
    }
    setSearchParams(next);
  }

  const hasFilters = Boolean(urlQ || skill || subject || grade);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const ensureOption = (list, current) => {
    if (!current || list.some((f) => f.value.toLowerCase() === current.toLowerCase())) {
      return list;
    }
    return [{ value: current, count: 0 }, ...list];
  };

  return (
    <div>
      <section className="hero">
        <h1>Buildemics Student Directory</h1>
        <p className="helper-text" style={{ fontSize: '1rem', marginBottom: '1rem' }}>
          Discover what Buildemics students have researched and built.
        </p>
        <Link to={user ? '/dashboard' : '/signup'} className="btn btn-primary">
          Create your profile
        </Link>
      </section>

      <section className="how-it-works" aria-label="How it works">
        <div className="how-step">
          <span className="how-step-num" aria-hidden="true">1</span>
          <div>
            <strong>Sign in and consent</strong>
            <p className="helper-text">Opt in before anything appears in the directory.</p>
          </div>
        </div>
        <div className="how-step">
          <span className="how-step-num" aria-hidden="true">2</span>
          <div>
            <strong>Upload resume</strong>
            <p className="helper-text">Add a PDF resume or paste your project notes.</p>
          </div>
        </div>
        <div className="how-step">
          <span className="how-step-num" aria-hidden="true">3</span>
          <div>
            <strong>AI builds your card</strong>
            <p className="helper-text">Review, edit details, and publish when ready.</p>
          </div>
        </div>
      </section>

      <section aria-label="Search and filter students">
        <div className="search-controls">
          <div className="search-top-row">
            <input
              type="search"
              className="input"
              maxLength={200}
              aria-label="Search students"
              placeholder="Search names, projects, skills, or describe what you're looking for..."
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
            />
            <div
              className="smart-toggle-wrap"
              title="Smart search understands meaning, not just keywords."
            >
              <ToggleSwitch
                label="Smart search"
                checked={mode === 'semantic'}
                onChange={handleSmartSearchToggle}
              />
            </div>
          </div>

          <div className="example-queries">
            <span className="helper-text">Smart search understands meaning, not just keywords. Try:</span>
            {EXAMPLE_QUERIES.map((ex) => (
              <button
                key={ex}
                type="button"
                className="example-chip"
                onClick={() => applyExampleQuery(ex)}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        <div className="filters-bar" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <select
            className="input"
            aria-label="Filter by skill"
            value={skill}
            onChange={(e) => updateFilter('skill', e.target.value)}
          >
            <option value="">All skills</option>
            {ensureOption(facets.skills, skill).map((f) => (
              <option key={f.value} value={f.value}>
                {f.count ? `${f.value} (${f.count})` : f.value}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Filter by subject"
            value={subject}
            onChange={(e) => updateFilter('subject', e.target.value)}
          >
            <option value="">All subjects</option>
            {ensureOption(facets.subjects, subject).map((f) => (
              <option key={f.value} value={f.value}>
                {f.count ? `${f.value} (${f.count})` : f.value}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Filter by grade"
            value={grade}
            onChange={(e) => updateFilter('grade', e.target.value)}
          >
            <option value="">All grades</option>
            {ensureOption(facets.grades, grade).map((f) => (
              <option key={f.value} value={f.value}>
                {f.count ? `${f.value} (${f.count})` : f.value}
              </option>
            ))}
          </select>
        </div>

        <div className="filters-meta">
          <div className="action-bar">
            <span className="helper-text">
              {loading ? 'Loading directory...' : `${total} ${total === 1 ? 'student' : 'students'}`}
            </span>
            {!loading && usedFallback && urlQ && (
              <span className="helper-text">Showing keyword results.</span>
            )}
          </div>
          {hasFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="directory-grid" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-card">
              <div className="profile-card-top" style={{ marginBottom: '0.85rem' }}>
                <div className="skeleton-circle" />
                <div style={{ flex: 1 }}>
                  <div className="skeleton-line" style={{ width: '65%' }} />
                  <div className="skeleton-line" style={{ width: '45%', marginBottom: 0 }} />
                </div>
              </div>
              <div className="skeleton-line" style={{ width: '95%' }} />
              <div className="skeleton-line" style={{ width: '75%', marginBottom: 0 }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
          <p style={{ marginBottom: '0.75rem' }}>No students match.</p>
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="directory-grid">
            {items.map((profile) => (
              <ProfileCard key={profile.slug} profile={profile} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </button>
              <span className="helper-text">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
