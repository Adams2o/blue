import type { Provider } from "./providers"

export type CheckoutPlan = {
  request: string
  category: string
  selected: Provider
  alternatives: Provider[]
  reasoning: string
  amountUsdc: string
}
