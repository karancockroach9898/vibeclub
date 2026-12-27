const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    username: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    skills: {
      type: [String],
      default: [],
    },
    vibeTag: {
      type: String,
      trim: true,
      default: '',
      maxlength: 40,
    },
    bio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    currentlyBuilding: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
    location: {
      type: String,
      trim: true,
      default: '',
      maxlength: 100,
    },
    roleBadge: {
      type: String,
      trim: true,
      default: 'Builder',
      maxlength: 40,
    },
    avatarColor: {
      type: String,
      trim: true,
      default: '#0F766E',
      maxlength: 7,
    },
    avatarPhoto: { type: String, default: '', select: false },
    coverPhoto: { type: String, default: '', select: false },
    avatarVersion: { type: String, default: '' },
    coverVersion: { type: String, default: '' },
    coverStyle: { type: String, default: 'violet', enum: ['violet', 'ocean', 'sunset', 'forest'] },
    profileSticker: { type: String, default: '', maxlength: 16 },
    portfolioUrl: { type: String, default: '', maxlength: 300 },
    collaboration: { type: String, default: '', maxlength: 120 },
    savedGroups: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Group' }],
      default: [],
    },
    savedArticles: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Article' }],
      default: [],
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.avatarPhoto;
        delete ret.coverPhoto;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
