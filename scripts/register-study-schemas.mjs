#!/usr/bin/env node
/** Dry run unless an operator explicitly supplies --register. Never targets mainnet. */
import { createPublicClient, createWalletClient, encodePacked, http, keccak256, parseAbi, zeroAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';
// Kept in sync with study-chain.ts by the Vitest contract test.
export const STUDY_SCHEMAS = {
  lock: 'bytes32 studyLockCommitment', amendment: 'bytes32 studyAmendmentCommitment', report: 'bytes32 studyReportCommitment',
};
export const STUDY_SCHEMA_UIDS = Object.fromEntries(Object.entries(STUDY_SCHEMAS).map(([kind, schema]) =>
  [kind, keccak256(encodePacked(['string', 'address', 'bool'], [schema, zeroAddress, false]))]));

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--register')) throw new Error('Usage: node scripts/register-study-schemas.mjs [--register]');
if ((process.env.STUDY_CHAIN ?? 'base-sepolia') !== 'base-sepolia') throw new Error('Only Base Sepolia is permitted');
const config = { registryAddress: '0x4200000000000000000000000000000000000020' };

for (const [kind, schema] of Object.entries(STUDY_SCHEMAS)) {
  console.log(`${kind}=${STUDY_SCHEMA_UIDS[kind]} # ${schema}`);
}

if (!args.includes('--register')) {
  console.log('Dry run: no transactions sent.');
} else {
  const rpc = process.env.STUDY_RPC_URL;
  const key = process.env.STUDY_SIGNER_PRIVATE_KEY;
  if (!rpc || !/^0x[0-9a-fA-F]{64}$/.test(key ?? '')) throw new Error('Missing Sepolia RPC or signer configuration');
  const abi = parseAbi([
    'function register(string schema, address resolver, bool revocable) returns (bytes32)',
    'function getSchema(bytes32 uid) view returns ((bytes32 uid, address resolver, bool revocable, string schema))',
  ]);
  const client = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
  if (await client.getChainId() !== baseSepolia.id) throw new Error('RPC is not Base Sepolia');
  const wallet = createWalletClient({ chain: baseSepolia, transport: http(rpc), account: privateKeyToAccount(key) });
  for (const [kind, schema] of Object.entries(STUDY_SCHEMAS)) {
    const uid = STUDY_SCHEMA_UIDS[kind];
    const existing = await client.readContract({ address: config.registryAddress, abi, functionName: 'getSchema', args: [uid] });
    if (existing.uid.toLowerCase() === uid.toLowerCase()) continue;
    const hash = await wallet.writeContract({ address: config.registryAddress, abi, functionName: 'register', args: [schema, zeroAddress, false] });
    const receipt = await client.waitForTransactionReceipt({ hash, confirmations: 2 });
    if (receipt.status !== 'success') throw new Error(`Registration failed: ${kind}`);
    const registered = await client.readContract({ address: config.registryAddress, abi, functionName: 'getSchema', args: [uid] });
    if (registered.uid.toLowerCase() !== uid.toLowerCase()) throw new Error(`Schema not found after registration: ${kind}`);
  }
}
