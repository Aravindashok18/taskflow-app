const express = require('express');
const { body } = require('express-validator');
const {
  createTask,
  getBoardTasks,
  updateTask,
  moveTask,
  deleteTask
} = require('../controllers/taskController');
const { protect, requireBoardRole } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

router.use(protect);

router.get('/', requireBoardRole('owner', 'editor', 'viewer'), getBoardTasks);

router.post(
  '/',
  requireBoardRole('owner', 'editor'),
  [
    body('title').trim().notEmpty().withMessage('Task title is required'),
    body('columnId').notEmpty().withMessage('columnId is required'),
    body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority')
  ],
  createTask
);

router.patch(
  '/:taskId',
  requireBoardRole('owner', 'editor'),
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority')
  ],
  updateTask
);

router.patch(
  '/:taskId/move',
  requireBoardRole('owner', 'editor'),
  [
    body('columnId').notEmpty().withMessage('columnId is required'),
    body('order').isInt({ min: 0 }).withMessage('order must be a non-negative integer')
  ],
  moveTask
);

router.delete('/:taskId', requireBoardRole('owner', 'editor'), deleteTask);

module.exports = router;
