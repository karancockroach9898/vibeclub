import cx from './cx';

export default function Skeleton({ className = '', ...rest }) {
  return <div aria-hidden="true" className={cx('skeleton', className)} {...rest} />;
}
