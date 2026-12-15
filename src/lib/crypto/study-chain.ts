import { encodePacked, keccak256, zeroAddress } from 'viem';

export const STUDY_SCHEMAS = {
  lock: 'bytes32 studyLockCommitment',
  amendment: 'bytes32 studyAmendmentCommitment',
  report: 'bytes32 studyReportCommitment',
} as const;

export const STUDY_SCHEMA_UIDS = {
  lock: keccak256(encodePacked(['string', 'address', 'bool'], [STUDY_SCHEMAS.lock, zeroAddress, false])),
  amendment: keccak256(encodePacked(['string', 'address', 'bool'], [STUDY_SCHEMAS.amendment, zeroAddress, false])),
  report: keccak256(encodePacked(['string', 'address', 'bool'], [STUDY_SCHEMAS.report, zeroAddress, false])),
} as const;

export function studyChain(name = process.env.STUDY_CHAIN ?? 'base-sepolia') {
  if (name !== 'base' && name !== 'base-sepolia') throw new Error('Invalid STUDY_CHAIN');
  return {
    name,
    chainId: name === 'base' ? 8453 : 84532,
    easAddress: '0x4200000000000000000000000000000000000021' as const,
    registryAddress: '0x4200000000000000000000000000000000000020' as const,
    schemas: STUDY_SCHEMAS,
    schemaUids: STUDY_SCHEMA_UIDS,
  };
}
