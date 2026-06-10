import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import TaskCard from './TaskCard';
import { FiPlus } from 'react-icons/fi';

const Column = ({ column, tasks, onAddTask }) => {
  const { setNodeRef } = useDroppable({
    id: column.id,
    data: { columnId: column.id },
  });

  const columnColors = {
    todo: 'bg-gray-50 border-gray-200',
    inprogress: 'bg-blue-50 border-blue-200',
    review: 'bg-yellow-50 border-yellow-200',
    done: 'bg-green-50 border-green-200',
  };

  const titleColors = {
    todo: 'text-gray-700',
    inprogress: 'text-blue-700',
    review: 'text-yellow-700',
    done: 'text-green-700',
  };

  const taskIds = tasks.map(task => task._id);

  return (
    <div className="flex-shrink-0 w-80">
      <div className={`rounded-lg border-2 ${columnColors[column.id]} p-4`}>
        <div className="flex justify-between items-center mb-4">
          <h2 className={`font-semibold ${titleColors[column.id]}`}>
            {column.title}
            <span className="ml-2 text-sm text-gray-500">({tasks.length})</span>
          </h2>
          <button
            onClick={onAddTask}
            className="p-1 hover:bg-gray-200 rounded-full transition-colors"
          >
            <FiPlus className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div
          ref={setNodeRef}
          className="min-h-[500px]"
        >
          <SortableContext
            items={taskIds}
            strategy={verticalListSortingStrategy}
          >
            {tasks.map((task) => (
              <TaskCard key={task._id} task={task} />
            ))}
          </SortableContext>
          
          {tasks.length === 0 && (
            <div className="text-center py-8 text-gray-400 text-sm">
              No tasks yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Column;