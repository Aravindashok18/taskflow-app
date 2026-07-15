const { validationResult } = require('express-validator');
const Board = require('../models/Board');
const Task = require('../models/Task');
const User = require('../models/User');

function validate(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
    return false;
  }
  return true;
}

async function createBoard(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const { title, description } = req.body;

    const board = await Board.create({
      title,
      description,
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'owner' }]
    });

    res.status(201).json({ board });
  } catch (err) {
    next(err);
  }
}

async function getMyBoards(req, res, next) {
  try {
    const boards = await Board.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }]
    })
      .populate('owner', 'name email')
      .sort({ updatedAt: -1 });

    res.status(200).json({ boards });
  } catch (err) {
    next(err);
  }
}

async function getBoardById(req, res, next) {
  try {
    const board = await Board.findById(req.params.id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    const role = board.getMemberRole(req.user._id);
    if (!role) {
      return res.status(403).json({ message: 'You are not a member of this board' });
    }

    res.status(200).json({ board, role });
  } catch (err) {
    next(err);
  }
}

async function updateBoard(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const { title, description, columns } = req.body;
    const board = req.board;

    if (title !== undefined) board.title = title;
    if (description !== undefined) board.description = description;
    if (columns !== undefined) board.columns = columns;

    await board.save();

    res.status(200).json({ board });
  } catch (err) {
    next(err);
  }
}

async function deleteBoard(req, res, next) {
  try {
    const board = req.board;
    await Task.deleteMany({ board: board._id });
    await board.deleteOne();

    res.status(200).json({ message: 'Board deleted successfully' });
  } catch (err) {
    next(err);
  }
}

async function addMember(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const { email, role } = req.body;
    const board = req.board;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'No user found with that email' });
    }

    const alreadyMember = board.getMemberRole(user._id);
    if (alreadyMember) {
      return res.status(409).json({ message: 'User is already a member of this board' });
    }

    board.members.push({ user: user._id, role: role || 'viewer' });
    await board.save();

    res.status(200).json({ board });
  } catch (err) {
    next(err);
  }
}

async function removeMember(req, res, next) {
  try {
    const board = req.board;
    const { userId } = req.params;

    if (String(board.owner) === String(userId)) {
      return res.status(400).json({ message: 'Cannot remove the board owner' });
    }

    board.members = board.members.filter((m) => String(m.user) !== String(userId));
    await board.save();

    res.status(200).json({ board });
  } catch (err) {
    next(err);
  }
}

async function updateMemberRole(req, res, next) {
  try {
    if (!validate(req, res)) return;

    const board = req.board;
    const { userId } = req.params;
    const { role } = req.body;

    if (String(board.owner) === String(userId)) {
      return res.status(400).json({ message: "Cannot change the owner's role" });
    }

    const member = board.members.find((m) => String(m.user) === String(userId));
    if (!member) {
      return res.status(404).json({ message: 'Member not found on this board' });
    }

    member.role = role;
    await board.save();

    res.status(200).json({ board });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createBoard,
  getMyBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
  addMember,
  removeMember,
  updateMemberRole
};
