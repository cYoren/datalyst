# Open decisions

Status: current

Things waiting on a human, not on code. Each entry names the owner, what it blocks, the options,
and what would make it decidable. Delete the entry when it is decided — the decision belongs in
the doc it affects, not here.

This file exists because a decision that lives only in a conversation is a decision that gets
lost. If it is not here, it is not open.

## 1. Widget one-tap logging has never run on a device

**Owner:** Gus (needs hardware). **Blocks:** the next store build.

Merged in #63 and compiled by Xcode Cloud, but no device pass exists. What to check: the Log
pill appears only when the next check-in is yes/no, a tap writes the entry (verify on
`/dashboard`), the pill disappears once nothing loggable is left, revoking "Home screen widget"
in Settings makes the next tap fall back to "Couldn't log" and a later sync reissues a key, and
midnight resets the fraction without opening the app. The full checklist is in
[`native-surfaces.md`](native-surfaces.md) → "Next build checklist".

## 2. Where AI requests are processed

**Owner:** Gus. **Blocks:** offering AI features in Datalyst Cloud to users in the EU.

The AI consent text names the provider. The provider in use is hosted in China, and the question
of whether that is acceptable for health-adjacent data from EU users was raised on 2026-11-01 and
never answered. Options: keep it and say so plainly in the consent text and the privacy page;
route EU accounts to a provider with EU processing; or make the provider a per-region setting.
The code already supports any provider through configuration, so this is a policy call and a
cost, not an engineering problem.

## Decided, kept here until the next cleanup

- **The consumer app is free; research hosting is the paid product** (was §1). Decided 2026-12-15
  in `PRODUCT.md` → Money and `docs/OSS-RELEASE.md`: no consumer Plus tier, no tracker or history
  cap, every experiment and AI/health import free on Cloud and self-hosted alike. Research hosting
  for research teams stays proprietary and is priced with the first partners
  (`docs/studies-design.md`). The RevenueCat packages configured on 2026-12-04, the `User.plan`
  gates and the public-only RevenueCat check (`a23daec`) are retired; the entitlement module and
  its single gate were removed.
- **The 14-day promise** (was §1). Decided 2026-11-14 in `ROADMAP.md` W3: onboarding stops
  promising an answer after 14 days, and the dashboard counts readiness per pair of variables
  instead of one global day count.
