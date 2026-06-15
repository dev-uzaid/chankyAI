import axios from 'axios';

// Local token management
const getToken = () => localStorage.getItem('token');

// Axios client configured to talk to backend /api
const getBaseURL = () => {
  const base = import.meta.env.VITE_BASE44_APP_BASE_URL || '';
  if (base.startsWith('http://') || base.startsWith('https://')) {
    return `${base.replace(/\/$/, '')}/api`;
  }
  return '/api';
};

const api = axios.create({
  baseURL: getBaseURL(),
});

// Request interceptor to attach JWT headers automatically
api.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to format errors gracefully
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : 500;
    const data = error.response ? error.response.data : {};
    return Promise.reject({
      status,
      data,
      message: data.error || error.message || 'API Error',
    });
  }
);

// Compatibility adapter exposing the exact Base44 SDK interface
export const base44 = {
  auth: {
    me: async () => {
      const response = await api.get('/auth/me');
      return response.data;
    },
    login: async (email, password) => {
      const response = await api.post('/auth/login', { email, password });
      if (response.data.token) {
        localStorage.setItem('token', response.data.token);
      }
      return response.data;
    },
    register: async (name, email, password, role = 'user') => {
      const response = await api.post('/auth/register', { name, email, password, role });
      if (response.data.token) {
        localStorage.setItem('token', response.data.token);
      }
      return response.data;
    },
    logout: (shouldRedirect = true) => {
      localStorage.removeItem('token');
      if (shouldRedirect) {
        window.location.href = '/Login';
      }
    },
    redirectToLogin: () => {
      window.location.href = '/Login';
    },
  },
  // Proxy intercepts queries like base44.entities.Stock.list() and routes them to Express CRUD routers
  entities: new Proxy(
    {},
    {
      get: (target, entityName) => {
        return {
          list: async (sortBy, limit) => {
            const params = {};
            if (sortBy) params.sortBy = sortBy;
            if (limit) params.limit = limit;
            const response = await api.get(`/entities/${entityName}`, { params });
            return response.data;
          },
          filter: async (query, sortBy, limit) => {
            const response = await api.post(`/entities/${entityName}/filter`, {
              query,
              sortBy,
              limit,
            });
            return response.data;
          },
          create: async (data) => {
            const response = await api.post(`/entities/${entityName}`, data);
            return response.data;
          },
          update: async (id, data) => {
            const response = await api.put(`/entities/${entityName}/${id}`, data);
            return response.data;
          },
          delete: async (id) => {
            const response = await api.delete(`/entities/${entityName}/${id}`);
            return response.data;
          },
        };
      },
    }
  ),
  // Maps base44.functions.invoke() to our Node adapter controllers
  functions: {
    invoke: async (functionName, payload) => {
      const config = {};
      if (payload instanceof FormData) {
        config.headers = { 'Content-Type': 'multipart/form-data' };
      }
      const response = await api.post(`/functions/${functionName}`, payload, config);
      return { data: response.data };
    },
  },
  // Mock logging service to support legacy telemetry hooks
  appLogs: {
    logUserInApp: async (pageName) => {
      console.log(`[Activity Log] User navigated to page: ${pageName}`);
      return { success: true };
    },
  },
};
