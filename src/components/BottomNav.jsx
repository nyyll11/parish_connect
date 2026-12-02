import { ClipboardList, Church, Home, MessageCircle, User } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'requests', label: 'Requests', Icon: ClipboardList },
  { id: 'services', label: 'Services', Icon: Church },
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'messages', label: 'Messages', Icon: MessageCircle },
  { id: 'profile', label: 'Profile', Icon: User },
];

export default function BottomNav({ activeTab, onChangeTab, unreadHint = false }) {
  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex justify-center px-3 pb-3 pt-2">
      <nav
        aria-label="Primary Navigation"
        className="pointer-events-auto flex w-full max-w-[406px] items-center justify-between rounded-full px-2 py-2 shadow-xl transition-colors"
        style={{
          backgroundColor: 'var(--bg-nav)',
        }}
      >
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 transition-all active:scale-95"
              style={{
                color: isActive ? 'var(--text-on-nav-active)' : 'var(--text-on-nav)',
              }}
            >
              {isActive && (
                <span
                  className="absolute inset-x-1.5 inset-y-0.5 rounded-full transition-all"
                  style={{ backgroundColor: 'var(--bg-nav-active)' }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                {id === 'messages' && unreadHint && !isActive && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#FFD400]" />
                )}
              </span>
              <span className="relative z-10 text-[10px] font-semibold tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
