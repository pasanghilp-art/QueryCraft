import { randomUUID } from 'node:crypto';
import Response from '../models/Response.js';
import Survey from '../models/Survey.js';
import { HttpError, normalizeSurveyDraft } from '../utils/surveyValidation.js';

function createId(prefix) {
  return `${prefix}_${randomUUID().replace(/-/g, '')}`;
}

async function findSurvey(id, ownerId) {
  const survey = await Survey.findOne({ id, ownerId }).lean();
  if (!survey) throw new HttpError(404, 'Survey not found.');
  return survey;
}

export async function list(req, res) {
  const surveys = await Survey.find({ ownerId: req.user.id }).sort({ updatedAt: -1 }).lean();
  const surveyIds = surveys.map((survey) => survey.id);
  const counts = surveyIds.length
    ? await Response.aggregate([
        { $match: { surveyId: { $in: surveyIds } } },
        { $group: { _id: '$surveyId', count: { $sum: 1 } } },
      ])
    : [];
  const responseCounts = new Map(counts.map((entry) => [entry._id, entry.count]));
  return res.json(
    surveys.map((survey) => ({
      id: survey.id,
      title: survey.title,
      description: survey.description,
      status: survey.status,
      updatedAt: survey.updatedAt,
      questionCount: survey.questions.length,
      responseCount: responseCounts.get(survey.id) || 0,
    }))
  );
}

export async function get(req, res) {
  return res.json(await findSurvey(req.params.id, req.user.id));
}

export async function create(req, res) {
  const survey = await Survey.create({
    id: createId('s'),
    ownerId: req.user.id,
    ...normalizeSurveyDraft(req.body),
  });
  return res.status(201).json(survey.toObject());
}

export async function update(req, res) {
  const data = normalizeSurveyDraft(req.body);
  const survey = await Survey.findOneAndUpdate(
    { id: req.params.id, ownerId: req.user.id },
    { $set: data },
    { new: true, runValidators: true }
  ).lean();
  if (!survey) throw new HttpError(404, 'Survey not found.');
  return res.json(survey);
}

export async function remove(req, res) {
  const result = await Survey.deleteOne({ id: req.params.id, ownerId: req.user.id });
  if (!result.deletedCount) throw new HttpError(404, 'Survey not found.');
  await Response.deleteMany({ surveyId: req.params.id });
  return res.status(204).end();
}

export async function analytics(req, res) {
  const survey = await findSurvey(req.params.id, req.user.id);
  const responses = await Response.find({ surveyId: survey.id }).sort({ submittedAt: -1 }).lean();
  const questions = survey.questions.map((question) => {
    const answered = responses.filter(
      (response) => response.answers[question.id] !== undefined
    );
    const base = {
      questionId: question.id,
      label: question.label,
      type: question.type,
      answered: answered.length,
    };

    if (question.type === 'single' || question.type === 'multi') {
      const counts = Object.fromEntries(question.options.map((option) => [option.id, 0]));
      for (const response of answered) {
        const answer = response.answers[question.id];
        for (const optionId of Array.isArray(answer) ? answer : [answer]) {
          if (Object.hasOwn(counts, optionId)) counts[optionId] += 1;
        }
      }
      return {
        ...base,
        options: question.options.map((option) => ({
          id: option.id,
          label: option.label,
          count: counts[option.id],
          percent: answered.length ? Math.round((counts[option.id] / answered.length) * 100) : 0,
        })),
      };
    }

    if (question.type === 'rating') {
      const values = answered.map((response) => response.answers[question.id]);
      const sum = values.reduce((total, value) => total + value, 0);
      return {
        ...base,
        average: values.length ? Math.round((sum / values.length) * 100) / 100 : null,
        distribution: [1, 2, 3, 4, 5].map((value) => ({
          value,
          count: values.filter((answer) => answer === value).length,
        })),
      };
    }

    return {
      ...base,
      answers: answered.map((response) => ({
        responseId: response.id,
        text: response.answers[question.id],
        submittedAt: response.submittedAt,
      })),
    };
  });

  return res.json({
    surveyId: survey.id,
    title: survey.title,
    status: survey.status,
    totalResponses: responses.length,
    questions,
  });
}