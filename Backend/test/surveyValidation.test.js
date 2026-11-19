import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeSurveyDraft,
  validateAndPickAnswers,
} from '../src/utils/surveyValidation.js';
import { validateRegistration } from '../src/utils/authValidation.js';

function makeDraft() {
  return {
    title: ' Feedback ',
    description: '',
    status: 'published',
    questions: [
      {
        id: 'q_used',
        type: 'single',
        label: 'Used it?',
        required: true,
        options: [
          { id: 'yes', label: 'Yes' },
          { id: 'no', label: 'No' },
        ],
        condition: null,
      },
      {
        id: 'q_rating',
        type: 'rating',
        label: 'Rate it',
        required: true,
        condition: { questionId: 'q_used', operator: 'equals', value: 'yes' },
      },
    ],
  };
}

test('normalizes survey titles and validates condition ordering', () => {
  const survey = normalizeSurveyDraft(makeDraft());
  assert.equal(survey.title, 'Feedback');

  const invalid = makeDraft();
  invalid.questions[0].condition = {
    questionId: 'q_rating',
    operator: 'equals',
    value: 5,
  };
  assert.throws(
    () => normalizeSurveyDraft(invalid),
    (error) => error.status === 422 && Boolean(error.details.questions.q_used.condition)
  );
});

test('drops answers to hidden questions and keeps valid visible answers', () => {
  const survey = normalizeSurveyDraft(makeDraft());
  assert.deepEqual(
    validateAndPickAnswers(survey.questions, { q_used: 'no', q_rating: 'not a rating' }),
    { q_used: 'no' }
  );
  assert.deepEqual(
    validateAndPickAnswers(survey.questions, { q_used: 'yes', q_rating: 5 }),
    { q_used: 'yes', q_rating: 5 }
  );
});

test('rejects missing required visible answers with question-level details', () => {
  const survey = normalizeSurveyDraft(makeDraft());
  assert.throws(
    () => validateAndPickAnswers(survey.questions, { q_used: 'yes' }),
    (error) => error.status === 422 && error.details.q_rating === 'This question is required.'
  );
});

test('normalizes new account email and accepts passwords shorter than eight characters', () => {
  assert.deepEqual(validateRegistration({ email: ' New@Example.com ', password: 'short' }), {
    email: 'new@example.com',
    password: 'short',
  });
  assert.throws(
    () => validateRegistration({ email: 'new@example.com', password: '' }),
    (error) => error.status === 422
  );
});
