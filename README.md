# Every way a 0x Swap API integration fails

A partner integrates 0x Swap API. It works in staging. Then in production, one of six things goes wrong and the wallet shows the user "Transaction failed" with no reason.

This repo asks the API the same questions a partner asks at 2am, records the **exact** error the API returns and the **exact** revert the chain produces, and writes down what the integrator should have done differently. Nothing here is a product. It is a failure catalogue built from the outside, by probing the real endpoint and simulating against real chain state.

Scope: `GET /swap/permit2/quote` on Base and Ethereum. Every claim below is produced by code in this repo, and the raw JSON is in `results/`.

## What it answers

For each way an integration breaks: does the API catch it, or does the chain? Those are different support tickets.

- **The API catches it** → the integrator gets a named error before spending gas, and the fix is in their request.
- **Only the chain catches it** → the user pays gas to learn nothing. Those are the failures worth designing around, and the ones this catalogue measures.

<!-- BEGIN:RESULTS -->
_Run `npm run all` with an API key to generate this table._
<!-- END:RESULTS -->

## Method

Three things, in this order, because each one can lie:

1. **Ask the API and read what it says.** Not the docs — the response. Record status, error `name`, and `data` payload verbatim.
2. **Read the calldata that comes back.** Decode the entrypoint, the Permit2 permit struct, the allowance target, the native value, and the gap between `buyAmount` and `minBuyAmount`. That gap is the only thing protecting the user from a stale quote.
3. **Simulate it with `eth_call` before anything is signed.** Same `from`, same calldata, same block. A quote that returns 200 and a call that reverts is the interesting case, and it is invisible to anyone who only reads the HTTP response.

Everything is read-only. No private keys, no signing, no spending. The `taker` is an address nobody controls, on purpose: the goal is to observe failures, not to trade.

## Run it

```bash
cp .env.example .env      # add ZEROX_API_KEY
npm install
npm run matrix            # probe every failure mode
npm run report            # regenerate the table in this README
```

Get a key: <https://dashboard.0x.org> → create a free account → API keys → create key → paste into `.env`. Requests are sent to `https://api.0x.org` with headers `0x-api-key` and `0x-version: v2`.

```bash
npm run typecheck
npm test                  # offline: decoder and error-mapping unit tests
```

## What this does not do

- It does not decode Settler's internal action stream. Settler packs a variable-length sequence of actions into calldata, and a hand-rolled ABI for that would be a guess dressed as a decoder. The entrypoint and the Permit2 struct are decoded because their shape is stable and verifiable; the action stream is reported as an opaque length and left alone.
- It does not quote with your funds or sign anything.
- It does not claim to be exhaustive. New chains, new bridge providers and new error names arrive monthly — see the [0x changelog](https://docs.0x.org/changelog). Cases are data (`src/probe/cases.ts`), so adding one is a few lines.

## Sources

- API reference: [getQuote (Permit2)](https://docs.0x.org/api-reference/evm-ap-is/swap/permit-2-getquote), [API overview](https://docs.0x.org/api-reference/api-overview)
- Error names and response fields: the API reference's own error enum and `SwapPermit2GetquoteResponse200*` types
- Settler entrypoints: [`0xProject/0x-settler`](https://github.com/0xProject/0x-settler) `src/SettlerBase.sol`, `src/ISettlerActions.sol`
- Permit2: [`Uniswap/permit2`](https://github.com/Uniswap/permit2) `ISignatureTransfer.sol`
