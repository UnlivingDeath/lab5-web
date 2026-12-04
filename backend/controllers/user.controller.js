const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const { UPLOAD_DIR } = require('../middleware/upload');

exports.updateMe = async (req, res, next) => {
  try {
    const { fullName, age, gender } = req.body || {};
    const updates = {};

    if (fullName !== undefined) {
      if (!String(fullName).trim()) {
        return res.status(400).json({ success: false, message: 'Full name cannot be empty.' });
      }
      updates.fullName = String(fullName).trim();
    }
    if (age !== undefined && age !== '') {
      const parsedAge = Number(age);
      if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 150) {
        return res.status(400).json({ success: false, message: 'Age must be between 1 and 150.' });
      }
      updates.age = parsedAge;
    }
    if (gender !== undefined) {
      if (!['male', 'female', 'other'].includes(gender)) {
        return res.status(400).json({ success: false, message: 'Invalid gender value.' });
      }
      updates.gender = gender;
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: user
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return next(error);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please choose an image file!' });
    }

    const existingUser = await User.findById(req.user.id);
    if (!existingUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const oldAvatarUrl = existingUser.avatarUrl;
    const avatarUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    existingUser.avatarUrl = avatarUrl;
    await existingUser.save();

    // Remove previous local avatar file if present
    if (oldAvatarUrl && oldAvatarUrl.includes('/uploads/')) {
      const oldFilename = path.basename(oldAvatarUrl);
      const oldPath = path.join(UPLOAD_DIR, oldFilename);
      fs.unlink(oldPath, () => {});
    }

    return res.status(200).json({
      success: true,
      message: 'Avatar updated successfully.',
      data: existingUser
    });
  } catch (error) {
    return next(error);
  }
};
