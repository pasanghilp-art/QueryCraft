import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { ErrorMessage, Loading } from '../components/PageStatus.jsx';
import s from './Analytics.module.css';

const PAGE_SIZE = 10;

function Bar({ label, count, percent, width = percent }) {
  return (
    <li className={s.barRow}>
      <span className={s.barLabel}>{label}</span>
      <span className={s.track} aria-hidden="true">
        <span className={s.fill} style={{ width: `${width}%` }} />
      </span>
      <span className={s.barValue}>
        {count} <span className="hint">({percent}%)</span>
      </span>
    </li>
  );
}

function ChoiceInsight({ item }) {
  return (
    <ul className={s.bars}>
      {item.options.map((o) => (
        <Bar key={o.id} label={o.label} count={o.count} percent={o.percent} />
      ))}
    </ul>
  );
}

function RatingInsight({ item }) {
  if (item.average === null) return <p className="hint">No ratings yet.</p>;
  const maxCount = Math.max(...item.distribution.map((d) => d.count), 1);
  return (
    <div className={s.rating}>
      <p className={s.average}>
        {item.average.toFixed(2)}
        <span className={s.outOf}> / 5 average</span>
      </p>
      <ul className={s.bars}>
        {[...item.distribution].reverse().map((d) => (
          <Bar
            key={d.value}
            label={`${d.value} star${d.value === 1 ? '' : 's'}`}
            count={d.count}
            percent={item.answered ? Math.round((d.count / item.answered) * 100) : 0}
            width={Math.round((d.count / maxCount) * 100)}
          />
        ))}
      </ul>
    </div>
  );
}

function TextInsight({ item }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  if (item.answers.length === 0) return <p className="hint">No text answers yet.</p>;
  return (
    <>
      <ul className={s.textList}>
        {item.answers.slice(0, visible).map((a) => (
          <li key={a.responseId}>
            <p>{a.text}</p>
            <p className="hint">{new Date(a.submittedAt).toLocaleString()}</p>
          </li>
        ))}
      </ul>
      {visible < item.answers.length && (
        <button type="button" className="btn btn-small" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
          Show more ({item.answers.length - visible} left)
        </button>
      )}
    </>
  );
}

export default function Analytics() {
  const { surveyId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.analytics
      .get(surveyId)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [surveyId]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!data) return <Loading label="Loading results..." />;

  return (
    <div className={s.page}>
      <div>
        <Link to="/admin" className={s.back}>
          Back to surveys
        </Link>
        <h1>{data.title}</h1>
      </div>

      <div className={s.summary}>
        <p className={s.total}>{data.totalResponses}</p>
        <p className={s.totalLabel}>{data.totalResponses === 1 ? 'response' : 'responses'}</p>
        <Link className="btn btn-small" to={`/admin/surveys/${data.surveyId}/edit`}>
          Edit survey
        </Link>
      </div>

      {data.totalResponses === 0 ? (
        <p className={s.empty}>
          No responses yet. Share the survey link from the surveys page to start collecting answers.
        </p>
      ) : (
        <ol className={s.questions}>
          {data.questions.map((item, i) => (
            <li key={item.questionId} className={s.question}>
              <h2 className={s.qTitle}>
                {i + 1}. {item.label}
              </h2>
              <p className="hint">
                {item.answered} of {data.totalResponses} answered
              </p>
              {item.type === 'text' && <TextInsight item={item} />}
              {(item.type === 'single' || item.type === 'multi') && <ChoiceInsight item={item} />}
              {item.type === 'rating' && <RatingInsight item={item} />}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
