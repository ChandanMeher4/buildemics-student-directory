// A profile is public only when both consent and published are true.
export const PUBLIC_PROFILE_WHERE = {
  consent: true,
  published: true,
};

export function isPublicProfile(profile) {
  return Boolean(profile && profile.consent && profile.published);
}

export function toPublicProfile(profile) {
  if (!profile) return null;

  return {
    slug: profile.slug,
    name: profile.name,
    grade: profile.grade,
    headline: profile.headline,
    bio: profile.bio,
    skills: Array.isArray(profile.skills) ? profile.skills : [],
    subjects: Array.isArray(profile.subjects) ? profile.subjects : [],
    projects: Array.isArray(profile.projects) ? profile.projects : [],
    links: Array.isArray(profile.links) ? profile.links : [],
    researcher: Boolean(profile.researcher),
    updatedAt: profile.updatedAt,
    school: profile.hideSchool ? null : profile.school,
    contactEmail: !profile.hideEmail && profile.contactEmail ? profile.contactEmail : null,
  };
}
