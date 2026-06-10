const express = require('express');
const Board = require('../models/Board');
const Workspace = require('../models/Workspace');
const Task = require('../models/Task');
const { authMiddleware } = require('../middleware/auth.middleware');

const router = express.Router();

// Get all boards for a workspace
router.get('/workspace/:workspaceId', authMiddleware, async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    const boards = await Board.find({ workspace: workspace._id })
      .populate('createdBy', 'name email');
    
    res.json(boards);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create board
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, description, workspaceId, columns } = req.body;
    
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    const defaultColumns = columns || [
      { id: 'todo', title: 'To Do', order: 0 },
      { id: 'inprogress', title: 'In Progress', order: 1 },
      { id: 'review', title: 'Review', order: 2 },
      { id: 'done', title: 'Done', order: 3 },
    ];

    const board = new Board({
      name,
      description,
      workspace: workspaceId,
      columns: defaultColumns,
      createdBy: req.userId,
    });

    await board.save();
    workspace.boards.push(board._id);
    await workspace.save();

    res.status(201).json(board);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// Get single board
router.get('/:boardId', authMiddleware, async (req, res) => {
  try {
    const board = await Board.findById(req.params.boardId)
      .populate('createdBy', 'name email');

    if (!board) {
      return res.status(404).json({
        error: 'Board not found'
      });
    }

    res.json(board);

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});
// Update board
router.put('/:boardId', authMiddleware, async (req, res) => {
  try {
    const { name, description, columns } = req.body;
    const board = await Board.findByIdAndUpdate(
      req.params.boardId,
      { name, description, columns, updatedAt: Date.now() },
      { new: true }
    );
    res.json(board);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete board
router.delete('/:boardId', authMiddleware, async (req, res) => {
  try {
    await Task.deleteMany({ board: req.params.boardId });
    await Board.findByIdAndDelete(req.params.boardId);
    res.json({ message: 'Board deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;