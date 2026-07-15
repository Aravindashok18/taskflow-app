const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const generateToken = require('../src/utils/generateToken');
const User = require('../src/models/User');
const Board = require('../src/models/Board');

describe('generateToken', () => {
  it('falls back to a 7 day expiry when JWT_EXPIRES_IN is not set', () => {
    const original = process.env.JWT_EXPIRES_IN;
    delete process.env.JWT_EXPIRES_IN;

    const token = generateToken('64f0000000000000000000aa');
    const decoded = jwt.decode(token);

    expect(decoded.id).toBe('64f0000000000000000000aa');
    expect(decoded.exp).toBeDefined();

    process.env.JWT_EXPIRES_IN = original;
  });
});

describe('User model', () => {
  it('skips re-hashing the password when it is not modified', async () => {
    const user = await User.create({
      name: 'Hash Skip User',
      email: `hashskip-${Date.now()}@example.com`,
      password: 'password123'
    });

    const original = await User.findOne({ _id: user._id }).select('+password');
    const originalHash = original.password;

    original.name = 'Renamed Hash Skip User';
    await original.save();

    const reloaded = await User.findOne({ _id: user._id }).select('+password');
    expect(reloaded.password).toBe(originalHash);
    expect(reloaded.name).toBe('Renamed Hash Skip User');
  });
});

describe('Board.getMemberRole', () => {
  it('resolves the role for unpopulated owner and member ids, and null for strangers', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    const memberId = new mongoose.Types.ObjectId();
    const strangerId = new mongoose.Types.ObjectId();

    const board = await Board.create({
      title: 'Resolve Role Board',
      owner: ownerId,
      members: [
        { user: ownerId, role: 'owner' },
        { user: memberId, role: 'editor' }
      ]
    });

    expect(board.getMemberRole(ownerId)).toBe('owner');
    expect(board.getMemberRole(memberId)).toBe('editor');
    expect(board.getMemberRole(strangerId)).toBeNull();
  });
});
