const mongoose = require('mongoose');
module.exports = mongoose.model('DirectMessage', new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '', maxlength: 4000 },
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'DirectMessage' },
  attachment: { name: String, type: String, data: String },
  reactions: [{ user: mongoose.Schema.Types.ObjectId, emoji: String }],
  read: { type: Boolean, default: false },
}, { timestamps: true }));
