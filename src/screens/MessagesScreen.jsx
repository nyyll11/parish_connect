import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, User } from 'lucide-react';
import HeaderCard from '../components/HeaderCard';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatTime } from '../lib/serviceAssets';
import { api } from '../lib/api';

export default function MessagesScreen() {
  const { user, isStaff } = useAuth();
  const [messages, setMessages] = useState([]);
  const [threads, setThreads] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedUserProfile, setSelectedUserProfile] = useState(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const activeThreadUserId = isStaff ? selectedUserId : user?.id;

  const loadThreadsForStaff = useCallback(async () => {
    if (!isStaff) return;
    try {
      const [{ profiles: profilesData }, { messages: messagesData }] = await Promise.all([
        api.get('/api/profiles'),
        api.get('/api/messages?summary=true'),
      ]);

      const parishioners = (profilesData || []).filter((p) => p.role === 'parishioner');
      const latestByUser = new Map();
      (messagesData || []).forEach((m) => {
        if (!latestByUser.has(m.user_id)) {
          latestByUser.set(m.user_id, m);
        }
      });

      const combined = parishioners.map((p) => ({
        profile: p,
        lastMessage: latestByUser.get(p.id) || null,
      }));

      combined.sort((a, b) => {
        const aTime = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
        const bTime = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
        return bTime - aTime;
      });

      setThreads(combined);
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  const loadConversation = useCallback(
    async (silent = false) => {
      if (!activeThreadUserId) return;
      if (!silent) setLoading(true);
      try {
        const query = isStaff
          ? `/api/messages?userId=${encodeURIComponent(activeThreadUserId)}`
          : '/api/messages';
        const { messages: data } = await api.get(query);
        setMessages(data || []);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [activeThreadUserId, isStaff]
  );

  useEffect(() => {
    if (isStaff && !selectedUserId) {
      setLoading(true);
      loadThreadsForStaff();
    } else if (activeThreadUserId) {
      loadConversation();
    }
  }, [isStaff, selectedUserId, activeThreadUserId, loadThreadsForStaff, loadConversation]);

  // Lightweight polling to keep messages live with MariaDB
  useEffect(() => {
    if (!user?.id) return;
    const timer = setInterval(() => {
      if (isStaff && !selectedUserId) {
        loadThreadsForStaff();
      } else if (activeThreadUserId) {
        loadConversation(true);
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [user?.id, activeThreadUserId, isStaff, selectedUserId, loadThreadsForStaff, loadConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !user?.id || !activeThreadUserId || sending) return;

    setSending(true);
    setDraft('');

    try {
      const { message: data } = await api.post('/api/messages', {
        user_id: activeThreadUserId,
        body: text,
      });
      if (data) {
        setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
      }
    } catch {
      setDraft(text);
    } finally {
      setSending(false);
    }
  };

  // Staff Inbox View (select parishioner thread)
  if (isStaff && !selectedUserId) {
    return (
      <div className="pb-28">
        <HeaderCard title="Messages">
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Parish Staff Inbox • Select a parishioner to reply
          </p>
        </HeaderCard>

        <div className="space-y-2.5 px-4 pt-4">
          {loading ? (
            [...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl"
                style={{ backgroundColor: 'var(--bg-card)' }}
              />
            ))
          ) : threads.length === 0 ? (
            <div
              className="rounded-3xl p-8 text-center shadow-sm"
              style={{ backgroundColor: 'var(--bg-card)' }}
            >
              <MessageCircle size={32} className="mx-auto opacity-40" />
              <p className="mt-2 text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                No parishioners registered yet
              </p>
            </div>
          ) : (
            threads.map(({ profile: p, lastMessage }) => {
              const name =
                [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email || 'Parishioner';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedUserProfile(p);
                    setSelectedUserId(p.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl p-4 text-left shadow-sm transition active:scale-[0.99]"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    style={{ backgroundColor: '#FFD400', color: '#5C3409' }}
                  >
                    <User size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {name}
                      </p>
                      {lastMessage && (
                        <span className="shrink-0 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {formatDateTime(lastMessage.created_at)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {lastMessage ? lastMessage.body : 'Tap to start a conversation'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const headerTitle =
    isStaff && selectedUserProfile
      ? [selectedUserProfile.first_name, selectedUserProfile.last_name].filter(Boolean).join(' ') ||
        selectedUserProfile.email
      : 'Messages';

  return (
    <div className="flex min-h-dvh flex-col pb-36">
      <HeaderCard
        title={headerTitle}
        onBack={
          isStaff
            ? () => {
                setSelectedUserId(null);
                setSelectedUserProfile(null);
              }
            : undefined
        }
      >
        <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          {isStaff ? 'Parishioner Conversation' : 'Direct chat with the Parish Office'}
        </p>
      </HeaderCard>

      {/* Message List */}
      <div className="flex-1 space-y-2.5 px-4 pt-4">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-card)' }}
            />
          ))
        ) : messages.length === 0 ? (
          <div
            className="rounded-3xl p-6 text-center shadow-sm"
            style={{ backgroundColor: 'var(--bg-card)' }}
          >
            <MessageCircle size={32} className="mx-auto opacity-40" style={{ color: 'var(--text-heading)' }} />
            <p className="mt-2 text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Start a conversation
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Send a message below regarding sacraments, schedules, or parish inquiries.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_id === user?.id;
            return (
              <div
                key={msg.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 shadow-sm ${
                    isMine ? 'rounded-br-sm' : 'rounded-bl-sm'
                  }`}
                  style={{
                    backgroundColor: isMine ? '#5C3409' : 'var(--bg-card)',
                    color: isMine ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {!isMine && (
                    <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-600">
                      {isStaff ? 'Parishioner' : 'Parish Office'}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.body}</p>
                  <p
                    className={`mt-1 text-right text-[10px] ${
                      isMine ? 'text-white/70' : 'opacity-60'
                    }`}
                  >
                    {formatTime(msg.created_at)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer pinned above BottomNav */}
      <div className="fixed bottom-20 left-0 right-0 z-30 flex justify-center px-4">
        <form
          onSubmit={handleSend}
          className="flex w-full max-w-[406px] items-center gap-2 rounded-full p-1.5 pl-4 shadow-lg"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <input
            type="text"
            placeholder="Write a message..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5C3409] text-white transition active:scale-95 disabled:opacity-40"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
