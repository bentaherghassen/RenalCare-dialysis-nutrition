import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  UserRound,
} from 'lucide-react';
import { useCareContext } from '../../../../app/providers/CareContextProvider';
import { CACHE_KEYS, localStore } from '../../../../core/storage/localStore';
import { CareChatMessage } from '../../../auth/domain/types';
import { useRenalBudget } from '../hooks/useRenalBudget';

const STARTER_QUESTIONS = [
  'What are my current potassium and fluid targets?',
  'When should I take my phosphate binder relative to meals?',
  'Which of my prescriptions are running low and need a refill?',
  'Can you explain my current clinic balance due?',
] as const;

function buildWelcomeMessage(displayName: string, modalityLabel: string): CareChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    text: `Hello ${displayName}. I am your RenalCare Care Assistant (${modalityLabel}). Ask me about your remaining potassium, phosphorus, sodium, protein, or fluid allowances today, medication timing and refills, or your clinic billing statements.`,
    timestampLabel: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export const CareChatbot: React.FC = () => {
  const {
    isOffline,
    sendCareChatMessage,
  } = useCareContext();

  const {
    activeProfile,
    activeCadence,
  } = useRenalBudget();

  const [chatMap, setChatMap] = useState<Record<string, CareChatMessage[]>>(() =>
    localStore.get<Record<string, CareChatMessage[]>>(CACHE_KEYS.chatByProfile, {}),
  );
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  const messages = useMemo(() => {
    const existing = chatMap[activeProfile.id];
    if (existing && existing.length > 0) return existing;
    return [buildWelcomeMessage(activeProfile.displayName, activeProfile.modalityLabel)];
  }, [chatMap, activeProfile.id, activeProfile.displayName, activeProfile.modalityLabel]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const persistMessages = (nextMessages: CareChatMessage[]) => {
    setChatMap((prev) => {
      const updated = { ...prev, [activeProfile.id]: nextMessages };
      localStore.set(CACHE_KEYS.chatByProfile, updated);
      return updated;
    });
  };

  const handleSend = async (rawPrompt?: string) => {
    const text = (rawPrompt ?? inputText).trim();
    if (!text || isSending) return;

    setErrorMsg(null);
    if (!rawPrompt) {
      setInputText('');
    }

    const userMsg: CareChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text,
      timestampLabel: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const conversationWithUser = [...messages, userMsg];
    persistMessages(conversationWithUser);
    setIsSending(true);

    try {
      const replyText = await sendCareChatMessage({
        messages: conversationWithUser.map((m) => ({
          role: m.role,
          text: m.text,
        })),
        profileId: activeProfile.id,
        cadence: activeCadence,
      });

      const assistantMsg: CareChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        text: replyText,
        timestampLabel: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      persistMessages([...conversationWithUser, assistantMsg]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach Care Assistant right now.',
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleResetChat = () => {
    setErrorMsg(null);
    persistMessages([
      buildWelcomeMessage(activeProfile.displayName, activeProfile.modalityLabel),
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <section
      aria-label="RenalCare AI Care Assistant Chatbot"
      className="rounded-[16px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-elevated)] p-5 shadow-[var(--rc-shadow-card)] sm:p-6"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--rc-divider-soft)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquare
              className="h-5 w-5 shrink-0 text-[var(--rc-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-[20px] font-semibold leading-[1.3] text-[var(--rc-ink)]">
              Care Plan &amp; Billing Assistant
            </h2>
          </div>
          <p className="tabular-nums-strict text-[13px] text-[var(--rc-body-muted)]">
            Active profile: {activeProfile.displayName} · {activeProfile.modalityLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetChat}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rc-ink)] hover:bg-[var(--rc-surface-subtle)]"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Quick Starter Questions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {STARTER_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending || isOffline}
            onClick={() => void handleSend(q)}
            className="min-h-[40px] rounded-[8px] border border-[var(--rc-hairline)] bg-[var(--rc-surface-subtle)] px-3 py-1.5 text-left text-[13px] font-semibold text-[var(--rc-body)] transition-colors hover:border-[var(--rc-primary)] hover:bg-[var(--rc-primary-tint)] hover:text-[var(--rc-primary)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation history"
        className="mt-4 max-h-[460px] space-y-4 overflow-y-auto border-y border-[var(--rc-divider-soft)] py-4 pr-1"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="mb-1 flex items-center gap-1.5 text-[12px] text-[var(--rc-text-subtle)]">
                {isUser ? (
                  <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <MessageSquare
                    className="h-3.5 w-3.5 shrink-0 text-[var(--rc-primary)]"
                    aria-hidden="true"
                  />
                )}
                <span className="font-semibold text-[var(--rc-body-muted)]">
                  {isUser ? activeProfile.displayName : 'RenalCare Assistant'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums-strict">{msg.timestampLabel}</span>
              </div>

              <div
                className={`max-w-[85%] rounded-[14px] px-4 py-3 text-[15px] leading-[1.55] whitespace-pre-line sm:max-w-[75%] ${
                  isUser
                    ? 'bg-[var(--rc-primary)] text-[var(--rc-on-primary)]'
                    : 'bg-[var(--rc-surface-subtle)] text-[var(--rc-ink)]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--rc-primary)]">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Preparing response from your care context...</span>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Error & Offline Notice */}
      {isOffline && (
        <p className="mt-3 text-[13px] font-semibold text-[var(--rc-status-caution)]">
          Offline mode: your conversation history remains saved locally. Reconnect to send new messages.
        </p>
      )}
      {errorMsg && (
        <p
          role="alert"
          className="mt-3 text-[13px] font-semibold text-[var(--rc-status-alert)]"
        >
          {errorMsg}
        </p>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="care-chat-input" className="sr-only">
            Ask RenalCare Assistant a question
          </label>
          <textarea
            id="care-chat-input"
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Ask about meal allowances, medication refills, lab markers, or clinic billing..."
            className="min-h-[52px] w-full resize-none rounded-[12px] border border-[var(--rc-border-strong)] bg-[var(--rc-canvas)] px-3.5 py-2.5 text-[15px] text-[var(--rc-ink)] placeholder:text-[var(--rc-text-subtle)]"
          />
        </div>

        <button
          type="submit"
          disabled={isSending || !inputText.trim() || isOffline}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-[var(--rc-primary)] px-5 py-2.5 text-[15px] font-semibold text-[var(--rc-on-primary)] transition-colors hover:bg-[var(--rc-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
};
