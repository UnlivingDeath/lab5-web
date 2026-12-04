const express = require('express');
const { updateMe, uploadAvatar } = require('../controllers/user.controller');
const { protect } = require('../middleware/auth');
const { uploadAvatar: uploadAvatarMiddleware } = require('../middleware/upload');

const router = express.Router();

router.put('/me', protect, updateMe);
router.post('/me/avatar', protect, uploadAvatarMiddleware.single('avatar'), uploadAvatar);

module.exports = router;
