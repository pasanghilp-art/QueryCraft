import { OPERATORS } from '../utils/surveyLogic.js';
import s from './ConditionEditor.module.css';

const defaultValue = (q) => (q.type === 'rating' ? 3 : q.options[0]?.id ?? '');

/**
 * `sources` = earlier questions that can drive a condition: [{ question, index }]
 */
export default function ConditionEditor({ condition, sources, error, onChange }) {
  if (!condition) {
    if (sources.length === 0) {
      return (
        <p className="hint">
          Conditions unlock once an earlier question is multiple choice, checkboxes or a rating.
        </p>
      );
    }
    return (
      <button
        type="button"
        className="btn btn-small"
        onClick={() => {
          const first = sources[0].question;
          onChange({
            questionId: first.id,
            operator: OPERATORS[first.type][0].value,
            value: defaultValue(first),
          });
        }}
      >
        Add condition
      </button>
    );
  }

  const source = (sources.find((x) => x.question.id === condition.questionId) || sources[0]).question;

  const changeSource = (id) => {
    const next = sources.find((x) => x.question.id === id).question;
    onChange({
      questionId: next.id,
      operator: OPERATORS[next.type][0].value,
      value: defaultValue(next),
    });
  };

  return (
    <fieldset className={s.box}>
      <legend className={s.legend}>Show this question only if</legend>
      <div className={s.row}>
        <select
          className="input"
          aria-label="Question to check"
          value={condition.questionId}
          onChange={(e) => changeSource(e.target.value)}
        >
          {sources.map(({ question, index }) => (
            <option key={question.id} value={question.id}>
              Q{index + 1}: {question.label.trim() || 'Untitled question'}
            </option>
          ))}
        </select>

        <select
          className="input"
          aria-label="Condition"
          value={condition.operator}
          onChange={(e) => onChange({ ...condition, operator: e.target.value })}
        >
          {OPERATORS[source.type].map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>

        {source.type === 'rating' ? (
          <select
            className="input"
            aria-label="Rating value"
            value={condition.value}
            onChange={(e) => onChange({ ...condition, value: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        ) : (
          <select
            className="input"
            aria-label="Answer"
            value={condition.value}
            onChange={(e) => onChange({ ...condition, value: e.target.value })}
          >
            {source.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label || 'Untitled option'}
              </option>
            ))}
          </select>
        )}
      </div>
      {error && (
        <p role="alert" className="errorText">
          {error}
        </p>
      )}
      <button type="button" className="btn btn-quiet btn-small" onClick={() => onChange(null)}>
        Remove condition
      </button>
    </fieldset>
  );
}
