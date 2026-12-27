const mongoose = require('mongoose');

const directMessageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  text: { type: String, default: '', maxlength: 4000 },
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'DirectMessage' },
  attachment: { name: String, type: String, data: String },
  reactions: [{ user: mongoose.Schema.Types.ObjectId, emoji: String }],
  read: { type: Boolean, default: false, index: true },
}, { timestamps: true });

directMessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });
directMessageSchema.index({ recipient: 1, sender: 1, createdAt: -1 });
directMessageSchema.index({ recipient: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model('DirectMessage', directMessageSchema);
