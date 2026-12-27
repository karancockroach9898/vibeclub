const mongoose = require('mongoose');
const active = new Map();
module.exports = function registerDirectCalls(io, socket) {
  const me = String(socket.user._id);
  socket.on('direct:call', ({ to, action, callId, data } = {}) => {
    if (!mongoose.isValidObjectId(to) || to === me || typeof callId !== 'string' || callId.length > 80) return;
    const key = [me, String(to)].sort().join(':');
    if (action === 'invite') {
      if (!io.sockets.adapter.rooms.has('user:' + to)) {
        socket.emit('direct:call', { from: String(to), action: 'decline', callId, data: 'User is offline' });
        return;
      }
      if (active.has(key)) return;
      const timer = setTimeout(() => active.delete(key), 60000);
      active.set(key, { id: callId, caller: me, timer });
      io.to('user:' + to).emit('direct:call', { from: me, name: socket.user.name, action, callId, data: data === 'video' ? 'video' : 'voice' });
      return;
    }
    const call = active.get(key);
    if (!call || call.id !== callId) return;
    if (['accept', 'decline', 'end', 'offer', 'answer', 'ice'].includes(action)) {
      io.to('user:' + to).emit('direct:call', { from: me, action, callId, data });
      if (action === 'accept') { clearTimeout(call.timer); call.timer = setTimeout(() => active.delete(key), 86400000); }
      if (action === 'decline' || action === 'end') { clearTimeout(call.timer); active.delete(key); }
    }
  });
};
