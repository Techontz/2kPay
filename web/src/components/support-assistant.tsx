"use client";

import { ArrowUp, Mail, MessageCircle, RotateCcw, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

type Turn = { role: "user" | "assistant"; content: string };
type Contact = { email?: string; whatsapp?: string };

const STORE = "twok-assistant";
// Pages where a floating support bubble would get in the way (merchant-branded checkout, staff tools).
const HIDDEN = [/^\/pay\//, /^\/p\//, /^\/admin/, /^\/login/, /^\/register/];

const SUGGESTIONS = {
  dashboard: ["How do I go live?", "Create a payment link", "Why is a payment pending?", "How do webhooks work?"],
  site: ["Which networks do you support?", "What does 2kPay cost?", "How do I get started?", "Is it safe for my customers?"],
};

/** Floating AI support assistant, on every page except checkout and admin. */
export function SupportAssistant() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  // Restored from this tab's session. Only rendered inside the panel, which is closed on first paint, so no hydration mismatch.
  const [turns, setTurns] = useState<Turn[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(sessionStorage.getItem(STORE) ?? "[]") as Turn[];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [contact, setContact] = useState<Contact>({});
  const [enabled, setEnabled] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Keep the conversation for this browser tab only.
  useEffect(() => {
    fetch("/api/public/assistant-knowledge")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setContact(Array.isArray(d.contact) ? {} : (d.contact ?? {}));
        setEnabled(d.enabled !== false);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-24)));
    } catch {}
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns]);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 150);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  if (!enabled || HIDDEN.some((r) => r.test(path))) return null;

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setDraft("");
    const history: Turn[] = [...turns, { role: "user", content: q }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-24), page: path }),
      });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        const msg =
          err.error === "rate_limited" ? "You're sending messages quickly. Please wait a moment and try again."
          : err.error === "disabled" || err.error === "not_configured" ? "The assistant isn't available right now. Please contact the 2kPay team using the options below."
          : "Sorry, something went wrong. Please try again.";
        setTurns([...history, { role: "assistant", content: msg }]);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setTurns([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) setTurns([...history, { role: "assistant", content: "Sorry, I couldn't answer that. Please try again." }]);
    } catch {
      setTurns([...history, { role: "assistant", content: "I couldn't reach the server. Check your connection and try again." }]);
    } finally {
      setBusy(false);
    }
  }

  const inDashboard = path.startsWith("/dashboard");
  const suggestions = inDashboard ? SUGGESTIONS.dashboard : SUGGESTIONS.site;
  const wa = contact.whatsapp ? `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}` : null;

  return (
    <>
      {/* Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="twok-assistant"
        aria-label={open ? "Close help" : "Open help"}
        className={cx(
          "fixed bottom-5 right-5 z-[60] flex h-11 items-center gap-2 rounded-full bg-navy-950 pl-3.5 pr-4 text-white shadow-[0_8px_24px_-12px_rgb(0_0_0/0.5)] transition-colors duration-150 hover:bg-navy-800 sm:bottom-6 sm:right-6",
          open && "w-11 justify-center !px-0",
        )}
      >
        {open ? <X size={18} strokeWidth={2} /> : <MessageCircle size={17} strokeWidth={2} />}
        {!open && <span className="text-[14px] font-medium">Help</span>}
      </button>

      {/* Panel */}
      {open && (
        <section
          id="twok-assistant"
          role="dialog"
          aria-label="2kPay Assistant"
          className="pop-in fixed inset-x-3 bottom-24 top-20 z-[60] flex flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_40px_100px_-30px_rgb(0_0_0/0.55)] ring-1 ring-black/10 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[min(640px,calc(100dvh-140px))] sm:w-[400px]"
          style={{ transformOrigin: "bottom right" }}
        >
          <header className="flex items-center gap-3 bg-navy-950 px-5 py-4 text-white">
            <Image src="/brand/2k-icon.png" alt="" width={36} height={36} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[15.5px] font-semibold">2kPay Assistant</div>
              <div className="flex items-center gap-1.5 text-[12px] text-white/60">
                <span className="size-1.5 rounded-full bg-ice" /> AI, answers from 2kPay&apos;s help content
              </div>
            </div>
            {turns.length > 0 && (
              <button type="button" onClick={() => setTurns([])} className="grid size-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Start a new conversation" title="New conversation">
                <RotateCcw size={16} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close">
              <X size={18} />
            </button>
          </header>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto bg-[#f6f6f7] px-4 py-5" aria-live="polite">
            {turns.length === 0 && (
              <div className="pb-2">
                <div className="max-w-[88%] rounded-[18px] rounded-tl-[6px] bg-white px-4 py-3 text-[14.5px] leading-relaxed text-ink">
                  Habari! I&apos;m the 2kPay Assistant. Ask me about payments, payment links, going live, verification or the API. I answer from 2kPay&apos;s help content and I never need your PIN or passwords.
                </div>
                <div className="mt-4 text-[12px] font-medium text-ink-4">Try asking</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="rounded-full bg-white px-3.5 py-2 text-left text-[13.5px] text-navy-950 ring-1 ring-black/5 transition-colors hover:bg-ice">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((t, i) =>
              t.role === "user" ? (
                <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-[18px] rounded-tr-[6px] bg-navy-950 px-4 py-2.5 text-[14.5px] leading-relaxed text-white">
                  {t.content}
                </div>
              ) : (
                <div key={i} className="max-w-[92%] rounded-[18px] rounded-tl-[6px] bg-white px-4 py-3 text-[14.5px] leading-relaxed text-ink">
                  {t.content ? <Rich text={t.content} /> : <Typing />}
                </div>
              ),
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
            className="border-t border-line bg-white p-3"
          >
            <div className="flex items-end gap-2 rounded-[20px] bg-[#f3f3f5] p-1.5 pl-4 focus-within:ring-2 focus-within:ring-navy-950/15">
              <textarea
                ref={input}
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
                rows={1}
                placeholder="Ask anything about 2kPay"
                aria-label="Your question"
                className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[14.5px] text-ink outline-none placeholder:text-ink-4"
              />
              <button type="submit" disabled={busy || !draft.trim()} className="grid size-10 shrink-0 place-items-center rounded-full bg-navy-950 text-white transition-opacity disabled:opacity-30" aria-label="Send">
                <ArrowUp size={18} />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-ink-4">
              <span>AI can make mistakes. Never share your PIN.</span>
              {(wa || contact.email) && (
                <span className="flex items-center gap-3">
                  {wa && (
                    <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-navy-950 hover:underline">
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 font-medium text-navy-950 hover:underline">
                      <Mail size={13} /> Email us
                    </a>
                  )}
                </span>
              )}
            </div>
          </form>
        </section>
      )}
    </>
  );
}

function Typing() {
  return (
    <span className="flex gap-1 py-1.5" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-bounce rounded-full bg-ink-4" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  );
}

/** Small, safe formatter for the assistant's replies: paragraphs, "- " and "1. " lists, **bold**, `code`, links to 2kPay pages. */
function Rich({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="space-y-2.5">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l))) {
          const ordered = /^\s*\d/.test(lines[0]);
          const List = ordered ? "ol" : "ul";
          return (
            <List key={i} className={cx("space-y-1 pl-5", ordered ? "list-decimal" : "list-disc")}>
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ""))}</li>)}
            </List>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|(?:^|\s)\/[a-z0-9/_-]+)/gi).filter(Boolean).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={i} className="rounded bg-[#f1f1f3] px-1 py-0.5 font-mono text-[12.5px]">{part.slice(1, -1)}</code>;
    const path = part.trim();
    if (/^\/(dashboard|register|login|guides|p)\b/.test(path)) {
      return <Fragment key={i}>{part.startsWith(" ") ? " " : ""}<a href={path} className="font-medium text-accent underline underline-offset-2">{path}</a></Fragment>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
