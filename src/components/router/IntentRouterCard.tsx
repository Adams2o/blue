import { useState } from "react"

import { parsePaymentIntent } from "../../lib/intentRouter"
import { planPaymentRoutes } from "../../lib/routePlanner"
import type { PaymentRoute, TokenSymbol } from "../../lib/routeTypes"

type Props = {
  balances: Array<{ symbol: TokenSymbol; balance: string }>
  onExecute: (route: PaymentRoute) => Promise<void>
}

export default function IntentRouterCard({ balances, onExecute }: Props) {
  const [intentText, setIntentText] = useState("")
  const [route, setRoute] = useState<PaymentRoute | undefined>()
  const [error, setError] = useState("")
  const [thinking, setThinking] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [done, setDone] = useState(false)

  const findRoute = async () => {
    setError("")
    setRoute(undefined)
    setDone(false)

    if (!intentText.trim()) {
      setError("Type what you want to do first.")
      return
    }

    setThinking(true)

    try {
      const intent = await parsePaymentIntent(intentText)
      const routes = planPaymentRoutes(intent, balances)
      if (routes.length === 0) {
        setError("No valid route found. Check your balances.")
        return
      }
      const best = routes.find((r) => r.valid) ?? routes[0]
      setRoute(best)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not understand your intent.")
    } finally {
      setThinking(false)
    }
  }

  const executeRoute = async () => {
    if (!route || !route.valid) return
    setExecuting(true)
    setError("")
    try {
      await onExecute(route)
      setDone(true)
      setRoute(undefined)
      setIntentText("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Route execution failed.")
    } finally {
      setExecuting(false)
    }
  }

  const stepIcon = (type: string) => {
    if (type === "send") return "→"
    if (type === "swap") return "⇄"
    if (type === "bridge") return "⛓"
    return "·"
  }

  return (
    <section className="card action-card tx-action-card">
      <div className="card-head">
        <span className="card-title">Blue AI Router</span>
        <span className="network-badge">Arc</span>
      </div>

      <label className="input-group">
        <span className="input-label">What do you want to do?</span>
        <textarea
          className="input-field"
          value={intentText}
          onChange={(e) => {
            setIntentText(e.target.value)
            setRoute(undefined)
            setError("")
            setDone(false)
          }}
          rows={3}
          placeholder='e.g. "send 50 bucks to sarah" or "send 100 EURC to sarah.arc on Arc with lowest fees"'
        />
      </label>

      <button
        type="button"
        className="btn-primary cta"
        onClick={() => void findRoute()}
        disabled={thinking}
      >
        {thinking ? "Thinking..." : "Find best route"}
      </button>

      {error && <div className="error-banner">{error}</div>}

      {done && (
        <div className="success-note" style={{ marginTop: "0.75rem" }}>
          Route executed successfully.
        </div>
      )}

      {route && (
        <>
          <div className="fee-block">
            <div className="fee-row">
              <span className="fee-key">Route</span>
              <span className="fee-val green">{route.title}</span>
            </div>
            <div className="fee-row">
              <span className="fee-key">Est. fee</span>
              <span className="fee-val">${route.estimatedFeeUsd.toFixed(2)}</span>
            </div>
            <div className="fee-row">
              <span className="fee-key">Status</span>
              <span className={`fee-val ${route.valid ? "green" : ""}`}>
                {route.valid ? "Ready to execute" : route.reason}
              </span>
            </div>
          </div>

          <div className="fee-block">
            {route.steps.map((step, i) => (
              <div className="fee-row" key={`${step.type}-${i}`}>
                <span className="fee-key">
                  {stepIcon(step.type)} Step {i + 1}
                </span>
                <span className="fee-val">{step.label}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn-primary cta"
            onClick={executeRoute}
            disabled={!route.valid || executing}
          >
            {executing ? "Executing..." : "Execute route"}
          </button>
        </>
      )}
    </section>
  )
}
