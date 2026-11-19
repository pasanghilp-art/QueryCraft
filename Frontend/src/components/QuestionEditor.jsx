import ConditionEditor from './ConditionEditor.jsx';
import { QUESTION_TYPES, isChoice, uid } from '../utils/surveyLogic.js';
import s from './QuestionEditor.module.css';

export default function QuestionEditor({
  question,
  index,
  total,
  sources,
  errors = {},
  onChange,
  onRemove,
  onMove,
}) {
  const labelId = `q-${question.id}-label`;
  const number = index + 1;

  const updateOption = (optionId, label) =>
    onChange({ options: question.options.map((o) => (o.id === optionId ? { ...o, label } : o)) });
  const addOption = () =>
    onChange({
      options: [...question.options, { id: uid('o'), label: `Option ${question.options.length + 1}` }],
    });
  const removeOption = (optionId) =>
    onChange({ options: question.options.filter((o) => o.id !== optionId) });

  return (
    <section className={s.card} aria-label={`Question ${number}`}>
      <div className={s.head}>
        <div>
          <h2 className={s.title}>Question {number}</h2>
          <p className={s.type}>{QUESTION_TYPES[question.type].label}</p>
        </div>
        <div className={s.tools}>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={`Move question ${number} up`}
          >
            Move up
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label={`Move question ${number} down`}
          >
            Move down
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-small btn-danger"
            onClick={onRemove}
            aria-label={`Remove question ${number}`}
          >
            Remove
          </button>
        </div>
      </div>

      <div className={s.field}>
        <label className="label" htmlFor={labelId}>
          Question text
        </label>
        <input
          id={labelId}
          className="input"
          value={question.label}
          onChange={(e) => onChange({ label: e.target.value })}
          aria-invalid={Boolean(errors.label)}
          placeholder="What do you want to ask?"
        />
        {errors.label && (
          <p role="alert" className="errorText">
            {errors.label}
          </p>
        )}
      </div>

      {isChoice(question) && (
        <div className={s.field}>
          <p className="label">Options</p>
          <ul className={s.options}>
            {question.options.map((option, i) => (
              <li key={option.id} className={s.optionRow}>
                <input
                  className="input"
                  value={option.label}
                  onChange={(e) => updateOption(option.id, e.target.value)}
                  aria-label={`Option ${i + 1} for question ${number}`}
                />
                <button
                  type="button"
                  className="btn btn-quiet btn-small"
                  onClick={() => removeOption(option.id)}
                  disabled={question.options.length <= 2}
                  aria-label={`Remove option ${i + 1}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {errors.options && (
            <p role="alert" className="errorText">
              {errors.options}
            </p>
          )}
          <button type="button" className="btn btn-small" onClick={addOption}>
            Add option
          </button>
        </div>
      )}

      {question.type === 'rating' && (
        <p className="hint">Respondents choose a whole number from 1 (lowest) to 5 (highest).</p>
      )}
      {question.type === 'text' && (
        <p className="hint">Respondents type a free-text answer of up to 2,000 characters.</p>
      )}

      <label className={s.required}>
        <input
          type="checkbox"
          checked={question.required}
          onChange={(e) => onChange({ required: e.target.checked })}
        />
        Respondents must answer this question
      </label>

      <ConditionEditor
        condition={question.condition}
        sources={sources}
        error={errors.condition}
        onChange={(condition) => onChange({ condition })}
      />
    </section>
  );
}
