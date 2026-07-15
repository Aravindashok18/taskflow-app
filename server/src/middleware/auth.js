const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Board = require('../models/Board');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized, no token provided' });
    }

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Not authorized, user no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Not authorized, invalid or expired token' });
  }
}

function requireBoardRole(...allowedRoles) {
  return async function boardRoleMiddleware(req, res, next) {
    try {
      const boardId = req.params.boardId || req.params.id || req.body.board;
      const board = await Board.findById(boardId);

      if (!board) {
        return res.status(404).json({ message: 'Board not found' });
      }

      const role = board.getMemberRole(req.user._id);

      if (!role) {
        return res.status(403).json({ message: 'You are not a member of this board' });
      }

      if (!allowedRoles.includes(role)) {
        return res.status(403).json({ message: `Role '${role}' is not permitted to perform this action` });
      }

      req.board = board;
      req.boardRole = role;
      next();
    } catch (err) {
      return res.status(404).json({ message: 'Board not found' });
    }
  };
}

module.exports = { protect, requireBoardRole };
