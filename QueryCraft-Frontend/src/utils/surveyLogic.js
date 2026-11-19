/**
 * Pure survey logic shared by the builder, the public form and the (mock) API.
 * When the real backend exists, the same rules must run on the server too:
 * never trust client-side validation alone.
 *
 * Survey schema
 * -------------
 * survey   = { id, title, description, status: 'draft' | 'published', questions: Question[] }
 * Question = {
 *   id, type: 'text' | 'single' | 'multi' | 'rating',
 *   label, required,
 *   options?: [{ id, label }],              // single + multi only
 *   condition: null | { questionId, operator, value }
 * }
 * Response answers = { [questionId]: string | optionId | optionId[] | number }
 */

export const QUESTION_TYPES = {
  text: { label: 'Text input' },
  single: { label: 'Multiple choice (single select)' },
  multi: { label: 'Checkboxes (multi-select)' },
  rating: { label: 'Rating (1-5)' },
};

export const MAX_TEXT_LENGTH = 2000;

export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

export const isChoice = (q) => q.type === 'single' || q.type === 'multi';

// Text answers are free-form, so they can't drive a condition.
export const canBeConditionSource = (q) => q.type !== 'text';

export function createQuestion(type) {
  const base = { id: uid('q'), type, label: '', required: false, condition: null };
  if (isChoice(base)) {
    return {
      ...base,
      options: [
        { id: uid('o'), label: 'Option 1' },
        { id: uid('o'), label: 'Option 2' },
      ],
    };
  }
  return base;
}

export const OPERATORS = {
  single: [
    { value: 'equals', label: 'is' },
    { value: 'not_equals', label: 'is not' },
  ],
  multi: [
    { value: 'includes', label: 'includes' },
    { value: 'not_includes', label: 'does not include' },
  ],
  rating: [
    { value: 'equals', label: 'is' },
    { value: 'not_equals', label: 'is not' },
    { value: 'gte', label: 'is at least' },
    { value: 'lte', label: 'is at most' },
  ],
};

/* ---------- Conditional logic ---------- */

const isEmpty = (a) =>
  a === undefined || a === null || a === '' || (Array.isArray(a) && a.length === 0);

export function conditionMatches(condition, answer) {
  // An unanswered source never triggers the question.
  if (isEmpty(answer)) return false;
  const { operator, value } = condition;
  switch (operator) {
    case 'equals':
      return String(answer) === String(value);
    case 'not_equals':
      return String(answer) !== String(value);
    case 'includes':
      return Array.isArray(answer) && answer.includes(value);
    case 'not_includes':
      return Array.isArray(answer) && !answer.includes(value);
    case 'gte':
      return Number(answer) >= Number(value);
    case 'lte':
      return Number(answer) <= Number(value);
    default:
      return false;
  }
}

/**
 * Walks the questions in order. A question is visible when it has no condition,
 * or its source question is itself visible AND the condition matches.
 * (Conditions may only point at EARLIER questions, so one pass is enough
 * and cycles are impossible.)
 */
export function getVisibleQuestions(questions, answers) {
  const visibleIds = new Set();
  const visible = [];
  for (const q of questions) {
    const c = q.condition;
    const show = !c || (visibleIds.has(c.questionId) && conditionMatches(c, answers[c.questionId]));
    if (show) {
      visibleIds.add(q.id);
      visible.push(q);
    }
  }
  return visible;
}

/* ---------- Response validation ---------- */

function checkType(q, a) {
  switch (q.type) {
    case 'text':
      if (typeof a !== 'string') return 'Enter your answer as text.';
      if (a.length > MAX_TEXT_LENGTH) return `Keep this under ${MAX_TEXT_LENGTH} characters.`;
      return null;
    case 'single':
      return q.options.some((o) => o.id === a) ? null : 'Choose one of the listed options.';
    case 'multi':
      return Array.isArray(a) && a.every((v) => q.options.some((o) => o.id === v))
        ? null
        : 'Choose only from the listed options.';
    case 'rating':
      return Number.isInteger(a) && a >= 1 && a <= 5 ? null : 'Choose a rating from 1 to 5.';
    default:
      return 'Unknown question type.';
  }
}

const isBlank = (q, a) => isEmpty(a) || (q.type === 'text' && String(a).trim() === '');

/** Only visible questions are validated. Returns { [questionId]: message }. */
export function validateAnswers(questions, answers) {
  const errors = {};
  for (const q of getVisibleQuestions(questions, answers)) {
    const a = answers[q.id];
    if (isBlank(q, a)) {
      if (q.required) errors[q.id] = 'This question is required.';
      continue;
    }
    const problem = checkType(q, a);
    if (problem) errors[q.id] = problem;
  }
  return errors;
}

/** Drops answers to hidden questions and blank answers; trims text. */
export function pickVisibleAnswers(questions, answers) {
  const result = {};
  for (const q of getVisibleQuestions(questions, answers)) {
    const a = answers[q.id];
    if (isBlank(q, a)) continue;
    result[q.id] = q.type === 'text' ? a.trim() : a;
  }
  return result;
}

/* ---------- Builder helpers ---------- */

/**
 * Keeps conditions valid after the admin reorders, removes or edits questions:
 * a condition must point at an EARLIER question, and (for choice questions)
 * at an option that still exists.
 */
export function cleanConditions(questions) {
  return questions.map((q, i) => {
    const c = q.condition;
    if (!c) return q;
    const source = questions.slice(0, i).find((s) => s.id === c.questionId);
    if (!source) return { ...q, condition: null };
    if (isChoice(source) && !source.options.some((o) => o.id === c.value)) {
      return { ...q, condition: null };
    }
    return q;
  });
}

export function validateSurveyDraft(survey) {
  const errors = { questions: {} };
  if (!survey.title.trim()) errors.title = 'Give your survey a title.';
  if (survey.questions.length === 0) errors.general = 'Add at least one question.';

  survey.questions.forEach((q, i) => {
    const e = {};
    if (!q.label.trim()) e.label = 'Write the question text.';

    if (isChoice(q)) {
      const labels = q.options.map((o) => o.label.trim());
      if (labels.some((l) => !l)) e.options = 'Fill in or remove empty options.';
      else if (labels.length < 2) e.options = 'Add at least two options.';
      else if (new Set(labels.map((l) => l.toLowerCase())).size !== labels.length) {
        e.options = 'Each option needs a different label.';
      }
    }

    if (q.condition) {
      const source = survey.questions.slice(0, i).find((s) => s.id === q.condition.questionId);
      if (!source || q.condition.value === '' || q.condition.value === undefined) {
        e.condition = 'Finish the condition or remove it.';
      }
    }

    if (Object.keys(e).length) errors.questions[q.id] = e;
  });

  errors.hasErrors = Boolean(
    errors.title || errors.general || Object.keys(errors.questions).length
  );
  return errors;
}
