const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

function uniqueEmail(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
}

async function registerUser(name) {
  const email = uniqueEmail(name.toLowerCase().replace(/\s+/g, ''));
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123'
  });
  return { token: res.body.token, user: res.body.user };
}

describe('Task routes', () => {
  let owner;
  let editor;
  let viewer;
  let outsider;
  let board;
  let columnId;
  let secondColumnId;

  beforeEach(async () => {
    owner = await registerUser('Task Owner');
    editor = await registerUser('Task Editor');
    viewer = await registerUser('Task Viewer');
    outsider = await registerUser('Task Outsider');

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Task Board' });
    board = boardRes.body.board;
    columnId = board.columns[0]._id;
    secondColumnId = board.columns[1]._id;

    await request(app)
      .post(`/api/boards/${board._id}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: editor.user.email, role: 'editor' });

    await request(app)
      .post(`/api/boards/${board._id}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: viewer.user.email, role: 'viewer' });
  });

  async function createTaskAsOwner(overrides = {}) {
    const res = await request(app)
      .post(`/api/boards/${board._id}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Write specs', columnId, priority: 'high', ...overrides });
    return res.body.task;
  }

  describe('POST /api/boards/:boardId/tasks', () => {
    it('allows the owner to create a task', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Design schema', columnId });

      expect(res.status).toBe(201);
      expect(res.body.task.title).toBe('Design schema');
      expect(res.body.task.order).toBe(0);
    });

    it('allows an editor to create a task', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${editor.token}`)
        .send({ title: 'Editor task', columnId });

      expect(res.status).toBe(201);
    });

    it('forbids a viewer from creating a task', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${viewer.token}`)
        .send({ title: 'Viewer task', columnId });

      expect(res.status).toBe(403);
    });

    it('forbids a non-member from creating a task', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ title: 'Outsider task', columnId });

      expect(res.status).toBe(403);
    });

    it('rejects a task with a columnId that does not belong to the board', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Bad column', columnId: '64f0000000000000000000aa' });

      expect(res.status).toBe(400);
    });

    it('rejects a task without a title', async () => {
      const res = await request(app)
        .post(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ columnId });

      expect(res.status).toBe(400);
    });

    it('increments order automatically within a column', async () => {
      await createTaskAsOwner({ title: 'First' });
      const second = await createTaskAsOwner({ title: 'Second' });
      expect(second.order).toBe(1);
    });
  });

  describe('GET /api/boards/:boardId/tasks', () => {
    it('allows all roles including viewer to list tasks', async () => {
      await createTaskAsOwner();

      const res = await request(app)
        .get(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${viewer.token}`);

      expect(res.status).toBe(200);
      expect(res.body.tasks.length).toBe(1);
    });

    it('forbids a non-member from listing tasks', async () => {
      const res = await request(app)
        .get(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(res.status).toBe(403);
    });
  });

  describe('PATCH /api/boards/:boardId/tasks/:taskId', () => {
    it('allows an editor to update a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${editor.token}`)
        .send({ title: 'Updated title', priority: 'low' });

      expect(res.status).toBe(200);
      expect(res.body.task.title).toBe('Updated title');
      expect(res.body.task.priority).toBe('low');
    });

    it('forbids a viewer from updating a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${viewer.token}`)
        .send({ title: 'Nope' });

      expect(res.status).toBe(403);
    });

    it('returns 404 when the task does not belong to the board', async () => {
      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/64f0000000000000000000aa`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Nope' });

      expect(res.status).toBe(404);
    });

    it('rejects an invalid priority value', async () => {
      const task = await createTaskAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ priority: 'urgent' });

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/boards/:boardId/tasks/:taskId/move', () => {
    it('allows an editor to move a task to another column', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}/move`)
        .set('Authorization', `Bearer ${editor.token}`)
        .send({ columnId: secondColumnId, order: 0 });

      expect(res.status).toBe(200);
      expect(res.body.task.columnId).toBe(secondColumnId);
      expect(res.body.task.order).toBe(0);
    });

    it('forbids a viewer from moving a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}/move`)
        .set('Authorization', `Bearer ${viewer.token}`)
        .send({ columnId: secondColumnId, order: 0 });

      expect(res.status).toBe(403);
    });

    it('rejects moving to a column that does not belong to the board', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}/move`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ columnId: '64f0000000000000000000aa', order: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 404 when moving a task id that does not exist on the board', async () => {
      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/64f0000000000000000000aa/move`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ columnId: secondColumnId, order: 0 });

      expect(res.status).toBe(404);
    });

    it('rejects a move without an order value', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .patch(`/api/boards/${board._id}/tasks/${task._id}/move`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ columnId: secondColumnId });

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/boards/:boardId/tasks/:taskId', () => {
    it('allows an editor to delete a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .delete(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${editor.token}`);

      expect(res.status).toBe(200);

      const listRes = await request(app)
        .get(`/api/boards/${board._id}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(listRes.body.tasks.length).toBe(0);
    });

    it('forbids a viewer from deleting a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .delete(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${viewer.token}`);

      expect(res.status).toBe(403);
    });

    it('forbids a non-member from deleting a task', async () => {
      const task = await createTaskAsOwner();

      const res = await request(app)
        .delete(`/api/boards/${board._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(res.status).toBe(403);
    });

    it('returns 404 for a task id that does not exist on the board', async () => {
      const res = await request(app)
        .delete(`/api/boards/${board._id}/tasks/64f0000000000000000000aa`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(404);
    });
  });
});
