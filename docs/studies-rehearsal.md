# DR1 rehearsal

Run synthetic rehearsal:

```bash
npm run test:e2e:mobile -- e2e/studies-dr1.spec.ts
```

Rehearsal covers the participant consent and withdrawal UI, then checks study action path names and payload shapes through synthetic Playwright fixtures: lock, approval, enrolment open and close, collection close, report publication, reviewer export, and offline verifier validation.

Researcher UI control styling and role screens remain covered by the A6 component tests. This rehearsal checks action-path names, payloads, response status, participant hand-off, export bytes, and verifier output together.

The test uses Playwright route fixtures and pins English locale. It does not connect to Base Sepolia and does not send transactions.

Run with local Supabase placeholders because the web server starts Next middleware:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=preview npm run test:e2e:mobile -- e2e/studies-dr1.spec.ts
```

Real pilot gate remains separate. Before enrollment, verify study permissions, withdrawal during export, retention, no PII in logs or chain records, receipt finality, and authenticated synthetic accounts at 360, 390, and 412 pixels.
