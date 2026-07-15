const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    board: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Board',
      required: true,
      index: true
    },
    columnId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: 200
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    order: {
      type: Number,
      required: true,
      default: 0
    }
  },
  { timestamps: true }
);

taskSchema.index({ board: 1, columnId: 1, order: 1 });

module.exports = mongoose.model('Task', taskSchema);
