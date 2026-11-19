import { clearToken, getToken, setToken } from './token.js';

const API_URL = (
  import.meta.env.VITE_API_URL || 'https://querycraft-ifxv.onrender.com/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { body, ...options } = {}) {
  const headers = { Accept: 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const hasBody = body !== undefined;
  if (hasBody) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json();

  if (!response.ok) {
    if (response.status === 401) clearToken();
    throw new ApiError(
      response.status,
      data?.message || response.statusText || 'The request failed.',
      data?.details
    );
  }
  return data;
}

const surveyPath = (id) => `/surveys/${encodeURIComponent(id)}`;
const publicSurveyPath = (id) => `/public/surveys/${encodeURIComponent(id)}`;

export const api = {
  auth: {
    signup(email, password) {
      return request('/auth/signup', {
        method: 'POST',
        body: { email, password },
      });
    },
    async login(email, password) {
      const result = await request('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (!result?.token || !result.user) {
        throw new ApiError(502, 'The server returned an invalid login response.');
      }
      setToken(result.token);
      return result;
    },
    async me() {
      if (!getToken()) return null;
      return request('/auth/me');
    },
    logout() {
      clearToken();
    },
  },

  surveys: {
    list() {
      return request('/surveys');
    },
    get(id) {
      return request(surveyPath(id));
    },
    create(data) {
      return request('/surveys', { method: 'POST', body: data });
    },
    update(id, data) {
      return request(surveyPath(id), { method: 'PUT', body: data });
    },
    remove(id) {
      return request(surveyPath(id), { method: 'DELETE' });
    },
    getPublic(id) {
      return request(publicSurveyPath(id));
    },
  },

  responses: {
    submit(surveyId, answers) {
      return request(`${publicSurveyPath(surveyId)}/responses`, {
        method: 'POST',
        body: { answers },
      });
    },
  },

  analytics: {
    get(surveyId) {
      return request(`${surveyPath(surveyId)}/analytics`);
    },
  },
};