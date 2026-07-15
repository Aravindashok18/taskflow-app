const http = require('http');
const { Server } = require('socket.io');
const { io: ioClient } = require('socket.io-client');
const request = require('supertest');

const createApp = require('../src/app');
const { registerSocketHandlers } = require('../src/sockets');
const User = require('../src/models/User');

describe('Real-time task broadcasts', () => {
  let httpServer;
  let io;
  let app;
  let baseUrl;
  let clientA;
  let clientB;

  beforeAll((done) => {
    app = createApp();
    httpServer = http.createServer(app);
    io = new Server(httpServer, { cors: { origin: '*' } });
    registerSocketHandlers(io);
    app.set('io', io);

    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      baseUrl = `http://localhost:${port}`;
      done();
    });
  });

  afterAll((done) => {
    if (clientA) clientA.close();
    if (clientB) clientB.close();
    io.close();
    httpServer.close(() => done());
  });

  afterEach(() => {
    if (clientA) clientA.close();
    if (clientB) clientB.close();
  });

  function waitForConnect(client) {
    return new Promise((resolve) => client.on('connect', resolve));
  }

  function waitForJoinAck(client, payload) {
    return new Promise((resolve, reject) => {
      client.emit('join', payload, (ack) => {
        if (ack.ok) resolve(ack);
        else reject(new Error(ack.message));
      });
    });
  }

  it('broadcasts task:created to a second connected client on the same board', async () => {
    const ownerEmail = `socket-owner-${Date.now()}@example.com`;
    const memberEmail = `socket-member-${Date.now()}@example.com`;

    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner',
      email: ownerEmail,
      password: 'password123'
    });
    const memberRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Member',
      email: memberEmail,
      password: 'password123'
    });

    const ownerToken = ownerRes.body.token;
    const memberToken = memberRes.body.token;

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Realtime Board' });
    const board = boardRes.body.board;

    await request(app)
      .post(`/api/boards/${board._id}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: memberEmail, role: 'viewer' });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    clientB = ioClient(baseUrl, { transports: ['websocket'] });

    await Promise.all([waitForConnect(clientA), waitForConnect(clientB)]);

    await waitForJoinAck(clientA, { token: ownerToken, boardId: board._id });
    await waitForJoinAck(clientB, { token: memberToken, boardId: board._id });

    const receivedEvent = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for task:created')), 5000);
      clientB.on('task:created', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    const columnId = board.columns[0]._id;
    const createRes = await request(app)
      .post(`/api/boards/${board._id}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Broadcast me', columnId });

    expect(createRes.status).toBe(201);

    const payload = await receivedEvent;

    expect(payload.task).toBeDefined();
    expect(payload.task.title).toBe('Broadcast me');
    expect(payload.task._id).toBe(createRes.body.task._id);
  }, 15000);

  it('rejects a join attempt with an invalid token', async () => {
    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    await expect(waitForJoinAck(clientA, { token: 'garbage', boardId: '64f0000000000000000000aa' })).rejects.toThrow();
  });

  it('rejects a join attempt missing boardId', async () => {
    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    await expect(waitForJoinAck(clientA, { token: 'sometoken' })).rejects.toThrow();
  });

  it('rejects a join attempt for a user who is not a board member', async () => {
    const outsiderRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Outsider',
      email: `socket-outsider-${Date.now()}@example.com`,
      password: 'password123'
    });
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner Two',
      email: `socket-owner2-${Date.now()}@example.com`,
      password: 'password123'
    });

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${ownerRes.body.token}`)
      .send({ title: 'Private Board' });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    await expect(
      waitForJoinAck(clientA, { token: outsiderRes.body.token, boardId: boardRes.body.board._id })
    ).rejects.toThrow();
  });

  it('rejects a join attempt for a board that does not exist', async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner Three',
      email: `socket-owner3-${Date.now()}@example.com`,
      password: 'password123'
    });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    await expect(
      waitForJoinAck(clientA, { token: ownerRes.body.token, boardId: '64f0000000000000000000aa' })
    ).rejects.toThrow();
  });

  it('rejects a join attempt when the token user no longer exists', async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner Five',
      email: `socket-owner5-${Date.now()}@example.com`,
      password: 'password123'
    });

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${ownerRes.body.token}`)
      .send({ title: 'Ghost Board' });

    await User.deleteOne({ _id: ownerRes.body.user._id });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    await expect(
      waitForJoinAck(clientA, { token: ownerRes.body.token, boardId: boardRes.body.board._id })
    ).rejects.toThrow();
  });

  it('does not throw when a join event is emitted without an acknowledgement callback', async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner Six',
      email: `socket-owner6-${Date.now()}@example.com`,
      password: 'password123'
    });

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${ownerRes.body.token}`)
      .send({ title: 'No Callback Board' });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);

    clientA.emit('join', { token: ownerRes.body.token, boardId: boardRes.body.board._id });

    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(clientA.connected).toBe(true);
  });

  it('allows a client to leave a board room without error', async () => {
    const ownerRes = await request(app).post('/api/auth/register').send({
      name: 'Socket Owner Four',
      email: `socket-owner4-${Date.now()}@example.com`,
      password: 'password123'
    });

    const boardRes = await request(app)
      .post('/api/boards')
      .set('Authorization', `Bearer ${ownerRes.body.token}`)
      .send({ title: 'Leave Board' });

    clientA = ioClient(baseUrl, { transports: ['websocket'] });
    await waitForConnect(clientA);
    await waitForJoinAck(clientA, { token: ownerRes.body.token, boardId: boardRes.body.board._id });

    clientA.emit('leave', { boardId: boardRes.body.board._id });
    clientA.emit('leave', {});

    await new Promise((resolve) => setTimeout(resolve, 100));
  });
});
