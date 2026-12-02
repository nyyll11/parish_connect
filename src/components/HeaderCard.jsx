import { ChevronLeft } from 'lucide-react';

export default function HeaderCard({ title, onBack, rightAction, children }) {
  return (
    <header
      className="rounded-b-[28px] px-5 pb-5 pt-5 shadow-sm transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="flex h-9 w-9 items-center justify-center rounded-full transition hover:opacity-80 active:scale-95"
              style={{
                backgroundColor: 'var(--bg-input)',
                color: 'var(--text-heading)',
              }}
            >
              <ChevronLeft size={20} />
            </button>
          )}
          <h1
            className="text-2xl font-extrabold tracking-tight"
            style={{ color: 'var(--text-heading)' }}
          >
            {title}
          </h1>
        </div>
        {rightAction && <div>{rightAction}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </header>
  );
}
