const { notFound, errorHandler } = require('../src/middleware/errorHandler');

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

describe('errorHandler middleware', () => {
  it('responds with 404 for unmatched routes', () => {
    const req = { originalUrl: '/api/nowhere' };
    const res = mockRes();

    notFound(req, res, () => {});

    expect(res.statusCode).toBe(404);
    expect(res.payload.message).toMatch(/Route not found/);
  });

  it('formats mongoose ValidationError as 400', () => {
    const res = mockRes();
    const err = {
      name: 'ValidationError',
      errors: {
        title: { message: 'Title is required' }
      }
    };

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.payload.message).toBe('Title is required');
  });

  it('formats mongoose CastError as 400', () => {
    const res = mockRes();
    const err = { name: 'CastError', path: '_id', value: 'bad-id' };

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(400);
    expect(res.payload.message).toBe('Invalid _id: bad-id');
  });

  it('formats duplicate key errors as 409', () => {
    const res = mockRes();
    const err = { code: 11000, message: 'duplicate' };

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(409);
    expect(res.payload.message).toMatch(/already exists/);
  });

  it('defaults to 500 for unrecognized errors', () => {
    const res = mockRes();
    const err = new Error('Something exploded');

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(500);
    expect(res.payload.message).toBe('Something exploded');
  });

  it('uses the existing response status code when already non-200', () => {
    const res = mockRes();
    res.statusCode = 403;
    const err = new Error('Forbidden action');

    errorHandler(err, {}, res, () => {});

    expect(res.statusCode).toBe(403);
  });

  it('includes stack trace in development mode', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const res = mockRes();
    const err = new Error('Dev error');
    errorHandler(err, {}, res, () => {});

    expect(res.payload.stack).toBeDefined();

    process.env.NODE_ENV = originalEnv;
  });
});
