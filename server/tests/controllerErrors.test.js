const mongoose = require('mongoose');
const User = require('../src/models/User');
const Board = require('../src/models/Board');
const Task = require('../src/models/Task');
const authController = require('../src/controllers/authController');
const boardController = require('../src/controllers/boardController');
const taskController = require('../src/controllers/taskController');
const { requireBoardRole } = require('../src/middleware/auth');

function mockRes() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    }
  };
}

function noIoApp() {
  return { get: () => null };
}

async function makeBoard(ownerId) {
  return Board.create({
    title: 'Error Path Board',
    owner: ownerId,
    members: [{ user: ownerId, role: 'owner' }]
  });
}

describe('controller catch blocks forward errors to next()', () => {
  let ownerId;

  beforeEach(async () => {
    const user = await User.create({
      name: 'Error Path Owner',
      email: `errorpath-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
      password: 'password123'
    });
    ownerId = user._id;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('authController', () => {
    it('register', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(User, 'create').mockRejectedValueOnce(new Error('db unavailable'));

      const req = { body: { name: 'X', email: 'x@example.com', password: 'password123' } };
      const res = mockRes();
      const next = jest.fn();

      await authController.register(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('login', async () => {
      jest.spyOn(User, 'findOne').mockReturnValueOnce({
        select: () => Promise.reject(new Error('db unavailable'))
      });

      const req = { body: { email: 'x@example.com', password: 'password123' } };
      const res = mockRes();
      const next = jest.fn();

      await authController.login(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('getMe', async () => {
      const req = { user: { id: ownerId } };
      const res = {
        status() {
          throw new Error('response stream closed');
        }
      };
      const next = jest.fn();

      await authController.getMe(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('boardController', () => {
    it('createBoard', async () => {
      jest.spyOn(Board, 'create').mockRejectedValueOnce(new Error('write failed'));

      const req = { body: { title: 'New Board' }, user: { _id: ownerId } };
      const res = mockRes();
      const next = jest.fn();

      await boardController.createBoard(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('getMyBoards', async () => {
      jest.spyOn(Board, 'find').mockReturnValueOnce({
        populate: () => ({
          sort: () => Promise.reject(new Error('read failed'))
        })
      });

      const req = { user: { _id: ownerId } };
      const res = mockRes();
      const next = jest.fn();

      await boardController.getMyBoards(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('getBoardById', async () => {
      jest.spyOn(Board, 'findById').mockReturnValueOnce({
        populate: () => ({
          populate: () => Promise.reject(new Error('read failed'))
        })
      });

      const req = { params: { id: String(ownerId) }, user: { _id: ownerId } };
      const res = mockRes();
      const next = jest.fn();

      await boardController.getBoardById(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('updateBoard', async () => {
      const board = await makeBoard(ownerId);
      jest.spyOn(board, 'save').mockRejectedValueOnce(new Error('save failed'));

      const req = { body: { title: 'Updated' }, board };
      const res = mockRes();
      const next = jest.fn();

      await boardController.updateBoard(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('deleteBoard', async () => {
      const board = await makeBoard(ownerId);
      jest.spyOn(Task, 'deleteMany').mockRejectedValueOnce(new Error('delete failed'));

      const req = { board };
      const res = mockRes();
      const next = jest.fn();

      await boardController.deleteBoard(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('addMember', async () => {
      const board = await makeBoard(ownerId);
      const other = await User.create({
        name: 'Other User',
        email: `other-${Date.now()}@example.com`,
        password: 'password123'
      });
      jest.spyOn(board, 'save').mockRejectedValueOnce(new Error('save failed'));

      const req = { body: { email: other.email, role: 'editor' }, board };
      const res = mockRes();
      const next = jest.fn();

      await boardController.addMember(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('removeMember', async () => {
      const board = await makeBoard(ownerId);
      const otherId = new mongoose.Types.ObjectId();
      board.members.push({ user: otherId, role: 'viewer' });
      await board.save();
      jest.spyOn(board, 'save').mockRejectedValueOnce(new Error('save failed'));

      const req = { board, params: { userId: String(otherId) } };
      const res = mockRes();
      const next = jest.fn();

      await boardController.removeMember(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('updateMemberRole', async () => {
      const board = await makeBoard(ownerId);
      const otherId = new mongoose.Types.ObjectId();
      board.members.push({ user: otherId, role: 'viewer' });
      await board.save();
      jest.spyOn(board, 'save').mockRejectedValueOnce(new Error('save failed'));

      const req = { board, params: { userId: String(otherId) }, body: { role: 'editor' } };
      const res = mockRes();
      const next = jest.fn();

      await boardController.updateMemberRole(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('requireBoardRole', () => {
    it('falls back to reading the board id from the request body', async () => {
      const board = await makeBoard(ownerId);

      const req = { params: {}, body: { board: String(board._id) }, user: { _id: ownerId } };
      const res = mockRes();
      const next = jest.fn();

      await requireBoardRole('owner', 'editor')(req, res, next);

      expect(next).toHaveBeenCalledWith();
      expect(req.boardRole).toBe('owner');
    });
  });

  describe('taskController', () => {
    async function makeBoardWithColumn() {
      const board = await makeBoard(ownerId);
      return { board, columnId: board.columns[0]._id };
    }

    it('createTask', async () => {
      const { board, columnId } = await makeBoardWithColumn();
      jest.spyOn(Task, 'create').mockRejectedValueOnce(new Error('write failed'));

      const req = {
        body: { title: 'Task', columnId: String(columnId), order: 0 },
        board,
        app: noIoApp()
      };
      const res = mockRes();
      const next = jest.fn();

      await taskController.createTask(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('getBoardTasks', async () => {
      const { board } = await makeBoardWithColumn();
      jest.spyOn(Task, 'find').mockReturnValueOnce({
        populate: () => ({
          sort: () => Promise.reject(new Error('read failed'))
        })
      });

      const req = { board };
      const res = mockRes();
      const next = jest.fn();

      await taskController.getBoardTasks(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('updateTask', async () => {
      const { board, columnId } = await makeBoardWithColumn();
      const task = await Task.create({ board: board._id, columnId, title: 'Task', order: 0 });
      jest.spyOn(task, 'save').mockRejectedValueOnce(new Error('save failed'));
      jest.spyOn(Task, 'findOne').mockResolvedValueOnce(task);

      const req = {
        params: { taskId: String(task._id) },
        body: { title: 'Updated' },
        board,
        app: noIoApp()
      };
      const res = mockRes();
      const next = jest.fn();

      await taskController.updateTask(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('moveTask', async () => {
      const { board, columnId } = await makeBoardWithColumn();
      const task = await Task.create({ board: board._id, columnId, title: 'Task', order: 0 });
      jest.spyOn(task, 'save').mockRejectedValueOnce(new Error('save failed'));
      jest.spyOn(Task, 'findOne').mockResolvedValueOnce(task);

      const req = {
        params: { taskId: String(task._id) },
        body: { columnId: String(columnId), order: 1 },
        board,
        app: noIoApp()
      };
      const res = mockRes();
      const next = jest.fn();

      await taskController.moveTask(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('deleteTask', async () => {
      const { board, columnId } = await makeBoardWithColumn();
      const task = await Task.create({ board: board._id, columnId, title: 'Task', order: 0 });
      jest.spyOn(task, 'deleteOne').mockRejectedValueOnce(new Error('delete failed'));
      jest.spyOn(Task, 'findOne').mockResolvedValueOnce(task);

      const req = {
        params: { taskId: String(task._id) },
        board,
        app: noIoApp()
      };
      const res = mockRes();
      const next = jest.fn();

      await taskController.deleteTask(req, res, next);
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });
});
