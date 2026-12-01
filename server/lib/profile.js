// A profile is public only when both consent and published are true.
export const PUBLIC_PROFILE_WHERE = {
  consent: true,
  published: true,
};

export function isPublicProfile(profile) {
  return Boolean(profile && profile.consent && profile.published);
}
