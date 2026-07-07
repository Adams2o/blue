// the "AI Agent Checkout" brain.
// given a plain-english request, it picks the best provider from the catalog.
//
// tries Claude first (understands "cheapest GPU provider", "a vps under $10", etc).
// falls back to simple keyword matching if Claude is unavailable.
//
// execution NEVER runs on raw model text — only on a validated Provider
// object that already exists in PROVIDER_CATALOG.

import { PROVIDER_CATALOG, type Provider } from "./providers"
import type { CheckoutPlan } from "./checkoutTypes"

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as
  | string
  | undefined

const categories = [...new Set(PROVIDER_CATALOG.map((p) => p.category))]

// ─── FALLBACK: simple keyword matching ──────────────────────────────────────
function pickWithKeywords(request: string): { category: string; cheapest: boolean } {
  const text = request.toLowerCase()

  const category =
    categories.find((c) => text.includes(c)) ??
    (text.includes("gpu") || text.includes("compute") || text.includes("ai")
      ? "gpu"
      : text.includes("domain") || text.includes("website name")
        ? "domain"
        : text.includes("server") || text.includes("vps") || text.includes("hosting")
          ? "vps"
          : "gpu")

  const cheapest =
    text.includes("cheap") ||
    text.includes("lowest") ||
    text.includes("best price") ||
    !text.includes("best")

  return { category, cheapest }
}

function buildPlan(
  request: string,
  category: string,
  selected: Provider,
  reasoning: string,
): CheckoutPlan {
  const alternatives = PROVIDER_CATALOG.filter(
    (p) => p.category === category && p.id !== selected.id,
  )

  return {
    request,
    category,
    selected,
    alternatives,
    reasoning,
    amountUsdc: selected.priceUsd.toFixed(2),
  }
}

// ─── CLAUDE-BASED SELECTION ──────────────────────────────────────────────────
async function pickWithClaude(request: string): Promise<CheckoutPlan | null> {
  if (!ANTHROPIC_API_KEY) return null

  const catalogForPrompt = PROVIDER_CATALOG.map((p) => ({
    id: p.id,
    category: p.category,
    name: p.name,
    description: p.description,
    priceUsd: p.priceUsd,
    unit: p.unit,
  }))

  const systemPrompt = `You are a purchasing agent. Given a user's request and a catalog of providers,
pick the single best provider id that matches the request.

Catalog:
${JSON.stringify(catalogForPrompt, null, 2)}

Return ONLY raw JSON, no markdown, no code fences:
{
  "id": "the chosen provider id from the catalog",
  "reasoning": "one short sentence explaining the pick"
}

If nothing in the catalog matches the request, return {"error": "reason"}.`

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 300,
        system: systemPrompt,
        messages: [{ role: "user", content: request }],
      }),
    })

    if (!response.ok) {
      console.error("Claude checkout pick failed:", await response.text())
      return null
    }

    const data = await response.json()
    const text = data.content
      ?.map((block: { type: string; text?: string }) =>
        block.type === "text" ? block.text ?? "" : "",
      )
      .join("")
      .trim()

    if (!text) return null

    const cleaned = text.replace(/```json|```/g, "").trim()
    const parsed = JSON.parse(cleaned)

    if (parsed.error) {
      throw new Error(parsed.error)
    }

    const selected = PROVIDER_CATALOG.find((p) => p.id === parsed.id)
    if (!selected) return null

    return buildPlan(
      request,
      selected.category,
      selected,
      typeof parsed.reasoning === "string" ? parsed.reasoning : "Selected by Blue AI.",
    )
  } catch (err) {
    console.error("Claude checkout pick error:", err)
    return null
  }
}

// ─── PUBLIC API ──────────────────────────────────────────────────────────────
export async function planCheckout(request: string): Promise<CheckoutPlan> {
  const normalized = request.trim()

  if (!normalized) {
    throw new Error("Describe what you want to buy first.")
  }

  const aiPlan = await pickWithClaude(normalized)
  if (aiPlan) return aiPlan

  // fallback: keyword matching + cheapest-in-category
  const { category, cheapest } = pickWithKeywords(normalized)
  const candidates = PROVIDER_CATALOG.filter((p) => p.category === category)

  if (candidates.length === 0) {
    throw new Error("No matching providers found. Try mentioning gpu, domain, or vps.")
  }

  const sorted = [...candidates].sort((a, b) =>
    cheapest ? a.priceUsd - b.priceUsd : b.priceUsd - a.priceUsd,
  )

  const selected = sorted[0]

  return buildPlan(
    normalized,
    category,
    selected,
    `Cheapest ${category} provider matching your request.`,
  )
}
