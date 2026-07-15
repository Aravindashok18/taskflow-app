const { validationResult } = require('express-validator');
const Task = require('../models/Task');
const { emitToBoard } = require('../sockets');

function validate(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
    return false;
  }
  return true;
}

function getIo(req) {
  return req.app.get('io');
}

async function createTask(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const { title, description, columnId, assignee, priority, order } = req.body;
    const board = req.board;

    const columnExists = board.columns.some((c) => String(c._id) === String(columnId));
    if (!columnExists) {
      return res.status(400).json({ message: 'columnId does not belong to this board' });
    }

    let taskOrder = order;
    if (taskOrder === undefined) {
      const count = await Task.countDocuments({ board: board._id, columnId });
      taskOrder = count;
    }

    const task = await Task.create({
      board: board._id,
      columnId,
      title,
      description,
      assignee: assignee || null,
      priority,
      order: taskOrder
    });

    const io = getIo(req);
    if (io) emitToBoard(io, board._id, 'task:created', { task });

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
}

async function getBoardTasks(req, res, next) {
  try {
    const tasks = await Task.find({ board: req.board._id })
      .populate('assignee', 'name email')
      .sort({ columnId: 1, order: 1 });

    res.status(200).json({ tasks });
  } catch (err) {
    next(err);
  }
}

async function updateTask(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const task = await Task.findOne({ _id: req.params.taskId, board: req.board._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found on this board' });
    }

    const { title, description, assignee, priority } = req.body;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (assignee !== undefined) task.assignee = assignee || null;
    if (priority !== undefined) task.priority = priority;

    await task.save();

    const io = getIo(req);
    if (io) emitToBoard(io, req.board._id, 'task:updated', { task });

    res.status(200).json({ task });
  } catch (err) {
    next(err);
  }
}

async function moveTask(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const task = await Task.findOne({ _id: req.params.taskId, board: req.board._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found on this board' });
    }

    const { columnId, order } = req.body;

    const columnExists = req.board.columns.some((c) => String(c._id) === String(columnId));
    if (!columnExists) {
      return res.status(400).json({ message: 'columnId does not belong to this board' });
    }

    task.columnId = columnId;
    task.order = order;
    await task.save();

    const io = getIo(req);
    if (io) emitToBoard(io, req.board._id, 'task:moved', { task });

    res.status(200).json({ task });
  } catch (err) {
    next(err);
  }
}

async function deleteTask(req, res, next) {
  try {
    const task = await Task.findOne({ _id: req.params.taskId, board: req.board._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found on this board' });
    }

    await task.deleteOne();

    const io = getIo(req);
    if (io) emitToBoard(io, req.board._id, 'task:deleted', { taskId: task._id, columnId: task.columnId });

    res.status(200).json({ message: 'Task deleted successfully' });
  } catch (err) {
    next(err);
  }
}

module.exports = { createTask, getBoardTasks, updateTask, moveTask, deleteTask };
