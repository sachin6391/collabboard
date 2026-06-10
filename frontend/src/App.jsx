import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'; // Remove Navigate
import { Toaster } from 'react-hot-toast';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import PrivateRoute from './components/PrivateRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Board from './pages/Board';
import Workspace from './pages/Workspace';

function App() {
  return (
   <GoogleOAuthProvider
  clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}
>
      <Router>
        <AuthProvider>
          <SocketProvider>
            <Toaster position="top-right" />
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
              <Route path="/workspace/:workspaceId" element={<PrivateRoute><Workspace /></PrivateRoute>} />
              <Route path="/board/:boardId" element={<PrivateRoute><Board /></PrivateRoute>} />
            </Routes>
          </SocketProvider>
        </AuthProvider>
      </Router>
    </GoogleOAuthProvider>
  );
}

export default App;