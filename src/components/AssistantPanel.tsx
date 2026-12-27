import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw, Send, Trash2, X } from 'lucide-react';
import { artexApi } from '../lib/api';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
  onNotify: (msg: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Summarize current engagement risk posture and active blockers.',
  'Review pending approval requests and recommend Approve, Modify, or Reject.',
  'Suggest tighter scope or argv-prefix safety rules for this staging environment.',
  'What should we verify next on auth.staging.acme.test?',
];

export function AssistantPanel({
  open,
  onClose,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onNotify,
}: AssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const nowShort = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLastFailedPrompt(null);

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowShort(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const data = await artexApi.askAssistant(
        nextHistory.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: nowShort(),
        },
      ]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI assistant service.';
      setError(message);
      setLastFailedPrompt(trimmed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && queuedPrompt) {
      const promptToRun = queuedPrompt;
      onConsumeQueuedPrompt();
      void sendMessage(promptToRun);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, queuedPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, error]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => onNotify('Copied to clipboard'),
      () => onNotify('Clipboard permission unavailable'),
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-panel-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg h-full bg-white dark:bg-[#0F1520] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2
              id="assistant-panel-title"
              className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              AI Operator Assistant
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Reads current engagement state · gemini-helium
            </p>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                  setLastFailedPrompt(null);
                }}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI assistant"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="space-y-5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Ask for risk reviews of paused commands, safer read-only rewrites, remediation drafts for verified findings, or guidance on scope and argv safety rules.
              </p>

              <div className="space-y-2">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Quick prompts
                </div>
                <div className="grid gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left px-3.5 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111827] hover:border-blue-400 dark:hover:border-blue-600 text-xs text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] rounded-md bg-blue-700 text-white px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Assistant · <span className="font-mono">{msg.timestamp}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.content)}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                    </div>
                    <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111827] text-xs text-slate-800 dark:text-slate-200 leading-relaxed space-y-2.5">
                      <FormattedMessage content={msg.content} onCopy={handleCopy} />
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <div className="h-3.5 w-3.5 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-700 dark:border-t-blue-400 animate-spin" />
              <span>Analyzing engagement context...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-300 space-y-2"
            >
              <p className="leading-relaxed">{error}</p>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => void sendMessage(lastFailedPrompt)}
                  className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-300 underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] space-y-2"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask about an alert, command, finding, or policy rule..."
              aria-label="Ask AI Operator Assistant"
              className="flex-1 px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="h-9 px-3.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Enter to send · Shift+Enter for new line
          </p>
        </form>
      </div>
    </div>
  );
}

// Pure React renderer for fenced code blocks, inline code, bullets, and paragraphs (no HTML injection).
function FormattedMessage({
  content,
  onCopy,
}: {
  content: string;
  onCopy: (text: string) => void;
}) {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '').trim();
          return (
            <div key={idx} className="relative group">
              <pre className="p-3 pr-14 rounded bg-slate-900 text-slate-100 dark:bg-[#0B0F17] border border-slate-800 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-all">
                {inner}
              </pre>
              <button
                type="button"
                onClick={() => onCopy(inner)}
                className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Copy
              </button>
            </div>
          );
        }

        const lines = part.split('\n').filter((line) => line.trim().length > 0);
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
              if (bulletMatch) {
                return (
                  <div key={lineIdx} className="flex gap-2">
                    <span className="text-slate-400 select-none">•</span>
                    <span>{renderInline(bulletMatch[1])}</span>
                  </div>
                );
              }
              const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
              if (headingMatch) {
                return (
                  <div
                    key={lineIdx}
                    className="font-semibold text-slate-900 dark:text-slate-100 pt-1"
                  >
                    {renderInline(headingMatch[1])}
                  </div>
                );
              }
              return <p key={lineIdx}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </>
  );
}

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, i) => {
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[11px] text-slate-900 dark:text-slate-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{token}</span>;
  });
}
