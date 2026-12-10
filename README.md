# Every way a 0x Swap API integration fails

A partner integrates 0x Swap API. It works in staging. Then in production, one of six things goes wrong and the wallet shows the user "Transaction failed" with no reason.

This repo asks the API the same questions a partner asks at 2am, records the **exact** error the API returns and the **exact** revert the chain produces, and writes down what the integrator should have done differently. Nothing here is a product. It is a failure catalogue built from the outside, by probing the real endpoint and simulating against real chain state.

Scope: `GET /swap/permit2/quote` on Base. Every claim below is produced by code in this repo, and the raw JSON is in `results/`.

## What it answers

For each way an integration breaks: does the API catch it, or does the chain? Those are different support tickets.

- **The API catches it** → the integrator gets a named error before spending gas, and the fix is in their request.
- **Only the chain catches it** → the user pays gas to learn nothing. Those are the failures worth designing around, and the ones this catalogue measures.

<!-- BEGIN:RESULTS -->
| Failure mode | API says | Chain says | What to do |
|---|---|---|---|
| Missing API key | 401 | n/a (not simulated) | Send the 0x-api-key header; keys are created in the 0x dashboard. |
| Missing API version | 400 | n/a (not simulated) | Send 0x-version: v2 with every request. |
| Both amounts | 400 + INPUT_INVALID | n/a (not simulated) | Send exactly one amount and valid, supported token and chain parameters. |
| No amount | 400 + INPUT_INVALID | n/a (not simulated) | Send exactly one amount and valid, supported token and chain parameters. |
| Unsupported chain | 400 + INPUT_INVALID | n/a (not simulated) | Send exactly one amount and valid, supported token and chain parameters. |
| Unknown token | 200 | n/a (not simulated) | No route exists for this pair on this chain: treat liquidityAvailable=false as 'cannot trade', not as a successful quote. |
| Same token | 400 + INPUT_INVALID | n/a (not simulated) | Send exactly one amount and valid, supported token and chain parameters. |
| Dust amount | 200 + issues (gap 9999 ppm) | n/a (not simulated) | Approve the reported spender for at least the quoted sell amount before submitting. |
| Taker has no balance | 200 + issues (gap 9999 ppm) | InvalidSignatureLength | Approve the reported spender for at least the quoted sell amount before submitting; Fund the taker with enough sell tokens and native gas before submitting. |
| Native sell | 200 + issues (gap 0 ppm) | n/a (not simulated) | Fund the taker with enough sell tokens and native gas before submitting. |
<!-- END:RESULTS -->

## What the first run found

Four things worth knowing before writing a line of integration code. All observed on Base, all reproducible with `npm run all`:

1. **An unsupported token is a 200, not a 400.** You get `liquidityAvailable: false` and nothing else — no error name, no `buyAmount`. Code that gates on `res.ok` renders a broken quote. Gate on `liquidityAvailable` first.
2. **Quote calldata is not submittable as returned.** The `transaction.data` is Settler `execute(...)`, and a Permit2 quote expects the taker's permit signature appended to the calldata tail. Simulate it unsigned and it reverts `InvalidSignatureLength()` before any balance or allowance check runs.
3. **`issues` is the only pre-flight signal you get, and it lies by truthiness.** For an unfunded taker the API answers 200 with `issues.allowance.actual = "0"`, the Permit2 spender address, and `issues.balance` for the sell token. All three issue keys are always present, each `null` when healthy — so `if (issues.allowance)` is true on a perfectly good quote. Compare against `null`.
4. **Selling native for WETH never reaches Settler.** That calldata's selector is `0xd0e30db0`, WETH9 `deposit()`. A wrap is not a trade, and a router that assumes every quote is Settler calldata will mis-decode it.

## Method

The full reasoning — which layer catches each failure, what the chain would say if it got that far, and what it costs the integrator, the business and the user — is in [`docs/why-it-fails.md`](docs/why-it-fails.md).

Three things, in this order, because each one can lie:

1. **Ask the API and read what it says.** Not the docs — the response. Record status, error `name`, and `data.details` verbatim. Some error paths return plain text instead of JSON (the version-header rejection does), so parse defensively and keep the raw body.
2. **Read the calldata that comes back.** Decode the entrypoint, the Permit2 permit struct, the allowance target, the native value, and the gap between `buyAmount` and `minBuyAmount`. That gap is the only thing protecting the user from a stale quote.
3. **Simulate it with `eth_call` before anything is signed.** Same `from`, same calldata, same block. A 200 followed by a revert is the interesting case, and it is invisible to anyone who only reads the HTTP response.

Everything is read-only. No private keys, no signing, no spending. The `taker` is an address nobody controls, on purpose: the goal is to observe failures, not to trade.

## Run it

```bash
cp .env.example .env      # paste ZEROX_API_KEY
npm install
npm run all               # probe every failure mode, then regenerate the table
```

Get a key: <https://dashboard.0x.org> → create a free account → API keys → create key → paste into `.env`. Requests go to `https://api.0x.org` with headers `0x-api-key` and `0x-version: v2`; a missing or wrong version header is rejected with a plain-text 400 that reads `Unrecognized version header`.

```bash
npm run probe no-balance-taker   # one case, as JSON
npm run matrix                   # all cases -> results/latest.json
npm run report                   # table into this README + docs/failure-modes.md
npm run typecheck && npm test    # offline: decoder, error table and advice tests
```

## What this does not do

- It does not decode Settler's internal action stream. Settler packs a variable-length sequence of actions into calldata, and a hand-rolled ABI for that would be a guess dressed as a decoder. The entrypoint and the Permit2 struct are decoded because their shape is stable and verifiable; the action stream is reported as a count and a byte length and left alone.
- It does not sign, so it cannot tell you what a *funded* taker's simulation returns. Every revert it reports is one an integrator hits on an unsigned or unfunded path — which is the majority of first-week integration failures.
- It does not claim to be exhaustive. New chains and new error names arrive monthly — see the [0x changelog](https://docs.0x.org/changelog). Cases are data (`src/probe/cases.ts`), so adding one is a few lines.

## Sources

- API reference: [getQuote (Permit2)](https://docs.0x.org/api-reference/evm-ap-is/swap/permit-2-getquote), [API overview](https://docs.0x.org/api-reference/api-overview)
- Error names and response fields: the API reference's own error enums and `SwapPermit2GetquoteResponse200*` types
- Settler entrypoints and custom errors: [`0xProject/0x-settler`](https://github.com/0xProject/0x-settler) — `src/interfaces/ISettlerBase.sol`, `ISettlerTakerSubmitted.sol`, `ISettlerMetaTxn.sol`, `src/core/SettlerErrors.sol`, `src/allowanceholder/IAllowanceHolder.sol`
- Permit2 signature errors: [`Uniswap/permit2`](https://github.com/Uniswap/permit2) — `src/libraries/SignatureVerification.sol`
