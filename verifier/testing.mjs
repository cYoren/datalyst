import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicClient, custom, encodeAbiParameters, toHex } from 'viem';

const here = dirname(fileURLToPath(import.meta.url));
export const vectorDir = join(here, 'vectors');

export function readVector(name) {
  return JSON.parse(readFileSync(join(vectorDir, name), 'utf8'));
}

export function readEvidence(name = 'evidence.json') {
  return readVector(name);
}

export function entriesOf(evidence) {
  return [evidence.lock, ...(evidence.amendments ?? []), ...(evidence.reports ?? [])];
}

const ATTESTATION_TUPLE = {
  type: 'tuple',
  components: [
    { name: 'uid', type: 'bytes32' },
    { name: 'schema', type: 'bytes32' },
    { name: 'time', type: 'uint64' },
    { name: 'expirationTime', type: 'uint64' },
    { name: 'revocationTime', type: 'uint64' },
    { name: 'refUID', type: 'bytes32' },
    { name: 'recipient', type: 'address' },
    { name: 'attester', type: 'address' },
    { name: 'revocable', type: 'bool' },
    { name: 'data', type: 'bytes' },
  ],
};

export function attestationsFrom(evidence) {
  const byUid = new Map();
  const add = receipt => {
    byUid.set(receipt.uid.toLowerCase(), {
      uid: receipt.uid,
      schema: receipt.schemaUid,
      time: 1_700_000_000n,
      expirationTime: 0n,
      revocationTime: 0n,
      refUID: receipt.refUID,
      recipient: `0x${'0'.repeat(40)}`,
      attester: receipt.attester ?? receipt.signer,
      revocable: false,
      data: `0x${receipt.commitment}`,
    });
  };
  for (const entry of entriesOf(evidence)) add(entry.receipt);
  for (const predecessor of evidence.predecessors ?? []) if (predecessor.receipt) add(predecessor.receipt);
  return byUid;
}

/**
 * A viem public client over an in-memory transport. It answers eth_chainId
 * and eth_call (EAS getAttestation) only; anyone adding a method here would
 * notice, because unknown methods throw. No network and no transaction.
 */
export function mockClient(evidence, options = {}) {
  const chainId = options.chainId ?? evidence.lock.receipt.chainId;
  const attestations = options.attestations ?? attestationsFrom(evidence);
  const chain = {
    id: chainId,
    name: `mock-${chainId}`,
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: ['http://127.0.0.1:1'] } },
  };
  return createPublicClient({
    chain,
    transport: custom({
      async request({ method, params }) {
        if (method === 'eth_chainId') return toHex(chainId);
        if (method === 'eth_call') {
          const call = params[0];
          const requested = call.data.slice(10).toLowerCase();
          const attestation = attestations.get(`0x${requested}`);
          if (!attestation) throw new Error(`mock has no attestation ${requested}`);
          return encodeAbiParameters([ATTESTATION_TUPLE], [attestation]);
        }
        throw new Error(`unexpected RPC method ${method}`);
      },
    }),
  });
}

export function statuses(results) {
  return Object.fromEntries(results.map(result => [result.check, result.status]));
}

export function failures(results) {
  return results.filter(result => result.status === 'FAIL');
}

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}
