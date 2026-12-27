import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw, Send, Trash2 } from 'lucide-react';
import { artexApi } from '../lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface ChatViewProps {
  companyScopeLabel: string;
  onNotify: (msg: string) => void;
  onOpenSection?: (section: 'approval_records' | 'findings' | 'interception_rules' | 'assets') => void;
}

const STARTER_PROMPTS = [
  'Summarize the current engagement risk posture, proved goals, and active blockers.',
  'Review pending guardrail approvals and recommend Approve, Modify, or Reject with reasoning.',
  'Suggest safer read-only rewrites for commands flagged by argv-prefix rules.',
  'Draft concrete remediation steps for our highest-severity verified finding.',
];

export function ChatView({ companyScopeLabel, onNotify, onOpenSection }: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const nowShort = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, error]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLastFailedPrompt(null);

    const userMsg: ChatMessage = {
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
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI assistant service.',
      );
      setLastFailedPrompt(trimmed);
    } finally {
      setLoading(false);
    }
  };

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
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main conversation column */}
      <section className="xl:col-span-9 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col min-h-[calc(100vh-12rem)] max-h-[calc(100vh-9rem)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Operator Chat
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Context-aware reasoning over live goals, approvals, findings, and safety rules · Scope: {companyScopeLabel}
            </p>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError(null);
                setLastFailedPrompt(null);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear thread
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="max-w-2xl space-y-6 py-4">
              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ask anything about the active engagement
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Messages are grounded in the current server snapshot of planner goals, paused worker commands, verified HTTP evidence, and active scope/argv rules.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F1520] hover:border-blue-400 dark:hover:border-blue-600 text-xs text-slate-800 dark:text-slate-200 leading-relaxed transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'user' ? 'flex justify-end' : 'max-w-3xl space-y-2'}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[82%] rounded-lg bg-blue-700 text-white px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        ARTEX Assistant · <span className="font-mono tabular-nums">{msg.timestamp}</span>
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
                    <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F1520] text-xs text-slate-800 dark:text-slate-200 leading-relaxed space-y-2.5">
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
              className="max-w-2xl p-3.5 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-300 space-y-2"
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

        <form
          onSubmit={handleSubmit}
          className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2 shrink-0"
        >
          <div className="flex items-end gap-2.5">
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
              placeholder="Ask about paused commands, findings, target scope, or remediation..."
              aria-label="Message operator assistant"
              className="flex-1 px-3.5 py-2.5 text-xs rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="h-10 px-4 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Enter to send · Shift+Enter for new line
          </p>
        </form>
      </section>

      {/* Right sidebar: quick context shortcuts */}
      <aside className="xl:col-span-3 space-y-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Suggested Prompts
          </h3>
          <div className="space-y-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="w-full text-left px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 text-[11px] text-slate-700 dark:text-slate-300 leading-snug transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {onOpenSection && (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Jump To
            </h3>
            <div className="flex flex-col gap-1 text-xs">
              <button
                type="button"
                onClick={() => onOpenSection('approval_records')}
                className="text-left py-1 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Approval Records
              </button>
              <button
                type="button"
                onClick={() => onOpenSection('findings')}
                className="text-left py-1 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Verified Findings &amp; Proof
              </button>
              <button
                type="button"
                onClick={() => onOpenSection('assets')}
                className="text-left py-1 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Dual-Graph Assets
              </button>
              <button
                type="button"
                onClick={() => onOpenSection('interception_rules')}
                className="text-left py-1 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Interception Rules
              </button>
            </div>
          </div>
        )}
      </aside>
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
            <div key={idx} className="relative">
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
