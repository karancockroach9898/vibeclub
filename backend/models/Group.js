const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    vibeTag: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      index: true,
    },
    stage: {
      type: String,
      enum: ['Idea', 'Building', 'Launched'],
      default: 'Idea',
      index: true,
    },
    maxMembers: {
      type: Number,
      default: 8,
      min: 2,
      max: 100,
    },
    isOpen: {
      type: Boolean,
      default: true,
      index: true,
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    videoRoomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

groupSchema.index({ title: 'text', description: 'text', vibeTag: 'text' });

module.exports = mongoose.model('Group', groupSchema);
