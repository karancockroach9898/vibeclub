import { useRef } from 'react';
import cx from './cx';

export default function Tabs({ items, active, onChange, label = 'Sections', className = '' }) {
  const refs = useRef([]);

  function handleKeyDown(event, index) {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else return;
    event.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={cx('no-scrollbar flex items-center gap-1 overflow-x-auto py-0.5', className)}>
      {items.map((item, index) => {
        const selected = item.id === active;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            ref={(node) => { refs.current[index] = node; }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cx('filter-chip', selected && 'is-active')}
          >
            {Icon && <Icon size={14} strokeWidth={1.8} />}
            <span>{item.label}</span>
            {item.count !== undefined && <span className="text-[11px] font-medium text-muted">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
