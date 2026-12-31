import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: BASE });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('jonayota_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Token missing or out of date: return to the login page
api.interceptors.response.use(undefined, err => {
  if (err.response?.status === 401 && err.config?.url !== '/login') {
    window.dispatchEvent(new Event('jonayota:signed-out'));
  }
  return Promise.reject(err);
});

export const getUploadSignature = () => api.post('/uploads/sign');
export const signIn = (password) => api.post('/login', { password });

export const getMemories = (filters = {}) => api.get('/memories', { params: filters });
export const getMemoryStats = () => api.get('/memories/stats');
export const createMemory = (data) => api.post('/memories', data);
export const updateMemory = (id, data) => api.put(`/memories/${id}`, data);
export const deleteMemory = (id) => api.delete(`/memories/${id}`);
export const deleteMemoryPhoto = (id, publicId) => api.delete(`/memories/${id}/photos/${encodeURIComponent(publicId)}`);
export const addComment = (id, author, text) => api.post(`/memories/${id}/comments`, { author, text });

export const getRestaurants = (filters = {}) => api.get('/restaurants', { params: filters });
export const getRestaurantCount = () => api.get('/restaurants/count');
export const createRestaurant = (data) => api.post('/restaurants', data);
export const updateRestaurant = (id, data) => api.put(`/restaurants/${id}`, data);
export const deleteRestaurantPhoto = (id, publicId) => api.delete(`/restaurants/${id}/photos/${encodeURIComponent(publicId)}`);
export const deleteRestaurant = (id) => api.delete(`/restaurants/${id}`);
