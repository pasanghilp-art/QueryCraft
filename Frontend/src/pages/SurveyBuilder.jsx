import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import QuestionEditor from '../components/QuestionEditor.jsx';
import { ErrorMessage, Loading } from '../components/PageStatus.jsx';
import {
  QUESTION_TYPES,
  canBeConditionSource,
  cleanConditions,
  createQuestion,
  validateSurveyDraft,
} from '../utils/surveyLogic.js';
import s from './SurveyBuilder.module.css';

const emptySurvey = () => ({ title: '', description: '', status: 'draft', questions: [] });
const NO_ERRORS = { questions: {} };

export default function SurveyBuilder() {
  const { surveyId } = useParams();
  const isEdit = Boolean(surveyId);
  const navigate = useNavigate();

  const [survey, setSurvey] = useState(emptySurvey);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'error' | 'success', text }

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    api.surveys
      .get(surveyId)
      .then((data) => active && setSurvey(data))
      .catch((e) => active && setLoadError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [isEdit, surveyId]);

  // After the first failed save, errors update live as the admin fixes things.
  const errors = useMemo(
    () => (showErrors ? validateSurveyDraft(survey) : NO_ERRORS),
    [showErrors, survey]
  );

  const setField = (field, value) => {
    setSurvey((prev) => ({ ...prev, [field]: value }));
    setMessage(null);
  };

  // Every question change also re-validates conditions (they may only
  // point at earlier questions / existing options).
  const setQuestions = (update) => {
    setSurvey((prev) => ({ ...prev, questions: cleanConditions(update(prev.questions)) }));
    setMessage(null);
  };

  const addQuestion = (type) => setQuestions((qs) => [...qs, createQuestion(type)]);
  const changeQuestion = (id, patch) =>
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const removeQuestion = (id) => setQuestions((qs) => qs.filter((q) => q.id !== id));
  const moveQuestion = (index, direction) =>
    setQuestions((qs) => {
      const target = index + direction;
      if (target < 0 || target >= qs.length) return qs;
      const next = [...qs];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const save = async () => {
    const found = validateSurveyDraft(survey);
    setShowErrors(true);
    if (found.hasErrors) {
      setMessage({ type: 'error', text: 'Some fields need attention before this survey can be saved.' });
      return;
    }

    setSaving(true);
    setMessage(null);
    const payload = {
      title: survey.title.trim(),
      description: survey.description.trim(),
      status: survey.status,
      questions: survey.questions.map((q) => ({
        ...q,
        label: q.label.trim(),
        options: q.options ? q.options.map((o) => ({ ...o, label: o.label.trim() })) : undefined,
      })),
    };

    try {
      if (isEdit) {
        const saved = await api.surveys.update(surveyId, payload);
        setSurvey(saved);
        setShowErrors(false);
        setMessage({ type: 'success', text: 'Changes saved.' });
      } else {
        await api.surveys.create(payload);
        navigate('/admin');
      }
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading label="Loading survey..." />;
  if (loadError) return <ErrorMessage>{loadError}</ErrorMessage>;

  return (
    <div className={s.page}>
      <div className={s.top}>
        <div>
          <Link to="/admin" className={s.back}>
            Back to surveys
          </Link>
          <h1>{isEdit ? 'Edit survey' : 'New survey'}</h1>
        </div>
        <div className={s.actions}>
          {isEdit && survey.status === 'published' && (
            <a className="btn" href={`/s/${surveyId}`} target="_blank" rel="noreferrer">
              Open form
            </a>
          )}
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save survey'}
          </button>
        </div>
      </div>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={message.type === 'error' ? 'errorText' : s.success}
        >
          {message.text}
        </p>
      )}

      <section className={s.panel} aria-label="Survey details">
        <div>
          <label className="label" htmlFor="survey-title">
            Title
          </label>
          <input
            id="survey-title"
            className="input"
            value={survey.title}
            onChange={(e) => setField('title', e.target.value)}
            aria-invalid={Boolean(errors.title)}
            placeholder="e.g. Customer satisfaction survey"
          />
          {errors.title && (
            <p role="alert" className="errorText">
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="survey-description">
            Description
          </label>
          <textarea
            id="survey-description"
            className="input"
            value={survey.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Tell respondents what this survey is for and how long it takes."
          />
        </div>

        <label className={s.publish}>
          <input
            type="checkbox"
            checked={survey.status === 'published'}
            onChange={(e) => setField('status', e.target.checked ? 'published' : 'draft')}
          />
          <span>
            Published
            <span className="hint"> (anyone with the link can respond; drafts are hidden)</span>
          </span>
        </label>
      </section>

      <h2 className={s.sectionTitle}>Questions</h2>

      {errors.general && (
        <p role="alert" className="errorText">
          {errors.general}
        </p>
      )}

      {survey.questions.length === 0 ? (
        <p className={s.empty}>No questions yet. Add your first one below.</p>
      ) : (
        <ol className={s.questions}>
          {survey.questions.map((question, index) => (
            <li key={question.id}>
              <QuestionEditor
                question={question}
                index={index}
                total={survey.questions.length}
                sources={survey.questions
                  .slice(0, index)
                  .map((q, i) => ({ question: q, index: i }))
                  .filter(({ question: q }) => canBeConditionSource(q))}
                errors={errors.questions[question.id]}
                onChange={(patch) => changeQuestion(question.id, patch)}
                onRemove={() => removeQuestion(question.id)}
                onMove={(direction) => moveQuestion(index, direction)}
              />
            </li>
          ))}
        </ol>
      )}

      <div className={s.add}>
        <p className="label">Add a question</p>
        <div className={s.addButtons}>
          {Object.entries(QUESTION_TYPES).map(([type, { label }]) => (
            <button key={type} type="button" className="btn" onClick={() => addQuestion(type)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={s.footer}>
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : 'Save survey'}
        </button>
      </div>
    </div>
  );
}
