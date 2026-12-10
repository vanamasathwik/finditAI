import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('findit_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('findit_token');
      localStorage.removeItem('findit_user');
    }
    return Promise.reject(error);
  }
);

export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets and Money',
  'ID Cards',
  'Books and Stationery',
  'Bags',
  'Clothing',
  'Accessories',
  'Other',
];

export const CAMPUS_LOCATIONS = [
  'Central Library',
  'Computer Science Block',
  'Student Union Cafeteria',
  'Engineering Auditorium',
  'Main Security Gate',
  'Sports Complex',
  'Hostel Block A',
  'Science Lab Building',
];

export default api;

