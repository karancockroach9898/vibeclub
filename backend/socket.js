const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('./models/User');
const Membership = require('./models/Membership');
const Message = require('./models/Message');

const callPresence = new Map();
const callPeers = new Map();
const onlineUsers = new Map();

function broadcastOnlineUsers(io) {
  io.emit('presence:users', Array.from(onlineUsers.keys()));
}

function getCallCount(groupId) {
  const usersMap = callPresence.get(String(groupId));
  return usersMap ? usersMap.size : 0;
}

function addToCall(groupId, user, socketId) {
  const gKey = String(groupId);
  const uKey = String(user._id);
  if (!callPresence.has(gKey)) callPresence.set(gKey, new Map());
  const usersMap = callPresence.get(gKey);
  if (!usersMap.has(uKey)) usersMap.set(uKey, new Set());
  usersMap.get(uKey).add(socketId);

  if (!callPeers.has(gKey)) callPeers.set(gKey, new Map());
  const peersMap = callPeers.get(gKey);
  const existingPeers = [];
  for (const [peerSocketId, info] of peersMap.entries()) {
    if (peerSocketId !== socketId) {
      existingPeers.push({ socketId: peerSocketId, ...info });
    }
  }
  peersMap.set(socketId, {
    userId: uKey,
    name: user.name,
    vibeTag: user.vibeTag || '',
    audioEnabled: true,
    videoEnabled: true,
  });

  return { count: usersMap.size, existingPeers };
}

function removeFromCall(groupId, userId, socketId) {
  const gKey = String(groupId);
  const uKey = String(userId);
  const peersMap = callPeers.get(gKey);
  const remainingSocketIds = [];
  if (peersMap) {
    peersMap.delete(socketId);
    if (peersMap.size === 0) {
      callPeers.delete(gKey);
    } else {
      for (const peerSocketId of peersMap.keys()) {
        remainingSocketIds.push(peerSocketId);
      }
    }
  }

  const usersMap = callPresence.get(gKey);
  if (!usersMap) return { count: 0, remainingSocketIds };
  const sockets = usersMap.get(uKey);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) usersMap.delete(uKey);
  }
  if (usersMap.size === 0) {
    callPresence.delete(gKey);
    return { count: 0, remainingSocketIds };
  }
  return { count: usersMap.size, remainingSocketIds };
}

function notifyPeerLeft(io, groupId, socketId, remainingSocketIds) {
  const gKey = String(groupId);
  for (const targetSocketId of remainingSocketIds) {
    io.to(targetSocketId).emit('call:peer-left', { groupId: gKey, socketId });
  }
}

function isPeerInCall(groupId, socketId) {
  const peersMap = callPeers.get(String(groupId));
  return Boolean(peersMap && peersMap.has(socketId));
}

function broadcastPresence(io, groupId) {
  const gKey = String(groupId);
  io.to(`group:${gKey}`).emit('call:presence', {
    groupId: gKey,
    count: getCallCount(gKey),
  });
}

async function verifyMember(userId, groupId) {
  if (!mongoose.isValidObjectId(groupId)) {
    return { ok: false, error: 'Invalid group id.' };
  }
  const user = await User.findById(userId).select('isBanned name vibeTag avatarColor avatarVersion profileSticker').lean();
  if (!user) return { ok: false, error: 'User not found.' };
  if (user.isBanned) return { ok: false, error: 'Account is banned.' };

  const accepted = await Membership.exists({
    groupId,
    userId,
    status: 'accepted',
  });
  if (!accepted) {
    return { ok: false, error: 'Accepted membership required.' };
  }
  return { ok: true, user };
}

function setupSocket(io) {
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '');

      if (!rawToken) {
        return next(new Error('Authentication required'));
      }
      const payload = jwt.verify(rawToken, process.env.JWT_SECRET);
      if (!payload?.userId) {
        return next(new Error('Invalid token'));
      }
      const user = await User.findById(payload.userId).select('-passwordHash').lean();
      if (!user) {
        return next(new Error('Invalid token'));
      }
      if (user.isBanned) {
        return next(new Error('Account is banned'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    require('./directCalls')(io, socket);
    const joinedCalls = new Set();
    const userId = String(socket.user._id?._id || socket.user._id);
    socket.join(`user:${userId}`);
    onlineUsers.set(userId, (onlineUsers.get(userId) || 0) + 1);
    broadcastOnlineUsers(io);

    socket.on('room:join', async ({ groupId } = {}, ack) => {
      try {
        const check = await verifyMember(socket.user._id, groupId);
        if (!check.ok) {
          if (typeof ack === 'function') ack({ ok: false, error: check.error });
          return;
        }
        const gKey = String(groupId);
        await socket.join(`group:${gKey}`);
        const count = getCallCount(gKey);
        socket.emit('call:presence', { groupId: gKey, count });
        if (typeof ack === 'function') ack({ ok: true, callCount: count });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join room.' });
      }
    });

    socket.on('room:leave', ({ groupId } = {}) => {
      if (!groupId) return;
      const gKey = String(groupId);
      socket.leave(`group:${gKey}`);
      if (joinedCalls.has(gKey)) {
        joinedCalls.delete(gKey);
        const { remainingSocketIds } = removeFromCall(gKey, socket.user._id, socket.id);
        notifyPeerLeft(io, gKey, socket.id, remainingSocketIds);
        broadcastPresence(io, gKey);
      }
    });

    socket.on('chat:typing', async ({ groupId } = {}) => {
      try {
        const check = await verifyMember(socket.user._id, groupId);
        if (!check.ok) return;
        const gKey = String(groupId);
        socket.to(`group:${gKey}`).emit('chat:typing', {
          groupId: gKey,
          userId: String(check.user._id),
          name: check.user.name,
        });
      } catch (err) {
        console.error('Failed to validate chat typing event:', err);
      }
    });

    socket.on('chat:stop-typing', async ({ groupId } = {}) => {
      try {
        const check = await verifyMember(socket.user._id, groupId);
        if (!check.ok) return;
        const gKey = String(groupId);
        socket.to(`group:${gKey}`).emit('chat:stop-typing', {
          groupId: gKey,
          userId: String(check.user._id),
          name: check.user.name,
        });
      } catch (err) {
        console.error('Failed to validate chat stop-typing event:', err);
      }
    });

    socket.on('chat:send', async ({ groupId, text } = {}, ack) => {
      try {
        const cleanText = String(text || '').trim();
        if (!cleanText || cleanText.length > 2000) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Message must be 1 to 2000 characters.' });
          }
          return;
        }
        const check = await verifyMember(socket.user._id, groupId);
        if (!check.ok) {
          if (typeof ack === 'function') ack({ ok: false, error: check.error });
          return;
        }

        const msg = await Message.create({
          groupId,
          senderId: socket.user._id,
          text: cleanText,
        });

        const payload = {
          _id: msg._id,
          groupId: String(groupId),
          text: msg.text,
          createdAt: msg.createdAt,
          senderId: {
            _id: check.user._id,
            name: check.user.name,
            vibeTag: check.user.vibeTag,
            avatarColor: check.user.avatarColor,
            avatarVersion: check.user.avatarVersion,
            profileSticker: check.user.profileSticker,
          },
        };

        io.to(`group:${String(groupId)}`).emit('chat:message', payload);
        if (typeof ack === 'function') ack({ ok: true, message: payload });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to send message.' });
      }
    });

    socket.on('call:join', async ({ groupId } = {}, ack) => {
      try {
        const check = await verifyMember(socket.user._id, groupId);
        if (!check.ok) {
          if (typeof ack === 'function') ack({ ok: false, error: check.error });
          return;
        }
        const gKey = String(groupId);
        await socket.join(`group:${gKey}`);
        joinedCalls.add(gKey);
        const { count, existingPeers } = addToCall(gKey, check.user, socket.id);
        for (const peer of existingPeers) {
          io.to(peer.socketId).emit('call:peer-joined', {
            groupId: gKey,
            socketId: socket.id,
            userId: String(check.user._id),
            name: check.user.name,
            vibeTag: check.user.vibeTag || '',
          });
        }
        broadcastPresence(io, gKey);
        if (typeof ack === 'function') ack({ ok: true, count, peers: existingPeers });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Failed to join call.' });
      }
    });

    socket.on('webrtc:offer', ({ groupId, to, sdp } = {}) => {
      if (!groupId || !to || !sdp) return;
      const gKey = String(groupId);
      if (!isPeerInCall(gKey, socket.id) || !isPeerInCall(gKey, to)) return;
      const me = callPeers.get(gKey).get(socket.id);
      io.to(to).emit('webrtc:offer', {
        groupId: gKey,
        from: socket.id,
        peer: me,
        sdp,
      });
    });

    socket.on('webrtc:answer', ({ groupId, to, sdp } = {}) => {
      if (!groupId || !to || !sdp) return;
      const gKey = String(groupId);
      if (!isPeerInCall(gKey, socket.id) || !isPeerInCall(gKey, to)) return;
      io.to(to).emit('webrtc:answer', {
        groupId: gKey,
        from: socket.id,
        sdp,
      });
    });

    socket.on('webrtc:ice', ({ groupId, to, candidate } = {}) => {
      if (!groupId || !to || !candidate) return;
      const gKey = String(groupId);
      if (!isPeerInCall(gKey, socket.id) || !isPeerInCall(gKey, to)) return;
      io.to(to).emit('webrtc:ice', {
        groupId: gKey,
        from: socket.id,
        candidate,
      });
    });

    socket.on('call:media-state', ({ groupId, audioEnabled, videoEnabled } = {}) => {
      if (!groupId) return;
      const gKey = String(groupId);
      if (!isPeerInCall(gKey, socket.id)) return;
      const peersMap = callPeers.get(gKey);
      const me = peersMap.get(socket.id);
      me.audioEnabled = Boolean(audioEnabled);
      me.videoEnabled = Boolean(videoEnabled);
      for (const peerSocketId of peersMap.keys()) {
        if (peerSocketId !== socket.id) {
          io.to(peerSocketId).emit('call:media-state', {
            groupId: gKey,
            socketId: socket.id,
            audioEnabled: me.audioEnabled,
            videoEnabled: me.videoEnabled,
          });
        }
      }
    });

    socket.on('call:leave', ({ groupId } = {}) => {
      if (!groupId) return;
      const gKey = String(groupId);
      if (joinedCalls.delete(gKey)) {
        const { remainingSocketIds } = removeFromCall(gKey, socket.user._id, socket.id);
        notifyPeerLeft(io, gKey, socket.id, remainingSocketIds);
        broadcastPresence(io, gKey);
      }
    });

    socket.on('disconnect', () => {
      const socketCount = onlineUsers.get(userId) || 0;
      if (socketCount <= 1) onlineUsers.delete(userId);
      else onlineUsers.set(userId, socketCount - 1);
      broadcastOnlineUsers(io);
      for (const gKey of joinedCalls) {
        const { remainingSocketIds } = removeFromCall(gKey, socket.user._id, socket.id);
        notifyPeerLeft(io, gKey, socket.id, remainingSocketIds);
        broadcastPresence(io, gKey);
      }
      joinedCalls.clear();
    });
  });
}

module.exports = setupSocket;
