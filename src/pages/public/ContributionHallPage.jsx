import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router';
import {
  Award, Trophy, Users, Briefcase, GraduationCap, BookOpen, Mic,
  HeartHandshake, Sparkles, Search, Plus, CheckCircle2, XCircle,
  Pin, Trash2, ThumbsUp, Upload, ExternalLink, Clock, X, ShieldCheck, UserPlus
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { apiRequest, uploadFile, getFileUrl } from '../../utils/api';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonGrid } from '../../components/ui/Skeleton';
import './ContributionHallPage.css';

const CATEGORY_CONFIG = {
  all: { label: 'All Pillars', icon: Sparkles },
  mentorship: { label: 'Mentorship', icon: GraduationCap },
  job_referral: { label: 'Job Referrals', icon: Briefcase },
  guest_talk: { label: 'Guest Talks & Events', icon: Mic },
  knowledge_blog: { label: 'Knowledge Blogs', icon: BookOpen },
  scholarship_grant: { label: 'Scholarships & Grants', icon: HeartHandshake },
  placement_support: { label: 'Placement Support', icon: Award },
  campus_initiative: { label: 'Campus Initiatives', icon: Trophy }
};

const SUBMITTABLE_CATEGORIES = Object.entries(CATEGORY_CONFIG)
  .filter(([key]) => key !== 'all')
  .map(([key, val]) => ({ value: key, label: val.label }));

export default function ContributionHallPage() {
  const { user, isAuthenticated } = useAuth();
  const {
    getAlumni,
    getConnectionRequests,
    sendConnectionRequest,
    refreshNotifications
  } = useData();
  const navigate = useNavigate();

  const isAdmin = user?.role === 'college_admin';
  const isAlumni = user?.role === 'alumni';
  const userCollegeId = user?.collegeId || '';

  // Filters
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // View tab: 'wall' | 'leaderboard' | 'pending'
  const [activeTab, setActiveTab] = useState('wall');

  // Data state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hallData, setHallData] = useState({
    summary: {
      totalContributors: 0,
      totalContributions: 0,
      studentsMentored: 0,
      jobsShared: 0,
      talksAndGrants: 0
    },
    leaderboard: [],
    entries: [],
    filtersMeta: { availableYears: [], departments: [] }
  });
  const [myData, setMyData] = useState(null);
  const [pendingItems, setPendingItems] = useState([]);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Submit / Record modal state
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [formError, setFormError] = useState('');
  const [formState, setFormState] = useState({
    memberId: '',
    category: 'guest_talk',
    title: '',
    description: '',
    impactMetric: '',
    year: new Date().getFullYear(),
    proofUrl: '',
    proofName: '',
    points: '',
    featured: false
  });

  // Admin review controls per pending ID
  const [reviewOptions, setReviewOptions] = useState({});
  const [rejectDrafts, setRejectDrafts] = useState({});

  const loadHall = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (userCollegeId) params.set('collegeId', userCollegeId);
      if (selectedCategory && selectedCategory !== 'all') params.set('category', selectedCategory);
      if (selectedYear && selectedYear !== 'all') params.set('year', selectedYear);
      if (selectedDepartment && selectedDepartment !== 'all') params.set('department', selectedDepartment);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await apiRequest(`/contributions/public?${params.toString()}`);
      setHallData(res);
    } catch (err) {
      setError(err.message || 'Unable to load the Contribution Hall.');
    } finally {
      setLoading(false);
    }
  }, [userCollegeId, selectedCategory, selectedYear, selectedDepartment, searchQuery]);

  const loadRoleExtras = useCallback(async () => {
    if (!isAuthenticated) return;
    if (isAlumni) {
      try {
        const res = await apiRequest('/contributions/mine');
        setMyData(res);
      } catch (err) {
        console.warn('Could not load personal contribution impact:', err);
      }
    }
    if (isAdmin) {
      try {
        const res = await apiRequest('/contributions/pending');
        setPendingItems(Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn('Could not load pending contributions:', err);
      }
    }
  }, [isAuthenticated, isAlumni, isAdmin]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHall();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadHall]);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated) return undefined;
    if (isAlumni) {
      apiRequest('/contributions/mine')
        .then(res => { if (active) setMyData(res); })
        .catch(err => console.warn('Could not load personal contribution impact:', err));
    }
    if (isAdmin) {
      apiRequest('/contributions/pending')
        .then(res => { if (active) setPendingItems(Array.isArray(res) ? res : []); })
        .catch(err => console.warn('Could not load pending contributions:', err));
    }
    return () => { active = false; };
  }, [isAuthenticated, isAlumni, isAdmin]);

  // Alumni list for admin "Record Contribution" modal
  const verifiedCollegeAlumni = isAdmin && user?.collegeId
    ? getAlumni({ collegeId: user.collegeId, role: 'alumni', status: 'active' })
    : [];

  const userRequests = isAuthenticated && user?.id
    ? (getConnectionRequests(user.id) || [])
    : [];

  const getConnectionState = (alumId) => {
    if (!user?.id) return 'guest';
    if (alumId === user.id) return 'self';
    const req = userRequests.find(
      r => (r.from === user.id && r.to === alumId) || (r.to === user.id && r.from === alumId)
    );
    if (!req) return 'none';
    return req.status;
  };

  const handleConnect = async (alumId) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      await sendConnectionRequest(user.id, alumId);
      setFeedbackBanner('Connection request sent!');
      setTimeout(() => setFeedbackBanner(''), 3000);
    } catch (err) {
      console.error('Failed to send connection request:', err);
    }
  };

  const handleApplaud = async (entry) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (entry.isAuto) return;
    try {
      const res = await apiRequest(`/contributions/${entry.id}/applaud`, 'POST');
      setHallData(prev => ({
        ...prev,
        entries: prev.entries.map(item =>
          item.id === entry.id
            ? { ...item, applauseCount: res.applauseCount, hasApplauded: res.applauded }
            : item
        )
      }));
    } catch (err) {
      console.error('Failed to applaud contribution:', err);
    }
  };

  const handleProofUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setFormError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await uploadFile(fd);
      setFormState(prev => ({
        ...prev,
        proofUrl: uploaded.url,
        proofName: uploaded.fileName || file.name
      }));
    } catch (err) {
      setFormError(err.message || 'Proof upload failed.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitContribution = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = {
        category: formState.category,
        title: formState.title,
        description: formState.description,
        impactMetric: formState.impactMetric,
        year: Number(formState.year) || new Date().getFullYear(),
        proofUrl: formState.proofUrl,
        proofName: formState.proofName
      };
      if (isAdmin) {
        if (!formState.memberId) {
          setFormError('Please select an alumnus.');
          setSubmitting(false);
          return;
        }
        payload.memberId = formState.memberId;
        if (formState.points) payload.points = Number(formState.points);
        payload.featured = Boolean(formState.featured);
      }

      await apiRequest('/contributions', 'POST', payload);
      setShowSubmitModal(false);
      setFormState({
        memberId: '',
        category: 'guest_talk',
        title: '',
        description: '',
        impactMetric: '',
        year: new Date().getFullYear(),
        proofUrl: '',
        proofName: '',
        points: '',
        featured: false
      });
      setFeedbackBanner(
        isAdmin
          ? 'Contribution recorded and published to the Hall!'
          : 'Contribution submitted! It will appear in the Hall once verified by your college admin.'
      );
      setTimeout(() => setFeedbackBanner(''), 4500);
      await Promise.all([loadHall(), loadRoleExtras(), refreshNotifications?.()]);
    } catch (err) {
      setFormError(err.message || 'Failed to save contribution.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id, action) => {
    const opts = reviewOptions[id] || {};
    try {
      await apiRequest(`/contributions/${id}/verify`, 'PATCH', {
        action,
        points: opts.points ? Number(opts.points) : undefined,
        featured: Boolean(opts.featured),
        rejectionReason: action === 'reject' ? (rejectDrafts[id] || '') : ''
      });
      setFeedbackBanner(action === 'approve' ? 'Contribution verified and published!' : 'Submission declined.');
      setTimeout(() => setFeedbackBanner(''), 3500);
      await Promise.all([loadHall(), loadRoleExtras(), refreshNotifications?.()]);
    } catch (err) {
      setError(err.message || 'Verification action failed.');
    }
  };

  const handleToggleFeature = async (entryId) => {
    try {
      await apiRequest(`/contributions/${entryId}/feature`, 'PATCH');
      await loadHall();
    } catch (err) {
      console.error('Failed to toggle featured state:', err);
    }
  };

  const handleDeleteContribution = async (entryId) => {
    try {
      await apiRequest(`/contributions/${entryId}`, 'DELETE');
      setFeedbackBanner('Contribution removed.');
      setTimeout(() => setFeedbackBanner(''), 3000);
      await Promise.all([loadHall(), loadRoleExtras()]);
    } catch (err) {
      setError(err.message || 'Could not delete contribution.');
    }
  };

  const topThree = hallData.leaderboard.slice(0, 3);
  const availableYears = hallData.filtersMeta?.availableYears || [];
  const departments = hallData.filtersMeta?.departments || [];

  return (
    <div className={`hall-page animate-fade-in ${isAuthenticated ? 'max-w-7xl mx-auto' : 'is-public'}`}>
      {/* Hero Banner */}
      <section className="hall-hero">
        <div className="hall-hero-content">
          <span className="hall-eyebrow">
            <Award size={14} /> Alumni Impact &amp; Recognition
          </span>
          <h1>Alumni Contribution Hall</h1>
          <p>
            Celebrating graduates who give back through 1:1 student mentorship, job referrals,
            guest lectures, scholarships, and career-shaping knowledge across our campus network.
          </p>
        </div>

        <div className="hall-hero-actions">
          {isAlumni && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowSubmitModal(true)}
            >
              <Plus size={16} /> Submit Contribution
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowSubmitModal(true)}
            >
              <Plus size={16} /> Record Contribution
            </button>
          )}
          {!isAuthenticated && (
            <>
              <Link to="/register" className="btn btn-primary">
                Join Alumni Network
              </Link>
              <Link to="/login" className="btn btn-secondary">
                Sign In to Connect
              </Link>
            </>
          )}
        </div>
      </section>

      {feedbackBanner && (
        <div className="badge badge-success" style={{ padding: '10px 16px', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-sm)' }}>
          <CheckCircle2 size={16} /> {feedbackBanner}
        </div>
      )}

      {error && (
        <div className="badge badge-danger" style={{ padding: '10px 16px', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-sm)' }}>
          <XCircle size={16} /> {error}
        </div>
      )}

      {/* KPI Strip */}
      <section className="hall-kpi-grid">
        <div className="hall-kpi-card">
          <div className="hall-kpi-icon" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>
            <Users size={22} />
          </div>
          <div>
            <div className="hall-kpi-value">{hallData.summary.totalContributors}</div>
            <div className="hall-kpi-label">Active Contributors</div>
          </div>
        </div>

        <div className="hall-kpi-card">
          <div className="hall-kpi-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>
            <Trophy size={22} />
          </div>
          <div>
            <div className="hall-kpi-value">{hallData.summary.totalContributions}</div>
            <div className="hall-kpi-label">Verified Contributions</div>
          </div>
        </div>

        <div className="hall-kpi-card">
          <div className="hall-kpi-icon" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>
            <GraduationCap size={22} />
          </div>
          <div>
            <div className="hall-kpi-value">{hallData.summary.studentsMentored}</div>
            <div className="hall-kpi-label">Students Mentored</div>
          </div>
        </div>

        <div className="hall-kpi-card">
          <div className="hall-kpi-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <Briefcase size={22} />
          </div>
          <div>
            <div className="hall-kpi-value">
              {(hallData.summary.jobsShared || 0) + (hallData.summary.talksAndGrants || 0)}
            </div>
            <div className="hall-kpi-label">Jobs, Talks &amp; Grants</div>
          </div>
        </div>
      </section>

      {/* Personal Impact Strip for Logged-in Alumni */}
      {isAlumni && myData && (
        <section className="hall-my-impact">
          <div className="hall-my-impact-top">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold">Your Contribution Impact</h3>
                <span className="hall-tier-badge">
                  <Award size={12} /> {myData.myStats?.tier || 'Member'}
                </span>
                {myData.myStats?.rank && (
                  <span className="badge badge-accent">
                    Rank #{myData.myStats.rank} of {myData.totalCollegeContributors}
                  </span>
                )}
              </div>
              <p className="text-xs text-secondary mt-1">
                Total Score: <strong>{myData.myStats?.score || 0} pts</strong> across platform mentorships, referrals, articles, and verified contributions.
              </p>
            </div>

            <div className="hall-score-pills">
              <span className="hall-mini-pill">{myData.myStats?.breakdown?.mentees || 0} Mentees</span>
              <span className="hall-mini-pill">{myData.myStats?.breakdown?.jobs || 0} Jobs</span>
              <span className="hall-mini-pill">{myData.myStats?.breakdown?.blogs || 0} Blogs</span>
              <span className="hall-mini-pill">{myData.myStats?.breakdown?.events || 0} Events</span>
              <span className="hall-mini-pill">{myData.myStats?.breakdown?.verifiedItems || 0} Verified Grants/Talks</span>
            </div>
          </div>

          {Array.isArray(myData.submissions) && myData.submissions.length > 0 && (
            <div className="hall-submissions-list">
              <div className="text-xs font-bold text-secondary uppercase tracking-wider">
                Your Submitted Contributions ({myData.submissions.length})
              </div>
              {myData.submissions.map(sub => (
                <div key={sub.id} className="hall-submission-row">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-primary">{sub.title}</span>
                      <span className={`badge ${
                        sub.status === 'approved'
                          ? 'badge-success'
                          : sub.status === 'rejected'
                            ? 'badge-danger'
                            : 'badge-warning'
                      }`}>
                        {sub.status}
                      </span>
                    </div>
                    {sub.status === 'rejected' && sub.rejectionReason && (
                      <p className="text-xs text-danger mt-1">Reason: {sub.rejectionReason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-secondary font-semibold">+{sub.points} pts</span>
                    {sub.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-danger"
                        onClick={() => handleDeleteContribution(sub.id)}
                        title="Withdraw pending submission"
                      >
                        <Trash2 size={13} /> Withdraw
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Top 3 Contributors Podium */}
      {topThree.length > 0 && (
        <section>
          <div className="hall-section-title">
            <h2>
              <Trophy size={20} className="text-accent" /> Top Alumni Contributors
            </h2>
            <span className="text-xs text-secondary">Ranked by verified impact across mentorship, hiring &amp; campus initiatives</span>
          </div>

          <div className="hall-podium-grid">
            {topThree.map(row => {
              const connState = getConnectionState(row.member.id);
              return (
                <div key={row.member.id} className={`hall-podium-card rank-${row.rank}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`hall-rank-badge rank-${row.rank}`}>
                      #{row.rank} Contributor
                    </span>
                    <span className="hall-tier-badge">{row.tier}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Avatar
                      src={row.member.avatar}
                      name={row.member.name}
                      size="lg"
                      role="alumni"
                      isVerified={row.member.isVerified}
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-base text-primary truncate">{row.member.name}</h3>
                      <p className="text-xs text-secondary truncate">
                        {row.member.currentRole || 'Alumni'}{row.member.currentCompany ? ` at ${row.member.currentCompany}` : ''}
                      </p>
                      <p className="text-xs text-tertiary mt-0.5 truncate">
                        {row.member.department}{row.member.graduationYear ? ` · '${String(row.member.graduationYear).slice(-2)}` : ''}
                        {row.member.collegeName ? ` · ${row.member.collegeName}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="hall-podium-breakdown">
                    {row.breakdown.mentees > 0 && <span className="hall-mini-pill">{row.breakdown.mentees} Mentees</span>}
                    {row.breakdown.jobs > 0 && <span className="hall-mini-pill">{row.breakdown.jobs} Jobs</span>}
                    {row.breakdown.blogs > 0 && <span className="hall-mini-pill">{row.breakdown.blogs} Blogs</span>}
                    {row.breakdown.events > 0 && <span className="hall-mini-pill">{row.breakdown.events} Events</span>}
                    {row.breakdown.verifiedItems > 0 && (
                      <span className="hall-mini-pill">{row.breakdown.verifiedItems} Talks/Grants</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border-light">
                    <span className="text-sm font-extrabold text-accent">{row.score} Impact Pts</span>
                    {connState === 'guest' ? (
                      <Link to="/login" className="btn btn-secondary btn-xs">
                        Connect
                      </Link>
                    ) : connState === 'self' ? (
                      <span className="text-xs font-semibold text-secondary">You</span>
                    ) : connState === 'none' ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => handleConnect(row.member.id)}
                      >
                        <UserPlus size={12} /> Connect
                      </button>
                    ) : (
                      <span className="badge badge-success text-xs capitalize">{connState}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="hall-filter-panel">
        <div className="hall-filter-controls">
          <div className="input-with-icon">
            <Search size={16} className="input-icon" />
            <input
              type="text"
              className="input"
              placeholder="Search alumni, company, topic, or contribution..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            aria-label="Filter by department"
          >
            <option value="all">All Departments</option>
            {departments.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          <select
            className="select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter by year"
          >
            <option value="all">All Years</option>
            {availableYears.map(yr => (
              <option key={yr} value={String(yr)}>{yr}</option>
            ))}
          </select>
        </div>

        <div className="hall-category-pills">
          {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
            const Icon = cfg.icon;
            return (
              <button
                key={key}
                type="button"
                className={`hall-pill-btn ${selectedCategory === key ? 'active' : ''}`}
                onClick={() => setSelectedCategory(key)}
              >
                <Icon size={13} /> {cfg.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* View Switcher Tabs */}
      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'wall' ? 'active' : ''}`}
          onClick={() => setActiveTab('wall')}
        >
          Contribution Wall ({hallData.entries.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          Impact Leaderboard ({hallData.leaderboard.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            Pending Reviews ({pendingItems.length})
          </button>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <SkeletonGrid count={6} />
      ) : activeTab === 'wall' ? (
        hallData.entries.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No Contributions Match Your Filters"
            description="Try clearing a filter or submit a new contribution to recognize alumni impact."
          />
        ) : (
          <div className="hall-wall-grid">
            {hallData.entries.map(entry => {
              const catMeta = CATEGORY_CONFIG[entry.category] || CATEGORY_CONFIG.campus_initiative;
              const CatIcon = catMeta.icon;
              return (
                <article
                  key={entry.id}
                  className={`hall-entry-card ${entry.featured ? 'featured' : ''}`}
                >
                  <div>
                    <div className="hall-entry-top">
                      <span className="badge badge-accent">
                        <CatIcon size={12} /> {catMeta.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {entry.featured && (
                          <span className="badge badge-warning">
                            <Sparkles size={11} /> Featured
                          </span>
                        )}
                        <span className="badge badge-secondary">{entry.year}</span>
                        <span className="text-xs font-bold text-accent">+{entry.points} pts</span>
                      </div>
                    </div>

                    <h3 className="hall-entry-title">{entry.title}</h3>
                    <p className="hall-entry-desc">{entry.description}</p>

                    {entry.impactMetric && (
                      <div className="hall-metric-chip">
                        <CheckCircle2 size={13} /> {entry.impactMetric}
                      </div>
                    )}
                  </div>

                  <div className="hall-entry-footer">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        src={entry.member?.avatar}
                        name={entry.member?.name}
                        size="sm"
                        role="alumni"
                        isVerified={entry.member?.isVerified}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-primary truncate">
                          {entry.member?.name}
                        </div>
                        <div className="text-[11px] text-secondary truncate">
                          {entry.member?.currentCompany || entry.member?.department}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!entry.isAuto && (
                        <button
                          type="button"
                          className={`hall-applaud-btn ${entry.hasApplauded ? 'applauded' : ''}`}
                          onClick={() => handleApplaud(entry)}
                          title={isAuthenticated ? 'Applaud this contribution' : 'Sign in to applaud'}
                        >
                          <ThumbsUp size={12} /> {entry.applauseCount || 0}
                        </button>
                      )}
                      {isAdmin && !entry.isAuto && entry.collegeId === user?.collegeId && (
                        <>
                          <button
                            type="button"
                            className={`btn btn-ghost btn-xs ${entry.featured ? 'text-accent' : ''}`}
                            onClick={() => handleToggleFeature(entry.id)}
                            title={entry.featured ? 'Unpin from top' : 'Feature in Hall'}
                          >
                            <Pin size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs text-danger"
                            onClick={() => handleDeleteContribution(entry.id)}
                            title="Delete entry"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : activeTab === 'leaderboard' ? (
        hallData.leaderboard.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No Ranked Contributors Yet"
            description="Verified alumni contributions will appear here once active."
          />
        ) : (
          <div className="hall-table-wrap">
            <table className="hall-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Alumnus</th>
                  <th>Recognition Tier</th>
                  <th>Mentees</th>
                  <th>Jobs</th>
                  <th>Blogs</th>
                  <th>Events / Grants</th>
                  <th>Impact Score</th>
                </tr>
              </thead>
              <tbody>
                {hallData.leaderboard.map(row => (
                  <tr key={row.member.id}>
                    <td className="font-extrabold">#{row.rank}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={row.member.avatar}
                          name={row.member.name}
                          size="sm"
                          role="alumni"
                          isVerified={row.member.isVerified}
                        />
                        <div>
                          <div className="font-bold text-primary">{row.member.name}</div>
                          <div className="text-xs text-secondary">
                            {row.member.currentRole || 'Alumni'}
                            {row.member.currentCompany ? ` · ${row.member.currentCompany}` : ''}
                            {row.member.graduationYear ? ` · Batch ${row.member.graduationYear}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="hall-tier-badge">{row.tier}</span>
                    </td>
                    <td>{row.breakdown.mentees}</td>
                    <td>{row.breakdown.jobs}</td>
                    <td>{row.breakdown.blogs}</td>
                    <td>{row.breakdown.events + row.breakdown.verifiedItems}</td>
                    <td className="font-extrabold text-accent">{row.score} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* Admin Pending Review Queue */
        pendingItems.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="All Caught Up"
            description="No pending alumni contribution submissions require verification right now."
          />
        ) : (
          <div className="hall-pending-list">
            {pendingItems.map(item => {
              const opts = reviewOptions[item.id] || { points: item.points || 25, featured: false };
              return (
                <div key={item.id} className="hall-pending-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={item.member?.avatar}
                        name={item.member?.name || 'Alumni'}
                        size="md"
                        role="alumni"
                        isVerified
                      />
                      <div>
                        <h3 className="font-bold text-base text-primary">{item.title}</h3>
                        <p className="text-xs text-secondary">
                          Submitted by <strong>{item.member?.name || item.memberId}</strong>
                          {item.member?.currentCompany ? ` (${item.member.currentCompany})` : ''} · Year {item.year}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="badge badge-accent">
                        {CATEGORY_CONFIG[item.category]?.label || item.category}
                      </span>
                      <span className="badge badge-warning">
                        <Clock size={11} /> Pending Review
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-secondary">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-3">
                    {item.impactMetric && (
                      <span className="hall-metric-chip" style={{ marginTop: 0 }}>
                        {item.impactMetric}
                      </span>
                    )}
                    {item.proofUrl && (
                      <a
                        href={getFileUrl(item.proofUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-xs"
                      >
                        <ExternalLink size={12} /> View Proof ({item.proofName || 'Attachment'})
                      </a>
                    )}
                  </div>

                  <div className="hall-pending-actions">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="text-xs font-semibold flex items-center gap-1.5">
                        Points:
                        <input
                          type="number"
                          min="5"
                          max="500"
                          className="input"
                          style={{ width: 84, padding: '4px 8px' }}
                          value={opts.points}
                          onChange={(e) => setReviewOptions(prev => ({
                            ...prev,
                            [item.id]: { ...opts, points: e.target.value }
                          }))}
                        />
                      </label>
                      <label className="text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(opts.featured)}
                          onChange={(e) => setReviewOptions(prev => ({
                            ...prev,
                            [item.id]: { ...opts, featured: e.target.checked }
                          }))}
                        />
                        Feature in Hall
                      </label>
                      <input
                        type="text"
                        className="input"
                        style={{ width: 220, padding: '4px 10px' }}
                        placeholder="Optional rejection reason..."
                        value={rejectDrafts[item.id] || ''}
                        onChange={(e) => setRejectDrafts(prev => ({
                          ...prev,
                          [item.id]: e.target.value
                        }))}
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleVerify(item.id, 'reject')}
                      >
                        <XCircle size={14} /> Reject
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleVerify(item.id, 'approve')}
                      >
                        <CheckCircle2 size={14} /> Approve &amp; Publish
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Submit / Record Contribution Modal */}
      {showSubmitModal && createPortal(
        <div className="modal-backdrop" onClick={() => setShowSubmitModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{isAdmin ? 'Record Alumni Contribution' : 'Submit Contribution to Hall'}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowSubmitModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitContribution}>
              <div className="modal-body flex flex-col gap-4">
                {formError && (
                  <div className="badge badge-danger" style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)' }}>
                    {formError}
                  </div>
                )}

                {isAdmin && (
                  <div className="input-group">
                    <label>Select Verified Alumnus *</label>
                    <select
                      className="select"
                      required
                      value={formState.memberId}
                      onChange={(e) => setFormState(prev => ({ ...prev, memberId: e.target.value }))}
                    >
                      <option value="">Choose alumnus...</option>
                      {verifiedCollegeAlumni.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.firstName} {a.lastName} ({a.department} &apos;{String(a.graduationYear).slice(-2)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="input-group">
                    <label>Contribution Pillar *</label>
                    <select
                      className="select"
                      value={formState.category}
                      onChange={(e) => setFormState(prev => ({ ...prev, category: e.target.value }))}
                    >
                      {SUBMITTABLE_CATEGORIES.map(c => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group">
                    <label>Year *</label>
                    <input
                      type="number"
                      className="input"
                      min="1980"
                      max="2100"
                      required
                      value={formState.year}
                      onChange={(e) => setFormState(prev => ({ ...prev, year: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label>Contribution Title *</label>
                  <input
                    type="text"
                    className="input"
                    required
                    placeholder="e.g., Campus System Design Workshop or Student Lab Grant"
                    value={formState.title}
                    onChange={(e) => setFormState(prev => ({ ...prev, title: e.target.value }))}
                  />
                </div>

                <div className="input-group">
                  <label>Measurable Impact (Optional)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g., 85 Students Mentored, ₹1.5L Grant, 4 Referrals Hired"
                    value={formState.impactMetric}
                    onChange={(e) => setFormState(prev => ({ ...prev, impactMetric: e.target.value }))}
                  />
                </div>

                <div className="input-group">
                  <label>Description *</label>
                  <textarea
                    className="textarea"
                    required
                    minLength={10}
                    placeholder="Describe the contribution, audience, and outcome for students or the institution..."
                    value={formState.description}
                    onChange={(e) => setFormState(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>

                <div className="input-group">
                  <label>Supporting Proof (Optional PDF / Image)</label>
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="btn btn-secondary btn-sm cursor-pointer">
                      <Upload size={14} /> {uploadingProof ? 'Uploading...' : 'Upload Attachment'}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        style={{ display: 'none' }}
                        onChange={handleProofUpload}
                        disabled={uploadingProof}
                      />
                    </label>
                    {formState.proofName && (
                      <span className="text-xs text-success font-semibold">
                        Attached: {formState.proofName}
                      </span>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div className="input-group">
                      <label>Custom Points (Optional)</label>
                      <input
                        type="number"
                        className="input"
                        min="5"
                        max="500"
                        placeholder="Default by category"
                        value={formState.points}
                        onChange={(e) => setFormState(prev => ({ ...prev, points: e.target.value }))}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer mt-4">
                      <input
                        type="checkbox"
                        checked={formState.featured}
                        onChange={(e) => setFormState(prev => ({ ...prev, featured: e.target.checked }))}
                      />
                      Pin as Featured in Hall
                    </label>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowSubmitModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting || uploadingProof}
                >
                  {submitting ? 'Saving...' : (isAdmin ? 'Publish Contribution' : 'Submit for Review')}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
