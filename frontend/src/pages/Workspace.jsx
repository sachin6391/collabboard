import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiPlus, FiCopy, FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';

const Workspace = () => {
  const { workspaceId } = useParams();
  const navigate = useNavigate();

  const [workspace, setWorkspace] = useState(null);
  const [boards, setBoards] = useState([]);
  const [showCreateBoard, setShowCreateBoard] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const token = localStorage.getItem('token');

  const axiosConfig = {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };

  useEffect(() => {
    if (!token) {
      toast.error('Please login first');
      navigate('/login');
    }
  }, [token, navigate]);

  const fetchWorkspace = useCallback(async () => {
    try {
      const response = await axios.get(
        `http://localhost:5000/api/workspaces/${workspaceId}`,
        axiosConfig
      );

      console.log('Workspace:', response.data);
      setWorkspace(response.data);

    } catch (error) {
      console.error('WORKSPACE ERROR:', error.response?.data);

      toast.error(
        error.response?.data?.error || 'Failed to load workspace'
      );

      navigate('/');
    }
  }, [workspaceId, navigate]);

  const fetchBoards = useCallback(async () => {
    try {
      const response = await axios.get(
        `http://localhost:5000/api/boards/workspace/${workspaceId}`,
        axiosConfig
      );

      console.log('Boards:', response.data);
      setBoards(response.data);

    } catch (error) {
      console.error('BOARDS ERROR:', error.response?.data);

      toast.error(
        error.response?.data?.error || 'Failed to load boards'
      );
    }
  }, [workspaceId]);

  const fetchInviteCode = useCallback(async () => {
    try {
      const response = await axios.get(
        `http://localhost:5000/api/workspaces/${workspaceId}/invite`,
        axiosConfig
      );

      setInviteCode(response.data.inviteCode);

    } catch (error) {
      console.error('INVITE ERROR:', error.response?.data);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchWorkspace();
    fetchBoards();
    fetchInviteCode();
  }, [fetchWorkspace, fetchBoards, fetchInviteCode]);

  const createBoard = async (e) => {
    e.preventDefault();

    try {
      const response = await axios.post(
        'http://localhost:5000/api/boards',
        {
          name: newBoardName,
          description: newBoardDesc,
          workspaceId
        },
        axiosConfig
      );

      setBoards(prev => [...prev, response.data]);

      setShowCreateBoard(false);
      setNewBoardName('');
      setNewBoardDesc('');

      toast.success('Board created successfully');

    } catch (error) {
      console.error(
        'CREATE BOARD ERROR:',
        error.response?.data
      );

      toast.error(
        error.response?.data?.error || 'Failed to create board'
      );
    }
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(inviteCode);
    toast.success('Invite code copied');
  };

  if (workspace === null) {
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
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4 mb-2">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <FiArrowLeft />
              Back
            </button>

            <h1 className="text-2xl font-bold text-gray-900">
              {workspace.name}
            </h1>
          </div>

          <p className="text-gray-600 ml-8">
            {workspace.description}
          </p>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* Workspace Actions */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex justify-between items-center flex-wrap gap-4">

            <div>
              <h3 className="font-semibold text-gray-900 mb-1">
                Invite Members
              </h3>

              <div className="flex items-center gap-2">
                <code className="bg-gray-100 px-3 py-1 rounded font-mono text-sm">
                  {inviteCode}
                </code>

                <button
                  onClick={copyInviteCode}
                  className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                >
                  <FiCopy className="w-4 h-4" />
                  Copy
                </button>
              </div>
            </div>

            <button
              onClick={() => setShowCreateBoard(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <FiPlus />
              New Board
            </button>

          </div>
        </div>

        {/* Boards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

          {boards.map((board) => (
            <div
              key={board._id}
              onClick={() => navigate(`/board/${board._id}`)}
              className="bg-white rounded-lg shadow-md p-6 cursor-pointer hover:shadow-lg transition-shadow"
            >
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {board.name}
              </h3>

              <p className="text-gray-600 mb-4">
                {board.description || 'No description'}
              </p>

              <div className="text-sm text-gray-500">
                Created by {board.createdBy?.name || 'Unknown'}
              </div>
            </div>
          ))}

        </div>

        {boards.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">
              No boards yet. Create your first board!
            </p>
          </div>
        )}
      </div>

      {/* Create Board Modal */}
      {showCreateBoard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">

          <div className="bg-white rounded-lg p-6 w-96">

            <h2 className="text-2xl font-bold mb-4">
              Create Board
            </h2>

            <form onSubmit={createBoard}>

              <input
                type="text"
                placeholder="Board Name"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md mb-3"
                required
              />

              <textarea
                placeholder="Description (optional)"
                value={newBoardDesc}
                onChange={(e) => setNewBoardDesc(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md mb-4"
                rows="3"
              />

              <div className="flex gap-2">

                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700"
                >
                  Create
                </button>

                <button
                  type="button"
                  onClick={() => setShowCreateBoard(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-md hover:bg-gray-400"
                >
                  Cancel
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </div>
  );
};

export default Workspace;