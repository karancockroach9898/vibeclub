const Notification = require('../models/Notification');

async function createNotification(io, { recipientId, type, text, link }) {
  const notification = await Notification.create({ recipientId, type, text, link });
  const payload = {
    _id: String(notification._id),
    recipientId: String(notification.recipientId),
    type: notification.type,
    text: notification.text,
    link: notification.link,
    read: notification.read,
    createdAt: notification.createdAt,
  };
  if (io) {
    io.to(`user:${String(recipientId)}`).emit('notification:new', payload);
  }
  return payload;
}

module.exports = { createNotification };
