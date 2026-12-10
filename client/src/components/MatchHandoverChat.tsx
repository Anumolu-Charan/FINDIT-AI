import { Lock, MessageSquare, Send } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { MatchMessage } from '../types';

interface MatchHandoverChatProps {
  matchId: string;
  currentUserId: string | undefined;
  title?: string;
}

export function MatchHandoverChat({
  matchId,
  currentUserId,
  title = 'In-App Handover Chat',
}: MatchHandoverChatProps) {
  const [messages, setMessages] = useState<MatchMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const loadMessages = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ messages: MatchMessage[] }>(
        `/api/matches/${matchId}/messages`
      );
      setMessages(res.messages || []);
      setError(null);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to load handover messages.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMessages(false);
    const interval = setInterval(() => {
      void loadMessages(true);
    }, 4000);
    return () => clearInterval(interval);
  }, [loadMessages]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: MatchMessage }>(
        `/api/matches/${matchId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ message: trimmed }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-emerald-500/25 bg-[#050816]/80 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          <h4 className="text-xs font-semibold text-white">{title}</h4>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Private • No phone number needed
        </span>
      </div>

      <p className="mt-2 text-[11px] text-slate-400">
        Coordinate a safe public meetup spot directly inside FindIt AI without sharing personal phone numbers.
      </p>

      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200">
          {error}
        </p>
      )}

      <div
        role="log"
        aria-live="polite"
        aria-label="Handover chat messages"
        className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1"
      >
        {loading ? (
          <p className="py-6 text-center text-xs text-slate-400">Loading handover thread...</p>
        ) : messages.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 py-6 text-center text-xs text-slate-400">
            No messages yet. Say hello and suggest a safe campus or public meetup spot!
          </p>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.sender_id === currentUserId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${
                    isSelf
                      ? 'bg-gradient-to-r from-violet-600/80 to-cyan-600/80 text-white'
                      : 'border border-white/10 bg-white/[0.05] text-slate-200'
                  }`}
                >
                  <div className="mb-0.5 flex items-center gap-2 text-[10px] opacity-80">
                    <span className="font-semibold">
                      {isSelf ? 'You' : msg.sender_name}
                    </span>
                    <span className="uppercase tracking-wider">
                      {msg.sender_role === 'owner' ? 'Owner' : 'Finder'}
                    </span>
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      <form onSubmit={handleSend} className="mt-3 flex gap-2">
        <label htmlFor={`handover-chat-${matchId}`} className="sr-only">
          Message to coordinate handover
        </label>
        <input
          id={`handover-chat-${matchId}`}
          type="text"
          value={draft}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Suggest a public meetup location & time..."
          className="flex-1 rounded-xl border border-white/10 bg-[#0B1023] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
