import React, { useState, useEffect } from 'react';
import { chatAPI } from '../services/api';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';
import NewChatModal from './NewChatModal';

export default function ChatLayout({ user, rooms, setRooms, messages, setMessages, typingMap, userStatuses, onLogout }) {
  const [activeRoom, setActiveRoom] = useState(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [mobileView, setMobileView] = useState('sidebar');

  useEffect(() => {
    chatAPI.getRooms()
      .then(res => setRooms(res.data.rooms))
      .catch(console.error)
      .finally(() => setLoadingRooms(false));
  }, []);

  const handleSelectRoom = async (room) => {
    setActiveRoom(room);
    setMobileView('chat');

    if (!messages[room._id]) {
      try {
        const res = await chatAPI.getMessages(room._id);
        setMessages(prev => ({ ...prev, [room._id]: res.data.messages }));
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleRoomCreated = (room) => {
    setRooms(prev => {
      const exists = prev.find(r => r._id === room._id);
      if (exists) return prev;
      return [room, ...prev];
    });
    setShowNewChat(false);
    handleSelectRoom(room);
  };

  return (
    <div className="chat-layout">
      <div className={`sidebar-panel ${mobileView === 'sidebar' ? 'mobile-active' : ''}`}>
        <Sidebar
          user={user}
          rooms={rooms}
          activeRoom={activeRoom}
          loadingRooms={loadingRooms}
          userStatuses={userStatuses}
          messages={messages}
          onSelectRoom={handleSelectRoom}
          onNewChat={() => setShowNewChat(true)}
          onLogout={onLogout}
        />
      </div>

      <div className={`chat-panel ${mobileView === 'chat' ? 'mobile-active' : ''}`}>
        {activeRoom ? (
          <ChatWindow
            user={user}
            room={activeRoom}
            messages={messages[activeRoom._id] || []}
            typingUsers={typingMap[activeRoom._id] || []}
            userStatuses={userStatuses}
            onBack={() => setMobileView('sidebar')}
          />
        ) : (
          <div className="chat-empty">
            <div className="empty-icon">💬</div>
            <h2>Welcome to NexChat</h2>
            <p>Select a conversation or start a new one</p>
            <button className="btn-primary" onClick={() => setShowNewChat(true)}>
              Start Conversation
            </button>
          </div>
        )}
      </div>

      {showNewChat && (
        <NewChatModal
          currentUser={user}
          onClose={() => setShowNewChat(false)}
          onRoomCreated={handleRoomCreated}
        />
      )}
    </div>
  );
}