// turns natural language into structured data the router can use.
// tries Claude first for flexible understanding, falls back to the
// regex parser if Claude is unavailable or returns something unusable.

import type {
  ArcDestination,
  ParsedIntent,
  RouterOptimization,
  TokenSymbol,
} from "./routeTypes"

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as
  | string
  | undefined

const chainAliases: Record<string, ArcDestination> = {
  arc: "Arc_Testnet",
  "arc testnet": "Arc_Testnet",
  base: "Base_Sepolia",
  "base sepolia": "Base_Sepolia",
  ethereum: "Ethereum_Sepolia",
  "ethereum sepolia": "Ethereum_Sepolia",
  arbitrum: "Arbitrum_Sepolia",
  "arbitrum sepolia": "Arbitrum_Sepolia",
  optimism: "Optimism_Sepolia",
  "optimism sepolia": "Optimism_Sepolia",
}

function normalizeToken(value?: string): TokenSymbol {
  return value?.toUpperCase() === "EURC" ? "EURC" : "USDC"
}

function normalizeChain(value?: string): ArcDestination {
  if (!value) return "Arc_Testnet"
  return chainAliases[value.trim().toLowerCase()] ?? "Arc_Testnet"
}

function detectOptimization(input: string): RouterOptimization {
  const text = input.toLowerCase()
  if (text.includes("lowest fee") || text.includes("lowest fees") || text.includes("cheapest")) {
    return "lowest_fee"
  }
  if (text.includes("fastest") || text.includes("quickest")) return "fastest"
  return "best"
}

// ─── REGEX FALLBACK PARSER ──────────────────────────────────────────────────
// used if Claude is not configured or fails to return valid JSON.
function parseWithRegex(input: string): ParsedIntent {
  const normalized = input.trim()

  const match = normalized.match(
    /send\s+([\d.]+)\s+(usdc|eurc)\s+to\s+(.+?)(?:\s+on\s+([a-z\s]+?))?(?:\s+with|\s*$)/i,
  )

  if (!match) {
    throw new Error(
      'Try something like: "Send 50 USDC to john.arc" or "Send 100 EURC to sarah.arc on Arc with lowest fees"',
    )
  }

  const [, amount, token, recipient, chain] = match

  return {
    amount,
    sourceToken: normalizeToken(token),
    recipient: recipient.trim(),
    destinationChain: normalizeChain(chain),
    optimization: detectOptimization(normalized),
  }
}

// ─── VALIDATION ──────────────────────────────────────────────────────────────
// makes sure whatever Claude returns matches the shape execution expects.
// execution NEVER runs on raw model text — only on this validated object.
function validateParsedIntent(data: unknown): ParsedIntent | null {
  if (!data || typeof data !== "object") return null
  const obj = data as Record<string, unknown>

  const amount = obj.amount
  const sourceToken = obj.sourceToken
  const recipient = obj.recipient
  const destinationChain = obj.destinationChain
  const optimization = obj.optimization

  if (typeof amount !== "string" || !/^\d+(\.\d+)?$/.test(amount)) return null
  if (sourceToken !== "USDC" && sourceToken !== "EURC") return null
  if (typeof recipient !== "string" || !recipient.trim()) return null

  const validChains: ArcDestination[] = [
    "Arc_Testnet",
    "Ethereum_Sepolia",
    "Base_Sepolia",
    "Arbitrum_Sepolia",
    "Optimism_Sepolia",
  ]
  if (typeof destinationChain !== "string" || !validChains.includes(destinationChain as ArcDestination)) {
    return null
  }

  const validOptimizations: RouterOptimization[] = ["lowest_fee", "fastest", "best"]
  const safeOptimization = validOptimizations.includes(optimization as RouterOptimization)
    ? (optimization as RouterOptimization)
    : "best"

  return {
    amount,
    sourceToken,
    recipient: recipient.trim(),
    destinationChain: destinationChain as ArcDestination,
    optimization: safeOptimization,
  }
}

// ─── CLAUDE PARSER ───────────────────────────────────────────────────────────
async function parseWithClaude(input: string): Promise<ParsedIntent | null> {
  if (!ANTHROPIC_API_KEY) return null

  const systemPrompt = `Extract a payment intent from the user's message.
Return ONLY raw JSON, no markdown, no code fences, no explanation.
The JSON must match exactly this shape:
{
  "amount": "string (just the number, e.g. \"50\")",
  "sourceToken": "USDC" or "EURC",
  "recipient": "string (wallet address, .arc name, or a plain name)",
  "destinationChain": "Arc_Testnet" | "Base_Sepolia" | "Ethereum_Sepolia" | "Arbitrum_Sepolia" | "Optimism_Sepolia",
  "optimization": "lowest_fee" | "fastest" | "best"
}
Rules:
- If no chain is mentioned, use "Arc_Testnet".
- If no token is mentioned, use "USDC".
- If no optimization is mentioned, use "best".
- "dollars", "bucks", "usd" mean USDC. "euros" mean EURC.
- If the recipient is a plain name without ".arc", append ".arc" to it (e.g. "sarah" becomes "sarah.arc").
- If you cannot find an amount or recipient, return {"error": "reason"}.`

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
        messages: [{ role: "user", content: input }],
      }),
    })

    if (!response.ok) {
      console.error("Claude parse failed:", await response.text())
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

    return validateParsedIntent(parsed)
  } catch (err) {
    console.error("Claude parse error:", err)
    return null
  }
}

// ─── PUBLIC API ──────────────────────────────────────────────────────────────
// tries Claude first (smart, flexible). falls back to regex if Claude
// is unavailable, errors, or returns something invalid.
export async function parsePaymentIntent(input: string): Promise<ParsedIntent> {
  const normalized = input.trim()

  if (!normalized) {
    throw new Error("Type what you want to do first.")
  }

  const aiResult = await parseWithClaude(normalized)
  if (aiResult) return aiResult

  // fallback: deterministic regex parser
  return parseWithRegex(normalized)
}

// kept for places that need a synchronous parse (not used by the router UI anymore)
export function parsePaymentIntentSync(input: string): ParsedIntent {
  return parseWithRegex(input)
}
