# Decentralized research: technical design (DR1)

Status: current (decisions approved by Gus 2026-11-30). Implements the [DR1 studies roadmap](studies-roadmap.md); where the two disagree, the
roadmap wins and this file is corrected. Builds on the [Studies pilot](researcher-studies.md) and the
[experiment attestations](VERIFIABLE_RESEARCH.md).

"Decentralized" means two things here, and DR1 needs both:

1. **Decentralized participation.** Participants enrol, consent, check in and withdraw from their own
   phone, wherever they are. No site visit and no wallet. This is the clinical-research meaning of a
   decentralized trial.
2. **Verification without trusting Datalyst.** A reviewer at another institution checks that the plan
   was fixed before enrolment and that the report belongs to that plan, using exported files, a public
   chain (Base) and their own RPC. Datalyst cannot quietly change either after the fact.

Participant data never leaves Datalyst's database except through restricted, audited exports. The
chain only holds commitments (hashes with a secret nonce), the signer, links between records and
timestamps.

**Where this sits.** Hyperpersonalized medicine is Datalyst's moat: the consumer app, free for
everyone, where each person finds out what works for their own body. Decentralized research is the
product for researchers, and it is paid. It runs on the same check-ins, and researchers recruit by
inviting people who already use Datalyst. A study is also one more way a person learns about
themselves, so the two products feed each other.

## Open and paid layers

The trust claim does not depend on Datalyst's server code. A reviewer verifies the records with the
open spec, the open verifier and a public chain. That leaves the researcher-side hosting free to be
proprietary while the system stays independently checkable.

| Layer | Licence | Contents |
| --- | --- | --- |
| Record spec and verifier | MIT | This file's record, commitment and allocation sections, `verifier/`, test vectors. An open standard others can adopt |
| Consumer app and participant path | AGPL-3.0 (public snapshot, as today) | Check-in, Lab and N-of-1 experiments, the v1 Studies pilot, protocol v2 schema, joining, consent, withdrawal, the enrolment gate, allocation, the audit log writer. Participants can inspect how their data is handled |
| Research hosting (Datalyst Cloud) | Proprietary, kept out of the public snapshot | Researcher setup, lifecycle and approvals, publication engine and signer, report and disclosure control, reviewer export, OSF and Zenodo connectors |

Mechanics: hosting code lives in `src/cloud/research/`, marked `export-ignore` in `.gitattributes`
like `clients/`. Public code reaches it only through `@cloud/research`, which resolves to
`src/cloud/research/index.ts` in the private repo and to `src/cloud-stubs/research.ts` in the public
snapshot. The stub answers "Research hosting runs on Datalyst Cloud" and shows the existing self-host
CloudCard. A self-hosted copy keeps v1 studies. `scripts/export-public-snapshot.mjs` produces the
public snapshot from `git archive` and proves it still builds (`docs/OSS-RELEASE.md`).

The TypeScript alias uses the wildcard `@cloud/*` with private and stub paths in that order.
Next's Turbopack rejects multiple fallbacks for an exact alias, but accepts this wildcard form;
Vitest mirrors the same choice explicitly.

Revenue: the consumer app stays free (decided 2026-11-28; reconfirmed 2026-12-15 in `PRODUCT.md`
→ Money, with no consumer Plus tier). Researchers pay for hosting: per study, per enrolled
participant or a sponsor plan, to be priced with the first partners. DR1 builds one entitlement
check, `canHostStudy`, that always passes on Cloud during the pilot. It builds no billing.

## Decisions this design takes

| # | Decision | Default in this design | Why |
| --- | --- | --- | --- |
| D1 | Study designs supported | The existing within-person randomized design **plus** a two-arm parallel design (each participant gets one condition for the whole study) | The candidate pilot (two schedules for a training task) has learning carryover, which breaks a within-person design. Parallel two-arm is small: one allocation function and one estimator. More arms, blinding and adaptive designs stay out. |
| D2 | First chain | Base Sepolia for every rehearsal; Base mainnet only after the launch gate and an explicit go | Existing EAS code targets Base; EAS lives at the same predeploy address on both. |
| D3 | Finality | A receipt counts only when its block is at or below Base's `finalized` head | Survives L2 reorgs and unsafe-head rollbacks. Costs tens of minutes once per lock, which is acceptable before enrolment. |
| D4 | Signer | One study-only operator key, separate from the experiment signer. Plain env key on Sepolia; a managed signer (Coinbase CDP Server Wallet or AWS KMS secp256k1) chosen before mainnet | Rehearsal must not wait on vendor setup; mainnet must not run on a raw key. |
| D5 | Allocation | Assignments derive from a per-study secret seed committed at lock and revealed to reviewers after collection closes | Lets a reviewer prove randomization was fixed in advance, not adjusted after seeing data. |
| D6 | Per-participant attestations | Study-created experiments stop issuing their own onchain preregistration | Today `joinStudy` calls `issueAttestation(..., 'PREREG')` per participant. In onchain mode that would put participant-level commitments on chain, which the roadmap forbids. |
| D7 | Verifier licence | MIT, in `verifier/`, with no imports from `src/` | Institutions can adopt and audit it independently; the second implementation is the real test of the spec. |
| D8 | Open and paid split | Spec and verifier MIT, participant path AGPL, research hosting proprietary | See [Open and paid layers](#open-and-paid-layers). |
| D9 | Registries | Optional OSF and Zenodo connectors on the researcher's own account | Researchers already preregister on OSF and cite DOIs. Both are familiar to reviewers, and together with Base receipts they make the evidence easier to accept. |
| D10 | AI agents as sponsors, paid participation | Prepared, not built: four cheap seams in A1 and A3 (see [Agent sponsors and paid participation](#agent-sponsors-and-paid-participation)) | Agents running many studies, and participants paid for verified work, are likely to come. Adding the seams later would mean migrating locked records. |

## Actors and permissions

| Role | Who | Can |
| --- | --- | --- |
| `OWNER` | Investigator | Edit draft, request lock, record deviations, close enrolment and collection, draft report, grant and revoke every other role |
| `SPONSOR` | Institution's audited account | Approve lock publication, approve report publication. Read everything an owner reads |
| `COORDINATOR` | Study coordinator | Preview the participant flow, open enrolment after the lock is final, record deviations, see progress. No exports |
| `ANALYST` | Statistician | Read pseudonymous evidence and restricted exports (today's role) |
| `REVIEWER` | Independent reviewer | Download the reviewer export after collection closes. Nothing before |
| Operator | Datalyst admin (`STUDY_OPERATOR_USER_IDS`) | Approve mainnet publication, pause publication, resolve `NEEDS_ATTENTION` |
| Participant | Any Datalyst account | Join with an invitation, consent, check in, withdraw |

Rules carried over from the pilot: the actor always comes from the session, never from the request;
membership and participation are separate authorizations; every export is `no-store` and writes an
audit event. A user holds one role per study. Revoking a role takes effect on the next request.

## Lifecycle

```
DRAFT ──lock request──▶ AWAITING_APPROVAL ──sponsor (+operator on mainnet)──▶ PUBLISHING
PUBLISHING ──lock receipt final──▶ LOCKED ──coordinator opens──▶ RECRUITING
RECRUITING ──close enrolment──▶ COLLECTING ──cutoff reached, close collection──▶ ANALYSIS
ANALYSIS ──sponsor approves report, receipt final──▶ REPORTED
any state after DRAFT ──owner stops──▶ STOPPED      (participants can still withdraw)
```

**Stopping a study.** Stopping before any lock receipt exists (`DRAFT`, `AWAITING_APPROVAL`) needs
nothing published. From `PUBLISHING` onward, the stop transaction does three things: it sets
`STOPPED`, records the reason code, and creates a stop-record intent (a report record with
`outcome: 'stopped'`, the reason and flow counts, no estimates). The intent's parent is the lock (or
the latest amendment). If the lock is still in flight, the stop intent waits for the lock to become
`FINAL` and then publishes. The lock never moves the study out of `STOPPED`. The stop record needs no
sponsor approval, since it reveals only counts above `minCellSize` and the reason. The retention
clock starts when the stop record is final, or at the stop itself if no lock was ever published.

`pausedAt` and `pauseReason` sit beside the status rather than in it. A pause stops new enrolment and
new publication claims; check-ins, withdrawal and reads continue. The publication engine sets it when
a final receipt later fails validation, and the operator clears it.

Existing v1 studies keep `DRAFT → RECRUITING → CLOSED` and never touch the chain. A study's
`protocolVersion` decides which path it is on, and no code path converts one to the other.

Protocol changes follow the roadmap: anything that affects participants or the analysis means stopping
and creating a new study whose lock record names its predecessor. Only documentation corrections on an
allowlist of fields (contact text, typo fixes in documentation fields) can be amendments.

## Protocol v2 (`datalyst.study.v2`)

A strict Zod schema next to v1 in `src/studies/protocol.ts`. The form and the JSON import both build
this object, so equal inputs give equal canonical bytes. New fields over v1:

- `team`: sponsor name, investigator and coordinator contact, participant contact for questions,
  incident contact.
- `ethics`: determination text, approving body, reference, registry entry (optional, with URL).
- `eligibility`: inclusion and exclusion criteria as text, plus up to 10 yes/no self-attestation
  questions with the answer that qualifies. Adults only (`minAge` 18 or higher).
- `consent`: `version` and one text per locale (`en` required, `pt-BR` optional). The built-in
  participation disclosure is appended per locale, as today.
- `design`: `within-person-blocks` (block size, as today) or `parallel-two-arm` (permuted blocks of
  4 across participants).
- `outcome`: one primary numeric outcome, as v1, plus a check-in window (`windowDays`, default 1).
- `analysis`: `primary` method id (`mean-difference-B-minus-A/DL-v1` for within-person,
  `difference-in-means/Welch-v1` for parallel), `exploratory` list (free text, labelled exploratory in
  every output), `targetSampleSize` and `sampleSizeRationale` (text from the statistician),
  `cutoffGraceDays` (0 to 14), `minCellSize` (default 5).
- `compensation`: `{type: 'none'}` is the only value DR1 accepts. The field exists now so a later
  payment feature binds to a schedule that was locked and consented to (see below).
- `retention`: `withdrawalData: 'exclude-all'` (the only value for DR1; matches today's behaviour)
  and the data retention period in months.

Validation that cannot lock: missing ethics determination, `targetSampleSize` above the 200-person
pilot cap, `minCellSize` below 3, a start date in the past, an eligibility question without a
qualifying answer.

## Records and commitments

Three record kinds, each a JSON object with a `format` and a fresh 32-byte random `nonce`:

| Kind | `format` | Key contents | EAS `refUID` |
| --- | --- | --- | --- |
| Lock | `datalyst.study-lock.v1` | full v2 protocol, protocol hash, consent version and per-locale SHA-256, participation disclosure hash, design, allocation `seedCommitment`, signer policy (chain id, EAS address, the three schema UIDs, operator address), predecessor `{lockUid, commitment}` or null | predecessor lock UID or zero |
| Amendment | `datalyst.study-amendment.v1` | lock UID, previous amendment UID, list of `{path, before, after, rationale}` limited to the allowlist, effective time | previous amendment UID, else lock UID |
| Report | `datalyst.study-report.v1` | lock UID, amendment UIDs in effect, `supersedes` report UID or null, analysis version and code hash, freeze `{cutoffDay, rowCount, rowsHash}`, audit log head `{seq, hash}`, flow counts, missingness, deviations by code, primary estimate with 95% interval, exploratory results, suppressed cells, limitations | latest amendment UID, else lock UID |

**Encoding.** `commitment = SHA-256(utf8("datalyst/study/<kind>/v1") ‖ 0x00 ‖ utf8(JCS(record)))`.
JCS is RFC 8785. The existing `canonicalJson` matches it for the values we allow (booleans, null,
finite numbers, arrays, plain objects, and well-formed strings); a test pins that with RFC 8785
vectors. It does not reject lone UTF-16 surrogates, which JCS requires. So v2 parsing normalizes
every string to NFC and rejects strings that fail `String.prototype.isWellFormed()`, and the record
builder repeats that check before hashing. The form and import paths then produce the same bytes, and
an independent JCS library agrees with them. Dates are ISO strings, never `Date` objects.

The v2 lock-time parser rejects a past `startDate`; the record parser omits only that clock-dependent
check so an old lock can be read or reissued. Lock requests must use the lock-time parser. Consent
hashes are SHA-256 of the UTF-8 NFC locale text, while the built-in disclosure has its own UTF-8
SHA-256. Protocol hashes are SHA-256 of its canonical JSON. Hex digests are lowercase without `0x`;
EAS UIDs and addresses use `0x` prefixes. Documentation amendments currently allow only the team
contact paths `team.investigator`, `team.coordinator`, `team.participantContact` and
`team.incidentContact`. A rotation amendment has a `signerRotation` object instead of `changes`.
Both carry `lockUid`, `previousAmendmentUid` (null when absent) and `effectiveAt`.

**Onchain.** Three new non-revocable schemas with no resolver: `bytes32 studyLockCommitment`,
`bytes32 studyAmendmentCommitment`, `bytes32 studyReportCommitment`. Recipient zero, no expiry, no
value. The schema UID plus the domain tag in the hash keep study records from being confused with
experiment records or with each other.

**What is public.** The commitment, signer, schema, `refUID` links, transaction and block times. Not
the protocol, title, consent text, account ids, wallets or anything per participant. The report record
may be published in full on the public report page; the lock record is disclosed to reviewers and
optionally published by the sponsor.

**Allocation.** At lock the server draws a 32-byte seed and stores it restricted. The lock record
carries `seedCommitment = SHA-256(utf8("datalyst/study/seed/v1") ‖ 0x00 ‖ seed)`. Enrolment index
`i` counts from 0 in enrolment order. `K(label) = HMAC-SHA256(key = seed, message = utf8(label))`,
compared as 32-byte big-endian unsigned integers. Labels use decimal integers with no padding. v2
does not use the existing `generateBlockedSchedule` PRNG; v1 studies keep it.

- **Within-person** (`blockSize` even, 2 to 8). Study day `d` runs from 0 to `durationDays − 1`;
  block `b = floor(d / blockSize)`, position `k = d mod blockSize`. Within each block, sort the
  positions `0 … blockSize − 1` by `K("within/v1/" + i + "/" + b + "/" + k)`, ascending, with ties
  broken by lower `k`. The first `blockSize / 2` positions in that order get `A` and the rest `B`.
  A final short block of length `L` uses the same rule with `L` in place of `blockSize`, so `A`
  gets `floor(L / 2)` positions.
- **Parallel two-arm.** Block `b = floor(i / 4)`, position `k = i mod 4`. Sort the positions
  `0 … 3` by `K("parallel/v1/" + b + "/" + k)` (same ordering and tie rule). The two first in that
  order are `A`; participant `i` gets the condition of position `k` for the whole study.

After collection closes, the reviewer export reveals the seed and each pseudonym's enrolment index.
The verifier checks the seed against `seedCommitment` and recomputes every assignment.
`verifier/vectors/allocation.json` pins this with worked examples.

## Publication engine

One table, `StudyReceipt`, holds every intended publication. The unique key
`(studyId, kind, sequence, generation)` makes a duplicate logical receipt impossible within a
generation, and a partial unique index on `(chainId, signer, evmNonce)` over rows not
`INVALIDATED_BY_REORG` stops two live intents sharing a nonce. The only row that may share a nonce
is an invalidated one, with the reissued ancestor that rebroadcasts its transaction (see the
recovery steps below).

States: `INTENT → SIGNED → BROADCAST → INCLUDED → FINAL`, plus `NEEDS_ATTENTION`.

1. **Intent.** Created in the same transaction as the lifecycle change that needs it (sponsor
   approval of a lock, for example). Stores the record, commitment, `refUID`, chain id and signer.
2. **Sign before sending.** Under a per-signer advisory lock, reserve the next nonce
   (`max(pending nonce on chain, highest stored nonce + 1)`), build the `attest` call, sign the raw
   transaction and store it with its hash. Only then broadcast. A crash at any point leaves a stored
   raw transaction, and a retry rebroadcasts the same bytes: the same hash, never a second receipt.
   This closes the "sent but hash not saved" gap the experiment flow leaves to an operator.
3. **Fee bump.** If not included after 10 minutes, sign a replacement with the same nonce and higher
   fees and append its hash. Whichever one mines is the receipt; the nonce guarantees only one can.
4. **Included.** The `Attested` event carries only recipient, attester, UID and schema, so it cannot
   prove the content. Take the UID from the event (EAS contract, expected schema and attester), then
   call `getAttestation(uid)` at the inclusion block. Check that `data` equals `abi.encode(commitment)`,
   that `refUID` equals the intended parent UID, and that schema, attester, recipient zero,
   `revocable = false`, `expirationTime = 0` and `revocationTime = 0` all hold on the expected chain
   id. Any mismatch is `NEEDS_ATTENTION`, never a retry. The verifier makes the same
   `getAttestation` checks.
5. **Final.** Final when `blockNumber ≤ finalized head` and the canonical block hash at that height
   still matches. If the hash changed and the transaction is gone, return to `BROADCAST` and
   rebroadcast the same raw transaction. The UID may change because it includes the block time; the
   row keeps the history.
6. **Nonce taken by something else.** `NEEDS_ATTENTION`, pause the study, alert the operator. A
   human reconciles.

`advanceReceipt(id)` is idempotent and runs under `SELECT … FOR UPDATE SKIP LOCKED`. It is called by
the action that created the intent, by the status endpoint the researcher screen polls, and by a
Cloudflare cron every 5 minutes as a backstop. It never waits on a confirmation inside a request.

When a lock becomes final the study moves to `LOCKED`, and a final report moves it to `REPORTED`, but only if the study is still in the state that created the intent (`PUBLISHING`, or `ANALYSIS` for a report). A transaction already sent cannot be cancelled, so if the owner stopped the study meanwhile, the receipt is recorded as `FINAL` and the status stays `STOPPED`. Every lifecycle transition is a compare-and-set on the current status under the study row lock. A descendant intent (an amendment or a report)
is created only once its parent receipt is `FINAL`, and its record names the parent's UID at that
moment.

If a final receipt later fails the hash check (an L1-level reorg past Base finality), recovery covers
the whole subtree:

1. Pause the study, tell the coordinator and the operator, and mark that receipt and every descendant
   `INVALIDATED_BY_REORG`. No row ever moves back from `FINAL` to an earlier state. Invalidated rows
   keep their UID, block number and block hash and are never reused: they are the inclusion history,
   and the chain of rows linked by `reissueOf` is the full history. Descendants are found by
   `(studyId, refUid)`.
2. Reissue the ancestor as a new row with `generation + 1` and `reissueOf` set. It keeps the same
   record, commitment and nonce, and first rebroadcasts the identical stored raw transaction. If the
   new chain's base fee is above that transaction's fee cap, it signs a same-nonce fee replacement,
   as the normal fee bump does: only the fee fields may change, and the engine checks that the
   chain ID, recipient, value and calldata (so the commitment) equal the stored transaction before
   signing. It never signs anything else at that nonce. It may get a new UID.
3. Once the ancestor is `FINAL` again, reissue each invalidated descendant in chain order. Each one
   is a new row with `generation + 1`, `reissueOf` set, a fresh nonce and a record rebuilt against
   the new parent UID, so it gets a new commitment. The current receipt for a study, kind and
   sequence is the one with the highest generation, which is why the receipt uniques include
   `generation`.
4. Unpause only after every reissued descendant is `FINAL`.

The study cannot resume halfway through. The reviewer export lists the invalidated UIDs with their
replacements, and the verifier rejects lineage through an invalidated UID.

A v2 study records `chainId` and signer at lock. There is no offchain fallback for v2: a study that
cannot publish stays in `PUBLISHING` or `NEEDS_ATTENTION` and says so.

**Signer handling.** The signer module only encodes `attest` calls for the three study schema UIDs.
The lock pins the initial signer. The only way to change it is a **rotation amendment**: an amendment
record whose only change is `signerRotation: {from, to}`, attested by the key named in `from`. The
verifier tracks the *effective signer* while it walks the chain from lock to report. Every record
must be attested by the effective signer at its position, and only a rotation amendment by that signer
changes it. Rotation is the one exception to the documentation-only amendment allowlist.

A key that is lost or compromised cannot sign a rotation, so the study cannot continue its chain.
Publication pauses (`STUDY_PUBLICATION_PAUSED=1`), a notice goes on a fixed public page, and a
successor study names the predecessor. Reviewers are told to check that page, because records a
compromised key published remain on the chain. A managed signer makes losing the key unlikely.

## Enrolment, consent and withdrawal

`joinStudy` for v2 runs in one transaction under the study row lock (the existing `locked` helper) and
refuses unless all of these hold:

- status `RECRUITING`, no pause, a `FINAL` lock receipt and recorded sponsor approval;
- the submitted lock commitment, consent version and locale hash equal the study's;
- every eligibility answer qualifies, and the participant confirms the minimum age;
- enrolled count is below `targetSampleSize` (and the 200 cap);
- the participant's local calendar day (their timezone, as v1 does today) is on or before the
  locked `startDate`, so no schedule starts in the past.

The same date rule guards opening recruitment. If approval or finality arrives after `startDate`, the
study cannot recruit. Because the dates are locked, the only path is to stop it and create a
successor study with new dates.

It stores the consent with the lock commitment, consent version, locale, consent hash and the
eligibility answers, derives the assignment from the committed seed and the next enrolment index, and
writes an `ENROLLED` audit event. D6 applies: the personal experiment it creates keeps its frozen
snapshot but issues no onchain attestation.

Withdrawal stays as it is (immediate, permanent, excludes all observations from fresh exports) and adds
an optional coded reason (`burden`, `side-effect`, `no-longer-interested`, `technical`, `other`, or
none), which feeds the pilot's withdrawal metric.

## Audit log

`StudyAuditEvent` is append-only: `seq` per study, `type`, actor role, `actorKind` (`human` or
`agent`, with the API key id for agents),
`actorDigest = HMAC-SHA256(studyAuditKey, userId)`, a payload with no names, emails, notes or values,
`prevHash` and `hash = SHA-256(prevHash ‖ utf8(JCS(event without hash and without actorRef)))`, where
`prevHash` is the previous event's hash as **32 raw bytes** (the genesis event, `seq = 1`, uses 32 zero
bytes) and hashes are stored and exported as lowercase hex. `verifier/vectors/audit.json` pins the
genesis case. The raw
`actorRef` (user id) sits in a separate restricted column outside the hash, so the retention purge can
delete it without breaking the chain. `studyAuditKey` is a random per-study key, deleted at purge. Events: lock requested and approved, publication
state changes, enrolment opened and closed, enrolled, withdrawn, deviation recorded, exports, role
grants and revokes, pause and resume, report approved. Deviations are audit events with a code
(`missed-window`, `wrong-condition`, `protocol-violation`, `other`) and restricted text.

The report record commits to the log head `{seq, hash}` at report time. Later events, exports among them, keep appending, so an export carries a longer log. The verifier checks it in three steps: (1) recompute the chain from event 1; (2) require that event `seq` exists and its hash equals the committed head, which proves the prefix is unchanged; (3) check that every later event links to the one before and say how many events follow the commitment. A bundle whose log is shorter than the committed `seq`, or whose prefix hash differs, fails. The receipt cannot prove nobody was enrolled earlier, but it does prove the log up to the report has not been rewritten since.

## Close, report and reviewer export

1. **Close enrolment** (owner or coordinator): `COLLECTING`. Existing participants carry on.
2. **Close collection** at `endDate + cutoffGraceDays` (owner action, prompted once the day is
   reached): `ANALYSIS`. The server freezes the analysis rows (the existing narrow evidence query,
   in-window, deduplicated) into `StudyFreeze`. Freeze rows live in their own table so a withdrawal
   or retention deletion can remove them without touching receipts. The freeze commits per
   participant. Each participant gets a random 32-byte `rowNonce`, and
   `participantDigest = SHA-256(utf8("datalyst/study/rows/v1") ‖ 0x00 ‖ rowNonce ‖ utf8(JCS({pseudonym, rows})))`.
   `rowsHash = SHA-256(JCS(sorted list of participantDigest hex strings))`. If a person withdraws
   later, their rows and nonce are deleted and their digest stays, so the commitment can still be
   checked without their data.
3. **Analyse** on the freeze only: the primary method from the lock, exploratory analyses labelled as
   such, flow counts (enrolled, withdrawn, completed, analysed), missingness by condition, deviations
   by code, limitations text. The primary estimators are specified exactly in
   [Estimators](#estimators), and the verifier reproduces them.
4. **Disclosure control.** Any count or estimate over fewer than `minCellSize` people is suppressed
   and listed as suppressed. If the primary analysis falls below it, the study still ends with a
   published record: a redacted report with `primary: 'suppressed'`, the flow counts that pass the
   rule and the reason. It goes through the same approval and receipt steps and the study reaches
   `REPORTED`, so the retention clock starts and nothing stays in `ANALYSIS` for ever. The owner
   confirms the privacy review in the UI (recorded as an audit event).
5. **Publish.** Sponsor approval creates the report receipt intent. Once final the study is
   `REPORTED` and the public report page `/studies/report/<uid>` shows the aggregate report, the
   receipt and how to verify it, and offers the report record for download.
6. **Withdrawal after the freeze.** `exclude-all` applies to every export generated after the
   withdrawal. Before the report is published, the freeze is discarded and rebuilt automatically, so
   the report never commits to the withdrawn person's rows. After the report is published, fresh
   reviewer exports omit that person's rows and nonce, keep their digest and list them as
   withdrawn after the report. The study enters `supersedingReportDue`. While that flag is set, the
   public report page says a correction is pending, and the owner is required (not invited) to
   publish a superseding report (`supersedes` set) built on a rebuilt freeze. The old report stays on
   chain. Copies exported before the withdrawal cannot be recalled, as the consent says.
7. **Retention purge.** The retention clock starts when the final report or stop record is final
   and runs for the locked `retention.months`. It is suspended while `supersedingReportDue` is set
   or any receipt for the study is not `FINAL`. The purge runs only after the correction is final,
   so it can never delete data a required report still needs. Owner and sponsor are told 30 days before it ends. `purgeExpiredStudies()` then
   runs from the daily cron. In one transaction it deletes:
   - freeze rows and row nonces;
   - the allocation seed;
   - participant rows with their assignments, pseudonym-to-account links, consent copies and
     eligibility answers;
   - audit `actorRef` values and the `studyAuditKey`;
   - restricted deviation text;
   - stored registry tokens.

   It keeps everything public or verifiable: the receipts, the lock, amendment and report records,
   participant digests, audit events without actor references (the chain still verifies), aggregate
   report numbers and the public report page. It also sets `purgedAt` and writes a `PURGED` audit
   event. After the purge, reviewer exports are no longer offered.

   Participants' personal trackers and entries are theirs and are never touched. The purge is
   idempotent, and its tests check every listed table.

**Reviewer export** (`datalyst.study-evidence.v2`, one JSON file): lock record, amendments, every report
record in the `supersedes` chain (current and superseded, each with its nonce), receipt metadata (chain id, EAS address, schema UIDs, UID, transaction hash, block number and
hash), freeze rows (`participant, day, condition, value`), the allocation seed and enrolment indices,
codebook, pseudonymized audit log with its hash chain, and the verifier instructions. Only `REVIEWER`,
`ANALYST`, `OWNER` and `SPONSOR` can download it, and only after collection closes. Each download is an
audit event.

## Estimators

Part of the open spec. Both implementations follow it literally, so they agree to floating-point
noise.

**Common rules.** IEEE-754 double precision. Sums run left to right over participants sorted by
pseudonym (ascending code-unit order), and over each participant's rows sorted by `day` ascending.
`mean(x) = Σx / n`. `var(x) = Σ(x − mean(x))² / (n − 1)`, computing the mean first. `z = 1.96`
exactly. The verifier accepts a value `y` against a reported `r` when
`|y − r| ≤ 1e-9 · max(1, |r|)`. For Student t quantiles it uses `1e-7`.

**Within-person, `mean-difference-B-minus-A/DL-v1`** (today's code, written down):

1. For each participant, take their values per condition, `a` and `b`. Exclude the participant if
   either has fewer than 2 values, or if `v = var(a)/|a| + var(b)/|b|` is not finite and positive.
   Otherwise their effect is `e = mean(b) − mean(a)`, with variance `v`.
2. If fewer than 2 participants remain, report no pooled estimate.
3. `w_i = 1/v_i`, `W = Σw`, `fixed = Σ(w_i·e_i)/W`, `Q = Σ w_i(e_i − fixed)²`, `df = k − 1`,
   `C = W − Σw_i²/W`, `τ² = max(0, (Q − df)/C)`.
4. `w*_i = 1/(v_i + τ²)`, `estimate = Σ(w*_i·e_i)/Σw*`, `SE = sqrt(1/Σw*)`,
   `CI = estimate ± z·SE`, `I² = Q > 0 ? max(0, (Q − df)/Q)·100 : 0`.

**Parallel two-arm, `difference-in-means/Welch-v1`:**

1. Each participant's outcome is the mean of their in-window values. A participant with no values is
   counted as missing and excluded.
2. `mA`, `mB`: the participant outcomes per arm, each sorted by pseudonym. Each arm needs at least 2
   participants and `var > 0`; otherwise report no estimate.
3. `estimate = mean(mB) − mean(mA)`. `sA = var(mA)/|mA|`, `sB = var(mB)/|mB|`, `SE = sqrt(sA + sB)`.
   `df = (sA + sB)² / (sA²/(|mA| − 1) + sB²/(|mB| − 1))`.
4. `CI = estimate ± t·SE`, where `t` is the 0.975 quantile of Student t with `df` degrees of freedom.
   The CDF is `1 − ½·I_x(df/2, ½)` with `x = df/(df + t²)`. `I` is the regularized incomplete beta,
   evaluated by the Lentz continued fraction (relative tolerance 1e-15, at most 300 iterations). The
   quantile is found by 200 bisection steps on `[0, 1000]`.

`verifier/vectors/estimators.json` pins both methods. Its cases include exclusions, `τ² = 0`, fewer
than 2 participants, a zero-variance arm and fractional `df`.

## Independent verifier

`verifier/` is its own package (MIT, depends on `viem` only, imports nothing from `src/`), written from
this spec, not from Datalyst's code. `node verifier/cli.mjs evidence.json --rpc <their Base RPC>`
checks:

1. each record's commitment from its bytes and nonce;
2. each UID on chain: schema, attester equal to the effective signer at that point (see signer
   handling), data equal to the commitment, not revoked, chain id;
3. the link chain report → amendments → lock, and the predecessor link if present; then every
   superseded report the current one names, each recomputed from its record and checked on chain to the
   same lock lineage, until `supersedes` is null;
4. `rowsHash` from the participant digests, every disclosed participant's digest from their rows and
   nonce, and the audit log as a committed prefix plus a linked suffix (see Audit log);
5. the allocation: seed against `seedCommitment`, every assignment recomputed;
6. the primary estimate recomputed from the rows with its own implementation, within 1e-9. If
   participants withdrew after the report, it says so, recomputes on the remaining rows and reports
   both numbers rather than failing.

It prints one line per check and exits non-zero on any failure. `verifier/vectors/` holds synthetic
vectors produced by Datalyst's implementation and checked by the verifier, plus negative vectors: one
byte changed, wrong signer, wrong study, broken link, tampered audit event, altered assignment. The
existing `/verify` page gains study bundles later; the CLI is what makes the proof independent.

## Registry connectors: OSF and Zenodo

Optional, Cloud only, and always on the researcher's own account, so the researcher, not Datalyst, is
the registrant and depositor. The researcher pastes a personal access token, which is stored
encrypted and can be removed (OSF needs `osf.full_write`; Zenodo needs `deposit:write` and
`deposit:actions`). OAuth can replace tokens later. Nothing with participant rows ever goes to either
service.

- **OSF, at `LOCKED`.** "Add to OSF" creates a private OSF project holding the receipt metadata and,
  if the sponsor chose to disclose it, the lock record. The researcher submits the OSF registration on
  OSF; the server does not, because registration is the researcher's act and their wording. The
  project URL is stored on the study and as an audit event. It cannot be added to the lock record,
  which is already fixed.
- **Zenodo, at `REPORTED`.** "Deposit on Zenodo" creates a draft deposition with the report record,
  the aggregate report, receipt metadata and verification instructions. The metadata covers creators
  from the team, CC-BY-4.0 by default, and related identifiers for the OSF project and the Base
  receipt. The researcher reviews the draft and publishes it on Zenodo, because a DOI is permanent.
  The DOI then appears on the public report page. A superseding report becomes a new version of the
  same Zenodo record.
- **Rehearsal** uses `sandbox.zenodo.org` and OSF's test server (`test.osf.io`), so synthetic studies
  never reach the real registries.

## Surfaces

All in English and Brazilian Portuguese and checked at 360, 390 and 412 px. The consumer check-in
stays the default experience; study screens live under Lab.

- **Researcher setup** (`/lab/studies/new`): one form in sections (team, ethics, eligibility, design,
  outcome, consent per locale, analysis, retention), a JSON view that round-trips the same bytes,
  "Preview as participant", and review-and-lock.
- **Study page** (`/lab/studies/<id>`): status and publication progress in plain words (waiting for
  approval, publishing, locked, needs attention), the receipt with an explorer link, the role-based
  next action, progress, deviations, close actions, report drafting with the disclosure result,
  reviewer export.
- **Participant**: invitation with eligibility questions and consent in the participant's locale,
  the existing participation page, withdrawal with the optional reason.
- **Public report**: `/studies/report/<uid>`, aggregates only.

## Environments and operations

- `STUDY_CHAIN=base-sepolia | base` (default `base-sepolia`), `STUDY_RPC_URL`,
  `STUDY_SIGNER_PRIVATE_KEY` (Sepolia only) or the managed-signer settings,
  `STUDY_LOCK_SCHEMA_UID`, `STUDY_AMENDMENT_SCHEMA_UID`, `STUDY_REPORT_SCHEMA_UID`,
  `STUDY_OPERATOR_USER_IDS`, `STUDY_PUBLICATION_PAUSED`. Secrets live in the Bitwarden ops vault.
- `scripts/register-study-schemas.mjs`: dry run by default, prints the UIDs; registers only with
  `--register` and an explicit operator go, like the existing script.
- The chain config replaces the hardcoded Base mainnet values for studies only; experiment code keeps
  its own.
- Migrations are reviewed PostgreSQL DDL with RLS on and no browser policies, applied before the code
  that reads them.
- Runbook additions to `ATTESTATION_RUNBOOK.md`: stuck intent, `NEEDS_ATTENTION`, pause and resume,
  signer rotation, compromise notice.

## Performance: indexes and caching

Every package follows these rules. They are part of done, not a later pass.

**Database.**

- Every query a package adds is served by an index that exists in its migration. A list query
  filters and sorts on the same index (for example `StudyParticipant (studyId, enrolmentIndex)`,
  `StudyReceipt (studyId, kind, sequence, generation)`, `StudyAuditEvent (studyId, seq)`).
- No N+1: a page or route loads its rows in one query with `select` or `include`, never a query per
  row. Lists are paginated by keyset (the indexed column), never by `OFFSET`.
- The Postgres test suite runs `EXPLAIN` on each hot path (researcher dashboard, participant
  check-in, publication worker pick-up, public report) on seeded data. A test fails on a sequential
  scan of a study table.
- The publication worker claims work with `FOR UPDATE SKIP LOCKED` on the `(state, chainId, id)` index, so
  concurrent studies never block each other.
- A `FINAL` receipt is never read from the RPC on a request path. Pages and exports use the stored
  receipt. The only chain reads after finality are the scheduled deep-reorg sweep (one batched
  block-hash check per chain, daily and before any report or reviewer export is built), which starts
  the `INVALIDATED_BY_REORG` recovery when a hash no longer matches.

**HTTP and pages.**

- Private study and participant endpoints, and the reviewer export (pseudonymous rows, allocation
  and audit events, rebuilt after withdrawals), send `Cache-Control: private, no-store`. Nothing with
  a participant's data goes through a shared cache.
- Only genuinely public content that cannot change is cached hard: published report records and
  receipts addressed by UID or commitment send `public, max-age=31536000, immutable`.
- The public report page `/studies/report/<uid>` is statically rendered and cached in opennext's R2
  incremental cache, with `s-maxage` and `stale-while-revalidate`. A state change (a superseding
  report, a stop record) revalidates its tag, so readers never wait on a render.
- Verifier vectors and the MIT verifier bundle are static assets with content-hashed names.
- Core Web Vitals on a mid-range phone over 4G, measured with Lighthouse in the package's
  validation: LCP under 2.5 s, INP under 200 ms, CLS under 0.1. The researcher dashboard's first
  data arrives in one round trip.

## Tests mapped to the roadmap's acceptance

| Roadmap acceptance | Test |
| --- | --- |
| Form and import give identical canonical bytes | Property test: random valid protocols through both paths, byte-equal JCS |
| Invalid or incomplete plans cannot lock | Schema tests for every lock-blocking rule |
| Concurrent enrolment cannot bypass publication or consent version | Postgres integration: parallel joins at the cap, joins during `PUBLISHING`, joins racing a pause, stale consent hash |
| Timeout, reorg and retry never duplicate or downgrade | Engine tests against a scripted chain client: crash after sign, crash after broadcast, fee bump, reorg below and above inclusion, nonce taken, wrong event. Then one real Base Sepolia run |
| Reviewer verifies with their own RPC and no credentials | Verifier CLI on the rehearsal export against a public Sepolia RPC |
| Reviewer reproduces the estimate | Verifier recomputation on an authorized synthetic export |
| One byte, wrong signer, wrong study, broken link rejected | Negative vectors |
| Rehearsal end to end | Playwright with separate synthetic owner, sponsor, coordinator, participant and reviewer accounts at 360, 390 and 412 px |

Standard gates for every package: `npx prisma validate`, Vitest, ESLint, `tsc`, `next build`, and the
Postgres study tests (`scripts/test-studies-postgres.mjs`) when the database is touched. No test sends
a transaction to a public chain except the one marked Sepolia rehearsal run.

## Work packages

Each package is one branch, one worktree and one PR against `main`. Only A1 edits
`prisma/schema.prisma`, migrations, `.gitattributes`, the `@cloud/research` seam and the route table
in `src/app/api/studies/[[...path]]/route.ts`. Later packages that need a column ask the orchestrator
for a contract follow-up rather than editing those files. Paths under `src/cloud/` are proprietary
and must never be imported from public code except through `@cloud/research`.

| Pkg | Scope | Owns | Layer |
| --- | --- | --- | --- |
| A1 Contract | Schema and migration (status values, roles, `actorKind`, `compensation`, the stop record format, `StudyReceipt`, `StudyAuditEvent`, `StudyFreeze`, consent and participant columns), protocol v2 with NFC and well-formed checks, record builders and commitments with RFC 8785 and synthetic vectors, chain config, permission matrix, the `@cloud/research` seam with its public stub, `export-ignore`, the route table with typed stubs that return 501, `canHostStudy`, and a check that the `git archive` snapshot builds | `prisma/`, `.gitattributes`, `tsconfig.json` paths, `src/studies/protocol.ts`, `src/studies/records.ts`, `src/studies/permissions.ts`, `src/lib/crypto/study-chain.ts`, `src/cloud/research/index.ts`, `src/cloud-stubs/research.ts`, route file | both |
| A2 Publication | Receipt engine, signer module, schema registration script, cron backstop (also calls A4's `purgeExpiredStudies` daily), runbook | `src/cloud/research/receipts.ts`, `src/cloud/research/signer.ts`, `scripts/register-study-schemas.mjs`, `cloudflare-worker.ts`, `wrangler.jsonc` | Cloud |
| A3 Lifecycle | Public: enrolment gate (with `maxConcurrentStudies`), eligibility, allocation, invitation rate limits, D6, withdrawal reasons, audit log writer. Cloud: state machine, approvals, roles, deviations | `src/studies/service.ts`, `src/studies/allocation.ts`, `src/studies/audit.ts`, `src/cloud/research/lifecycle.ts` | both |
| A4 Report | Stop records, overdue-lock flag, freeze with participant digests, both estimators exactly as specified, disclosure control, report record, reviewer export, post-freeze withdrawal handling, retention purge | `src/cloud/research/freeze.ts`, `report.ts`, `disclosure.ts`, `reviewer-export.ts`, `src/studies/analysis.ts` | Cloud, analysis public |
| A5 Verifier | Standalone verifier, vectors (records, allocation, freeze, audit), negative vectors, README | `verifier/` | MIT |
| A6 Researcher UI | Setup form, JSON round trip, preview, study page states, approvals, deviations, close actions | `src/app/(app)/lab/studies/`, `src/cloud/research/ui/setup/`, `src/i18n/messages/studies-setup.ts` | Cloud |
| A7 Participant and report UI | Join with eligibility and consent, withdrawal reason, report drafting, public report page, reviewer export button | `src/app/join/`, `src/app/studies/report/`, `src/components/studies/participant/`, `src/cloud/research/ui/report/`, `src/i18n/messages/studies-participant.ts` | both |
| A8 Rehearsal | Playwright end to end, Base Sepolia run, verifier on the result, readiness checklist filled with evidence | `e2e/studies-dr1.spec.ts`, `docs/studies-rehearsal.md` | both |
| A9 Registries | OSF and Zenodo connectors, encrypted token storage, sandbox runs | `src/cloud/research/registries/` | Cloud |

**Schedule (at most two agents at once).** Each wave starts when the previous wave's PRs merge. The
orchestrator launches every thread and rotates providers.

| Wave | Agents | Notes |
| --- | --- | --- |
| 1 | A1 | Alone, because everything builds on it |
| 2 | A2, A3 | Disjoint files |
| 3 | A4, A6 | A6 builds on A3's merged API |
| 4 | A5, A7 | A7 builds on A4's merged API |
| 5 | A8, A9 | A8 needs everything merged; A9 only needs A4 |

Merge order within a wave follows the table order. A6 and A7 both register a messages file in
`src/i18n/messages/index.ts`; A6 merges first. A2 owns the cron wiring; nobody else touches
`cloudflare-worker.ts` or `wrangler.jsonc`.

## Agent sponsors and paid participation

Not built in DR1. This section records the direction so DR1 does not close it off.

**An AI agent as operator.** The protocol is portable JSON with a published schema, and Datalyst
already has scoped API keys and MCP, so an agent can draft studies, run many of them, watch progress
and analyse the frozen data. It cannot be the accountable party. Human-subjects research needs a
legal person as sponsor, a responsible investigator and an ethics determination. So the model is
*agent-operated, human-accountable*: an organization account holds the sponsor role, and its agent
acts through a scoped key with a budget. Every action it takes is an audit event with
`actorKind: agent`.

**Many studies from one agent.** Fits the existing *master protocol* idea (platform and umbrella
trials). Ethics and the sponsor approve an envelope once: population, allowed interventions and
ranges, outcomes, safety rules, compensation. The agent then locks sub-studies inside that envelope
without a human per study. Each sub-study is still locked, receipted and reported on its own. An
agent that can run a thousand trials can also p-hack a thousand ways, so three rules apply to every
study, human or agent, and DR1 builds them:

1. **No file drawer.** Every locked study ends in a published report or a published stop record
   (a report record with `outcome: 'stopped'` and a coded reason). An open lock older than its end
   date plus grace shows as overdue on the sponsor's public page.
2. **One study at a time per person by default.** Enrolment refuses a participant already active in
   another v2 study (`maxConcurrentStudies`, default 1). Overlapping studies confound each other
   and wear people out.
3. **Invitation rate limits** per sponsor, so an agent cannot spam the user base. DR1 counts two
   windows durably in `ApiKeyUsage`: per study (120 lookups/hour) and per user (30/hour). The
   buckets are shared by every isolate and survive a restart, and the limiter fails closed if the
   counter cannot be written.

**Paying participants.** Possible, with lines that keep the data honest:

- **Pay for verified work, never for a result.** Milestones are completed check-ins in their window,
  finished in-app tasks and completed study days. Paying for a target outcome (losing the weight,
  hitting the score) rewards faking it. Payment tied to an outcome is a study design of its own,
  contingency management, and it has to be the declared intervention.
- **Prorated and declared.** The schedule is in the locked protocol and the consent. People are paid
  for what they did even if they withdraw. The amounts are not so large that they pressure anyone.
- **Verification rises with money.** Self-reported check-ins are easy to fake once they pay.
  Outcomes measured inside a first-party app (Advanced Dual N-Back scores, for example) or imported
  from a device are much harder to fake, which makes app-measured tasks the natural first paid
  studies. A paid account needs a one-person check, which the payout provider's identity
  verification gives.
- **An identity firewall.** The payout provider holds the person's identity and bank or wallet
  details. Datalyst stores only a payout account reference, and researchers see only the pseudonym.
  Payment data never enters evidence or exports.
- **Rails.** Fiat payouts (Stripe Connect, Pix in Brazil) keep participants wallet-free, as DR1
  promises. USDC on Base is an option for sponsors, and agents in particular, to fund an escrow. It
  is not a requirement for participants.
- **Money flow.** The sponsor funds an escrow per study. Verified milestones release payouts to
  participants. Datalyst takes a platform fee on top of payouts, the model Prolific uses, plus
  hosting.
- **Law first.** In Brazil, as we understand CNS Resolution 466/2012 and Law 14.874/2024, research
  participants may only be reimbursed for expenses (*ressarcimento*). Payment beyond that is limited
  to phase I and bioequivalence trials. The US and other jurisdictions allow ethics-approved
  compensation. Payouts therefore launch per jurisdiction, after legal review. Datalyst would also be
  moving money between parties, which needs a licensed payment provider, and payouts are taxable
  income for participants.
- **Launch order (Gus, 2026-11-30).** Paid participation starts with studies sponsored from the US.
  A US study may enrol participants from other countries. The rule follows the study's origin: a
  study sponsored from Brazil offers reimbursement only, whoever takes part. Before a US study pays
  people who live in Brazil or the EU, the legal review checks whether local rules apply to them
  (Brazilian ethics review for research carried out in Brazil, GDPR for health data from the EU).

**Seams DR1 builds now:** `actorKind` in audit events, `compensation` in protocol v2 (only `none`
allowed), the stop record, and `maxConcurrentStudies` with invitation rate limits.

## Out of scope for DR1

Power calculator, public recruitment directory, API or MCP enrolment, more than two arms, blinding,
sponsor co-signature, participant payments and agent master protocols (prepared above, not built),
participant wallets, tokens, chains other than Base, and any clinical or regulatory compliance claim.
