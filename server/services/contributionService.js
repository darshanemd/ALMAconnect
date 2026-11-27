import Member from '../models/Member.js';
import College from '../models/College.js';
import Job from '../models/Job.js';
import Blog from '../models/Blog.js';
import Event from '../models/Event.js';
import ConnectionRequest from '../models/ConnectionRequest.js';
import Contribution from '../models/Contribution.js';

export const CONTRIBUTION_POINTS = {
  job_referral: 15,
  mentorship_connection: 10,
  knowledge_blog: 12,
  blog_like_step: 5,
  blog_like_cap: 10,
  event_host: 20,
  verified_default: 25,
  scholarship_grant: 40
};

export const CATEGORY_DEFAULT_POINTS = {
  mentorship: 25,
  job_referral: 20,
  guest_talk: 25,
  knowledge_blog: 20,
  scholarship_grant: 40,
  placement_support: 30,
  campus_initiative: 25
};

export const CATEGORY_META = {
  mentorship: { label: 'Mentorship', icon: 'GraduationCap' },
  job_referral: { label: 'Job Referrals', icon: 'Briefcase' },
  guest_talk: { label: 'Guest Talks & Events', icon: 'Mic' },
  knowledge_blog: { label: 'Knowledge Blogs', icon: 'BookOpen' },
  scholarship_grant: { label: 'Scholarships & Grants', icon: 'HeartHandshake' },
  placement_support: { label: 'Placement Support', icon: 'Award' },
  campus_initiative: { label: 'Campus Initiatives', icon: 'Sparkles' }
};

export function computeTier(score) {
  if (score >= 200) return 'Hall Patron';
  if (score >= 100) return 'Impact Mentor';
  if (score >= 50) return 'Career Catalyst';
  if (score >= 10) return 'Community Contributor';
  if (score > 0) return 'Rising Contributor';
  return 'Member';
}

function normalizeName(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function sanitizeMemberDto(member, collegeMap) {
  const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim() || 'Alumni Member';
  const initials = `${member.firstName?.[0] || ''}${member.lastName?.[0] || ''}`.toUpperCase() || 'AL';
  return {
    id: member.id,
    name: fullName,
    firstName: member.firstName || '',
    lastName: member.lastName || '',
    initials,
    avatar: member.avatar || member.avatarUrl || null,
    collegeId: member.collegeId || '',
    collegeName: collegeMap.get(member.collegeId)?.name || '',
    department: member.department || '',
    graduationYear: member.graduationYear || null,
    currentRole: member.currentRole || '',
    currentCompany: member.currentCompany || '',
    isMentor: Boolean(member.isMentor),
    isVerified: Boolean(member.isVerified)
  };
}

function getDocYear(dateValue) {
  if (!dateValue) return new Date().getFullYear();
  const parsed = new Date(dateValue);
  return Number.isNaN(parsed.getTime()) ? new Date().getFullYear() : parsed.getFullYear();
}

/**
 * Pure aggregation builder for the Alumni Contribution Hall.
 * Separating data loading from scoring/filtering enables deterministic unit testing.
 */
export function buildContributionHallReport({
  members = [],
  colleges = [],
  jobs = [],
  blogs = [],
  events = [],
  connectionRequests = [],
  contributions = [],
  filters = {},
  viewerUserId = null
}) {
  const {
    collegeId = '',
    year = '',
    category = '',
    department = '',
    search = '',
    includePrivate = false,
    limit = 0
  } = filters;

  const parsedYear = year && year !== 'all' ? Number(year) : null;
  const normalizedCategory = category && category !== 'all' ? String(category).trim() : '';
  const normalizedDept = department && department !== 'all' ? String(department).trim().toLowerCase() : '';
  const searchLower = search ? String(search).trim().toLowerCase() : '';

  const collegeMap = new Map(colleges.map(c => [c.id, c]));
  const studentIdSet = new Set(
    members.filter(m => m.role === 'student').map(m => m.id)
  );

  const eligibleAlumni = members.filter(m => {
    if (m.role !== 'alumni' || m.status !== 'active') return false;
    if (!includePrivate && m.privacy?.directoryVisibility === 'private') return false;
    if (collegeId && collegeId !== 'all' && m.collegeId !== collegeId) return false;
    if (normalizedDept && String(m.department || '').trim().toLowerCase() !== normalizedDept) return false;
    return true;
  });

  const memberById = new Map();
  const memberByName = new Map();
  const statsByMemberId = new Map();

  for (const alum of eligibleAlumni) {
    const dto = sanitizeMemberDto(alum, collegeMap);
    memberById.set(alum.id, dto);

    const fullNameKey = normalizeName(dto.name);
    if (fullNameKey && !memberByName.has(fullNameKey)) {
      memberByName.set(fullNameKey, dto);
    }

    statsByMemberId.set(alum.id, {
      member: dto,
      score: 0,
      breakdown: {
        jobs: 0,
        mentees: 0,
        blogs: 0,
        events: 0,
        verifiedItems: 0
      },
      categoriesActive: new Set()
    });
  }

  const entries = [];
  const availableYearsSet = new Set();

  // 1. Active Job Referrals
  for (const job of jobs) {
    if (job.status !== 'active' || !job.postedBy) continue;
    const stats = statsByMemberId.get(job.postedBy);
    if (!stats) continue;

    const itemYear = getDocYear(job.postedDate);
    availableYearsSet.add(itemYear);
    if (parsedYear && itemYear !== parsedYear) continue;

    stats.breakdown.jobs += 1;
    stats.score += CONTRIBUTION_POINTS.job_referral;
    stats.categoriesActive.add('job_referral');

    entries.push({
      id: `auto-job-${job.id}`,
      sourceId: job.id,
      isAuto: true,
      memberId: stats.member.id,
      member: stats.member,
      collegeId: stats.member.collegeId,
      category: 'job_referral',
      title: `${job.title} at ${job.company}`,
      description: job.description || `Opened a ${job.type || 'Full-time'} career opportunity in ${job.location || 'campus network'}.`,
      impactMetric: job.applicants > 0 ? `${job.applicants} Applicants` : (job.type || 'Career Opening'),
      year: itemYear,
      points: CONTRIBUTION_POINTS.job_referral,
      featured: false,
      applauseCount: 0,
      hasApplauded: false,
      createdAt: job.postedDate || new Date().toISOString()
    });
  }

  // 2. Accepted Student-Alumni Mentorship Connections
  const menteePairs = new Set();
  for (const req of connectionRequests) {
    if (req.status !== 'accepted') continue;
    const itemYear = getDocYear(req.date);
    if (parsedYear && itemYear !== parsedYear) continue;

    let alumId = null;
    let studentId = null;
    if (statsByMemberId.has(req.to) && studentIdSet.has(req.from)) {
      alumId = req.to;
      studentId = req.from;
    } else if (statsByMemberId.has(req.from) && studentIdSet.has(req.to)) {
      alumId = req.from;
      studentId = req.to;
    }

    if (!alumId || !studentId) continue;
    const pairKey = `${alumId}::${studentId}`;
    if (menteePairs.has(pairKey)) continue;
    menteePairs.add(pairKey);

    availableYearsSet.add(itemYear);
    const stats = statsByMemberId.get(alumId);
    stats.breakdown.mentees += 1;
    stats.score += CONTRIBUTION_POINTS.mentorship_connection;
    stats.categoriesActive.add('mentorship');
  }

  // Synthesize one mentorship summary highlight per active mentor
  for (const stats of statsByMemberId.values()) {
    if (stats.breakdown.mentees > 0) {
      const mentorYear = parsedYear || new Date().getFullYear();
      entries.push({
        id: `auto-mentor-${stats.member.id}-${mentorYear}`,
        sourceId: stats.member.id,
        isAuto: true,
        memberId: stats.member.id,
        member: stats.member,
        collegeId: stats.member.collegeId,
        category: 'mentorship',
        title: `1:1 Student Mentorship Guidance`,
        description: `Actively mentoring students in ${stats.member.department || 'career readiness'} and technical growth.`,
        impactMetric: `${stats.breakdown.mentees} Student${stats.breakdown.mentees > 1 ? 's' : ''} Mentored`,
        year: mentorYear,
        points: stats.breakdown.mentees * CONTRIBUTION_POINTS.mentorship_connection,
        featured: false,
        applauseCount: 0,
        hasApplauded: false,
        createdAt: new Date().toISOString()
      });
    }
  }

  // 3. Published Blogs & Knowledge Articles
  for (const blog of blogs) {
    let stats = blog.authorId ? statsByMemberId.get(blog.authorId) : null;
    if (!stats && blog.author?.name) {
      const matched = memberByName.get(normalizeName(blog.author.name));
      if (matched) stats = statsByMemberId.get(matched.id);
    }
    if (!stats) continue;

    const itemYear = getDocYear(blog.publishedDate);
    availableYearsSet.add(itemYear);
    if (parsedYear && itemYear !== parsedYear) continue;

    const likeBonus = Math.min(
      CONTRIBUTION_POINTS.blog_like_cap,
      Math.floor((blog.likes || 0) / CONTRIBUTION_POINTS.blog_like_step)
    );
    const pts = CONTRIBUTION_POINTS.knowledge_blog + likeBonus;

    stats.breakdown.blogs += 1;
    stats.score += pts;
    stats.categoriesActive.add('knowledge_blog');

    entries.push({
      id: `auto-blog-${blog.id}`,
      sourceId: blog.id,
      isAuto: true,
      memberId: stats.member.id,
      member: stats.member,
      collegeId: stats.member.collegeId,
      category: 'knowledge_blog',
      title: blog.title,
      description: blog.excerpt || 'Published an industry knowledge article for students and fellow alumni.',
      impactMetric: `${blog.likes || 0} Likes · ${blog.comments || 0} Comments`,
      year: itemYear,
      points: pts,
      featured: Boolean(blog.featured),
      applauseCount: 0,
      hasApplauded: false,
      createdAt: blog.publishedDate || new Date().toISOString()
    });
  }

  // 4. Alumni-Organized Events & Workshops
  for (const evt of events) {
    let stats = evt.organizerId ? statsByMemberId.get(evt.organizerId) : null;
    if (!stats && evt.organizer) {
      const matched = memberByName.get(normalizeName(evt.organizer));
      if (matched) stats = statsByMemberId.get(matched.id);
    }
    if (!stats) continue;

    const itemYear = getDocYear(evt.date);
    availableYearsSet.add(itemYear);
    if (parsedYear && itemYear !== parsedYear) continue;

    stats.breakdown.events += 1;
    stats.score += CONTRIBUTION_POINTS.event_host;
    stats.categoriesActive.add('guest_talk');

    entries.push({
      id: `auto-event-${evt.id}`,
      sourceId: evt.id,
      isAuto: true,
      memberId: stats.member.id,
      member: stats.member,
      collegeId: stats.member.collegeId,
      category: 'guest_talk',
      title: evt.title,
      description: evt.description || `Hosted ${evt.type || 'campus'} session at ${evt.location || 'Campus'}.`,
      impactMetric: `${evt.currentAttendees || evt.rsvps?.length || 0} Attendees`,
      year: itemYear,
      points: CONTRIBUTION_POINTS.event_host,
      featured: false,
      applauseCount: 0,
      hasApplauded: false,
      createdAt: evt.date || new Date().toISOString()
    });
  }

  // 5. Approved Institutional / Offline Contributions
  let verifiedTalksAndGrants = 0;
  for (const item of contributions) {
    if (item.status !== 'approved') continue;
    const stats = statsByMemberId.get(item.memberId);
    if (!stats) continue;

    const itemYear = Number(item.year) || getDocYear(item.createdAt);
    availableYearsSet.add(itemYear);
    if (parsedYear && itemYear !== parsedYear) continue;

    const pts = Number(item.points ?? CATEGORY_DEFAULT_POINTS[item.category] ?? CONTRIBUTION_POINTS.verified_default);
    stats.breakdown.verifiedItems += 1;
    stats.score += pts;
    stats.categoriesActive.add(item.category);

    if (['guest_talk', 'scholarship_grant', 'placement_support', 'campus_initiative'].includes(item.category)) {
      verifiedTalksAndGrants += 1;
    }

    const applaudedArr = Array.isArray(item.applaudedBy) ? item.applaudedBy : [];
    entries.push({
      id: item.id,
      sourceId: item.id,
      isAuto: false,
      memberId: stats.member.id,
      member: stats.member,
      collegeId: stats.member.collegeId,
      category: item.category,
      title: item.title,
      description: item.description,
      impactMetric: item.impactMetric || '',
      year: itemYear,
      points: pts,
      featured: Boolean(item.featured),
      source: item.source,
      applauseCount: applaudedArr.length,
      hasApplauded: viewerUserId ? applaudedArr.includes(viewerUserId) : false,
      createdAt: item.createdAt || new Date().toISOString()
    });
  }

  // Build sorted leaderboard
  let leaderboard = Array.from(statsByMemberId.values())
    .filter(s => s.score > 0)
    .map(s => ({
      member: s.member,
      score: s.score,
      tier: computeTier(s.score),
      breakdown: s.breakdown,
      categories: Array.from(s.categoriesActive)
    }))
    .sort((a, b) => b.score - a.score || a.member.name.localeCompare(b.member.name));

  // Apply category and search filters to entries & leaderboard
  let filteredEntries = entries;
  if (normalizedCategory) {
    filteredEntries = filteredEntries.filter(e => e.category === normalizedCategory);
    leaderboard = leaderboard.filter(row => row.categories.includes(normalizedCategory));
  }

  if (searchLower) {
    filteredEntries = filteredEntries.filter(e => {
      const hay = `${e.title} ${e.description} ${e.impactMetric} ${e.member.name} ${e.member.currentCompany} ${e.member.currentRole} ${e.member.department}`.toLowerCase();
      return hay.includes(searchLower);
    });
    leaderboard = leaderboard.filter(row => {
      const hay = `${row.member.name} ${row.member.currentCompany} ${row.member.currentRole} ${row.member.department}`.toLowerCase();
      return hay.includes(searchLower) || filteredEntries.some(e => e.memberId === row.member.id);
    });
  }

  // Rank leaderboard entries
  leaderboard = leaderboard.map((row, index) => ({
    ...row,
    rank: index + 1
  }));

  // Sort entries: featured first, then newest date, then highest points
  filteredEntries.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    const dateDiff = new Date(b.createdAt) - new Date(a.createdAt);
    if (dateDiff !== 0) return dateDiff;
    return b.points - a.points;
  });

  // Compute aggregate summary across eligible alumni before search/category narrowing
  const summary = {
    totalContributors: Array.from(statsByMemberId.values()).filter(s => s.score > 0).length,
    totalContributions: entries.length,
    studentsMentored: Array.from(statsByMemberId.values()).reduce((sum, s) => sum + s.breakdown.mentees, 0),
    jobsShared: Array.from(statsByMemberId.values()).reduce((sum, s) => sum + s.breakdown.jobs, 0),
    talksAndGrants: Array.from(statsByMemberId.values()).reduce((sum, s) => sum + s.breakdown.events, 0) + verifiedTalksAndGrants
  };

  const availableYears = Array.from(availableYearsSet).sort((a, b) => b - a);
  const departments = Array.from(new Set(eligibleAlumni.map(m => m.department).filter(Boolean))).sort();

  const limitNum = Number(limit) || 0;

  return {
    summary,
    leaderboard: limitNum > 0 ? leaderboard.slice(0, limitNum) : leaderboard,
    entries: limitNum > 0 ? filteredEntries.slice(0, limitNum) : filteredEntries,
    filtersMeta: {
      availableYears,
      departments
    }
  };
}

// ── In-Memory 60s TTL Cache ──────────────────────────────────────────────────
const CACHE_TTL_MS = 60 * 1000;
const reportCache = new Map();

export function invalidateContributionCache() {
  reportCache.clear();
}

export async function getContributionHallData(options = {}) {
  const {
    collegeId = '',
    year = '',
    category = '',
    department = '',
    search = '',
    includePrivate = false,
    viewerUserId = null,
    limit = 0
  } = options;

  // Cache only non-personalized or viewer-keyed queries for 60s
  const cacheKey = JSON.stringify({
    collegeId,
    year,
    category,
    department,
    search,
    includePrivate,
    viewerUserId: viewerUserId || 'anon',
    limit
  });

  const cached = reportCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const [members, colleges, jobs, blogs, events, connectionRequests, contributions] = await Promise.all([
    Member.find({ role: { $in: ['alumni', 'student'] } })
      .select('id firstName lastName role status collegeId department graduationYear currentCompany currentRole avatar isMentor isVerified privacy')
      .lean(),
    College.find({}).select('id name code location').lean(),
    Job.find({ status: 'active' }).select('id title company location type postedBy postedDate applicants status collegeId description').lean(),
    Blog.find({}).select('id title excerpt author authorId collegeId publishedDate likes comments featured').lean(),
    Event.find({}).select('id title description date location type organizer organizerId collegeId currentAttendees rsvps').lean(),
    ConnectionRequest.find({ status: 'accepted' }).select('id from to status date').lean(),
    Contribution.find({ status: 'approved' }).lean()
  ]);

  const data = buildContributionHallReport({
    members,
    colleges,
    jobs,
    blogs,
    events,
    connectionRequests,
    contributions,
    filters: { collegeId, year, category, department, search, includePrivate, limit },
    viewerUserId
  });

  reportCache.set(cacheKey, { ts: Date.now(), data });
  return data;
}
