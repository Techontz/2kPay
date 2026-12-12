import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import { buildSystemPrompt, loadKnowledge, pageContext } from "@/lib/assistant/knowledge";

/**
 * 2kPay AI support assistant. Runs on the server so the Anthropic credential never reaches a browser.
 * Answers only from 2kPay's own knowledge (staff-written entries + live catalogue), streams plain text.
 *
 * Credentials: ANTHROPIC_API_KEY in the web server's environment (or an `ant auth login` profile on the machine).
 */

const MODEL = "claude-opus-5-5";
const MAX_TURNS = 24;
const MAX_CHARS = 2000;

// Simple per-IP limiter (per server instance). Put a shared limiter (Redis) in front when running several instances.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 15;
}

type Turn = { role: "user" | "assistant"; content: string };

function validTurns(input: unknown): Turn[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_TURNS) return null;
  const turns: Turn[] = [];
  for (const t of input) {
    if (!t || (t.role !== "user" && t.role !== "assistant") || typeof t.content !== "string") return null;
    const content = t.content.trim().slice(0, MAX_CHARS);
    if (!content) return null;
    turns.push({ role: t.role, content });
  }
  // The conversation must start and end with the visitor.
  return turns[0].role === "user" && turns[turns.length - 1].role === "user" ? turns : null;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return Response.json({ error: "rate_limited" }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { messages?: unknown; page?: unknown } | null;
  const turns = validTurns(body?.messages);
  if (!turns) return Response.json({ error: "invalid_request" }, { status: 400 });
  const page = typeof body?.page === "string" ? body.page.slice(0, 200) : "/";

  const kb = await loadKnowledge();
  if (!kb.enabled) return Response.json({ error: "disabled", contact: kb.contact }, { status: 503 });

  let client: Anthropic;
  try {
    client = new Anthropic();
  } catch {
    return Response.json({ error: "not_configured", contact: kb.contact }, { status: 503 });
  }

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...turns.map((t) => ({ role: t.role, content: t.content })),
    // Volatile context goes after the cached system prompt, as an operator note on the latest turn.
    { role: "system" as const, content: pageContext(page) },
  ] as Anthropic.Beta.BetaMessageParam[];

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (s: string) => controller.enqueue(encoder.encode(s));
      try {
        const run = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 4000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low" },
          system: buildSystemPrompt(kb),
          messages,
        });
        for await (const event of run) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") write(event.delta.text);
        }
        const final = await run.finalMessage();
        if (final.stop_reason === "refusal") {
          write("\n\nI can't help with that here. For anything about your 2kPay account, please contact the 2kPay team.");
        }
      } catch (e) {
        console.error("assistant error", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
        // No credential on the server (missing ANTHROPIC_API_KEY / profile) or a rejected one.
        const notConnected = e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.CredentialsError;
        write(
          notConnected
            ? "The assistant isn't connected yet. Please contact the 2kPay team directly using the options below."
            : "Sorry, I couldn't answer just now. Please try again in a moment.",
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
