const Message = require('../models/Message');
const Room = require('../models/Room');
const User = require('../models/User');

const setupSocketHandlers = (io) => {
  // Track typing users per room
  const typingUsers = new Map();

  io.on('connection', async (socket) => {
    const user = socket.user;
    console.log(`✅ User connected: ${user.username} (${socket.id})`);

    // Update user status to online
    await User.findByIdAndUpdate(user._id, {
      status: 'online',
      socketId: socket.id,
      lastSeen: new Date()
    });

    // Join all user's rooms
    const userRooms = await Room.find({ 'members.user': user._id, isActive: true });
    userRooms.forEach(room => socket.join(room._id.toString()));

    // Notify others of online status
    io.emit('user:status', { userId: user._id, status: 'online', lastSeen: new Date() });

    // ─── Send Message ──────────────────────────────────────────────
    socket.on('message:send', async (data) => {
      try {
        const { roomId, content, type = 'text', replyTo = null } = data;

        if (!content?.trim()) return;

        // Verify user is in room
        const room = await Room.findOne({
          _id: roomId,
          'members.user': user._id
        });
        if (!room) return socket.emit('error', { message: 'Access denied' });

        const message = new Message({
          sender: user._id,
          content: content.trim(),
          type,
          room: roomId,
          replyTo,
          readBy: [{ user: user._id }]
        });

        await message.save();
        await message.populate('sender', 'username avatar');
        if (replyTo) await message.populate('replyTo', 'content sender');

        // Update room's last message
        await Room.findByIdAndUpdate(roomId, {
          lastMessage: message._id,
          updatedAt: new Date()
        });

        // Emit to all room members
        io.to(roomId).emit('message:new', { message, roomId });

        // Send notification to offline members
        const offlineMembers = room.members.filter(
          m => m.user.toString() !== user._id.toString()
        );
        offlineMembers.forEach(member => {
          io.to(member.user.toString()).emit('notification:message', {
            roomId,
            sender: user.username,
            content: content.substring(0, 50)
          });
        });

      } catch (err) {
        console.error('Message send error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ─── Message Read ──────────────────────────────────────────────
    socket.on('message:read', async ({ roomId, messageIds }) => {
      try {
        await Message.updateMany(
          {
            _id: { $in: messageIds },
            room: roomId,
            'readBy.user': { $ne: user._id }
          },
          { $push: { readBy: { user: user._id, readAt: new Date() } } }
        );
        io.to(roomId).emit('message:read', { roomId, userId: user._id, messageIds });
      } catch (err) {
        console.error('Read error:', err);
      }
    });

    // ─── Message Delete ────────────────────────────────────────────
    socket.on('message:delete', async ({ messageId, roomId }) => {
      try {
        const message = await Message.findOne({ _id: messageId, sender: user._id });
        if (!message) return socket.emit('error', { message: 'Cannot delete this message' });

        await Message.findByIdAndUpdate(messageId, { deleted: true, content: 'Message deleted' });
        io.to(roomId).emit('message:deleted', { messageId, roomId });
      } catch (err) {
        console.error('Delete error:', err);
      }
    });

    // ─── Message Edit ──────────────────────────────────────────────
    socket.on('message:edit', async ({ messageId, roomId, content }) => {
      try {
        const message = await Message.findOne({ _id: messageId, sender: user._id });
        if (!message) return socket.emit('error', { message: 'Cannot edit this message' });

        await Message.findByIdAndUpdate(messageId, { content, edited: true });
        io.to(roomId).emit('message:edited', { messageId, roomId, content });
      } catch (err) {
        console.error('Edit error:', err);
      }
    });

    // ─── Typing Indicator ──────────────────────────────────────────
    socket.on('typing:start', ({ roomId }) => {
      if (!typingUsers.has(roomId)) typingUsers.set(roomId, new Set());
      typingUsers.get(roomId).add(user.username);

      socket.to(roomId).emit('typing:update', {
        roomId,
        typingUsers: Array.from(typingUsers.get(roomId))
      });
    });

    socket.on('typing:stop', ({ roomId }) => {
      if (typingUsers.has(roomId)) {
        typingUsers.get(roomId).delete(user.username);
        socket.to(roomId).emit('typing:update', {
          roomId,
          typingUsers: Array.from(typingUsers.get(roomId))
        });
      }
    });

    // ─── Join New Room ─────────────────────────────────────────────
    socket.on('room:join', ({ roomId }) => {
      socket.join(roomId);
    });

    // ─── Disconnect ────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      console.log(`❌ User disconnected: ${user.username}`);
      const lastSeen = new Date();

      await User.findByIdAndUpdate(user._id, {
        status: 'offline',
        socketId: null,
        lastSeen
      });

      // Clear typing indicators
      typingUsers.forEach((users, roomId) => {
        if (users.has(user.username)) {
          users.delete(user.username);
          io.to(roomId).emit('typing:update', {
            roomId,
            typingUsers: Array.from(users)
          });
        }
      });

      io.emit('user:status', { userId: user._id, status: 'offline', lastSeen });
    });
  });
};

module.exports = setupSocketHandlers;