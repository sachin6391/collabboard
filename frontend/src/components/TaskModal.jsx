import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { format } from 'date-fns';
import { FiX, FiMessageSquare, FiPaperclip, FiClock, FiUser, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';

const TaskModal = ({ task, onClose }) => {
  const { user } = useAuth();
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [taskData, setTaskData] = useState(task);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    
    setLoading(true);
    try {
      const response = await axios.post(`http://localhost:5000/api/tasks/${task._id}/comments`, {
        text: comment,
        attachments: []
      });
      setTaskData({
        ...taskData,
        comments: response.data
      });
      setComment('');
      toast.success('Comment added');
    } catch (error) {
      toast.error('Failed to add comment');
    } finally {
      setLoading(false);
    }
  };

  const priorityColors = {
    low: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    urgent: 'bg-red-100 text-red-800'
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-4 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{taskData.title}</h2>
            {taskData.priority && (
              <span className={`inline-block mt-2 px-2 py-1 rounded-full text-xs ${priorityColors[taskData.priority]}`}>
                {taskData.priority}
              </span>
            )}
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full">
            <FiX className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="md:col-span-2">
              {/* Description */}
              <div className="mb-6">
                <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
                <p className="text-gray-700">{taskData.description || 'No description provided'}</p>
              </div>

              {/* Comments */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <FiMessageSquare />
                  Comments ({taskData.comments?.length || 0})
                </h3>
                
                {/* Add Comment */}
                <form onSubmit={handleAddComment} className="mb-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Add a comment..."
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={loading || !comment.trim()}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                    >
                      <FiSend />
                    </button>
                  </div>
                </form>

                {/* Comments List */}
                <div className="space-y-4">
                  {taskData.comments?.map((comment) => (
                    <div key={comment._id} className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs">
                            {comment.user?.name?.charAt(0) || 'U'}
                          </div>
                          <span className="font-medium text-sm">{comment.user?.name}</span>
                          <span className="text-xs text-gray-500">
                            {format(new Date(comment.createdAt), 'MMM dd, yyyy HH:mm')}
                          </span>
                        </div>
                      </div>
                      <p className="text-gray-700 text-sm">{comment.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-4">
              {/* Details */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-semibold text-gray-900 mb-3">Details</h4>
                <div className="space-y-3">
                  {taskData.assignee && (
                    <div className="flex items-center gap-2 text-sm">
                      <FiUser className="text-gray-400" />
                      <span className="text-gray-700">Assignee: {taskData.assignee.name}</span>
                    </div>
                  )}
                  {taskData.dueDate && (
                    <div className="flex items-center gap-2 text-sm">
                      <FiClock className="text-gray-400" />
                      <span className="text-gray-700">Due: {format(new Date(taskData.dueDate), 'MMM dd, yyyy')}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Attachments */}
              {taskData.attachments?.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <FiPaperclip />
                    Attachments ({taskData.attachments.length})
                  </h4>
                  <div className="space-y-2">
                    {taskData.attachments.map((attachment, idx) => (
                      <div key={idx} className="text-sm">
                        <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                          {attachment.filename}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Labels */}
              {taskData.labels?.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold text-gray-900 mb-3">Labels</h4>
                  <div className="flex flex-wrap gap-2">
                    {taskData.labels.map((label, idx) => (
                      <span key={idx} className="px-2 py-1 bg-gray-200 text-gray-700 rounded-full text-xs">
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskModal;