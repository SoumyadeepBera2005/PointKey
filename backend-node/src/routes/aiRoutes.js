const express = require('express');
const { optionalAuth } = require('../middlewares/authMiddleware');
const { chat } = require('../controllers/aiController');

const router = express.Router();
router.post('/chat', optionalAuth, chat);

module.exports = router;
