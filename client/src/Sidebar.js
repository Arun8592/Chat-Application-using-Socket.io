import React, { useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';

function getAvatar(name) {
  if (!name) return '?';
  return name.charAt(0).toUpperCase();
}

function formatTime(date) {
  if (!date) return '';
  const d = new Date(date);
  if (isToday(d)) return format(d, 'HH:mm');
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'dd/MM/yy');
}

function getRoomName(room, currentUserId) {
  if (room.type === 'group') return room.name;
  const other = room.members?.find(m => m.user?._id !== currentUserId);
  return other?.user?.username || 'Unknown';
}

function getStatus(room, currentUserId, userStatuses) {
  if (room.type === 'group') return null;
  const other = room.members?.find(m => m.user?._id !== currentUserId);
  if (!other) return null;
  const statusData = userStatuses[other.user?._id];
  return statusData?.status || other.user?.status || 'offline';
}

export default function Sidebar({ user, rooms, activeRoom, loadingRooms, userStatuses, messages, onSelectRoom, onNewChat, onLogout }) {
  const [search, setSearch] = useState('');

  const filtered = rooms.filter(r => {
    const name = getRoomName(r, user._id).toLowerCase();
    return name.includes(search.toLowerCase());
  });

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-user">
          <div className="avatar avatar-sm">
            {getAvatar(user.username)}
            <span className="status-dot online"></span>
          </div>
          <div className="user-info">
            <span className="username">{user.username}</span>
            <span className="user-email">{user.email}</span>
          </div>
        </div>
        <div className="sidebar-actions">
          <button className="icon-btn" onClick={onNewChat} title="New Chat">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12h14" strokeLinecap="round"/>
            </svg>
          </button>
          <button className="icon-btn" onClick={onLogout} title="Logout">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="search-bar">
        <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35" strokeLinecap="round"/>
        </svg>
        <input placeholder="Search conversations..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="rooms-list">
        {loadingRooms ? (
          <div className="rooms-loading">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="room-skeleton">
                <div className="skeleton-avatar"></div>
                <div className="skeleton-lines">
                  <div className="skeleton-line"></div>
                  <div className="skeleton-line short"></div>
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rooms-empty">
            <p>{search ? 'No results' : 'No conversations yet'}</p>
          </div>
        ) : (
          filtered.map(room => {
            const name = getRoomName(room, user._id);
            const status = getStatus(room, user._id, userStatuses);
            const lastMsg = room.lastMessage;
            const isActive = activeRoom?._id === room._id;
            const unread = (messages[room._id] || []).filter(
              m => m.sender?._id !== user._id && !m.readBy?.find(r => r.user === user._id)
            ).length;

            return (
              <div key={room._id} className={`room-item ${isActive ? 'active' : ''}`} onClick={() => onSelectRoom(room)}>
                <div className="avatar avatar-md">
                  {room.type === 'group' ? '👥' : getAvatar(name)}
                  {status && <span className={`status-dot ${status}`}></span>}
                </div>
                <div className="room-info">
                  <div className="room-top">
                    <span className="room-name">{name}</span>
                    {lastMsg && <span className="room-time">{formatTime(lastMsg.createdAt || room.updatedAt)}</span>}
                  </div>
                  <div className="room-bottom">
                    <span className="room-last-msg">
                      {lastMsg ? (lastMsg.deleted ? '🗑 Message deleted' : lastMsg.content?.substring(0, 40)) : 'No messages yet'}
                    </span>
                    {unread > 0 && <span className="unread-badge">{unread}</span>}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}