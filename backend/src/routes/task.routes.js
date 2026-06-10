const express = require('express');
const Task = require('../models/Task');
const Board = require('../models/Board');
const { authMiddleware } = require('../middleware/auth.middleware');
const { sendEmailNotification } = require('../utils/mail');

const router = express.Router();

// Get all tasks for a board
router.get('/board/:boardId', authMiddleware, async (req, res) => {
  try {
    const tasks = await Task.find({ board: req.params.boardId })
      .populate('assignee', 'name email avatar')
      .populate('comments.user', 'name email avatar')
      .sort('position');
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create task
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, description, boardId, columnId, assignee, priority, dueDate, labels } = req.body;
    
    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const taskCount = await Task.countDocuments({ board: boardId, columnId });
    
    const task = new Task({
      title,
      description,
      board: boardId,
      columnId,
      position: taskCount,
      assignee,
      priority,
      dueDate,
      labels,
      activityLog: [{
        action: 'created',
        user: req.userId,
        details: { title },
      }],
    });

    await task.save();
    board.tasks.push(task._id);
    await board.save();

    // Send email notification if assignee exists
    if (assignee) {
      await sendEmailNotification(assignee, 'Task Assigned', `You have been assigned to task: ${title}`);
    }

    const populatedTask = await Task.findById(task._id)
      .populate('assignee', 'name email avatar')
      .populate('comments.user', 'name email avatar');

    res.status(201).json(populatedTask);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update task
router.put('/:taskId', authMiddleware, async (req, res) => {
  try {
    const { title, description, status, columnId, position, assignee, priority, dueDate, labels } = req.body;
    
    const task = await Task.findByIdAndUpdate(
      req.params.taskId,
      {
        title,
        description,
        status,
        columnId,
        position,
        assignee,
        priority,
        dueDate,
        labels,
        updatedAt: Date.now(),
        $push: {
          activityLog: {
            action: 'updated',
            user: req.userId,
            details: req.body,
          },
        },
      },
      { new: true }
    ).populate('assignee', 'name email avatar')
     .populate('comments.user', 'name email avatar');

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add comment
router.post('/:taskId/comments', authMiddleware, async (req, res) => {
  try {
    const { text, attachments } = req.body;
    const task = await Task.findById(req.params.taskId);
    
    task.comments.push({
      user: req.userId,
      text,
      attachments: attachments || [],
    });
    
    task.activityLog.push({
      action: 'commented',
      user: req.userId,
      details: { comment: text },
    });
    
    await task.save();
    
    const updatedTask = await Task.findById(req.params.taskId)
      .populate('comments.user', 'name email avatar');
    
    res.json(updatedTask.comments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete task
router.delete('/:taskId', authMiddleware, async (req, res) => {
  try {
    await Task.findByIdAndDelete(req.params.taskId);
    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;