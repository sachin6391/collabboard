const Task = require('../models/Task');
const Board = require('../models/Board');
const jwt = require('jsonwebtoken');

const connectedUsers = new Map();

const setupSocket = (io) => {
  // Authentication middleware for socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        console.log('No token provided for socket connection');
        return next(new Error('Authentication error: No token provided'));
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      console.log(`Socket authenticated for user: ${socket.userId}`);
      next();
    } catch (err) {
      console.error('Socket authentication error:', err.message);
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User ${socket.userId} connected with socket ID: ${socket.id}`);
    connectedUsers.set(socket.userId, socket.id);

    // Join board room
    socket.on('join-board', (boardId) => {
      socket.join(`board:${boardId}`);
      console.log(`User ${socket.userId} joined board ${boardId}`);
      
      // Notify others in the board that user joined
      socket.to(`board:${boardId}`).emit('user:joined', {
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Leave board room
    socket.on('leave-board', (boardId) => {
      socket.leave(`board:${boardId}`);
      console.log(`User ${socket.userId} left board ${boardId}`);
      
      // Notify others in the board that user left
      socket.to(`board:${boardId}`).emit('user:left', {
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Create new task
    socket.on('task:create', async (data) => {
      try {
        const { boardId, task } = data;
        
        // Emit to all clients in the board including sender
        io.to(`board:${boardId}`).emit('task:created', task);
        
        console.log(`Task created in board ${boardId}: ${task._id}`);
      } catch (error) {
        console.error('Error in task:create:', error);
        socket.emit('error', { message: 'Failed to create task' });
      }
    });

    // Update task
    socket.on('task:update', async (data) => {
      try {
        const { boardId, taskId, updates } = data;
        
        // Update in database
        const updatedTask = await Task.findByIdAndUpdate(
          taskId,
          { 
            ...updates,
            updatedAt: Date.now(),
            $push: {
              activityLog: {
                action: 'updated',
                user: socket.userId,
                details: updates,
                timestamp: new Date()
              }
            }
          },
          { new: true }
        ).populate('assignee', 'name email avatar')
         .populate('comments.user', 'name email avatar');
        
        if (updatedTask) {
          // Emit to all clients in the board
          io.to(`board:${boardId}`).emit('task:updated', { 
            taskId, 
            updates: updatedTask 
          });
        }
        
        console.log(`Task ${taskId} updated in board ${boardId}`);
      } catch (error) {
        console.error('Error in task:update:', error);
        socket.emit('error', { message: 'Failed to update task' });
      }
    });

    // Move task (drag and drop)
    socket.on('task:move', async (data) => {
      try {
        const { boardId, taskId, sourceColumnId, destinationColumnId, newIndex } = data;
        
        // Update task position and column in database
        const updatedTask = await Task.findByIdAndUpdate(
          taskId,
          {
            columnId: destinationColumnId,
            position: newIndex,
            status: destinationColumnId,
            updatedAt: Date.now(),
            $push: {
              activityLog: {
                action: 'moved',
                user: socket.userId,
                details: {
                  fromColumn: sourceColumnId,
                  toColumn: destinationColumnId
                },
                timestamp: new Date()
              }
            }
          },
          { new: true }
        );
        
        // Reorder other tasks in both columns
        if (updatedTask) {
          // Get all tasks in destination column
          const tasksInDestColumn = await Task.find({ 
            board: boardId, 
            columnId: destinationColumnId 
          }).sort('position');
          
          // Update positions of tasks after the inserted task
          for (let i = newIndex + 1; i < tasksInDestColumn.length; i++) {
            if (tasksInDestColumn[i]._id.toString() !== taskId) {
              tasksInDestColumn[i].position = i;
              await tasksInDestColumn[i].save();
            }
          }
          
          // Emit to all clients in the board
          io.to(`board:${boardId}`).emit('task:moved', {
            taskId,
            sourceColumnId,
            destinationColumnId,
            newIndex,
            task: updatedTask
          });
        }
        
        console.log(`Task ${taskId} moved in board ${boardId}`);
      } catch (error) {
        console.error('Error in task:move:', error);
        socket.emit('error', { message: 'Failed to move task' });
      }
    });

    // Delete task
    socket.on('task:delete', async (data) => {
      try {
        const { boardId, taskId } = data;
        
        // Delete from database
        await Task.findByIdAndDelete(taskId);
        
        // Remove task reference from board
        await Board.findByIdAndUpdate(boardId, {
          $pull: { tasks: taskId }
        });
        
        // Emit to all clients in the board
        io.to(`board:${boardId}`).emit('task:deleted', taskId);
        
        console.log(`Task ${taskId} deleted from board ${boardId}`);
      } catch (error) {
        console.error('Error in task:delete:', error);
        socket.emit('error', { message: 'Failed to delete task' });
      }
    });

    // Add comment to task
    socket.on('comment:add', async (data) => {
      try {
        const { boardId, taskId, comment } = data;
        
        // Add comment to database
        const task = await Task.findById(taskId);
        if (task) {
          task.comments.push({
            user: socket.userId,
            text: comment.text,
            attachments: comment.attachments || [],
            createdAt: new Date()
          });
          
          task.activityLog.push({
            action: 'commented',
            user: socket.userId,
            details: { comment: comment.text },
            timestamp: new Date()
          });
          
          await task.save();
          
          const populatedTask = await Task.findById(taskId)
            .populate('comments.user', 'name email avatar');
          
          const newComment = populatedTask.comments[populatedTask.comments.length - 1];
          
          // Emit to all clients in the board
          io.to(`board:${boardId}`).emit('comment:added', {
            taskId,
            comment: newComment
          });
        }
        
        console.log(`Comment added to task ${taskId} in board ${boardId}`);
      } catch (error) {
        console.error('Error in comment:add:', error);
        socket.emit('error', { message: 'Failed to add comment' });
      }
    });

    // Delete comment
    socket.on('comment:delete', async (data) => {
      try {
        const { boardId, taskId, commentId } = data;
        
        const task = await Task.findById(taskId);
        if (task) {
          task.comments = task.comments.filter(c => c._id.toString() !== commentId);
          await task.save();
          
          // Emit to all clients in the board
          io.to(`board:${boardId}`).emit('comment:deleted', {
            taskId,
            commentId
          });
        }
        
        console.log(`Comment deleted from task ${taskId}`);
      } catch (error) {
        console.error('Error in comment:delete:', error);
        socket.emit('error', { message: 'Failed to delete comment' });
      }
    });

    // Typing indicator - start typing
    socket.on('typing:start', (data) => {
      const { boardId, userName } = data;
      socket.to(`board:${boardId}`).emit('typing:started', {
        userId: socket.userId,
        userName: userName,
        timestamp: new Date()
      });
    });

    // Typing indicator - stop typing
    socket.on('typing:stop', (data) => {
      const { boardId } = data;
      socket.to(`board:${boardId}`).emit('typing:stopped', {
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Board update (column reorder, board settings change)
    socket.on('board:update', async (data) => {
      try {
        const { boardId, updates } = data;
        
        // Update board in database
        const updatedBoard = await Board.findByIdAndUpdate(
          boardId,
          {
            ...updates,
            updatedAt: Date.now()
          },
          { new: true }
        );
        
        // Emit to all clients in the board
        io.to(`board:${boardId}`).emit('board:updated', updatedBoard);
        
        console.log(`Board ${boardId} updated`);
      } catch (error) {
        console.error('Error in board:update:', error);
        socket.emit('error', { message: 'Failed to update board' });
      }
    });

    // Request board state (for new connections)
    socket.on('board:request-state', async (boardId) => {
      try {
        // Fetch current board state
        const board = await Board.findById(boardId)
          .populate('tasks')
          .populate('columns');
        
        const tasks = await Task.find({ board: boardId })
          .populate('assignee', 'name email avatar')
          .populate('comments.user', 'name email avatar');
        
        // Send state to requesting client only
        socket.emit('board:state', {
          board,
          tasks,
          onlineUsers: Array.from(connectedUsers.values())
        });
        
        console.log(`Board state sent to user ${socket.userId} for board ${boardId}`);
      } catch (error) {
        console.error('Error in board:request-state:', error);
        socket.emit('error', { message: 'Failed to get board state' });
      }
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`User ${socket.userId} disconnected`);
      connectedUsers.delete(socket.userId);
      
      // Notify all rooms that user disconnected
      socket.rooms.forEach(room => {
        if (room.startsWith('board:')) {
          socket.to(room).emit('user:disconnected', {
            userId: socket.userId,
            timestamp: new Date()
          });
        }
      });
    });

    // Error handling
    socket.on('error', (error) => {
      console.error(`Socket error for user ${socket.userId}:`, error);
    });
  });
};

// Helper function to get online users in a board
const getOnlineUsersInBoard = (boardId) => {
  const onlineUsers = [];
  for (const [userId, socketId] of connectedUsers.entries()) {
    const socket = io.sockets.sockets.get(socketId);
    if (socket && socket.rooms.has(`board:${boardId}`)) {
      onlineUsers.push(userId);
    }
  }
  return onlineUsers;
};

// Helper function to emit to all users in a board except sender
const emitToBoardExcept = (io, boardId, event, data, exceptSocketId) => {
  io.to(`board:${boardId}`).except(exceptSocketId).emit(event, data);
};

module.exports = { 
  setupSocket, 
  connectedUsers,
  getOnlineUsersInBoard,
  emitToBoardExcept 
};