const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['owner', 'editor', 'viewer'],
      default: 'viewer'
    }
  },
  { _id: false }
);

const columnSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  order: {
    type: Number,
    required: true
  }
});

const boardSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Board title is required'],
      trim: true,
      maxlength: 120
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    members: {
      type: [memberSchema],
      default: []
    },
    columns: {
      type: [columnSchema],
      default: () => [
        { name: 'To Do', order: 0 },
        { name: 'In Progress', order: 1 },
        { name: 'Done', order: 2 }
      ]
    }
  },
  { timestamps: true }
);

function resolveId(value) {
  if (value && typeof value === 'object' && value._id) return String(value._id);
  return String(value);
}

boardSchema.methods.getMemberRole = function getMemberRole(userId) {
  const id = String(userId);
  if (resolveId(this.owner) === id) return 'owner';
  const member = this.members.find((m) => resolveId(m.user) === id);
  return member ? member.role : null;
};

module.exports = mongoose.model('Board', boardSchema);
