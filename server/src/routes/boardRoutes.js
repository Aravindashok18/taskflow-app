const express = require('express');
const { body } = require('express-validator');
const {
  createBoard,
  getMyBoards,
  getBoardById,
  updateBoard,
  deleteBoard,
  addMember,
  removeMember,
  updateMemberRole
} = require('../controllers/boardController');
const { protect, requireBoardRole } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [body('title').trim().notEmpty().withMessage('Board title is required')],
  createBoard
);

router.get('/', getMyBoards);

router.get('/:id', getBoardById);

router.patch(
  '/:id',
  requireBoardRole('owner', 'editor'),
  [body('title').optional().trim().notEmpty().withMessage('Title cannot be empty')],
  updateBoard
);

router.delete('/:id', requireBoardRole('owner'), deleteBoard);

router.post(
  '/:id/members',
  requireBoardRole('owner'),
  [
    body('email').isEmail().withMessage('A valid email is required'),
    body('role').optional().isIn(['owner', 'editor', 'viewer']).withMessage('Invalid role')
  ],
  addMember
);

router.delete('/:id/members/:userId', requireBoardRole('owner'), removeMember);

router.patch(
  '/:id/members/:userId',
  requireBoardRole('owner'),
  [body('role').isIn(['owner', 'editor', 'viewer']).withMessage('Invalid role')],
  updateMemberRole
);

module.exports = router;
