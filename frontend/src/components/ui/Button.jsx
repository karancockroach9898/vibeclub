import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import cx from './cx';
import Spinner from './Spinner';

const VARIANTS = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover shadow-sm',
  secondary: 'border border-line bg-surface text-ink hover:border-accent hover:text-accent',
  ghost: 'text-muted hover:bg-canvas hover:text-ink',
  subtle: 'bg-accent-soft text-accent hover:bg-accent-soft/75',
  danger: 'bg-danger-strong text-white hover:bg-danger-strong-hover',
  'danger-outline': 'border border-danger/40 text-danger hover:bg-danger-soft',
};

const SIZES = {
  sm: 'min-h-8 rounded-lg px-3 text-xs gap-1.5',
  md: 'min-h-10 rounded-xl px-4 text-sm gap-2',
  lg: 'min-h-12 rounded-xl px-5 text-sm gap-2',
  icon: 'h-9 w-9 rounded-xl justify-center',
};

const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    fullWidth = false,
    leftIcon = null,
    rightIcon = null,
    to,
    href,
    children,
    className = '',
    type = 'button',
    ...rest
  },
  ref
) {
  const classes = cx(
    'inline-flex shrink-0 items-center justify-center font-semibold transition-colors',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    fullWidth && 'w-full',
    className
  );

  const content = (
    <>
      {loading ? <Spinner size="sm" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </>
  );

  if (to !== undefined) {
    return <Link ref={ref} to={to} className={classes} {...rest}>{content}</Link>;
  }
  if (href !== undefined) {
    return <a ref={ref} href={href} className={classes} {...rest}>{content}</a>;
  }
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={classes} {...rest}>
      {content}
    </button>
  );
});

export default Button;
