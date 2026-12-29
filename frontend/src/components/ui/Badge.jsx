import cx from './cx';

const TONES = {
  accent: 'bg-accent-soft text-accent',
  neutral: 'bg-canvas text-muted border border-line',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-danger-soft text-danger',
  notification: 'bg-[#FF3B30] text-white',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-xs',
};

export default function Badge({ tone = 'neutral', size = 'sm', dot = false, className = '', children }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full font-semibold', TONES[tone] || TONES.neutral, SIZES[size] || SIZES.sm, className)}>
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
