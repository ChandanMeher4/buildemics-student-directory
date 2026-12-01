import { Link } from 'react-router-dom';
import ResearcherBadge, { getInitials } from './ResearcherBadge.jsx';

export default function ProfileCard({ profile }) {
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const visibleSkills = skills.slice(0, 4);
  const extraCount = skills.length - visibleSkills.length;
  const metaParts = [profile.grade, profile.school].filter(Boolean);

  return (
    <Link
      to={`/students/${profile.slug}`}
      className={`profile-card${profile.researcher ? ' is-researcher' : ''}`}
    >
      {profile.researcher && <ResearcherBadge />}
      <div className="profile-card-top">
        <span className="avatar" aria-hidden="true">
          {getInitials(profile.name)}
        </span>
        <div>
          <h2 className="profile-name">{profile.name}</h2>
          {metaParts.length > 0 && <p className="profile-meta">{metaParts.join(' · ')}</p>}
        </div>
      </div>

      {profile.headline && <p className="headline-clamp">{profile.headline}</p>}

      {visibleSkills.length > 0 && (
        <div className="chip-list" style={{ marginTop: 'auto' }}>
          {visibleSkills.map((skill) => (
            <span key={skill} className="chip">
              {skill}
            </span>
          ))}
          {extraCount > 0 && <span className="chip chip-muted">+{extraCount}</span>}
        </div>
      )}
    </Link>
  );
}
