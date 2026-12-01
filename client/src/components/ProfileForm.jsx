import { useId, useState } from 'react';

export function emptyProfileForm(profile = {}) {
  return {
    name: profile.name || '',
    school: profile.school || '',
    grade: profile.grade || '',
    headline: profile.headline || '',
    bio: profile.bio || '',
    contactEmail: profile.contactEmail || '',
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    subjects: Array.isArray(profile.subjects) ? profile.subjects : [],
    projects: Array.isArray(profile.projects) ? profile.projects : [],
    links: Array.isArray(profile.links) ? profile.links : [],
    hideSchool: Boolean(profile.hideSchool),
    hideEmail: profile.hideEmail ?? true,
  };
}

function EmptyHint({ show }) {
  if (!show) return null;
  return <span className="empty-hint">Not found in your resume, add it?</span>;
}

function ChipEditor({ label, items, onChange, maxItems, maxLength, placeholder, disabled, showEmptyHint }) {
  const inputId = useId();
  const [draft, setDraft] = useState('');

  function addItem() {
    const clean = draft.trim().slice(0, maxLength);
    if (!clean || items.length >= maxItems) return;
    const exists = items.some((item) => item.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      onChange([...items, clean]);
    }
    setDraft('');
  }

  function removeItem(index) {
    onChange(items.filter((_, i) => i !== index));
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addItem();
    }
  }

  return (
    <div className={`field${showEmptyHint ? ' field-missing' : ''}`}>
      <label className="field-label" htmlFor={inputId}>
        {label} ({items.length}/{maxItems})
      </label>
      <div className="chip-input-row">
        <input
          id={inputId}
          type="text"
          className="input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled || items.length >= maxItems}
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={addItem}
          disabled={disabled || !draft.trim() || items.length >= maxItems}
        >
          Add
        </button>
      </div>
      <EmptyHint show={showEmptyHint} />
      {items.length > 0 && (
        <div className="chip-list">
          {items.map((item, idx) => (
            <span key={`${item}-${idx}`} className="chip">
              {item}
              <button
                type="button"
                className="chip-remove"
                aria-label={`Remove ${item}`}
                onClick={() => removeItem(idx)}
                disabled={disabled}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfileForm({ value, onChange, disabled = false, highlightEmpty = false }) {
  function setField(key, next) {
    onChange({ ...value, [key]: next });
  }

  function updateProject(index, field, val) {
    const next = value.projects.map((p, i) => (i === index ? { ...p, [field]: val } : p));
    setField('projects', next);
  }

  function addProject() {
    if (value.projects.length >= 12) return;
    setField('projects', [...value.projects, { title: '', description: '', url: '' }]);
  }

  function removeProject(index) {
    setField(
      'projects',
      value.projects.filter((_, i) => i !== index)
    );
  }

  function updateLink(index, field, val) {
    const next = value.links.map((l, i) => (i === index ? { ...l, [field]: val } : l));
    setField('links', next);
  }

  function addLink() {
    if (value.links.length >= 10) return;
    setField('links', [...value.links, { label: '', url: '' }]);
  }

  function removeLink(index) {
    setField(
      'links',
      value.links.filter((_, i) => i !== index)
    );
  }

  const isMissing = (val) => highlightEmpty && !String(val || '').trim();

  return (
    <div className="stack">
      <div className="grid-2">
        <div className={`field${isMissing(value.name) ? ' field-missing' : ''}`}>
          <label className="field-label" htmlFor="pf-name">
            Name
          </label>
          <input
            id="pf-name"
            className="input"
            type="text"
            maxLength={100}
            value={value.name}
            onChange={(e) => setField('name', e.target.value)}
            disabled={disabled}
          />
          <EmptyHint show={isMissing(value.name)} />
        </div>
        <div className={`field${isMissing(value.grade) ? ' field-missing' : ''}`}>
          <label className="field-label" htmlFor="pf-grade">
            Grade
          </label>
          <input
            id="pf-grade"
            className="input"
            type="text"
            maxLength={30}
            placeholder="e.g. Grade 11, Undergraduate"
            value={value.grade}
            onChange={(e) => setField('grade', e.target.value)}
            disabled={disabled}
          />
          <EmptyHint show={isMissing(value.grade)} />
        </div>
      </div>

      <div className="grid-2">
        <div className={`field${isMissing(value.school) ? ' field-missing' : ''}`}>
          <label className="field-label" htmlFor="pf-school">
            School
          </label>
          <input
            id="pf-school"
            className="input"
            type="text"
            maxLength={150}
            value={value.school}
            onChange={(e) => setField('school', e.target.value)}
            disabled={disabled}
          />
          <EmptyHint show={isMissing(value.school)} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="pf-email">
            Contact email
          </label>
          <input
            id="pf-email"
            className="input"
            type="email"
            value={value.contactEmail}
            onChange={(e) => setField('contactEmail', e.target.value)}
            disabled={disabled}
          />
        </div>
      </div>

      <div className={`field${isMissing(value.headline) ? ' field-missing' : ''}`}>
        <label className="field-label" htmlFor="pf-headline">
          Headline
        </label>
        <input
          id="pf-headline"
          className="input"
          type="text"
          maxLength={160}
          placeholder="Short summary of what you build or research"
          value={value.headline}
          onChange={(e) => setField('headline', e.target.value)}
          disabled={disabled}
        />
        <EmptyHint show={isMissing(value.headline)} />
      </div>

      <div className={`field${isMissing(value.bio) ? ' field-missing' : ''}`}>
        <label className="field-label" htmlFor="pf-bio">
          Bio ({value.bio.length}/1500)
        </label>
        <textarea
          id="pf-bio"
          className="textarea"
          maxLength={1500}
          value={value.bio}
          onChange={(e) => setField('bio', e.target.value)}
          disabled={disabled}
        />
        <EmptyHint show={isMissing(value.bio)} />
      </div>

      <ChipEditor
        label="Skills"
        items={value.skills}
        onChange={(next) => setField('skills', next)}
        maxItems={30}
        maxLength={40}
        placeholder="Add a skill and press Enter"
        disabled={disabled}
        showEmptyHint={highlightEmpty && value.skills.length === 0}
      />

      <ChipEditor
        label="Subjects"
        items={value.subjects}
        onChange={(next) => setField('subjects', next)}
        maxItems={15}
        maxLength={40}
        placeholder="Add a subject and press Enter"
        disabled={disabled}
        showEmptyHint={highlightEmpty && value.subjects.length === 0}
      />

      <div className="field">
        <span className="field-label">Projects ({value.projects.length}/12)</span>
        {value.projects.map((proj, idx) => (
          <div key={idx} className="row-card">
            <div className="row-card-header">
              <span>Project #{idx + 1}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => removeProject(idx)}
                disabled={disabled}
              >
                Remove
              </button>
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor={`proj-title-${idx}`}>Title</label>
                <input
                  id={`proj-title-${idx}`}
                  className="input"
                  type="text"
                  maxLength={120}
                  value={proj.title || ''}
                  onChange={(e) => updateProject(idx, 'title', e.target.value)}
                  disabled={disabled}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor={`proj-url-${idx}`}>URL (optional)</label>
                <input
                  id={`proj-url-${idx}`}
                  className="input"
                  type="url"
                  placeholder="https://..."
                  value={proj.url || ''}
                  onChange={(e) => updateProject(idx, 'url', e.target.value)}
                  disabled={disabled}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`proj-desc-${idx}`}>Description</label>
              <textarea
                id={`proj-desc-${idx}`}
                className="textarea"
                style={{ minHeight: '72px' }}
                maxLength={600}
                value={proj.description || ''}
                onChange={(e) => updateProject(idx, 'description', e.target.value)}
                disabled={disabled}
              />
            </div>
          </div>
        ))}
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={addProject}
            disabled={disabled || value.projects.length >= 12}
          >
            + Add project
          </button>
        </div>
        <EmptyHint show={highlightEmpty && value.projects.length === 0} />
      </div>

      <div className="field">
        <span className="field-label">Links ({value.links.length}/10)</span>
        {value.links.map((link, idx) => (
          <div key={idx} className="row-card">
            <div className="row-card-header">
              <span>Link #{idx + 1}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => removeLink(idx)}
                disabled={disabled}
              >
                Remove
              </button>
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor={`link-label-${idx}`}>Label</label>
                <input
                  id={`link-label-${idx}`}
                  className="input"
                  type="text"
                  maxLength={40}
                  placeholder="GitHub, Portfolio, etc."
                  value={link.label || ''}
                  onChange={(e) => updateLink(idx, 'label', e.target.value)}
                  disabled={disabled}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor={`link-url-${idx}`}>URL</label>
                <input
                  id={`link-url-${idx}`}
                  className="input"
                  type="url"
                  placeholder="https://..."
                  value={link.url || ''}
                  onChange={(e) => updateLink(idx, 'url', e.target.value)}
                  disabled={disabled}
                  required
                />
              </div>
            </div>
          </div>
        ))}
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={addLink}
            disabled={disabled || value.links.length >= 10}
          >
            + Add link
          </button>
        </div>
        <EmptyHint show={highlightEmpty && value.links.length === 0} />
      </div>
    </div>
  );
}
