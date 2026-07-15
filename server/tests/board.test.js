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

describe('Board routes', () => {
  let owner;
  let editor;
  let viewer;
  let outsider;

  beforeEach(async () => {
    owner = await registerUser('Board Owner');
    editor = await registerUser('Board Editor');
    viewer = await registerUser('Board Viewer');
    outsider = await registerUser('Outsider');
  });

  async function createBoardAsOwner() {
    const res = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Sprint Board', description: 'Q1 sprint' });
    return res.body.board;
  }

  async function addMember(boardId, user, role) {
    return request(app)
      .post(`/api/boards/${boardId}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: user.user.email, role });
  }

  describe('POST /api/boards', () => {
    it('creates a board with the creator as owner', async () => {
      const res = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'New Board' });

      expect(res.status).toBe(201);
      expect(res.body.board.title).toBe('New Board');
      expect(res.body.board.members[0].role).toBe('owner');
      expect(res.body.board.columns.length).toBe(3);
    });

    it('rejects board creation without a title', async () => {
      const res = await request(app)
        .post('/api/boards')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ description: 'no title here' });

      expect(res.status).toBe(400);
    });

    it('rejects unauthenticated board creation', async () => {
      const res = await request(app).post('/api/boards').send({ title: 'Nope' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/boards', () => {
    it('lists boards the user owns or is a member of', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const ownerRes = await request(app)
        .get('/api/boards')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerRes.status).toBe(200);
      expect(ownerRes.body.boards.length).toBe(1);

      const editorRes = await request(app)
        .get('/api/boards')
        .set('Authorization', `Bearer ${editor.token}`);
      expect(editorRes.status).toBe(200);
      expect(editorRes.body.boards.length).toBe(1);

      const outsiderRes = await request(app)
        .get('/api/boards')
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderRes.status).toBe(200);
      expect(outsiderRes.body.boards.length).toBe(0);
    });
  });

  describe('GET /api/boards/:id', () => {
    it('allows a member to view the board', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .get(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(200);
      expect(res.body.role).toBe('owner');
    });

    it('returns 403 for a non-member', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .get(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(res.status).toBe(403);
    });

    it('returns 404 for a non-existent board id', async () => {
      const res = await request(app)
        .get('/api/boards/64f0000000000000000000aa')
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(404);
    });

    it('returns 400 for a malformed board id', async () => {
      const res = await request(app)
        .get('/api/boards/not-a-valid-id')
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/boards/:id', () => {
    it('allows the owner to update the board', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Renamed Board' });

      expect(res.status).toBe(200);
      expect(res.body.board.title).toBe('Renamed Board');
    });

    it('allows an editor to update the board', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${editor.token}`)
        .send({ title: 'Editor Renamed' });

      expect(res.status).toBe(200);
    });

    it('forbids a viewer from updating the board', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, viewer, 'viewer');

      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${viewer.token}`)
        .send({ title: 'Should Fail' });

      expect(res.status).toBe(403);
    });

    it('forbids a non-member from updating the board', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ title: 'Should Fail' });

      expect(res.status).toBe(403);
    });

    it('returns 404 when updating a board id that does not exist', async () => {
      const res = await request(app)
        .patch('/api/boards/64f0000000000000000000aa')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Should Fail' });

      expect(res.status).toBe(404);
    });

    it('returns 404 when the board id is malformed (requireBoardRole guard)', async () => {
      const res = await request(app)
        .patch('/api/boards/not-a-valid-id')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Should Fail' });

      expect(res.status).toBe(404);
    });

    it('rejects an update with an empty title', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: '   ' });

      expect(res.status).toBe(400);
    });

    it('allows updating description and columns', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          description: 'Updated description',
          columns: [
            { name: 'Backlog', order: 0 },
            { name: 'Done', order: 1 }
          ]
        });

      expect(res.status).toBe(200);
      expect(res.body.board.description).toBe('Updated description');
      expect(res.body.board.columns.length).toBe(2);
    });
  });

  describe('DELETE /api/boards/:id', () => {
    it('allows the owner to delete the board', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .delete(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(200);
    });

    it('forbids an editor from deleting the board', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .delete(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${editor.token}`);

      expect(res.status).toBe(403);
    });

    it('forbids a viewer from deleting the board', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, viewer, 'viewer');

      const res = await request(app)
        .delete(`/api/boards/${board._id}`)
        .set('Authorization', `Bearer ${viewer.token}`);

      expect(res.status).toBe(403);
    });
  });

  describe('Member management', () => {
    it('allows the owner to add a member', async () => {
      const board = await createBoardAsOwner();
      const res = await addMember(board._id, editor, 'editor');

      expect(res.status).toBe(200);
      expect(res.body.board.members.length).toBe(2);
    });

    it('rejects adding a member with a malformed email', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .post(`/api/boards/${board._id}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'not-an-email', role: 'editor' });

      expect(res.status).toBe(400);
    });

    it('defaults a newly added member to the viewer role when none is specified', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .post(`/api/boards/${board._id}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: editor.user.email });

      expect(res.status).toBe(200);
      const added = res.body.board.members.find(
        (m) => m.user === editor.user._id || m.user?._id === editor.user._id
      );
      expect(added.role).toBe('viewer');
    });

    it('rejects adding a member with an unknown email', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .post(`/api/boards/${board._id}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: uniqueEmail('ghost'), role: 'editor' });

      expect(res.status).toBe(404);
    });

    it('rejects adding a member who is already on the board', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await addMember(board._id, editor, 'viewer');
      expect(res.status).toBe(409);
    });

    it('forbids an editor from adding members', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .post(`/api/boards/${board._id}/members`)
        .set('Authorization', `Bearer ${editor.token}`)
        .send({ email: viewer.user.email, role: 'viewer' });

      expect(res.status).toBe(403);
    });

    it('allows the owner to update a member role', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .patch(`/api/boards/${board._id}/members/${editor.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ role: 'viewer' });

      expect(res.status).toBe(200);
      const updated = res.body.board.members.find((m) => m.user === editor.user._id || m.user?._id === editor.user._id);
      expect(updated.role).toBe('viewer');
    });

    it('rejects updating the role of a user who is not a member', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}/members/${editor.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ role: 'viewer' });

      expect(res.status).toBe(404);
    });

    it('rejects an invalid role value when updating a member', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .patch(`/api/boards/${board._id}/members/${editor.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ role: 'superadmin' });

      expect(res.status).toBe(400);
    });

    it('rejects changing the owner role', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .patch(`/api/boards/${board._id}/members/${owner.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ role: 'viewer' });

      expect(res.status).toBe(400);
    });

    it('allows the owner to remove a member', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .delete(`/api/boards/${board._id}/members/${editor.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(200);
      expect(res.body.board.members.length).toBe(1);
    });

    it('rejects removing the board owner', async () => {
      const board = await createBoardAsOwner();
      const res = await request(app)
        .delete(`/api/boards/${board._id}/members/${owner.user._id}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(res.status).toBe(400);
    });

    it('forbids a viewer from removing members', async () => {
      const board = await createBoardAsOwner();
      await addMember(board._id, viewer, 'viewer');
      await addMember(board._id, editor, 'editor');

      const res = await request(app)
        .delete(`/api/boards/${board._id}/members/${editor.user._id}`)
        .set('Authorization', `Bearer ${viewer.token}`);

      expect(res.status).toBe(403);
    });
  });
});
