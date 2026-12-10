# Why each failure mode fails — the full reasoning

Companion to `results/latest.json` and `docs/failure-modes.md`. That file records what happened. This one explains **why** it happens, which layer catches it, and what it costs the integrator, the business, and the user.

All numbers below are from the live Base run (chain 8453, block 68,724,288, `generatedAt` 2026-12-10T20:35:05Z) plus one fresh quote requested to measure the permit TTL.

---

## The submission path, so the failures have a place to sit

A Permit2 quote produces four things that fail in four different places:

| Thing | Value observed | Fails where |
|---|---|---|
| `transaction.to` | `0x7130a552999c7e2cae6b38f9336e90c457abd47d` (Settler, per-chain) | no code on the wrong chain |
| `transaction.data` | Settler `execute(...)`, 1,416 bytes, selector `0x1fff991f` | revert, needs the permit signature appended |
| `permit2.eip712.message` | `PermitTransferFrom{spender, permitted{token,amount}, nonce, deadline}` | signed by the taker; wrong/expired/late signature reverts |
| `allowanceTarget` | Permit2 `0x000000000022D473030F116dDEE9F6B43aC78BA3` | the ERC20 approval the taker must have set |

Two clocks, not one:
- **`permit2.eip712.message.deadline`** — measured TTL ≈ **288 seconds** (~5 min). Sign after it and Permit2 rejects the permit.
- **`minBuyAmount` vs `buyAmount`** — the price floor. Default `slippagePpm` is 1% (`gapPpm: 10000`), and the gap is what protects the user if the market moves between quote and settlement.

That is the entire failure surface. Everything below is one of those four things breaking.

---

## The five breakages I set out to test, mapped to what the repo actually produces

### 1. No allowance — **covered by the API, hidden on the chain**

**Evidence:** `dust-amount` and `no-balance-taker` both return `200` with
`issues.allowance = { actual: "0", spender: "0x000000000022d473030f116ddee9f6b43ac78ba3" }`.

**What it means:** `actual: "0"` is the taker's **ERC20 allowance to Permit2**, not a Permit2-internal allowance. The integrator's first job in the world is one `approve(Permit2, amount)` per token, ever. The spender in the issue is the message, not boilerplate: the bug is almost always that someone approved the Settler address (`0x7130…47d`) or an old AllowanceHolder instead.

**What the chain would say (not observed, and cannot be here):** with a valid permit and zero ERC20 allowance, Permit2's `transferFrom` fails and reverts `TransferFromFailed()` (`0x7939f424`) — Permit2 swallows the ERC20 revert and re-throws its own. Not in the results, because the call is blocked earlier by the missing signature. Label that as inference, not measurement.

**Why it matters.** The API is doing pre-flight work that saves real money: without `issues`, the user signs, submits, burns gas, and gets a generic failure — the single worst UX in the category. Economically, a failed swap costs the integrator the user's trust and the user ~0.0000021 ETH of gas (observed `totalNetworkFee` 1,879,082,223,612 wei at 7.725 gwei) for nothing. Support-wise, "approve to the wrong contract" is the most common first-week ticket, and an API that names the exact spender converts a ticket into a one-line fix.

### 2. Insufficient balance — **covered by the API, hidden on the chain**

**Evidence:** `no-balance-taker` returns `issues.balance = { token: USDC, actual: "10000", expected: "1000000" }`. The taker holds 10,000 atomic units (0.01 USDC) and needs 1,000,000 (1 USDC). `native-sell` shows the same shape in ETH: `actual 191,898,120,548,698` wei vs `expected 1,000,000,000,000,000` wei.

**Why the API can know this and the chain cannot tell you early:** the API reads balance at quote time via its own RPC, so it can answer before anything is signed. The chain can only tell you after the permit is valid and execution reaches `transferFrom`. So this is the same wall as case 1: the *information* is available, the *revert* is not reachable from an unsigned probe.

**UX consequence:** this is where wallet products show "insufficient funds" next to a disabled button. Providers that skip this check produce a signature request for an impossible trade — the user signs, pays gas, fails, and blames the wallet. Any integration shipping without a balance pre-check is choosing to spend user gas to learn something the API already knew.

### 3. Wrong chain — **covered at the request layer, not at the execution layer**

**Evidence:** `unsupported-chain` → `400 INPUT_INVALID`, `details[0] = { field: "chainId", reason: "Invalid chain ID: 999999. Supported values are 1, 10, 56, 137, 8453, 42161, 43114, 59144, 534352, 5000, 480, 130, 80094, 57073, 9745, 143, 146, 2741, 999, 4217, 4663, 5042, 99901" }`.

**Why this is good API design and a real business signal:** the error returns the whole supported set. An integrator can render a chain picker from a 400 response — no docs scraping, no stale hardcoded list. It also means "supported chains" is a product surface 0x ships deliberately (23 here, including non-EVM IDs), so the list is roadmap intelligence, not just validation.

**What is not covered:** the *execution* half. A quote for Base simulated against an Ethereum RPC would either find no code at `0x7130…47d` on that chain (`targetCode: "no-code"`, tracked per result) or, worse, find *some* code there and revert for a completely unrelated reason — the classic "I deployed to the right address on the wrong chain" bug. That case is a five-line addition and it is missing today.

**Why it matters commercially:** chain confusion is the most expensive class of integration bug because it looks like a contract failure. Users see "transaction reverted" on a network where their funds may not even be. Support cost is high, blame lands on the API, and the integrator's first instinct is to file a bug against 0x rather than against their own config.

### 4. Expired permit — **not covered at all**

**Evidence:** none. There is no case that constructs, signs, or expires a permit. The run captures `permit2.eip712.message.deadline` (e.g. `1796935533` — 288 s out) but never tests what happens past it.

**Why not:** an expired permit cannot exist without a signed permit, and the harness deliberately does not sign. The probe appends nothing, so the call fails at `InvalidSignatureLength()` long before any deadline is checked.

**What the chain would say (cited, not observed):** Permit2 `SignatureExpired(uint256 signatureDeadline)` at `0xcd21db4f` for a signature past its deadline; Settler's own `SignatureExpired(uint256)` for the meta-transaction path; `AllowanceExpired(uint256)` (`0xd81b2f2e`) only if the integrator used the AllowanceTransfer flow, which this endpoint does not.

**Why it matters, and why 288 seconds is the number that matters:** a five-minute permit TTL means the failure is a *latency* bug, not a coding bug. Anything that queues the transaction — a mobile wallet waiting on Face ID, a batched submitter, a retry after a failed RPC, a user who leaves the tab open — lands here. The user experience is "I signed it and it still failed", which is indistinguishable from a scam to a normal person. For the integrator the fix is architectural: sign immediately before sending, never cache quotes, and show a countdown if the flow can pause.

### 5. Stale quote / `expiresAt` — **half covered, and the half that is covered is the one people miss**

**Evidence:** there is no `expiresAt` field on the response. The expiry you actually have is `permit2.eip712.message.deadline` (~288 s), and the economic expiry is `minBuyAmount` — captured per case in `slippage: { quoted, floor, gapPpm }` (10000 ppm = 1% floor).

**What is covered:** the *size* of the protection (`gapPpm`, `quoted`, `floor`) and the quote's freshness anchor (`blockNumber`: 68,724,288). You can see exactly how much room the user has before the price moves against them.

**What is not covered:** an actually stale execution. Re-simulating old calldata later is impossible here for the same reason as above — the signature gate. To reproduce a real stale trade you need a signed permit plus a wait, or a fork with time travel (`anvil` + `evm_setNextBlockTimestamp`), and this machine has no Foundry installed.

**What the chain would say (cited, not observed):** Settler `TooMuchSlippage(address token, uint256 expected, uint256 actual)` at `0x97a6f3b9`, thrown when the floor is missed. This is the correct outcome — it means the protection worked, not that the integration is broken. The dangerous failure is the opposite: an integrator who passes a large `slippagePpm` so the trade "always succeeds", which converts a revert into a silent 5% loss. That is a UX decision, not a bug: the API gives you a floor, and choosing a loose floor is choosing worse prices to avoid an error message.

---

## The failures the matrix does cover, and why each one is worth a row

| Case | Observed | Why it exists |
|---|---|---|
| `auth-missing-key` | `401`, plain text `No API key found in request` | Not JSON. Code that does `res.json()` throws a parse error and the real cause never surfaces in logs. |
| `auth-missing-version` | `400`, plain text `Unrecognized version header. Try adding "0x-version": "v2"` | The header is required but the docs' example cURL is where people copy it from; the error message is the fix. Also explains why "it worked in Postman yesterday". |
| `both-amounts` / `no-amount` | `400 INPUT_INVALID`, `details` names **both** fields | Exactly-one-of constraints are common; the value is that the error enumerates the offending fields, so a UI can highlight them instead of saying "invalid request". |
| `unsupported-chain` | `400 INPUT_INVALID` + the full supported list | See §3. |
| `unknown-token` | `200` + `liquidityAvailable: false`, nothing else | The most dangerous row: HTTP success, no data. `res.ok` is true. A wallet renders an empty quote, or NaN, or a zero price. Treating this as "no route" is a product decision the API leaves to you. |
| `same-token` | `400 INPUT_INVALID`, `sellToken and buyToken must be different` | A UI with two token pickers will eventually allow this. Free validation, one round trip. |
| `dust-amount` | `200`, `allowance.actual: "0"`, `gapPpm: 9999`, floor 670,500,571 vs quoted 677,273,304 | Proves the pipeline returns a real quote for 1 base unit *and* that the 1% floor applies to dust too — 6,772 atomic units of protection, which on a 1 USDC trade is 0.00067 USDC. The economics of tiny trades are dominated by fees, not slippage. |
| `no-balance-taker` | `200` + `issues`, then `InvalidSignatureLength (0x4be6321b)` | The flagship row: the API answered, and the calldata still failed. It also teaches the ordering of checks: signature length is validated before balances are read. |
| `native-sell` | `200`, `permit2: null`, `allowance: null`, selector `0xd0e30db0` = WETH9 `deposit()` | Native in / WETH out is a **wrap**, not a trade. No approval, no permit, no Settler. Integrations that assume every quote is Settler calldata mis-decode it, and integrations that ask for an approval before a wrap waste the user's gas. |

### The `InvalidSignatureLength` row deserves its own explanation

`0x4be6321b` is `InvalidSignatureLength()`, declared in `Uniswap/permit2` `src/libraries/SignatureVerification.sol`. It is **not** Settler's `InvalidSignatureLen()` (`0xc321526c`) — two different contracts, two different selectors, and the observed one is Permit2's ECDSA length check.

Mechanically: Settler's `execute(...)` reads the taker's permit signature from the **tail of the calldata**, after the ABI-encoded arguments. The quote hands you calldata without that tail, because only the taker can produce it. Submit as-is and the first thing the contract does is parse a signature that is not there — zero bytes, invalid length, immediate revert.

So the honest statement about the API is: **`transaction.data` is not a transaction.** It is a transaction minus the one field only the signer can supply. Every "0x quote reverts" ticket starts here, and no amount of balance or allowance checking on the integrator's side prevents it.

### `issues` is present-but-null, and that is a documented trap

The object always carries `allowance`, `balance`, `simulationIncomplete`, `invalidSourcesPassed`. On a healthy quote each is `null` / `false` / `[]`. `if (issues.allowance)` is therefore **true on a perfect quote**, because the key exists with value `null` — the check must be `issues.allowance !== null`. This is the kind of thing that only surfaces when you dump a real response, which is the whole argument for probing over reading docs.

---

## What is still missing, and exactly what it would take

Three of the five breakages are only observable after signing. Closing them needs one capability the repo deliberately lacks today: a throwaway signing key.

1. **Sign with a random key, simulate.** Use the response's own `permit2.eip712` (types, domain, primaryType `PermitTransferFrom`, message incl. `spender`), sign with `viem`'s `signTypedData` over a locally generated key, append the signature to `transaction.data`, then `eth_call` from that address. Nothing is broadcast; no funds are needed. That immediately produces the real `TransferFromFailed()` / balance revert instead of the `InvalidSignatureLength` wall, and it would let `no-balance-taker` report what the chain actually says.
2. **Expired permit.** Same, but sign a message with `deadline = now - 1`. Expect `SignatureExpired(uint256)` `0xcd21db4f`. Costs nothing and is deterministic.
3. **Stale quote.** Two variants: (a) sign now, wait past the ~288 s deadline, simulate → expired; (b) sign, wait 30–60 s, simulate → `TooMuchSlippage` if the floor moved. Both need the signing layer from (1); (b) needs real market movement, so it is a "probabilistic" row and must be labelled that way.
4. **Wrong chain at execution.** Quote on Base, simulate the same calldata with an Ethereum RPC. `targetCode: "no-code"` is the expected observation. Needs a second RPC URL, not a key.
5. **Fork with time travel.** `anvil --fork-url` + `evm_setNextBlockTimestamp` is the only way to test a stale quote deterministically without spending money. Not installed on this machine; it would be the "properly done" version of (3).

Until (1) exists, the honest framing of this repo is: **it maps the entire pre-signature failure surface and stops exactly at the signature wall.** That boundary is not a shortcoming to hide — it is the finding. It is the same wall every integrator hits on day one, and naming it is more useful than another row of quotes.
