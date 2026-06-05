import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_SERVER_URL ? `${process.env.REACT_APP_SERVER_URL}/api` : '/api'
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  me: () => API.get('/auth/me'),
  searchUsers: (q) => API.get(`/auth/users/search?q=${q}`)
};

export const chatAPI = {
  getRooms: () => API.get('/chat/rooms'),
  createPrivateRoom: (userId) => API.post('/chat/rooms/private', { userId }),
  createGroupRoom: (data) => API.post('/chat/rooms/group', data),
  getMessages: (roomId, page = 1) => API.get(`/chat/rooms/${roomId}/messages?page=${page}&limit=50`),
  getRoom: (roomId) => API.get(`/chat/rooms/${roomId}`),
  addMembers: (roomId, userIds) => API.post(`/chat/rooms/${roomId}/members`, { userIds })
};

export default API;