import { forwardRef, useId } from 'react';
import cx from './cx';

export function Field({ label, hint, error, htmlFor, required, children, className = '' }) {
  const generatedId = useId();
  const id = htmlFor || generatedId;
  const descriptionId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cx('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-ink">
          {label}
          {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {typeof children === 'function' ? children({ id, describedBy: descriptionId, invalid: Boolean(error) }) : children}
      {error ? (
        <p id={descriptionId} role="alert" className="text-xs font-medium text-danger">{error}</p>
      ) : hint ? (
        <p id={descriptionId} className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className = '', invalid = false, ...rest }, ref) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={cx('control-field', className)} {...rest} />;
});

export const Textarea = forwardRef(function Textarea({ className = '', invalid = false, rows = 4, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} aria-invalid={invalid || undefined} className={cx('control-field resize-y', className)} {...rest} />;
});

export const Select = forwardRef(function Select({ className = '', invalid = false, children, ...rest }, ref) {
  return (
    <select ref={ref} aria-invalid={invalid || undefined} className={cx('control-field cursor-pointer', className)} {...rest}>
      {children}
    </select>
  );
});
