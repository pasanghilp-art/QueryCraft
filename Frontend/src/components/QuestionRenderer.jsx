import { MAX_TEXT_LENGTH } from '../utils/surveyLogic.js';
import s from './QuestionRenderer.module.css';

/**
 * Renders one question from its schema. Fully controlled:
 * the parent owns `value` and handles `onChange(newValue)`.
 */
export default function QuestionRenderer({ question, number, value, error, onChange }) {
  const baseId = `q-${question.id}`;
  const errorId = `${baseId}-error`;

  const toggleMulti = (optionId, checked) => {
    const current = Array.isArray(value) ? value : [];
    onChange(checked ? [...current, optionId] : current.filter((v) => v !== optionId));
  };

  return (
    <fieldset
      id={baseId}
      className={s.fieldset}
      tabIndex={-1}
      aria-describedby={error ? errorId : undefined}
      aria-invalid={Boolean(error)}
    >
      <legend className={s.legend}>
        <span className={s.number}>{number}.</span> {question.label}
        {question.required ? (
          <span className={s.required}> (required)</span>
        ) : (
          <span className={s.optional}> (optional)</span>
        )}
      </legend>

      {question.type === 'text' && (
        <textarea
          className="input"
          rows={4}
          maxLength={MAX_TEXT_LENGTH}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          aria-label={question.label}
          aria-invalid={Boolean(error)}
        />
      )}

      {question.type === 'single' && (
        <div className={s.options}>
          {question.options.map((o) => (
            <label key={o.id} className={s.option}>
              <input
                type="radio"
                className={`${s.control} ${s.radio}`}
                name={baseId}
                value={o.id}
                checked={value === o.id}
                onChange={() => onChange(o.id)}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}

      {question.type === 'multi' && (
        <div className={s.options}>
          {question.options.map((o) => (
            <label key={o.id} className={s.option}>
              <input
                type="checkbox"
                className={`${s.control} ${s.check}`}
                value={o.id}
                checked={Array.isArray(value) && value.includes(o.id)}
                onChange={(e) => toggleMulti(o.id, e.target.checked)}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}

      {question.type === 'rating' && (
        <>
          <div className={s.rating}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={s.ratingItem}>
                <input
                  type="radio"
                  name={baseId}
                  value={n}
                  checked={value === n}
                  onChange={() => onChange(n)}
                />
                <span className={s.ratingBox}>{n}</span>
              </label>
            ))}
          </div>
          <p className="hint">1 is the lowest rating, 5 is the highest.</p>
        </>
      )}

      {error && (
        <p id={errorId} role="alert" className="errorText">
          {error}
        </p>
      )}
    </fieldset>
  );
}
