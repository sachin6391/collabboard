import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { format } from 'date-fns';
import { FiMessageSquare, FiPaperclip, FiClock, FiUser } from 'react-icons/fi';
import TaskModal from './TaskModal';

const TaskCard = ({ task, isDragging }) => {
  const [showModal, setShowModal] = useState(false);
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: task._id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging || isSortableDragging ? 0.5 : 1,
  };

  const priorityColors = {
    low: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    urgent: 'bg-red-100 text-red-800',
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={() => setShowModal(true)}
        className="bg-white rounded-lg shadow-sm p-4 mb-3 cursor-pointer hover:shadow-md transition-shadow"
      >
        <h3 className="font-medium text-gray-900 mb-2">{task.title}</h3>
        
        {task.description && (
          <p className="text-sm text-gray-600 mb-3 line-clamp-2">{task.description}</p>
        )}

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            {task.priority && (
              <span className={`px-2 py-1 rounded-full ${priorityColors[task.priority]}`}>
                {task.priority}
              </span>
            )}
            
            {task.labels && task.labels.slice(0, 2).map((label, idx) => (
              <span
                key={idx}
                className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full"
              >
                {label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 text-gray-500">
            {task.comments?.length > 0 && (
              <span className="flex items-center gap-1">
                <FiMessageSquare className="w-3 h-3" />
                {task.comments.length}
              </span>
            )}
            
            {task.attachments?.length > 0 && (
              <span className="flex items-center gap-1">
                <FiPaperclip className="w-3 h-3" />
                {task.attachments.length}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs">
          {task.assignee && (
            <div className="flex items-center gap-1">
              <FiUser className="w-3 h-3 text-gray-400" />
              <span className="text-gray-600">{task.assignee.name}</span>
            </div>
          )}
          
          {task.dueDate && (
            <div className={`flex items-center gap-1 ${isOverdue ? 'text-red-500' : 'text-gray-500'}`}>
              <FiClock className="w-3 h-3" />
              <span>{format(new Date(task.dueDate), 'MMM dd')}</span>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <TaskModal task={task} onClose={() => setShowModal(false)} />
      )}
    </>
  );
};

export default TaskCard;