import type { SectorFilter } from '../types';

interface SectorSwitchProps {
  value: SectorFilter;
  onChange: (next: SectorFilter) => void;
  counts?: {
    nonConsumer: number;
    consumer: number;
    all: number;
  };
}

export function SectorSwitch({ value, onChange, counts }: SectorSwitchProps) {
  const items: { key: SectorFilter; label: string; count?: number }[] = [
    { key: '非消费电子', label: '非消费电子', count: counts?.nonConsumer },
    { key: '消费电子', label: '消费电子', count: counts?.consumer },
    { key: '全部', label: '全部', count: counts?.all },
  ];

  return (
    <div
      className="inline-flex items-center gap-6 border-b border-slate-200 dark:border-zinc-800"
      role="tablist"
      aria-label="赛道大类筛选"
    >
      {items.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={`pb-2.5 -mb-px text-sm border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              active
                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-50 font-semibold'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${
                  active
                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                    : 'bg-slate-100/80 dark:bg-zinc-800/50 text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
