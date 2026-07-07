// mock catalog of "merchants" the AI agent can choose from.
// each has a price in USD (paid as USDC) and a payout wallet on Arc.
// replace these wallet addresses with real testnet wallets you control
// so you can see the payment land.

export type Provider = {
  id: string
  category: string
  name: string
  description: string
  priceUsd: number
  unit: string
  walletAddress: `0x${string}`
}

export const PROVIDER_CATALOG: Provider[] = [
  {
    id: "gpu-cloudforge",
    category: "gpu",
    name: "CloudForge GPU",
    description: "A100 80GB on-demand, billed monthly",
    priceUsd: 42,
    unit: "month",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "gpu-novacompute",
    category: "gpu",
    name: "NovaCompute",
    description: "RTX 4090 dedicated instance, monthly plan",
    priceUsd: 35,
    unit: "month",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "gpu-skyrender",
    category: "gpu",
    name: "SkyRender Cloud",
    description: "H100 shared cluster access, monthly plan",
    priceUsd: 58,
    unit: "month",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "domain-arcreg",
    category: "domain",
    name: "ArcRegistrar",
    description: ".com domain registration, 1 year",
    priceUsd: 12,
    unit: "year",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "domain-bluenames",
    category: "domain",
    name: "BlueNames",
    description: ".com domain registration, 1 year",
    priceUsd: 9,
    unit: "year",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "vps-arcnode",
    category: "vps",
    name: "ArcNode Hosting",
    description: "2 vCPU / 4GB VPS, monthly plan",
    priceUsd: 8,
    unit: "month",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
  {
    id: "vps-edgebox",
    category: "vps",
    name: "EdgeBox",
    description: "2 vCPU / 4GB VPS, monthly plan",
    priceUsd: 6,
    unit: "month",
    walletAddress: "0x0000000000000000000000000000000000dEaD",
  },
]
