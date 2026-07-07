// "AI Agent Checkout" — Blue Pay.
// user describes what they need, the agent researches the catalog and
// picks the best provider, then the user confirms a real USDC payment on Arc.

import { useState } from "react"

import { planCheckout } from "../../lib/checkoutAgent"
import type { CheckoutPlan } from "../../lib/checkoutTypes"

type Props = {
  onPay: (plan: CheckoutPlan) => Promise<void>
}

const EXAMPLES = [
  "Find the cheapest GPU API provider and pay for 1 month",
  "I need a domain name, get me the best price",
  "Find me a cheap VPS to host a small app",
]

export default function AgentCheckoutCard({ onPay }: Props) {
  const [requestText, setRequestText] = useState("")
  const [plan, setPlan] = useState<CheckoutPlan | undefined>()
  const [error, setError] = useState("")
  const [thinking, setThinking] = useState(false)
  const [paying, setPaying] = useState(false)
  const [done, setDone] = useState(false)

  const findPlan = async () => {
    setError("")
    setPlan(undefined)
    setDone(false)

    if (!requestText.trim()) {
      setError("Describe what you want to buy first.")
      return
    }

    setThinking(true)

    try {
      const result = await planCheckout(requestText)
      setPlan(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not plan this purchase.")
    } finally {
      setThinking(false)
    }
  }

  const confirmPay = async () => {
    if (!plan) return

    setPaying(true)
    setError("")

    try {
      await onPay(plan)
      setDone(true)
      setPlan(undefined)
      setRequestText("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.")
    } finally {
      setPaying(false)
    }
  }

  return (
    <section className="card action-card tx-action-card">
      <div className="card-head">
        <span className="card-title">Blue Pay — AI Agent Checkout</span>
        <span className="network-badge">Arc</span>
      </div>

      <label className="input-group">
        <span className="input-label">What do you need?</span>
        <textarea
          className="input-field"
          value={requestText}
          onChange={(e) => {
            setRequestText(e.target.value)
            setPlan(undefined)
            setError("")
            setDone(false)
          }}
          rows={3}
          placeholder='e.g. "Find the cheapest GPU API provider and pay for 1 month"'
        />
      </label>

      <button
        type="button"
        className="btn-primary cta"
        onClick={() => void findPlan()}
        disabled={thinking}
      >
        {thinking ? "Researching..." : "Find best option"}
      </button>

      {/* example requests */}
      <div className="fee-block">
        <div className="fee-row">
          <span className="fee-key">Examples (click to fill)</span>
        </div>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            className="settings-row"
            onClick={() => {
              setRequestText(ex)
              setPlan(undefined)
              setError("")
              setDone(false)
            }}
          >
            <span style={{ fontSize: "0.8rem", opacity: 0.7 }}>{ex}</span>
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {done && (
        <div className="success-note" style={{ marginTop: "0.75rem" }}>
          Payment sent successfully.
        </div>
      )}

      {plan && (
        <>
          <div className="fee-block">
            <div className="fee-row">
              <span className="fee-key">Selected</span>
              <span className="fee-val green">{plan.selected.name}</span>
            </div>
            <div className="fee-row">
              <span className="fee-key">Plan</span>
              <span className="fee-val">{plan.selected.description}</span>
            </div>
            <div className="fee-row">
              <span className="fee-key">Price</span>
              <span className="fee-val">
                {plan.amountUsdc} USDC / {plan.selected.unit}
              </span>
            </div>
            <div className="fee-row">
              <span className="fee-key">Why</span>
              <span className="fee-val">{plan.reasoning}</span>
            </div>
          </div>

          {plan.alternatives.length > 0 && (
            <div className="fee-block">
              <div className="fee-row">
                <span className="fee-key">Other options</span>
              </div>
              {plan.alternatives.map((alt) => (
                <div className="fee-row" key={alt.id}>
                  <span className="fee-key">{alt.name}</span>
                  <span className="fee-val">
                    ${alt.priceUsd.toFixed(2)} / {alt.unit}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            className="btn-primary cta"
            onClick={confirmPay}
            disabled={paying}
          >
            {paying
              ? "Paying..."
              : `Confirm and pay ${plan.amountUsdc} USDC`}
          </button>
        </>
      )}
    </section>
  )
}
