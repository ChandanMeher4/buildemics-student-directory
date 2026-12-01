import { useId } from 'react';

export default function ToggleSwitch({ label, helper, checked, onChange, disabled = false }) {
  const id = useId();

  return (
    <div className="toggle-row">
      <div className="toggle-text">
        <label htmlFor={id} className="toggle-label">
          {label}
        </label>
        {helper && <span className="helper-text">{helper}</span>}
      </div>
      <label className={`toggle-switch${disabled ? ' is-disabled' : ''}`} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="toggle-input"
          checked={Boolean(checked)}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
        />
        <span className="toggle-track" aria-hidden="true">
          <span className="toggle-thumb" />
        </span>
      </label>
    </div>
  );
}
