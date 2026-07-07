// sends an ERC20 token (USDC or EURC) on arc using the user's connected wallet.
// this is used by the AI router for the "send" step.

import { ethers } from "ethers"

import { ERC20_ABI } from "./contracts"

type Eip1193Provider = {
  request: <T = unknown>(args: { method: string; params?: unknown }) => Promise<T>
  on: (event: string, listener: (...args: unknown[]) => void) => void
  removeListener: (event: string, listener: (...args: unknown[]) => void) => void
}

export async function sendErc20Token({
  provider,
  tokenAddress,
  recipient,
  amount,
  decimals = 6,
}: {
  provider: Eip1193Provider
  tokenAddress: `0x${string}`
  recipient: `0x${string}`
  amount: string
  decimals?: number
}) {
  const ethersProvider = new ethers.BrowserProvider(provider)
  const signer = await ethersProvider.getSigner()
  const contract = new ethers.Contract(tokenAddress, ERC20_ABI, signer)

  const tx = await contract.transfer(recipient, ethers.parseUnits(amount, decimals))
  const receipt = await tx.wait()

  return {
    hash: (receipt?.hash ?? tx.hash) as string,
  }
}