/**
 * Chain table. Adding an EVM chain with EAS is one row here: nothing else in
 * the verifier assumes Base. The evidence names its chain id; the verifier
 * looks it up, refuses an unknown chain, and checks the EAS address, the
 * schema UIDs from the lock's signer policy and the RPC's own chain id.
 */
export const CHAINS = Object.freeze({
  8453: Object.freeze({ name: 'Base', easAddress: '0x4200000000000000000000000000000000000021' }),
  84532: Object.freeze({ name: 'Base Sepolia', easAddress: '0x4200000000000000000000000000000000000021' }),
});

export function chainConfig(chainId) {
  const chain = CHAINS[chainId];
  if (!chain) {
    const known = Object.keys(CHAINS).join(', ');
    throw new Error(`Unsupported chain id ${chainId}; known chain ids: ${known}`);
  }
  return chain;
}
