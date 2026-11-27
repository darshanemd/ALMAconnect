import express from 'express';
import Contribution from '../models/Contribution.js';
import Member from '../models/Member.js';
import College from '../models/College.js';
import Notification from '../models/Notification.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { validateContributionPayload, validateContributionVerify } from '../middleware/validator.js';
import {
  CATEGORY_DEFAULT_POINTS,
  getContributionHallData,
  invalidateContributionCache
} from '../services/contributionService.js';

const router = express.Router();

// GET /api/contributions/public — Authenticated portal Contribution Hall feed + leaderboard
router.get('/public', authenticateToken, async (req, res) => {
  try {
    const { collegeId, year, category, department, search, limit } = req.query;
    const [hallData, colleges] = await Promise.all([
      getContributionHallData({
        collegeId: collegeId || '',
        year: year || '',
        category: category || '',
        department: department || '',
        search: search || '',
        includePrivate: false,
        viewerUserId: req.user?.id || null,
        limit: limit ? Number(limit) : 0
      }),
      College.find({}).select('id name code location').sort({ name: 1 }).lean()
    ]);

    res.json({
      ...hallData,
      filtersMeta: {
        ...hallData.filtersMeta,
        colleges
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load Contribution Hall: ' + err.message });
  }
});

// GET /api/contributions/mine — Logged-in alumnus impact summary & submissions
router.get('/mine', authenticateToken, requireRole(['alumni']), async (req, res) => {
  try {
    const [submissions, hallData] = await Promise.all([
      Contribution.find({ memberId: req.user.id }).sort({ createdAt: -1 }).lean(),
      getContributionHallData({
        collegeId: req.user.collegeId || '',
        includePrivate: true,
        viewerUserId: req.user.id
      })
    ]);

    const myRankRow = hallData.leaderboard.find(row => row.member.id === req.user.id) || null;

    res.json({
      submissions,
      myStats: myRankRow || {
        rank: null,
        score: 0,
        tier: 'Member',
        breakdown: { jobs: 0, mentees: 0, blogs: 0, events: 0, verifiedItems: 0 },
        categories: []
      },
      totalCollegeContributors: hallData.summary.totalContributors
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load your contributions: ' + err.message });
  }
});

// GET /api/contributions/pending — College Admin verification queue
router.get('/pending', authenticateToken, requireRole(['college_admin']), async (req, res) => {
  try {
    const pending = await Contribution.find({
      collegeId: req.user.collegeId,
      status: 'pending'
    }).sort({ createdAt: -1 }).lean();

    const memberIds = Array.from(new Set(pending.map(p => p.memberId)));
    const members = await Member.find({ id: { $in: memberIds } })
      .select('id firstName lastName email department graduationYear currentRole currentCompany avatar')
      .lean();
    const memberMap = new Map(members.map(m => [m.id, m]));

    const enriched = pending.map(item => {
      const m = memberMap.get(item.memberId);
      return {
        ...item,
        member: m ? {
          id: m.id,
          name: `${m.firstName} ${m.lastName}`.trim(),
          department: m.department,
          graduationYear: m.graduationYear,
          currentRole: m.currentRole,
          currentCompany: m.currentCompany,
          avatar: m.avatar || null
        } : null
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load pending contributions: ' + err.message });
  }
});

// POST /api/contributions — Submit (Alumni) or Record (College Admin)
router.post('/', authenticateToken, requireRole(['alumni', 'college_admin']), validateContributionPayload, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'college_admin';
    const {
      category,
      title,
      description,
      impactMetric,
      year,
      proofUrl,
      proofName,
      memberId: requestedMemberId,
      points: requestedPoints,
      featured
    } = req.body;

    let targetMemberId = req.user.id;
    let targetCollegeId = req.user.collegeId;
    let targetMemberName = req.user.name || 'Alumni Member';

    if (isAdmin) {
      if (!requestedMemberId) {
        return res.status(400).json({ message: 'Please select an alumni member to record this contribution for.' });
      }
      const targetMember = await Member.findOne({
        id: requestedMemberId,
        role: 'alumni',
        status: 'active',
        collegeId: req.user.collegeId
      }).select('id firstName lastName collegeId').lean();

      if (!targetMember) {
        return res.status(404).json({ message: 'Active alumnus not found in your college.' });
      }
      targetMemberId = targetMember.id;
      targetCollegeId = targetMember.collegeId;
      targetMemberName = `${targetMember.firstName} ${targetMember.lastName}`.trim();
    }

    const defaultPts = CATEGORY_DEFAULT_POINTS[category] || 25;
    const newContribution = new Contribution({
      id: `contrib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      memberId: targetMemberId,
      collegeId: targetCollegeId,
      category,
      title,
      description,
      impactMetric: impactMetric || '',
      year: year || new Date().getFullYear(),
      proofUrl: proofUrl || '',
      proofName: proofName || '',
      source: isAdmin ? 'admin_recorded' : 'alumni_submitted',
      status: isAdmin ? 'approved' : 'pending',
      points: isAdmin && requestedPoints ? requestedPoints : defaultPts,
      featured: isAdmin ? Boolean(featured) : false,
      verifiedBy: isAdmin ? req.user.id : null,
      verifiedAt: isAdmin ? new Date() : null
    });

    const saved = await newContribution.save();
    invalidateContributionCache();

    // Notifications & Real-Time Stream
    try {
      if (isAdmin) {
        await Notification.create({
          id: `notif-contrib-rec-${Date.now()}`,
          title: '🏆 Contribution Recognized',
          content: `Your contribution "${saved.title}" has been added to the Alumni Contribution Hall (+${saved.points} pts).`,
          message: `Your contribution "${saved.title}" has been added to the Alumni Contribution Hall (+${saved.points} pts).`,
          userId: targetMemberId,
          role: 'alumni',
          collegeId: targetCollegeId,
          link: '/hall',
          type: 'contribution',
          date: new Date(),
          read: false
        });

        const io = req.app.get('io');
        if (io) {
          io.emit('contribution_approved', {
            id: saved.id,
            title: saved.title,
            memberName: targetMemberName,
            category: saved.category
          });
        }
      } else {
        await Notification.create({
          id: `notif-contrib-req-${saved.id}`,
          title: '🏅 Contribution Verification Request',
          content: `${targetMemberName} submitted "${saved.title}" for the Contribution Hall.`,
          message: `${targetMemberName} submitted "${saved.title}" for the Contribution Hall.`,
          role: 'college_admin',
          collegeId: targetCollegeId,
          link: '/hall',
          type: 'contribution',
          date: new Date(),
          read: false
        });
      }
    } catch (notifErr) {
      console.error('Failed to dispatch contribution notification:', notifErr);
    }

    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PATCH /api/contributions/:id/verify — Approve or reject pending submission (Admin only)
router.patch('/:id/verify', authenticateToken, requireRole(['college_admin']), validateContributionVerify, async (req, res) => {
  try {
    const contribution = await Contribution.findOne({ id: req.params.id });
    if (!contribution) {
      return res.status(404).json({ message: 'Contribution entry not found.' });
    }
    if (contribution.collegeId !== req.user.collegeId) {
      return res.status(403).json({ message: 'Forbidden. You can only verify contributions for your own college.' });
    }

    const { action, points, featured, rejectionReason } = req.body;
    const approved = action === 'approve';

    contribution.status = approved ? 'approved' : 'rejected';
    contribution.verifiedBy = req.user.id;
    contribution.verifiedAt = new Date();
    if (approved) {
      if (typeof points === 'number') contribution.points = points;
      if (typeof featured === 'boolean') contribution.featured = featured;
      contribution.rejectionReason = '';
    } else {
      contribution.featured = false;
      contribution.rejectionReason = rejectionReason || 'Could not verify supporting details.';
    }

    const saved = await contribution.save();
    invalidateContributionCache();

    // Mark admin pending notification read
    await Notification.updateMany(
      { id: `notif-contrib-req-${saved.id}` },
      { $set: { read: true } }
    ).catch(() => {});

    // Notify contributor
    try {
      await Notification.create({
        id: `notif-contrib-ver-${Date.now()}`,
        title: approved ? '✅ Contribution Verified' : '❌ Contribution Update',
        content: approved
          ? `Your contribution "${saved.title}" was approved for the Contribution Hall (+${saved.points} pts)!`
          : `Your contribution "${saved.title}" was not approved: ${saved.rejectionReason}`,
        message: approved
          ? `Your contribution "${saved.title}" was approved for the Contribution Hall (+${saved.points} pts)!`
          : `Your contribution "${saved.title}" was not approved: ${saved.rejectionReason}`,
        userId: saved.memberId,
        role: 'alumni',
        collegeId: saved.collegeId,
        link: '/hall',
        type: 'contribution',
        date: new Date(),
        read: false
      });
    } catch (notifErr) {
      console.error('Failed to notify contributor:', notifErr);
    }

    if (approved) {
      const io = req.app.get('io');
      if (io) {
        const member = await Member.findOne({ id: saved.memberId }).select('firstName lastName').lean();
        io.emit('contribution_approved', {
          id: saved.id,
          title: saved.title,
          memberName: member ? `${member.firstName} ${member.lastName}`.trim() : 'Alumni Contributor',
          category: saved.category
        });
      }
    }

    res.json(saved);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/contributions/:id/feature — Toggle featured pin (Admin only)
router.patch('/:id/feature', authenticateToken, requireRole(['college_admin']), async (req, res) => {
  try {
    const contribution = await Contribution.findOne({ id: req.params.id });
    if (!contribution) {
      return res.status(404).json({ message: 'Contribution entry not found.' });
    }
    if (contribution.collegeId !== req.user.collegeId) {
      return res.status(403).json({ message: 'Forbidden. Cross-college access is restricted.' });
    }
    if (contribution.status !== 'approved') {
      return res.status(400).json({ message: 'Only approved contributions can be featured.' });
    }

    contribution.featured = !contribution.featured;
    const saved = await contribution.save();
    invalidateContributionCache();

    res.json(saved);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/contributions/:id/applaud — Toggle applause reaction (Authenticated)
router.post('/:id/applaud', authenticateToken, async (req, res) => {
  try {
    // Attempt atomic removal first if already applauded
    let updated = await Contribution.findOneAndUpdate(
      { id: req.params.id, status: 'approved', applaudedBy: req.user.id },
      { $pull: { applaudedBy: req.user.id } },
      { new: true }
    );

    let applauded = false;
    if (!updated) {
      updated = await Contribution.findOneAndUpdate(
        { id: req.params.id, status: 'approved' },
        { $addToSet: { applaudedBy: req.user.id } },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ message: 'Approved contribution not found.' });
      }
      applauded = true;
    }

    invalidateContributionCache();
    res.json({
      id: updated.id,
      applauded,
      applauseCount: Array.isArray(updated.applaudedBy) ? updated.applaudedBy.length : 0
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/contributions/:id — Delete pending self-submission or admin removal
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const contribution = await Contribution.findOne({ id: req.params.id });
    if (!contribution) {
      return res.status(404).json({ message: 'Contribution entry not found.' });
    }

    const isAdminOwner = req.user.role === 'college_admin' && contribution.collegeId === req.user.collegeId;
    const isSelfPending = contribution.memberId === req.user.id && contribution.status === 'pending';

    if (!isAdminOwner && !isSelfPending) {
      return res.status(403).json({ message: 'Forbidden. You cannot delete this contribution.' });
    }

    await Contribution.deleteOne({ id: req.params.id });
    invalidateContributionCache();
    res.json({ message: 'Contribution deleted successfully.', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
