import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children, token, onMessage, onUserStatus, onTyping, onMessageDeleted, onMessageEdited, onMessageRead }) => {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token) return;

    const socket = io(process.env.REACT_APP_SERVER_URL || 'http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      setConnected(true);
      console.log('Socket connected');
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('message:new', (data) => onMessage && onMessage(data));
    socket.on('user:status', (data) => onUserStatus && onUserStatus(data));
    socket.on('typing:update', (data) => onTyping && onTyping(data));
    socket.on('message:deleted', (data) => onMessageDeleted && onMessageDeleted(data));
    socket.on('message:edited', (data) => onMessageEdited && onMessageEdited(data));
    socket.on('message:read', (data) => onMessageRead && onMessageRead(data));

    socketRef.current = socket;

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const sendMessage = (roomId, content, type = 'text', replyTo = null) => {
    socketRef.current?.emit('message:send', { roomId, content, type, replyTo });
  };

  const startTyping = (roomId) => socketRef.current?.emit('typing:start', { roomId });
  const stopTyping = (roomId) => socketRef.current?.emit('typing:stop', { roomId });
  const deleteMessage = (messageId, roomId) => socketRef.current?.emit('message:delete', { messageId, roomId });
  const editMessage = (messageId, roomId, content) => socketRef.current?.emit('message:edit', { messageId, roomId, content });
  const markRead = (roomId, messageIds) => socketRef.current?.emit('message:read', { roomId, messageIds });
  const joinRoom = (roomId) => socketRef.current?.emit('room:join', { roomId });

  return (
    <SocketContext.Provider value={{ connected, sendMessage, startTyping, stopTyping, deleteMessage, editMessage, markRead, joinRoom }}>
      {children}
    </SocketContext.Provider>
  );
};