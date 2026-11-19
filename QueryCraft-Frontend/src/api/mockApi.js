/**
 * Mock API. It imitates a REST backend:
 *   - async functions with a small delay
 *   - JSON-only data persisted in localStorage
 *   - a fake JWT, checked on every admin call
 *   - 401 / 404 / 422 style errors
 *
 * Planned REST mapping (for the backend phase):
 *   auth.login(email, password)  POST   /api/auth/login
 *   auth.me()                    GET    /api/auth/me
 *   surveys.list()               GET    /api/surveys                    (admin)
 *   surveys.get(id)              GET    /api/surveys/:id                (admin)
 *   surveys.create(data)         POST   /api/surveys                    (admin)
 *   surveys.update(id, data)     PUT    /api/surveys/:id                (admin)
 *   surveys.remove(id)           DELETE /api/surveys/:id                (admin)
 *   surveys.getPublic(id)        GET    /api/public/surveys/:id
 *   responses.submit(id, ans)    POST   /api/public/surveys/:id/responses
 *   analytics.get(id)            GET    /api/surveys/:id/analytics      (admin)
 */
import { clearToken, getToken, setToken } from './token.js';
import { pickVisibleAnswers, uid, validateAnswers, validateSurveyDraft } from '../utils/surveyLogic.js';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const KEYS = { surveys: 'tally.surveys', responses: 'tally.responses' };
const DEMO_ADMIN = { id: 'u_admin', email: 'admin@example.com', password: 'admin123' };

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/* ---------- Fake JWT ---------- */

const encode = (obj) => btoa(JSON.stringify(obj));

function makeToken(user) {
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: user.id,
    email: user.email,
    role: 'admin',
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8,
  });
  return `${header}.${payload}.mock-signature`;
}

function readToken() {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

function requireAuth() {
  const payload = readToken();
  if (!payload) {
    clearToken();
    throw new ApiError(401, 'Your session has expired. Sign in again.');
  }
  return payload;
}

/* ---------- Seed data (first run only) ---------- */

function seedIfEmpty() {
  try {
    if (localStorage.getItem(KEYS.surveys) !== null) return;
    const now = Date.now();
    const day = 86400000;

    const survey = {
      id: 's_demo',
      title: 'Product feedback',
      description: 'Tell us how the product is working for you. It takes about two minutes.',
      status: 'published',
      createdAt: new Date(now - 7 * day).toISOString(),
      updatedAt: new Date(now - day).toISOString(),
      questions: [
        {
          id: 'q_used',
          type: 'single',
          label: 'Have you used the product before?',
          required: true,
          options: [
            { id: 'o_yes', label: 'Yes' },
            { id: 'o_no', label: 'No' },
          ],
          condition: null,
        },
        {
          id: 'q_rating',
          type: 'rating',
          label: 'How would you rate it overall?',
          required: true,
          condition: { questionId: 'q_used', operator: 'equals', value: 'o_yes' },
        },
        {
          id: 'q_features',
          type: 'multi',
          label: 'Which features do you use?',
          required: false,
          options: [
            { id: 'o_dash', label: 'Dashboards' },
            { id: 'o_export', label: 'Exports' },
            { id: 'o_api', label: 'API access' },
            { id: 'o_mobile', label: 'Mobile app' },
          ],
          condition: { questionId: 'q_used', operator: 'equals', value: 'o_yes' },
        },
        {
          id: 'q_why',
          type: 'text',
          label: 'What would make you want to try it?',
          required: false,
          condition: { questionId: 'q_used', operator: 'equals', value: 'o_no' },
        },
        {
          id: 'q_other',
          type: 'text',
          label: 'Anything else you want to tell us?',
          required: false,
          condition: null,
        },
      ],
    };

    const sampleAnswers = [
      { q_used: 'o_yes', q_rating: 5, q_features: ['o_dash', 'o_export'], q_other: 'Setup took five minutes.' },
      { q_used: 'o_yes', q_rating: 4, q_features: ['o_dash'] },
      { q_used: 'o_yes', q_rating: 3, q_features: ['o_api', 'o_mobile', 'o_dash'] },
      { q_used: 'o_no', q_why: "I wasn't sure it fit our workflow." },
      { q_used: 'o_yes', q_rating: 5, q_features: ['o_export'], q_other: 'Would love a dark mode.' },
      { q_used: 'o_no', q_why: 'A quick demo video.' },
    ];

    write(KEYS.surveys, [survey]);
    write(
      KEYS.responses,
      sampleAnswers.map((answers, i) => ({
        id: `r_seed${i + 1}`,
        surveyId: survey.id,
        submittedAt: new Date(now - (sampleAnswers.length - i) * day).toISOString(),
        answers,
      }))
    );
  } catch {
    /* storage unavailable: the app still works, nothing persists */
  }
}
seedIfEmpty();

/* ---------- Helpers ---------- */

const allSurveys = () => read(KEYS.surveys, []);
const allResponses = () => read(KEYS.responses, []);

function findSurvey(id) {
  const survey = allSurveys().find((s) => s.id === id);
  if (!survey) throw new ApiError(404, 'Survey not found.');
  return survey;
}

function pickSurveyFields(data) {
  return {
    title: data.title.trim(),
    description: (data.description || '').trim(),
    status: data.status === 'published' ? 'published' : 'draft',
    questions: data.questions,
  };
}

function assertValidSurvey(data) {
  const result = validateSurveyDraft(data);
  if (result.hasErrors) throw new ApiError(422, 'The survey has invalid fields.', result);
}

function buildAnalytics(survey, responses) {
  const sorted = [...responses].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const questions = survey.questions.map((q) => {
    const answered = sorted.filter((r) => r.answers[q.id] !== undefined);
    const base = { questionId: q.id, label: q.label, type: q.type, answered: answered.length };

    if (q.type === 'single' || q.type === 'multi') {
      const counts = Object.fromEntries(q.options.map((o) => [o.id, 0]));
      answered.forEach((r) => {
        const value = r.answers[q.id];
        (Array.isArray(value) ? value : [value]).forEach((id) => {
          if (id in counts) counts[id] += 1;
        });
      });
      return {
        ...base,
        options: q.options.map((o) => ({
          id: o.id,
          label: o.label,
          count: counts[o.id],
          percent: answered.length ? Math.round((counts[o.id] / answered.length) * 100) : 0,
        })),
      };
    }

    if (q.type === 'rating') {
      const values = answered.map((r) => r.answers[q.id]);
      const sum = values.reduce((total, v) => total + v, 0);
      return {
        ...base,
        average: values.length ? Math.round((sum / values.length) * 100) / 100 : null,
        distribution: [1, 2, 3, 4, 5].map((value) => ({
          value,
          count: values.filter((v) => v === value).length,
        })),
      };
    }

    return {
      ...base,
      answers: answered.map((r) => ({
        responseId: r.id,
        text: r.answers[q.id],
        submittedAt: r.submittedAt,
      })),
    };
  });

  return {
    surveyId: survey.id,
    title: survey.title,
    status: survey.status,
    totalResponses: sorted.length,
    questions,
  };
}

/* ---------- The API ---------- */

export const api = {
  auth: {
    async login(email, password) {
      await delay();
      if (email.trim().toLowerCase() !== DEMO_ADMIN.email || password !== DEMO_ADMIN.password) {
        throw new ApiError(401, 'Email or password is incorrect.');
      }
      const token = makeToken(DEMO_ADMIN);
      setToken(token);
      return { token, user: { id: DEMO_ADMIN.id, email: DEMO_ADMIN.email, role: 'admin' } };
    },
    async me() {
      await delay(100);
      const payload = readToken();
      if (!payload) {
        clearToken();
        return null;
      }
      return { id: payload.sub, email: payload.email, role: payload.role };
    },
    logout() {
      clearToken();
    },
  },

  surveys: {
    async list() {
      await delay();
      requireAuth();
      const responses = allResponses();
      return allSurveys()
        .map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          status: s.status,
          updatedAt: s.updatedAt,
          questionCount: s.questions.length,
          responseCount: responses.filter((r) => r.surveyId === s.id).length,
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async get(id) {
      await delay();
      requireAuth();
      return findSurvey(id);
    },

    async create(data) {
      await delay();
      requireAuth();
      assertValidSurvey(data);
      const now = new Date().toISOString();
      const survey = { id: uid('s'), ...pickSurveyFields(data), createdAt: now, updatedAt: now };
      write(KEYS.surveys, [...allSurveys(), survey]);
      return survey;
    },

    async update(id, data) {
      await delay();
      requireAuth();
      findSurvey(id);
      assertValidSurvey(data);
      let updated;
      write(
        KEYS.surveys,
        allSurveys().map((s) => {
          if (s.id !== id) return s;
          updated = { ...s, ...pickSurveyFields(data), updatedAt: new Date().toISOString() };
          return updated;
        })
      );
      return updated;
    },

    async remove(id) {
      await delay();
      requireAuth();
      findSurvey(id);
      write(KEYS.surveys, allSurveys().filter((s) => s.id !== id));
      write(KEYS.responses, allResponses().filter((r) => r.surveyId !== id));
    },

    // Public: no token needed, and drafts are invisible.
    async getPublic(id) {
      await delay();
      const survey = allSurveys().find((s) => s.id === id);
      if (!survey || survey.status !== 'published') {
        throw new ApiError(404, 'This survey is not available.');
      }
      const { id: sid, title, description, questions } = survey;
      return { id: sid, title, description, questions };
    },
  },

  responses: {
    // Public: validated again here, exactly like a real server must do.
    async submit(surveyId, answers) {
      await delay(400);
      const survey = allSurveys().find((s) => s.id === surveyId);
      if (!survey || survey.status !== 'published') {
        throw new ApiError(404, 'This survey is not available.');
      }
      const errors = validateAnswers(survey.questions, answers);
      if (Object.keys(errors).length) {
        throw new ApiError(422, 'Some answers need fixing.', errors);
      }
      const response = {
        id: uid('r'),
        surveyId,
        submittedAt: new Date().toISOString(),
        answers: pickVisibleAnswers(survey.questions, answers),
      };
      write(KEYS.responses, [...allResponses(), response]);
      return { id: response.id };
    },
  },

  analytics: {
    async get(surveyId) {
      await delay();
      requireAuth();
      const survey = findSurvey(surveyId);
      return buildAnalytics(survey, allResponses().filter((r) => r.surveyId === surveyId));
    },
  },
};
