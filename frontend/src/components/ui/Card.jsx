import cx from './cx';

export function Card({ as: Component = 'section', className = '', padded = false, ...rest }) {
  return <Component className={cx('surface-card', padded && 'p-5', className)} {...rest} />;
}

export function CardHeader({ className = '', ...rest }) {
  return <div className={cx('flex items-start justify-between gap-3 border-b border-line px-5 py-4', className)} {...rest} />;
}

export function CardTitle({ as: Component = 'h2', className = '', ...rest }) {
  return <Component className={cx('text-base font-bold tracking-tight text-ink', className)} {...rest} />;
}

export function CardDescription({ className = '', ...rest }) {
  return <p className={cx('mt-0.5 text-xs leading-5 text-muted', className)} {...rest} />;
}

export function CardContent({ className = '', ...rest }) {
  return <div className={cx('p-5', className)} {...rest} />;
}

export function CardFooter({ className = '', ...rest }) {
  return <div className={cx('flex items-center justify-end gap-2 border-t border-line px-5 py-3.5', className)} {...rest} />;
}
