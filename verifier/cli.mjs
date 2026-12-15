#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseJsonStrict } from './lib/json.mjs';
import { verifyEvidence } from './lib/verify.mjs';

function usage(message) {
  if (message) console.error(`error: ${message}`);
  console.error('usage: node verifier/cli.mjs <evidence.json> --rpc <url> [--offline]');
  process.exit(2);
}

const args = process.argv.slice(2);
let evidencePath;
let rpcUrl;
let offline = false;
let acceptPostReportWithdrawals = false;

for (let index = 0; index < args.length; index += 1) {
  const argument = args[index];
  if (argument === '--offline') {
    offline = true;
  } else if (argument === '--accept-post-report-withdrawals') {
    acceptPostReportWithdrawals = true;
  } else if (argument === '--rpc') {
    rpcUrl = args[index + 1];
    index += 1;
    if (!rpcUrl) usage('--rpc needs an RPC URL');
  } else if (argument === '--help' || argument === '-h') {
    usage();
  } else if (argument.startsWith('--')) {
    usage(`unknown option ${argument}`);
  } else if (evidencePath) {
    usage('pass exactly one evidence file');
  } else {
    evidencePath = argument;
  }
}

if (!evidencePath) usage('missing evidence file');
if (!offline && !rpcUrl) usage('pass --rpc <url> (your own RPC) or --offline');

let evidence;
try {
  evidence = parseJsonStrict(readFileSync(evidencePath, 'utf8'));
} catch (error) {
  console.error(`FAIL evidence: cannot read ${evidencePath}: ${error.message}`);
  process.exit(2);
}

let results;
try {
  results = await verifyEvidence(evidence, { rpcUrl, offline, acceptPostReportWithdrawals });
} catch (error) {
  console.error(`FAIL evidence: ${error.message}`);
  process.exit(2);
}

let failed = false;
for (const result of results) {
  if (result.status === 'PASS') {
    console.log(`PASS ${result.check}${result.detail ? `: ${result.detail}` : ''}`);
  } else if (result.status === 'SKIP') {
    console.log(`SKIP ${result.check}${result.reason ? `: ${result.reason}` : ''}`);
  } else if (result.status === 'PARTIAL') {
    if (!acceptPostReportWithdrawals) failed = true;
    console.log(`PARTIAL ${result.check}${result.detail ? `: ${result.detail}` : ''}`);
  } else {
    failed = true;
    console.log(`FAIL ${result.check}: ${result.reason}`);
  }
}

process.exit(failed ? 1 : 0);
