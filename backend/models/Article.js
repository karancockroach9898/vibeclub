const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    tag: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

articleSchema.index({ title: 'text', content: 'text', tag: 'text' });

module.exports = mongoose.model('Article', articleSchema);
