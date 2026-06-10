const express = require('express');
const Workspace = require('../models/Workspace');
const User = require('../models/User');
const Board = require('../models/Board');
const { authMiddleware } = require('../middleware/auth.middleware');
const crypto = require('crypto');

const router = express.Router();

// Get all workspaces for current user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const workspaces = await Workspace.find({
      $or: [
        { owner: req.userId },
        { 'members.user': req.userId }
      ]
    }).populate('owner', 'name email')
      .populate('members.user', 'name email avatar');
    
    res.json(workspaces);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single workspace
router.get('/:workspaceId', authMiddleware, async (req, res) => {
  try {
    console.log('==============================');
    console.log('GET WORKSPACE API CALLED');
    console.log('Workspace ID:', req.params.workspaceId);
    console.log('Logged User ID:', req.userId);

    const workspace = await Workspace.findById(req.params.workspaceId)
      .populate('owner', 'name email')
      .populate('members.user', 'name email avatar')
      .populate('boards');

    console.log('Workspace Found:', !!workspace);

    if (!workspace) {
      console.log('Workspace not found');
      return res.status(404).json({
        error: 'Workspace not found'
      });
    }

 

    // Owner Id
    const ownerId = workspace.owner?._id
      ? workspace.owner._id.toString()
      : workspace.owner?.toString();

    console.log('Owner ID:', ownerId);

    // Member IDs
    const memberIds = workspace.members.map(member => {
      const memberId = member.user?._id
        ? member.user._id.toString()
        : member.user?.toString();

      return {
        memberId,
        role: member.role
      };
    });

   

    // Access Check
    const isOwner = ownerId === req.userId;

    const isMember = workspace.members.some(member => {
      const memberId = member.user?._id
        ? member.user._id.toString()
        : member.user?.toString();

      return memberId === req.userId;
    });


    const hasAccess = isOwner || isMember;


    if (!hasAccess) {
  
      return res.status(403).json({
        error: 'Access denied',
        debug: {
          loggedInUser: req.userId,
          ownerId,
          members: memberIds
        }
      });
    }


    res.json(workspace);

  } catch (error) {
    console.error('WORKSPACE FETCH ERROR');
    console.error(error);

    res.status(500).json({
      error: error.message,
      stack: error.stack
    });
  }
});
// Create workspace
router.post('/', authMiddleware, async (req, res) => {
  try {
    
console.log("Workspace Import =>", Workspace);
console.log("Type =>", typeof Workspace);
    const { name, description } = req.body;
    console.log(name , description)
    const inviteCode = crypto.randomBytes(8).toString('hex');
    
    const workspace = new Workspace({
      name,
      description,
      owner: req.userId,
      members: [{
        user: req.userId,
        role: 'owner'
      }],
      inviteCode
    });
    
    await workspace.save();
    
    // Add workspace to user's workspaces
    await User.findByIdAndUpdate(req.userId, {
      $push: { workspaces: workspace._id }
    });
    
    res.status(201).json(workspace);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update workspace
router.put('/:workspaceId', authMiddleware, async (req, res) => {
  try {
    const { name, description } = req.body;
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user is owner
    if (workspace.owner.toString() !== req.userId) {
      return res.status(403).json({ error: 'Only workspace owner can update' });
    }
    
    workspace.name = name || workspace.name;
    workspace.description = description;
    await workspace.save();
    
    res.json(workspace);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete workspace
router.delete('/:workspaceId', authMiddleware, async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user is owner
    if (workspace.owner.toString() !== req.userId) {
      return res.status(403).json({ error: 'Only workspace owner can delete' });
    }
    
    // Delete all boards in workspace
    await Board.deleteMany({ workspace: workspace._id });
    
    // Remove workspace from users
    await User.updateMany(
      { workspaces: workspace._id },
      { $pull: { workspaces: workspace._id } }
    );
    
    await workspace.deleteOne();
    
    res.json({ message: 'Workspace deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add member to workspace
router.post('/:workspaceId/members', authMiddleware, async (req, res) => {
  try {
    const { email, role } = req.body;
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user is owner or admin
    const userRole = workspace.members.find(m => m.user.toString() === req.userId)?.role;
    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only workspace owner can add members' });
    }
    
    const userToAdd = await User.findOne({ email });
    if (!userToAdd) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Check if already a member
    const isMember = workspace.members.some(m => m.user.toString() === userToAdd._id.toString());
    if (isMember) {
      return res.status(400).json({ error: 'User is already a member' });
    }
    
    workspace.members.push({
      user: userToAdd._id,
      role: role || 'member'
    });
    
    await workspace.save();
    
    // Add workspace to user's workspaces
    await User.findByIdAndUpdate(userToAdd._id, {
      $push: { workspaces: workspace._id }
    });
    
    res.json(workspace);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove member from workspace
router.delete('/:workspaceId/members/:userId', authMiddleware, async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user is owner
    if (workspace.owner.toString() !== req.userId) {
      return res.status(403).json({ error: 'Only workspace owner can remove members' });
    }
    
    workspace.members = workspace.members.filter(
      m => m.user.toString() !== req.params.userId
    );
    
    await workspace.save();
    
    // Remove workspace from user
    await User.findByIdAndUpdate(req.params.userId, {
      $pull: { workspaces: workspace._id }
    });
    
    res.json({ message: 'Member removed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Join workspace with invite code
router.post('/join', authMiddleware, async (req, res) => {
  try {
    const { inviteCode } = req.body;
    
    const workspace = await Workspace.findOne({ inviteCode });
    if (!workspace) {
      return res.status(404).json({ error: 'Invalid invite code' });
    }
    
    // Check if already a member
    const isMember = workspace.members.some(m => m.user.toString() === req.userId);
    if (isMember) {
      return res.status(400).json({ error: 'Already a member of this workspace' });
    }
    
    workspace.members.push({
      user: req.userId,
      role: 'member'
    });
    
    await workspace.save();
    
    // Add workspace to user's workspaces
    await User.findByIdAndUpdate(req.userId, {
      $push: { workspaces: workspace._id }
    });
    
    res.json({ message: 'Joined workspace successfully', workspace });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get workspace invite code
router.get('/:workspaceId/invite', authMiddleware, async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user has access
    const hasAccess = workspace.owner.toString() === req.userId || 
                     workspace.members.some(m => m.user.toString() === req.userId);
    
    if (!hasAccess) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    res.json({ inviteCode: workspace.inviteCode });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Regenerate invite code
router.post('/:workspaceId/regenerate-invite', authMiddleware, async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    
    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }
    
    // Check if user is owner
    if (workspace.owner.toString() !== req.userId) {
      return res.status(403).json({ error: 'Only workspace owner can regenerate invite code' });
    }
    
    workspace.inviteCode = crypto.randomBytes(8).toString('hex');
    await workspace.save();
    
    res.json({ inviteCode: workspace.inviteCode });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;