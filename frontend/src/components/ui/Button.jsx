import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import cx from './cx';
import Spinner from './Spinner';

const VARIANTS = {
  primary: 'juicy-primary text-accent-ink',
  secondary: 'juicy-secondary border-line bg-surface text-ink hover:bg-[#F8F9FA]',
  ghost: 'text-muted hover:bg-[#F8F9FA] hover:text-ink',
  subtle: 'bg-accent-soft text-accent hover:opacity-90',
  danger: 'bg-danger-strong text-white hover:bg-danger-strong-hover',
  'danger-outline': 'border-2 border-danger/40 text-danger hover:bg-danger-soft',
};

const SIZES = {
  sm: 'min-h-8 rounded-full px-3.5 text-xs gap-1.5',
  md: 'min-h-10 rounded-full px-4 text-sm gap-2',
  lg: 'min-h-[46px] rounded-full px-5 text-[15px] gap-2',
  icon: 'h-9 w-9 rounded-full justify-center',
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
    'inline-flex shrink-0 items-center justify-center font-display font-medium transition-all duration-150 hover:-translate-y-px',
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
