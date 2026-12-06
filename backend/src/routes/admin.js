const express = require('express');
const axios = require('axios');
const multer = require('multer');

const router = express.Router();

const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/roles');
const { adminRateLimit } = require('../middleware/adminRateLimit');
const {
  createAiRequestConfig,
  normalizeAiServiceBaseUrl
} = require('../services/aiChatService');

// Authenticate first so the limiter keys on the user (req.user.uid). Running
// it before requireAuth keyed every admin on the same proxy address, so one
// busy tab could lock everyone out, and anonymous requests used up the quota.
router.use(requireAuth, adminRateLimit);

// Teachers have full admin access — every route that was admin-only now accepts
// both roles. The single requireRole call below is a router-level guard;
// individual route guards below still list roles explicitly for clarity.
const getAiServiceBase = () => normalizeAiServiceBaseUrl();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024
  }
});

router.get('/users', requireAuth, requireRole('admin', 'teacher'), adminController.getAllUsers);

router.get('/chat/stats', requireAuth, requireRole('admin', 'teacher'), adminController.getChatStats);

router.post('/users', requireAuth, requireRole('admin', 'teacher'), adminController.createUser);

router.put('/users/:id', requireAuth, requireRole('admin', 'teacher'), adminController.updateUser);

router.delete('/users/:id', requireAuth, requireRole('admin', 'teacher'), adminController.deleteUser);

router.get('/ai/analytics', requireAuth, requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const response = await axios.get(
      `${getAiServiceBase()}/api/ai/analytics`,
      createAiRequestConfig()
    );

    return res.status(200).json(response.data);
  } catch (error) {
    const status = error?.response?.status || 502;

    return res.status(status).json({
      success: false,
      error: 'Failed to fetch AI analytics',
      code: 'AI_ANALYTICS_ERROR'
    });
  }
});

router.post(
  '/ai/circuits/reset',
  requireAuth,
  requireRole('admin', 'teacher'),
  async (req, res) => {
    try {
      const response = await axios.post(
        `${getAiServiceBase()}/api/ai/admin/circuits/reset`,
        {},
        createAiRequestConfig({
          headers: { 'Content-Type': 'application/json' }
        })
      );

      return res.status(200).json(response.data);
    } catch (error) {
      const status = error?.response?.status || 502;

      return res.status(status).json({
        success: false,
        error: 'Failed to reset AI circuits',
        code: 'AI_CIRCUIT_RESET_ERROR'
      });
    }
  }
);

router.get('/ai/logs', requireAuth, requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { provider, status, limit = 100 } = req.query;

    const params = new URLSearchParams();

    if (provider) {
      params.set('provider', provider);
    }

    if (status) {
      params.set('status', status);
    }

    params.set('limit', String(limit));

    const response = await axios.get(
      `${getAiServiceBase()}/api/ai/logs?${params.toString()}`,
      createAiRequestConfig()
    );

    return res.status(200).json(response.data);
  } catch (error) {
    const status = error?.response?.status || 502;

    return res.status(status).json({
      success: false,
      error: 'Failed to fetch AI logs',
      code: 'AI_LOGS_ERROR'
    });
  }
});

router.post(
  '/audio-recordings',
  requireAuth,
  requireRole('admin', 'teacher'),
  upload.fields([
    { name: 'audioFile', maxCount: 1 },
    { name: 'jsonFile', maxCount: 1 }
  ]),
  adminController.createAudioRecording
);

router.get(
  '/audio-recordings',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getAudioRecordings
);

router.get(
  '/audio-recordings/:id',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getAudioRecordingById
);

router.put(
  '/audio-recordings/:id',
  requireAuth,
  requireRole('admin', 'teacher'),
  upload.fields([
    { name: 'audioFile', maxCount: 1 },
    { name: 'jsonFile', maxCount: 1 }
  ]),
  adminController.updateAudioRecording
);

router.delete(
  '/audio-recordings/:id',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.deleteAudioRecording
);

router.get(
  '/conversations',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getAllConversations
);

router.get(
  '/conversations/:id',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getConversationById
);

router.put(
  '/conversations/:id/:action',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.reviewConversation
);

router.get(
  '/words/pending',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getPendingWords
);

router.post(
  '/words',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.createWord
);

router.put(
  '/words/:id/approve',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.approveWord
);

router.put(
  '/words/:id/reject',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.rejectWord
);

router.get(
  '/analytics/full',
  requireAuth,
  requireRole('admin', 'teacher'),
  adminController.getFullAnalytics
);

module.exports = router;