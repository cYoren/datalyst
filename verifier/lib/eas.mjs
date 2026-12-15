import { createPublicClient, encodePacked, http, keccak256, parseAbi, zeroAddress } from 'viem';

export const STUDY_SCHEMA_STRINGS = {
  lock: 'bytes32 studyLockCommitment',
  amendment: 'bytes32 studyAmendmentCommitment',
  report: 'bytes32 studyReportCommitment',
};

/** The schema UIDs the study policy must pin, derived exactly as registration does. */
export const STUDY_SCHEMA_UIDS = Object.freeze(Object.fromEntries(
  Object.entries(STUDY_SCHEMA_STRINGS).map(([kind, schema]) => [
    kind,
    keccak256(encodePacked(['string', 'address', 'bool'], [schema, zeroAddress, false])),
  ]),
));

/** EAS v1 getAttestation, as deployed at the predeploy address. */
export const EAS_ABI = parseAbi([
  'function getAttestation(bytes32 uid) view returns ((bytes32 uid, bytes32 schema, uint64 time, uint64 expirationTime, uint64 revocationTime, bytes32 refUID, address recipient, address attester, bool revocable, bytes data))',
]);

function minimalChain(chainId, rpcUrl) {
  return {
    id: chainId,
    name: `evm-${chainId}`,
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  };
}

/**
 * Reads attestations from a reviewer-supplied RPC. Read-only: the only calls
 * made are eth_chainId and eth_call against EAS getAttestation. Nothing sends
 * a transaction, and no Datalyst service is contacted.
 *
 * `client` may be injected (tests use a mocked transport); otherwise one
 * public client per chain id is created from `rpcUrl`.
 */
export function createAttestationReader({ rpcUrl, client } = {}) {
  const cache = new Map();
  const clients = new Map();
  const checkedChains = new Set();

  function publicClient(chainId) {
    if (client) return client;
    if (!rpcUrl) throw new Error('An RPC URL is required for on-chain checks');
    if (!clients.has(chainId)) {
      clients.set(chainId, createPublicClient({
        chain: minimalChain(chainId, rpcUrl),
        transport: http(rpcUrl, { timeout: 15_000, retryCount: 0 }),
      }));
    }
    return clients.get(chainId);
  }

  return {
    async get({ chainId, easAddress, uid }) {
      const cacheKey = `${chainId}:${uid.toLowerCase()}`;
      if (cache.has(cacheKey)) return cache.get(cacheKey);
      const reader = publicClient(chainId);
      if (!checkedChains.has(chainId)) {
        const reported = Number(await reader.getChainId());
        if (reported !== chainId) throw new Error(`RPC reports chain id ${reported}, evidence says ${chainId}`);
        checkedChains.add(chainId);
      }
      const attestation = await reader.readContract({
        address: easAddress,
        abi: EAS_ABI,
        functionName: 'getAttestation',
        args: [uid],
      });
      cache.set(cacheKey, attestation);
      return attestation;
    },
  };
}
