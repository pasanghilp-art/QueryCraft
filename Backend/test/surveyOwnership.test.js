import assert from 'node:assert/strict';
import test from 'node:test';
import Response from '../src/models/Response.js';
import Survey from '../src/models/Survey.js';
import { create, get, list, remove, update } from '../src/controllers/surveys.controller.js';

function replace(t, target, key, value) {
  const original = target[key];
  target[key] = value;
  t.after(() => {
    target[key] = original;
  });
}

function makeResponse() {
  return {
    json(body) {
      this.body = body;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    end() {
      return this;
    },
  };
}

function makeDraft() {
  return {
    title: 'Account survey',
    status: 'draft',
    questions: [{ id: 'q1', type: 'text', label: 'Feedback?', required: false }],
  };
}

test('creates surveys for the authenticated account', async (t) => {
  let created;
  replace(t, Survey, 'create', async (data) => {
    created = data;
    return { toObject: () => data };
  });

  const res = makeResponse();
  await create({ user: { id: 'account-b' }, body: makeDraft() }, res);

  assert.equal(created.ownerId, 'account-b');
  assert.equal(res.statusCode, 201);
});

test('lists only the authenticated account surveys and their response counts', async (t) => {
  let surveyFilter;
  let responseFilter;
  const surveys = [
    {
      id: 'survey-b',
      title: 'Account B survey',
      description: '',
      status: 'draft',
      questions: [],
    },
  ];
  replace(t, Survey, 'find', (filter) => {
    surveyFilter = filter;
    return { sort: () => ({ lean: async () => surveys }) };
  });
  replace(t, Response, 'aggregate', async (pipeline) => {
    responseFilter = pipeline[0].$match;
    return [{ _id: 'survey-b', count: 2 }];
  });

  const res = makeResponse();
  await list({ user: { id: 'account-b' } }, res);

  assert.deepEqual(surveyFilter, { ownerId: 'account-b' });
  assert.deepEqual(responseFilter, { surveyId: { $in: ['survey-b'] } });
  assert.equal(res.body[0].responseCount, 2);
});

test('prevents another account from reading, editing, or deleting a survey', async (t) => {
  const filters = [];
  replace(t, Survey, 'findOne', (filter) => {
    filters.push(filter);
    return { lean: async () => null };
  });
  replace(t, Survey, 'findOneAndUpdate', (filter) => {
    filters.push(filter);
    return { lean: async () => null };
  });
  replace(t, Survey, 'deleteOne', async (filter) => {
    filters.push(filter);
    return { deletedCount: 0 };
  });
  replace(t, Response, 'deleteMany', async () => {
    throw new Error('Responses should not be deleted for another account.');
  });

  const req = {
    user: { id: 'account-b' },
    params: { id: 'survey-a' },
    body: makeDraft(),
  };

  await assert.rejects(get(req, makeResponse()), (error) => error.status === 404);
  await assert.rejects(update(req, makeResponse()), (error) => error.status === 404);
  await assert.rejects(remove(req, makeResponse()), (error) => error.status === 404);

  assert.deepEqual(filters, [
    { id: 'survey-a', ownerId: 'account-b' },
    { id: 'survey-a', ownerId: 'account-b' },
    { id: 'survey-a', ownerId: 'account-b' },
  ]);
});
