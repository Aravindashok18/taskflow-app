jest.mock('mongoose', () => ({
  set: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  connection: { readyState: 1 }
}));

const mongoose = require('mongoose');
const connectDB = require('../src/config/db');

describe('connectDB', () => {
  it('configures strictQuery and connects with the given uri', async () => {
    const uri = 'mongodb://localhost:27017/test-db';
    const connection = await connectDB(uri);

    expect(mongoose.set).toHaveBeenCalledWith('strictQuery', true);
    expect(mongoose.connect).toHaveBeenCalledWith(uri);
    expect(connection).toBe(mongoose.connection);
  });
});
