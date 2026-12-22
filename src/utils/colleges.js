import { colleges as fallbackColleges } from '../data/colleges';

export const PRIMARY_COLLEGE_ID = 'col-1';

/**
 * Sorts colleges deterministically with the primary institution ('col-1') first.
 */
export function sortColleges(list) {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    if (a?.id === PRIMARY_COLLEGE_ID && b?.id !== PRIMARY_COLLEGE_ID) return -1;
    if (b?.id === PRIMARY_COLLEGE_ID && a?.id !== PRIMARY_COLLEGE_ID) return 1;
    return String(a?.id || '').localeCompare(String(b?.id || ''), undefined, { numeric: true });
  });
}

/**
 * Returns the primary institution record, falling back to static defaults if unavailable.
 */
export function getPrimaryCollege(colleges = []) {
  const sorted = sortColleges(colleges);
  return (
    sorted.find(c => c.id === PRIMARY_COLLEGE_ID) ||
    sorted[0] ||
    fallbackColleges.find(c => c.id === PRIMARY_COLLEGE_ID) ||
    fallbackColleges[0]
  );
}

/**
 * Resolves a college by ID across live data and static defaults, defaulting to the primary institution.
 */
export function resolveCollegeById(colleges = [], collegeId) {
  if (collegeId) {
    const liveMatch = Array.isArray(colleges) ? colleges.find(c => c.id === collegeId) : null;
    if (liveMatch) return liveMatch;
    const staticMatch = fallbackColleges.find(c => c.id === collegeId);
    if (staticMatch) return staticMatch;
  }
  return getPrimaryCollege(colleges);
}
