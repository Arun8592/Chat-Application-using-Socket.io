import React, { useState, useEffect, useCallback } from 'react';
import { authAPI } from './services/api';
import { SocketProvider } from './context/SocketContext';
import AuthPage from './components/AuthPage';
import ChatLayout from './components/ChatLayout';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState([]);
  const [messages, setMessages] = useState({});
  const [typingMap, setTypingMap] = useState({});
  const [userStatuses, setUserStatuses] = useState({});

  useEffect(() => {
    if (token) {
      authAPI.me()
        .then(res => setUser(res.data.user))
        .catch(() => { localStorage.removeItem('token'); setToken(null); })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const handleAuth = (data) => {
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setRooms([]);
    setMessages({});
  };

  const handleMessage = useCallback((data) => {
    const { message, roomId } = data;
    setMessages(prev => ({
      ...prev,
      [roomId]: [...(prev[roomId] || []), message]
    }));
    setRooms(prev => prev.map(r =>
      r._id === roomId ? { ...r, lastMessage: message, updatedAt: new Date() } : r
    ).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
  }, []);

  const handleUserStatus = useCallback((data) => {
    setUserStatuses(prev => ({ ...prev, [data.userId]: { status: data.status, lastSeen: data.lastSeen } }));
  }, []);

  const handleTyping = useCallback((data) => {
    setTypingMap(prev => ({ ...prev, [data.roomId]: data.typingUsers }));
  }, []);

  const handleMessageDeleted = useCallback(({ messageId, roomId }) => {
    setMessages(prev => ({
      ...prev,
      [roomId]: (prev[roomId] || []).map(m =>
        m._id === messageId ? { ...m, deleted: true, content: 'Message deleted' } : m
      )
    }));
  }, []);

  const handleMessageEdited = useCallback(({ messageId, roomId, content }) => {
    setMessages(prev => ({
      ...prev,
      [roomId]: (prev[roomId] || []).map(m =>
        m._id === messageId ? { ...m, content, edited: true } : m
      )
    }));
  }, []);

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loader-ring"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user || !token) {
    return <AuthPage onAuth={handleAuth} />;
  }

  return (
    <SocketProvider
      token={token}
      onMessage={handleMessage}
      onUserStatus={handleUserStatus}
      onTyping={handleTyping}
      onMessageDeleted={handleMessageDeleted}
      onMessageEdited={handleMessageEdited}
    >
      <ChatLayout
        user={user}
        rooms={rooms}
        setRooms={setRooms}
        messages={messages}
        setMessages={setMessages}
        typingMap={typingMap}
        userStatuses={userStatuses}
        onLogout={handleLogout}
      />
    </SocketProvider>
  );
}

export default App;