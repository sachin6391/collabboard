import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DndContext, closestCenter, DragOverlay } from '@dnd-kit/core';
import axios from 'axios';
import { useSocket } from '../context/SocketContext';
import TaskCard from '../components/TaskCard';
import Column from '../components/Column';
import CreateTaskModal from '../components/CreateTaskModal';
import toast from 'react-hot-toast';

const Board = () => {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const socket = useSocket();
  const [board, setBoard] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState(null);
  const [activeTask, setActiveTask] = useState(null);

  const fetchBoard = useCallback(async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/boards/${boardId}`);
      setBoard(response.data);
      setColumns(response.data.columns);
    } catch (error) {
      toast.error('Failed to load board');
      navigate('/');
    }
  }, [boardId, navigate]);

  const fetchTasks = useCallback(async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/tasks/board/${boardId}`);
      setTasks(response.data);
    } catch (error) {
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    fetchBoard();
    fetchTasks();

    if (socket) {
      socket.emit('join-board', boardId);
      
      socket.on('task:created', (newTask) => {
        setTasks(prev => [...prev, newTask]);
        toast.success('Task created');
      });
      
      socket.on('task:updated', ({ taskId, updates }) => {
        setTasks(prev => prev.map(task => 
          task._id === taskId ? { ...task, ...updates } : task
        ));
      });
      
      socket.on('task:moved', ({ taskId, destinationColumnId, newIndex }) => {
        setTasks(prev => {
          const task = prev.find(t => t._id === taskId);
          const otherTasks = prev.filter(t => t._id !== taskId);
          
          const tasksInColumn = otherTasks.filter(t => t.columnId === destinationColumnId);
          tasksInColumn.splice(newIndex, 0, { ...task, columnId: destinationColumnId });
          
          const updatedTasks = [
            ...otherTasks.filter(t => t.columnId !== destinationColumnId),
            ...tasksInColumn,
          ];
          
          return updatedTasks;
        });
      });
      
      socket.on('task:deleted', (taskId) => {
        setTasks(prev => prev.filter(task => task._id !== taskId));
        toast.success('Task deleted');
      });
      
      socket.on('comment:added', ({ taskId, comment }) => {
        setTasks(prev => prev.map(task =>
          task._id === taskId
            ? { ...task, comments: [...task.comments, comment] }
            : task
        ));
      });

      return () => {
        socket.emit('leave-board', boardId);
        socket.off('task:created');
        socket.off('task:updated');
        socket.off('task:moved');
        socket.off('task:deleted');
        socket.off('comment:added');
      };
    }
  }, [boardId, socket, fetchBoard, fetchTasks]);

  const handleDragStart = (event) => {
    const { active } = event;
    const task = tasks.find(t => t._id === active.id);
    setActiveTask(task);
  };

 const handleDragEnd = async (event) => {
  const { active, over } = event;
  setActiveTask(null);

  if (!over) return;

  const taskId = active.id;

  // Find dragged task
  const draggedTask = tasks.find((t) => t._id === taskId);
  if (!draggedTask) return;

  let destinationColumnId = null;

  // Dropped on empty column area
  if (over.data?.current?.columnId) {
    destinationColumnId = over.data.current.columnId;
  }

  // Dropped on another task
  if (!destinationColumnId) {
    const targetTask = tasks.find((t) => t._id === over.id);
    if (targetTask) {
      destinationColumnId = targetTask.columnId;
    }
  }

  if (!destinationColumnId) return;

  // Same column
  if (draggedTask.columnId === destinationColumnId) {
    return;
  }

  const destinationTasks = tasks.filter(
    (t) => t.columnId === destinationColumnId
  );

  const newPosition = destinationTasks.length;

  // Update UI instantly
  setTasks((prev) =>
    prev.map((t) =>
      t._id === taskId
        ? {
            ...t,
            columnId: destinationColumnId,
            position: newPosition,
          }
        : t
    )
  );

  try {
    await axios.put(
      `http://localhost:5000/api/tasks/${taskId}`,
      {
        columnId: destinationColumnId,
        position: newPosition,
      }
    );

    if (socket) {
      socket.emit("task:move", {
        boardId,
        taskId,
        sourceColumnId: draggedTask.columnId,
        destinationColumnId,
        newIndex: newPosition,
      });
    }

    toast.success("Task moved");
  } catch (err) {
    console.error(err);
    toast.error("Failed to move task");
    fetchTasks();
  }
};

  const getTasksByColumn = (columnId) => {
    return tasks.filter(task => task.columnId === columnId).sort((a, b) => a.position - b.position);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{board?.name}</h1>
            <p className="text-gray-600">{board?.description}</p>
          </div>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
          >
            Back to Dashboard
          </button>
        </div>
      </header>

      {/* Board */}
      <div className="p-6 overflow-x-auto">
        <DndContext
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-6" style={{ minWidth: 'fit-content' }}>
            {columns.map((column) => (
              <Column
                key={column.id}
                column={column}
                tasks={getTasksByColumn(column.id)}
                onAddTask={() => {
                  setSelectedColumn(column.id);
                  setShowCreateModal(true);
                }}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? <TaskCard task={activeTask} isDragging /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <CreateTaskModal
          boardId={boardId}
          columnId={selectedColumn}
          onClose={() => setShowCreateModal(false)}
          onTaskCreated={(newTask) => {
            setTasks(prev => [...prev, newTask]);
          }}
        />
      )}
    </div>
  );
};

export default Board;