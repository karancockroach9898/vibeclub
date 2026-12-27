const mongoose = require('mongoose');

const bookmarkSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itemId: { type: String, required: true, trim: true, maxlength: 64 },
    kind: { type: String, default: 'news', enum: ['news', 'thought', 'article'] },
    title: { type: String, default: '', maxlength: 300 },
    url: { type: String, default: '', maxlength: 600 },
    source: { type: String, default: '', maxlength: 120 },
    category: { type: String, default: '', maxlength: 60 },
    summary: { type: String, default: '', maxlength: 800 },
    image: { type: String, default: '', maxlength: 600 },
    date: { type: String, default: '' },
  },
  { timestamps: true }
);

bookmarkSchema.index({ user: 1, kind: 1, itemId: 1 }, { unique: true });
bookmarkSchema.index({ user: 1, kind: 1, createdAt: -1 });

module.exports = mongoose.model('Bookmark', bookmarkSchema);
