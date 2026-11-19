import { randomUUID } from 'node:crypto';
import Response from '../models/Response.js';
import Survey from '../models/Survey.js';
import { HttpError, validateAndPickAnswers } from '../utils/surveyValidation.js';

async function findPublishedSurvey(id) {
  const survey = await Survey.findOne({ id, status: 'published' }).lean();
  if (!survey) throw new HttpError(404, 'This survey is not available.');
  return survey;
}

export async function getSurvey(req, res) {
  const survey = await findPublishedSurvey(req.params.id);
  return res.json({
    id: survey.id,
    title: survey.title,
    description: survey.description,
    questions: survey.questions,
  });
}

export async function submitResponse(req, res) {
  const survey = await findPublishedSurvey(req.params.id);
  const answers = validateAndPickAnswers(survey.questions, req.body?.answers);
  const response = await Response.create({
    id: `r_${randomUUID().replace(/-/g, '')}`,
    surveyId: survey.id,
    answers,
  });
  return res.status(201).json({ id: response.id });
}