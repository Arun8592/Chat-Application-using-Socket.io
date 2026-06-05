const express = require('express');
const Room = require('../models/Room');
const Message = require('../models/Message');
const User = require('../models/User');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get all rooms for current user
router.get('/rooms', authMiddleware, async (req, res) => {
  try {
    const rooms = await Room.find({
      'members.user': req.user._id,
      isActive: true
    })
      .populate('members.user', 'username avatar status lastSeen')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'username' } })
      .sort({ updatedAt: -1 });

    res.json({ rooms });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create private chat
router.post('/rooms/private', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ message: 'User ID required' });

    const targetUser = await User.findById(userId);
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    // Check if private room already exists
    const existing = await Room.findOne({
      type: 'private',
      'members.user': { $all: [req.user._id, userId] },
      $expr: { $eq: [{ $size: '$members' }, 2] }
    }).populate('members.user', 'username avatar status lastSeen');

    if (existing) return res.json({ room: existing });

    const room = new Room({
      type: 'private',
      members: [
        { user: req.user._id, role: 'admin' },
        { user: userId, role: 'admin' }
      ],
      createdBy: req.user._id
    });

    await room.save();
    await room.populate('members.user', 'username avatar status lastSeen');
    res.status(201).json({ room });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create group chat
router.post('/rooms/group', authMiddleware, async (req, res) => {
  try {
    const { name, memberIds, description } = req.body;
    if (!name || !memberIds || memberIds.length < 2)
      return res.status(400).json({ message: 'Group name and at least 2 members required' });

    const members = [
      { user: req.user._id, role: 'admin' },
      ...memberIds.map(id => ({ user: id, role: 'member' }))
    ];

    const room = new Room({
      name,
      type: 'group',
      members,
      description: description || '',
      createdBy: req.user._id
    });

    await room.save();
    await room.populate('members.user', 'username avatar status lastSeen');
    res.status(201).json({ room });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get messages for a room
router.get('/rooms/:roomId/messages', authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const room = await Room.findOne({
      _id: roomId,
      'members.user': req.user._id
    });
    if (!room) return res.status(403).json({ message: 'Access denied' });

    const messages = await Message.find({ room: roomId, deleted: false })
      .populate('sender', 'username avatar')
      .populate('replyTo', 'content sender')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Message.countDocuments({ room: roomId, deleted: false });

    res.json({
      messages: messages.reverse(),
      pagination: { page: parseInt(page), limit: parseInt(limit), total }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get room details
router.get('/rooms/:roomId', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findOne({
      _id: req.params.roomId,
      'members.user': req.user._id
    }).populate('members.user', 'username avatar status lastSeen');

    if (!room) return res.status(404).json({ message: 'Room not found' });
    res.json({ room });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add members to group
router.post('/rooms/:roomId/members', authMiddleware, async (req, res) => {
  try {
    const { userIds } = req.body;
    const room = await Room.findOne({
      _id: req.params.roomId,
      type: 'group',
      'members': { $elemMatch: { user: req.user._id, role: 'admin' } }
    });

    if (!room) return res.status(403).json({ message: 'Access denied' });

    const newMembers = userIds
      .filter(id => !room.members.find(m => m.user.toString() === id))
      .map(id => ({ user: id, role: 'member' }));

    room.members.push(...newMembers);
    await room.save();
    await room.populate('members.user', 'username avatar status lastSeen');

    res.json({ room });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;