import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ErrorMessage, Loading } from '../components/PageStatus.jsx';
import s from './SurveyList.module.css';

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function SurveyList() {
  const [surveys, setSurveys] = useState(null);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const load = useCallback(() => {
    api.surveys
      .list()
      .then(setSurveys)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  const copyLink = async (id) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/s/${id}`);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError('Could not copy the link. Copy it from the address bar of the open form instead.');
    }
  };

  const remove = async (survey) => {
    const ok = window.confirm(
      `Delete "${survey.title}" and its ${survey.responseCount} responses? This cannot be undone.`
    );
    if (!ok) return;
    try {
      await api.surveys.remove(survey.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (error && !surveys) return <ErrorMessage>{error}</ErrorMessage>;
  if (!surveys) return <Loading label="Loading surveys..." />;

  return (
    <div>
      <div className={s.top}>
        <h1>Surveys</h1>
        <Link to="/admin/surveys/new" className="btn btn-primary">
          New survey
        </Link>
      </div>

      {error && (
        <p role="alert" className="errorText">
          {error}
        </p>
      )}

      {surveys.length === 0 ? (
        <div className={s.empty}>
          <h2>No surveys yet</h2>
          <p className="hint">Create your first survey and share its link to start collecting answers.</p>
          <Link to="/admin/surveys/new" className="btn btn-primary">
            Create a survey
          </Link>
        </div>
      ) : (
        <ul className={s.list}>
          {surveys.map((survey) => {
            const published = survey.status === 'published';
            return (
              <li key={survey.id} className={s.row}>
                <div className={s.info}>
                  <h2 className={s.title}>{survey.title}</h2>
                  {survey.description && <p className={s.desc}>{survey.description}</p>}
                  <p className={s.meta}>
                    <span className={published ? s.live : s.draft}>{published ? 'Published' : 'Draft'}</span>
                    <span>{survey.questionCount} questions</span>
                    <span>{survey.responseCount} responses</span>
                    <span>Updated {formatDate(survey.updatedAt)}</span>
                  </p>
                </div>
                <div className={s.actions}>
                  <Link className="btn btn-small" to={`/admin/surveys/${survey.id}/analytics`}>
                    Results
                  </Link>
                  <Link className="btn btn-small" to={`/admin/surveys/${survey.id}/edit`}>
                    Edit
                  </Link>
                  {published && (
                    <>
                      <a className="btn btn-small" href={`/s/${survey.id}`} target="_blank" rel="noreferrer">
                        Open form
                      </a>
                      <button type="button" className="btn btn-small" onClick={() => copyLink(survey.id)}>
                        {copiedId === survey.id ? 'Link copied' : 'Copy link'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn btn-quiet btn-small btn-danger"
                    onClick={() => remove(survey)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
