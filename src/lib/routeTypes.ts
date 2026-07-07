// all routes in the AI router are arc-only.
// the agent can send, swap, bridge (arc to other chains), and combine them.

export type TokenSymbol = "USDC" | "EURC"

export type ArcDestination =
  | "Arc_Testnet"
  | "Ethereum_Sepolia"
  | "Base_Sepolia"
  | "Arbitrum_Sepolia"
  | "Optimism_Sepolia"

export type RouterOptimization = "lowest_fee" | "fastest" | "best"

export type ParsedIntent = {
  amount: string
  sourceToken: TokenSymbol
  recipient: string
  destinationChain: ArcDestination
  optimization: RouterOptimization
}

export type RouteStep =
  | {
      type: "send"
      label: string
      token: TokenSymbol
      amount: string
      recipient: string
    }
  | {
      type: "swap"
      label: string
      tokenIn: TokenSymbol
      tokenOut: TokenSymbol
      amount: string
    }
  | {
      type: "bridge"
      label: string
      token: "USDC"
      amount: string
      toChain: Exclude<ArcDestination, "Arc_Testnet">
    }

export type PaymentRoute = {
  id: string
  title: string
  summary: string
  estimatedFeeUsd: number
  valid: boolean
  reason?: string
  intent: ParsedIntent
  steps: RouteStep[]
}