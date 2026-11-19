import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import QuestionRenderer from '../components/QuestionRenderer.jsx';
import { ErrorMessage, Loading } from '../components/PageStatus.jsx';
import { getVisibleQuestions, validateAnswers } from '../utils/surveyLogic.js';
import s from './SurveyForm.module.css';

/** Public survey page. No login required. */
export default function SurveyForm() {
  const { surveyId } = useParams();
  const [survey, setSurvey] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    api.surveys
      .getPublic(surveyId)
      .then((data) => active && setSurvey(data))
      .catch((e) => active && setLoadError(e.message));
    return () => {
      active = false;
    };
  }, [surveyId]);

  // Questions are rendered from the schema; conditions decide which are visible.
  const visible = useMemo(
    () => (survey ? getVisibleQuestions(survey.questions, answers) : []),
    [survey, answers]
  );

  const setAnswer = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setErrors((prev) => {
      if (!prev[questionId]) return prev;
      const { [questionId]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const focusQuestion = (questionId) => {
    const el = document.getElementById(`q-${questionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const found = validateAnswers(survey.questions, answers);
    setErrors(found);
    const firstInvalid = visible.find((q) => found[q.id]);
    if (firstInvalid) {
      focusQuestion(firstInvalid.id);
      return;
    }

    setSubmitting(true);
    try {
      await api.responses.submit(survey.id, answers);
      setSubmitted(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err instanceof ApiError && err.status === 422 && err.details) {
        setErrors(err.details);
        setSubmitError('Some answers need fixing before you can submit.');
      } else {
        setSubmitError(err.message || 'Something went wrong. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setAnswers({});
    setErrors({});
    setSubmitted(false);
  };

  if (loadError) {
    return (
      <main className={s.page}>
        <div className={s.sheet}>
          <h1>Survey unavailable</h1>
          <ErrorMessage>{loadError}</ErrorMessage>
        </div>
      </main>
    );
  }
  if (!survey) return <Loading label="Loading survey..." />;

  if (submitted) {
    return (
      <main className={s.page}>
        <div className={s.sheet}>
          <h1>Thanks, your response is in.</h1>
          <p className="hint" style={{ margin: '0.75rem 0 1.5rem' }}>
            You answered "{survey.title}". You can close this page.
          </p>
          <button type="button" className="btn" onClick={reset}>
            Submit another response
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className={s.page}>
      <form className={s.sheet} onSubmit={handleSubmit} noValidate>
        <header className={s.header}>
          <h1>{survey.title}</h1>
          {survey.description && <p className={s.description}>{survey.description}</p>}
        </header>

        {visible.map((question, i) => (
          <QuestionRenderer
            key={question.id}
            question={question}
            number={i + 1}
            value={answers[question.id]}
            error={errors[question.id]}
            onChange={(value) => setAnswer(question.id, value)}
          />
        ))}

        {submitError && (
          <p role="alert" className="errorText">
            {submitError}
          </p>
        )}

        <div className={s.footer}>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit response'}
          </button>
        </div>
      </form>
    </main>
  );
}
