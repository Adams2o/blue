// given a parsed intent and the user's balances, this figures out which steps to take.
// arc-only: send and swap stay on arc. bridge goes arc → another chain.

import type { ParsedIntent, PaymentRoute, TokenSymbol } from "./routeTypes"

type BalanceInput = {
  symbol: TokenSymbol
  balance: string
}

function hasEnough(balances: BalanceInput[], token: TokenSymbol, amount: string) {
  const held = Number(balances.find((b) => b.symbol === token)?.balance ?? "0")
  return held >= Number(amount)
}

export function planPaymentRoutes(
  intent: ParsedIntent,
  balances: BalanceInput[],
): PaymentRoute[] {
  const { amount, sourceToken, recipient, destinationChain } = intent

  // ─── ARC-ONLY SEND ────────────────────────────────────────────────────────
  // destination is arc, user has enough of the token → direct send
  if (destinationChain === "Arc_Testnet") {
    const canSend = hasEnough(balances, sourceToken, amount)

    const routes: PaymentRoute[] = [
      {
        id: "arc-direct-send",
        title: `Send ${sourceToken} on Arc`,
        summary: `Send ${amount} ${sourceToken} directly to ${recipient} on Arc.`,
        estimatedFeeUsd: 0.01,
        valid: canSend,
        reason: canSend ? undefined : `Not enough ${sourceToken} in wallet`,
        intent,
        steps: [
          {
            type: "send",
            label: `Send ${amount} ${sourceToken} to ${recipient}`,
            token: sourceToken,
            amount,
            recipient,
          },
        ],
      },
    ]

    // if they don't have the right token but have the other one, offer a swap + send
    const otherToken: TokenSymbol = sourceToken === "USDC" ? "EURC" : "USDC"
    if (!canSend && hasEnough(balances, otherToken, amount)) {
      routes.push({
        id: "arc-swap-then-send",
        title: `Swap ${otherToken} to ${sourceToken}, then send`,
        summary: `Swap ${amount} ${otherToken} to ${sourceToken} on Arc, then send to ${recipient}.`,
        estimatedFeeUsd: 0.05,
        valid: true,
        intent,
        steps: [
          {
            type: "swap",
            label: `Swap ${otherToken} → ${sourceToken} on Arc`,
            tokenIn: otherToken,
            tokenOut: sourceToken,
            amount,
          },
          {
            type: "send",
            label: `Send ${amount} ${sourceToken} to ${recipient}`,
            token: sourceToken,
            amount,
            recipient,
          },
        ],
      })
    }

    return routes.sort((a, b) => a.estimatedFeeUsd - b.estimatedFeeUsd)
  }

  // ─── ARC SWAP ONLY ────────────────────────────────────────────────────────
  // no recipient, no destination chain — just a swap on arc
  // (this path is hit if someone says "swap 50 usdc to eurc on arc")
  // handled separately in the UI but included for completeness

  // ─── ARC → OTHER CHAIN (BRIDGE) ───────────────────────────────────────────

  const routes: PaymentRoute[] = []

  // if user has USDC, bridge directly
  if (sourceToken === "USDC") {
    const canBridge = hasEnough(balances, "USDC", amount)
    routes.push({
      id: "arc-bridge-usdc",
      title: `Bridge USDC from Arc to ${destinationChain}`,
      summary: `Bridge ${amount} USDC from Arc to ${destinationChain} via Circle CCTP.`,
      estimatedFeeUsd: 0.12,
      valid: canBridge,
      reason: canBridge ? undefined : "Not enough USDC to bridge",
      intent,
      steps: [
        {
          type: "bridge",
          label: `Bridge ${amount} USDC → ${destinationChain}`,
          token: "USDC",
          amount,
          toChain: destinationChain,
        },
      ],
    })
  }

  // if user has EURC, swap to USDC first then bridge
  if (sourceToken === "EURC" || hasEnough(balances, "EURC", amount)) {
    const canSwapBridge = hasEnough(balances, "EURC", amount)
    routes.push({
      id: "arc-swap-eurc-bridge",
      title: `Swap EURC → USDC on Arc, then bridge`,
      summary: `Swap ${amount} EURC to USDC on Arc, then bridge to ${destinationChain}.`,
      estimatedFeeUsd: 0.16,
      valid: canSwapBridge,
      reason: canSwapBridge ? undefined : "Not enough EURC to swap and bridge",
      intent,
      steps: [
        {
          type: "swap",
          label: "Swap EURC → USDC on Arc",
          tokenIn: "EURC",
          tokenOut: "USDC",
          amount,
        },
        {
          type: "bridge",
          label: `Bridge ${amount} USDC → ${destinationChain}`,
          token: "USDC",
          amount,
          toChain: destinationChain,
        },
      ],
    })
  }

  return routes.sort((a, b) => a.estimatedFeeUsd - b.estimatedFeeUsd)
}