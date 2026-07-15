const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Board = require('../models/Board');

function boardRoom(boardId) {
  return `board:${boardId}`;
}

function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('join', async ({ token, boardId }, callback) => {
      const ack = typeof callback === 'function' ? callback : () => {};
      try {
        if (!token || !boardId) {
          return ack({ ok: false, message: 'token and boardId are required' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        if (!user) {
          return ack({ ok: false, message: 'User not found' });
        }

        const board = await Board.findById(boardId);
        if (!board) {
          return ack({ ok: false, message: 'Board not found' });
        }

        const role = board.getMemberRole(user._id);
        if (!role) {
          return ack({ ok: false, message: 'Not a member of this board' });
        }

        socket.join(boardRoom(boardId));
        socket.data.userId = String(user._id);
        return ack({ ok: true, role });
      } catch (err) {
        return ack({ ok: false, message: 'Invalid token' });
      }
    });

    socket.on('leave', ({ boardId }) => {
      if (boardId) socket.leave(boardRoom(boardId));
    });
  });
}

function emitToBoard(io, boardId, event, payload) {
  io.to(boardRoom(boardId)).emit(event, payload);
}

module.exports = { registerSocketHandlers, emitToBoard, boardRoom };
