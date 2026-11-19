export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const QUESTION_TYPES = new Set(['text', 'single', 'multi', 'rating']);
const EMPTY_ANSWERS = new Set([undefined, null, '']);

function isEmptyAnswer(value) {
  return EMPTY_ANSWERS.has(value) || (Array.isArray(value) && value.length === 0);
}

export function normalizeSurveyDraft(data) {
  const errors = { questions: {} };
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(422, 'The survey has invalid fields.', {
      ...errors,
      general: 'Survey data must be an object.',
      hasErrors: true,
    });
  }

  if (typeof data.title !== 'string' || !data.title.trim()) {
    errors.title = 'Give your survey a title.';
  }
  if (data.description !== undefined && typeof data.description !== 'string') {
    errors.description = 'Description must be text.';
  }
  if (data.status !== 'draft' && data.status !== 'published') {
    errors.status = 'Choose draft or published status.';
  }
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    errors.general = 'Add at least one question.';
  }

  const questions = Array.isArray(data.questions) ? data.questions : [];
  const seenQuestionIds = new Set();
  questions.forEach((question, index) => {
    const questionErrors = {};
    if (!question || typeof question !== 'object' || Array.isArray(question)) {
      errors.questions[`question-${index}`] = { label: 'Question data is invalid.' };
      return;
    }

    if (typeof question.id !== 'string' || !question.id.trim() || seenQuestionIds.has(question.id)) {
      questionErrors.label = 'Every question needs a unique id.';
    } else {
      seenQuestionIds.add(question.id);
    }
    if (!QUESTION_TYPES.has(question.type)) questionErrors.label = 'Choose a valid question type.';
    if (typeof question.label !== 'string' || !question.label.trim()) {
      questionErrors.label = 'Write the question text.';
    }
    if (question.label && question.label.length > 2000) {
      questionErrors.label = 'Keep the question under 2000 characters.';
    }
    if (typeof question.required !== 'boolean') {
      questionErrors.label = 'Question required setting must be true or false.';
    }

    if (question.type === 'single' || question.type === 'multi') {
      const options = Array.isArray(question.options) ? question.options : [];
      const labels = options.map((option) =>
        option && typeof option.label === 'string' ? option.label.trim() : ''
      );
      const optionIds = options.map((option) => option && option.id);
      if (options.length < 2) {
        questionErrors.options = 'Add at least two options.';
      } else if (labels.some((label) => !label)) {
        questionErrors.options = 'Fill in or remove empty options.';
      } else if (new Set(labels.map((label) => label.toLowerCase())).size !== labels.length) {
        questionErrors.options = 'Each option needs a different label.';
      } else if (
        optionIds.some((id) => typeof id !== 'string' || !id.trim()) ||
        new Set(optionIds).size !== optionIds.length
      ) {
        questionErrors.options = 'Every option needs a unique id.';
      }
    }

    if (question.condition !== null && question.condition !== undefined) {
      const condition = question.condition;
      const sourceIndex = questions.findIndex((candidate) => candidate?.id === condition?.questionId);
      const source = sourceIndex >= 0 && sourceIndex < index ? questions[sourceIndex] : null;
      if (!source || typeof condition !== 'object' || condition.value === undefined || condition.value === '') {
        questionErrors.condition = 'Finish the condition or remove it.';
      } else if (!['single', 'multi', 'rating'].includes(source.type)) {
        questionErrors.condition = 'Conditions must use an earlier choice or rating question.';
      } else {
        const validOperators = {
          single: ['equals', 'not_equals'],
          multi: ['includes', 'not_includes'],
          rating: ['equals', 'not_equals', 'gte', 'lte'],
        }[source.type];
        const validValue =
          source.type === 'rating'
            ? Number.isInteger(Number(condition.value)) &&
              Number(condition.value) >= 1 &&
              Number(condition.value) <= 5
            : source.options?.some((option) => option.id === condition.value);
        if (!validOperators.includes(condition.operator) || !validValue) {
          questionErrors.condition = 'Condition operator or value is invalid.';
        }
      }
    }

    if (Object.keys(questionErrors).length) {
      errors.questions[question.id || `question-${index}`] = questionErrors;
    }
  });

  if (questions.some((question) => question && typeof question === 'object' && question.condition)) {
    questions.forEach((question, index) => {
      if (!question?.condition) return;
      const sourceIndex = questions.findIndex((candidate) => candidate?.id === question.condition.questionId);
      if (sourceIndex >= index) {
        errors.questions[question.id || `question-${index}`] = {
          ...errors.questions[question.id || `question-${index}`],
          condition: 'Conditions can only refer to an earlier question.',
        };
      }
    });
  }

  if (Object.keys(errors).some((key) => key !== 'questions') || Object.keys(errors.questions).length) {
    errors.hasErrors = true;
    throw new HttpError(422, 'The survey has invalid fields.', errors);
  }

  return {
    title: data.title.trim(),
    description: (data.description || '').trim(),
    status: data.status,
    questions: questions.map((question) => ({
      id: question.id,
      type: question.type,
      label: question.label.trim(),
      required: question.required,
      ...(question.type === 'single' || question.type === 'multi'
        ? {
            options: question.options.map((option) => ({
              id: option.id,
              label: option.label.trim(),
            })),
          }
        : {}),
      condition: question.condition || null,
    })),
  };
}

function conditionMatches(condition, answer) {
  if (isEmptyAnswer(answer)) return false;
  switch (condition.operator) {
    case 'equals':
      return String(answer) === String(condition.value);
    case 'not_equals':
      return String(answer) !== String(condition.value);
    case 'includes':
      return Array.isArray(answer) && answer.includes(condition.value);
    case 'not_includes':
      return Array.isArray(answer) && !answer.includes(condition.value);
    case 'gte':
      return Number(answer) >= Number(condition.value);
    case 'lte':
      return Number(answer) <= Number(condition.value);
    default:
      return false;
  }
}

export function getVisibleQuestions(questions, answers) {
  const visibleIds = new Set();
  const visible = [];
  for (const question of questions) {
    const condition = question.condition;
    const show =
      !condition ||
      (visibleIds.has(condition.questionId) &&
        conditionMatches(condition, answers[condition.questionId]));
    if (show) {
      visibleIds.add(question.id);
      visible.push(question);
    }
  }
  return visible;
}

export function validateAndPickAnswers(questions, answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    throw new HttpError(422, 'Answers must be an object.', {});
  }

  const errors = {};
  const picked = {};
  for (const question of getVisibleQuestions(questions, answers)) {
    const answer = answers[question.id];
    if (isEmptyAnswer(answer) || (question.type === 'text' && typeof answer === 'string' && !answer.trim())) {
      if (question.required) errors[question.id] = 'This question is required.';
      continue;
    }

    let problem = null;
    if (question.type === 'text') {
      if (typeof answer !== 'string') problem = 'Enter your answer as text.';
      else if (answer.length > 2000) problem = 'Keep this under 2000 characters.';
    } else if (question.type === 'single') {
      if (!question.options.some((option) => option.id === answer)) {
        problem = 'Choose one of the listed options.';
      }
    } else if (question.type === 'multi') {
      if (
        !Array.isArray(answer) ||
        !answer.every((value) => question.options.some((option) => option.id === value))
      ) {
        problem = 'Choose only from the listed options.';
      }
    } else if (question.type === 'rating') {
      if (!Number.isInteger(answer) || answer < 1 || answer > 5) {
        problem = 'Choose a rating from 1 to 5.';
      }
    }

    if (problem) {
      errors[question.id] = problem;
    } else {
      picked[question.id] = question.type === 'text' ? answer.trim() : answer;
    }
  }

  if (Object.keys(errors).length) {
    throw new HttpError(422, 'Some answers need fixing.', errors);
  }
  return picked;
}
