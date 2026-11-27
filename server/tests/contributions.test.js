import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../server.js';
import Member from '../models/Member.js';
import { generateToken } from '../utils/jwt.js';
import { contributionCreateSchema, contributionVerifySchema } from '../middleware/validator.js';
import { buildContributionHallReport, computeTier } from '../services/contributionService.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Contribution Hall Zod Validation', () => {
  it('accepts valid alumni contribution payload with defaults', () => {
    const parsed = contributionCreateSchema.parse({
      category: 'guest_talk',
      title: 'Distributed Systems Architecture Talk',
      description: 'Delivered a two-hour technical talk on scalable microservices for final year students.',
      impactMetric: '110 Students Attended'
    });
    expect(parsed.category).toBe('guest_talk');
    expect(parsed.year).toBe(new Date().getFullYear());
  });

  it('rejects unsupported category or short description', () => {
    expect(() =>
      contributionCreateSchema.parse({
        category: 'invalid_cat',
        title: 'Talk',
        description: 'Valid long description here'
      })
    ).toThrow();

    expect(() =>
      contributionCreateSchema.parse({
        category: 'mentorship',
        title: 'Mentoring',
        description: 'Too short'
      })
    ).toThrow();
  });

  it('validates verify action schema', () => {
    const parsed = contributionVerifySchema.parse({
      action: 'approve',
      points: 45,
      featured: true
    });
    expect(parsed.action).toBe('approve');
    expect(parsed.points).toBe(45);
    expect(() => contributionVerifySchema.parse({ action: 'unknown' })).toThrow();
  });
});

describe('Contribution Hall Scoring, Tiers & Privacy Engine', () => {
  const colleges = [{ id: 'col-1', name: 'GEC', code: 'GEC', location: 'Karnataka' }];
  const members = [
    {
      id: 'alum-1',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@secret.test',
      phone: '9999999999',
      role: 'alumni',
      status: 'active',
      collegeId: 'col-1',
      department: 'Computer Science',
      graduationYear: 2020,
      currentRole: 'SWE III',
      currentCompany: 'Google',
      isVerified: true,
      isMentor: true,
      privacy: { directoryVisibility: 'public' }
    },
    {
      id: 'alum-private',
      firstName: 'Hidden',
      lastName: 'Alum',
      email: 'hidden@secret.test',
      role: 'alumni',
      status: 'active',
      collegeId: 'col-1',
      department: 'Computer Science',
      graduationYear: 2018,
      privacy: { directoryVisibility: 'private' }
    },
    {
      id: 'stud-1',
      firstName: 'Rahul',
      lastName: 'Kumar',
      role: 'student',
      status: 'active',
      collegeId: 'col-1'
    }
  ];

  it('computes tiers accurately across thresholds', () => {
    expect(computeTier(0)).toBe('Member');
    expect(computeTier(15)).toBe('Community Contributor');
    expect(computeTier(60)).toBe('Career Catalyst');
    expect(computeTier(120)).toBe('Impact Mentor');
    expect(computeTier(250)).toBe('Hall Patron');
  });

  it('aggregates auto + approved contributions, excludes pending & private profiles, and strips PII', () => {
    const report = buildContributionHallReport({
      colleges,
      members,
      jobs: [
        { id: 'job-1', title: 'SDE I', company: 'Google', status: 'active', postedBy: 'alum-1', postedDate: '2026-06-01T00:00:00Z' },
        { id: 'job-2', title: 'Pending Role', company: 'X', status: 'pending', postedBy: 'alum-1', postedDate: '2026-06-01T00:00:00Z' },
        { id: 'job-priv', title: 'Secret Role', company: 'Y', status: 'active', postedBy: 'alum-private', postedDate: '2026-06-01T00:00:00Z' }
      ],
      blogs: [
        { id: 'blog-1', title: 'DSA Playbook', author: { name: 'Priya Sharma' }, authorId: 'alum-1', likes: 30, comments: 5, publishedDate: '2026-06-02T00:00:00Z' }
      ],
      events: [
        { id: 'evt-1', title: 'Cloud Workshop', organizer: 'Priya Sharma', organizerId: 'alum-1', date: '2026-06-05T00:00:00Z', currentAttendees: 40 }
      ],
      connectionRequests: [
        { id: 'req-1', from: 'stud-1', to: 'alum-1', status: 'accepted', date: '2026-06-04T00:00:00Z' }
      ],
      contributions: [
        {
          id: 'c-1',
          memberId: 'alum-1',
          collegeId: 'col-1',
          category: 'scholarship_grant',
          title: 'Lab Grant',
          description: 'Funded student compute.',
          year: 2026,
          status: 'approved',
          points: 40,
          featured: true,
          proofUrl: '/uploads/private-proof.pdf',
          applaudedBy: ['stud-1'],
          createdAt: '2026-06-06T00:00:00Z'
        },
        {
          id: 'c-pending',
          memberId: 'alum-1',
          collegeId: 'col-1',
          category: 'guest_talk',
          title: 'Unverified Talk',
          description: 'Pending verification.',
          year: 2026,
          status: 'pending',
          points: 25
        }
      ],
      filters: { year: '2026' },
      viewerUserId: 'stud-1'
    });

    // Expected points: Job(15) + Mentee(10) + Blog(12 + min(10, 6)=18) + Event(20) + Grant(40) = 103
    expect(report.summary.totalContributors).toBe(1);
    expect(report.summary.studentsMentored).toBe(1);
    expect(report.summary.jobsShared).toBe(1);
    expect(report.leaderboard).toHaveLength(1);
    expect(report.leaderboard[0].score).toBe(103);
    expect(report.leaderboard[0].tier).toBe('Impact Mentor');
    expect(report.leaderboard[0].member.email).toBeUndefined();
    expect(report.leaderboard[0].member.phone).toBeUndefined();

    // Pending contribution & private alumni entries must not leak
    expect(report.entries.some(e => e.id === 'c-pending')).toBe(false);
    expect(report.entries.some(e => e.memberId === 'alum-private')).toBe(false);

    const curated = report.entries.find(e => e.id === 'c-1');
    expect(curated).toBeDefined();
    expect(curated.applauseCount).toBe(1);
    expect(curated.hasApplauded).toBe(true);
    expect(curated.proofUrl).toBeUndefined();
  });
});

describe('Contribution Hall Route Security & RBAC', () => {
  it('blocks unauthenticated requests to protected endpoints with 401', async () => {
    const listRes = await request(app).get('/api/contributions/public');
    expect(listRes.status).toBe(401);

    const postRes = await request(app).post('/api/contributions').send({});
    expect(postRes.status).toBe(401);

    const pendingRes = await request(app).get('/api/contributions/pending');
    expect(pendingRes.status).toBe(401);

    const verifyRes = await request(app).patch('/api/contributions/contrib-1/verify').send({ action: 'approve' });
    expect(verifyRes.status).toBe(401);
  });

  it('blocks student role from submitting or verifying contributions with 403', async () => {
    const studentUser = {
      id: 'stud-1',
      email: 'student@demo.com',
      role: 'student',
      collegeId: 'col-1',
      firstName: 'Rahul',
      lastName: 'Kumar',
      status: 'active'
    };
    vi.spyOn(Member, 'findOne').mockResolvedValue(studentUser);
    const token = generateToken(studentUser);

    const postRes = await request(app)
      .post('/api/contributions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: 'guest_talk',
        title: 'Test Talk Title',
        description: 'Valid description longer than ten chars'
      });
    expect(postRes.status).toBe(403);

    const verifyRes = await request(app)
      .patch('/api/contributions/contrib-1/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    expect(verifyRes.status).toBe(403);
  });

  it('blocks alumni role from accessing admin pending queue or verify endpoints with 403', async () => {
    const alumniUser = {
      id: 'alum-1',
      email: 'alumni@demo.com',
      role: 'alumni',
      collegeId: 'col-1',
      firstName: 'Priya',
      lastName: 'Sharma',
      status: 'active'
    };
    vi.spyOn(Member, 'findOne').mockResolvedValue(alumniUser);
    const token = generateToken(alumniUser);

    const pendingRes = await request(app)
      .get('/api/contributions/pending')
      .set('Authorization', `Bearer ${token}`);
    expect(pendingRes.status).toBe(403);

    const verifyRes = await request(app)
      .patch('/api/contributions/contrib-1/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    expect(verifyRes.status).toBe(403);
  });
});
