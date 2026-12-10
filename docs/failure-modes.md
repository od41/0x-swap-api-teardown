# Failure modes

## Missing API key

Omit the API key header.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1000000",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{
  "message":"No API key found in request",
  "request_id":"56aaf9784b6e080e5e6f4f2321ee3e10"
}
```

**Simulation**

null

**Advice** Send the 0x-api-key header; keys are created in the 0x dashboard.

**Verdict** API rejected at 401 with unnamed error: No API key found in request.

## Missing API version

Omit the version header.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1000000",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
Unrecognized version header. Try adding `"0x-version": "v2"` to your request headers.
```

**Simulation**

null

**Advice** Send 0x-version: v2 with every request.

**Verdict** API rejected at 400 with unnamed error: Unrecognized version header. Try adding `"0x-version": "v2"` to your request headers..

## Both amounts

Send sellAmount and buyAmount.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1000000",
  "buyAmount": "1",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{"name":"INPUT_INVALID","message":"The input is invalid","data":{"zid":"0x3d0fa187c9f951065fcfc078","details":[{"field":"sellAmount","reason":"Exactly one of sellAmount or buyAmount must be provided"},{"field":"buyAmount","reason":"Exactly one of sellAmount or buyAmount must be provided"}]}}
```

**Simulation**

null

**Advice** Send exactly one amount and valid, supported token and chain parameters.

**Verdict** API rejected at 400 with INPUT_INVALID: The input is invalid.

## No amount

Send neither amount.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{"name":"INPUT_INVALID","message":"The input is invalid","data":{"zid":"0x90f70b75e11c4ac06313bcec","details":[{"field":"sellAmount","reason":"Exactly one of sellAmount or buyAmount must be provided"},{"field":"buyAmount","reason":"Exactly one of sellAmount or buyAmount must be provided"}]}}
```

**Simulation**

null

**Advice** Send exactly one amount and valid, supported token and chain parameters.

**Verdict** API rejected at 400 with INPUT_INVALID: The input is invalid.

## Unsupported chain

Use chain ID 999999.

**Request**

```json
{
  "chainId": 999999,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{"name":"INPUT_INVALID","message":"The input is invalid","data":{"zid":"0x0b722ebb886ad8f9e4e716bb","details":[{"field":"chainId","reason":"Invalid chain ID: 999999. Supported values are 1, 10, 56, 137, 8453, 42161, 43114, 59144, 534352, 5000, 480, 130, 80094, 57073, 9745, 143, 146, 2741, 999, 4217, 4663, 5042, 99901"}]}}
```

**Simulation**

null

**Advice** Send exactly one amount and valid, supported token and chain parameters.

**Verdict** API rejected at 400 with INPUT_INVALID: The input is invalid.

## Unknown token

Use an unknown buy token.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x1111111111111111111111111111111111111111",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{"liquidityAvailable":false,"zid":"0x44761bf7edc560206eb159a3"}
```

**Simulation**

null

**Advice** No route exists for this pair on this chain: treat liquidityAvailable=false as 'cannot trade', not as a successful quote.

**Verdict** API returned a quote; not simulated (no transaction or simulation disabled).

**Why it happened**

- The API answers 200 with liquidityAvailable=false rather than an error name; treat that as 'no route' in the integration, not as success.

## Same token

Use USDC as both sides.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": null,
  "permit": null,
  "slippage": null
}
```

**Raw API body**

```
{"name":"INPUT_INVALID","message":"The input is invalid","data":{"zid":"0xea48063ea5bc76febcb64d1e","details":[{"field":"sellToken","reason":"sellToken and buyToken must be different"},{"field":"buyToken","reason":"sellToken and buyToken must be different"}]}}
```

**Simulation**

null

**Advice** Send exactly one amount and valid, supported token and chain parameters.

**Verdict** API rejected at 400 with INPUT_INVALID: The input is invalid.

## Dust amount

Quote one base unit.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": {
    "selector": "0x1fff991f",
    "entrypoint": "execute"
  },
  "permit": {
    "domain": {
      "name": "Permit2",
      "chainId": 8453,
      "verifyingContract": "0x000000000022d473030f116ddee9f6b43ac78ba3"
    },
    "permitted": {
      "token": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      "amount": "1"
    },
    "nonce": "2241959297937691820908574931991901",
    "deadline": "1796934975",
    "hasWitness": false
  },
  "slippage": {
    "quoted": "677274445",
    "floor": "670501701",
    "gapPpm": 9999
  }
}
```

**Raw API body**

```
{"allowanceTarget":"0x000000000022d473030f116ddee9f6b43ac78ba3","blockNumber":"68721499","buyAmount":"677274445","buyToken":"0x4200000000000000000000000000000000000006","fees":{"integratorFee":null,"integratorFees":null,"zeroExFee":{"amount":"0","token":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","type":"volume"},"gasFee":null},"issues":{"allowance":{"actual":"0","spender":"0x000000000022d473030f116ddee9f6b43ac78ba3"},"balance":null,"simulationIncomplete":false,"invalidSourcesPassed":[]},"liquidityAvailable":true,"minBuyAmount":"670501701","mode":"exact-in","route":{"fills":[{"from":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","to":"0x4200000000000000000000000000000000000006","source":"BaseSwap","proportionBps":"10000","poolFeePpm":null}],"tokens":[{"address":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","symbol":"USDC"},{"address":"0x4200000000000000000000000000000000000006","symbol":"WETH"}]},"sellAmount":"1","sellToken":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","tokenMetadata":{"buyToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"},"sellToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"}},"totalNetworkFee":"2312183574060","zid":"0x9cd92f6328cb42ca1bc4141c","permit2":{"type":"Permit2","hash":"0xb1d8f556a5262282116a28581e26ecc14345b4b221ac6e53c795cf186252fb68","eip712":{"types":{"PermitTransferFrom":[{"name":"permitted","type":"TokenPermissions"},{"name":"spender","type":"address"},{"name":"nonce","type":"uint256"},{"name":"deadline","type":"uint256"}],"TokenPermissions":[{"name":"token","type":"address"},{"name":"amount","type":"uint256"}],"EIP712Domain":[{"name":"name","type":"string"},{"name":"chainId","type":"uint256"},{"name":"verifyingContract","type":"address"}]},"domain":{"name":"Permit2","chainId":8453,"verifyingContract":"0x000000000022d473030f116ddee9f6b43ac78ba3"},"message":{"permitted":{"token":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","amount":"1"},"spender":"0x7130a552999c7e2cae6b38f9336e90c457abd47d","nonce":"2241959297937691820908574931991901","deadline":"1796934975"},"primaryType":"PermitTransferFrom"}},"transaction":{"to":"0x7130a552999c7e2cae6b38f9336e90c457abd47d","data":"0x1fff991f000000000000000000000000deadbeefdeadbeefdeadbeefdeadbeefdeadbeef00000000000000000000000042000000000000000000000000000000000000060000000000000000000000000000000000000000000000000000000027f70b4500000000000000000000000000000000000000000000000000000000000000a09cd92f6328cb42ca1bc4141c0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000002400000000000000000000000000000000000000000000000000000000000000060000000000000000000000000000000000000000000000000000000000000016000000000000000000000000000000000000000000000000000000000000000c4103b48be0000000000000000000000007130a552999c7e2cae6b38f9336e90c457abd47d000000000000000000000000833589fcd6edb6e08f4c7c32d4f71b54bda029130000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ab067c01c7f5734da168c699ae9d23a4512c9fdb000000000000000000000000000000000000000000000000000000000000190000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000a45f80abae000000000000000000000000f5c4f3dc02c3fb9279495a8fef7b0741da956157000000000000000000000000420000000000000000000000000000000000000600000000000000000000000000000000000000000000000000000043fb61099000000000000000000000000000000000000000000000000000000000000f424000000000000000000000000000000000000000000000000000000000000f424000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000ffffc1fb425e000000000000000000000000ab067c01c7f5734da168c699ae9d23a4512c9fdb000000000000000000000000833589fcd6edb6e08f4c7c32d4f71b54bda029130000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000
```

**Simulation**

null

**Advice** Approve the reported spender for at least the quoted sell amount before submitting.

**Verdict** API returned a quote; not simulated (no transaction or simulation disabled).

## Taker has no balance

Quote USDC to WETH from an unfunded taker.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "sellAmount": "1000000",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": {
    "selector": "0x1fff991f",
    "entrypoint": "execute"
  },
  "permit": {
    "domain": {
      "name": "Permit2",
      "chainId": 8453,
      "verifyingContract": "0x000000000022d473030f116ddee9f6b43ac78ba3"
    },
    "permitted": {
      "token": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      "amount": "1000000"
    },
    "nonce": "2241959297937691820908574931991754",
    "deadline": "1796934976",
    "hasWitness": false
  },
  "slippage": {
    "quoted": "678147716308011",
    "floor": "671366239144931",
    "gapPpm": 9999
  }
}
```

**Raw API body**

```
{"allowanceTarget":"0x000000000022d473030f116ddee9f6b43ac78ba3","blockNumber":"68721506","buyAmount":"678147716308011","buyToken":"0x4200000000000000000000000000000000000006","fees":{"integratorFee":null,"integratorFees":null,"zeroExFee":{"amount":"1500","token":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","type":"volume"},"gasFee":null},"issues":{"allowance":{"actual":"0","spender":"0x000000000022d473030f116ddee9f6b43ac78ba3"},"balance":{"token":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","actual":"10000","expected":"1000000"},"simulationIncomplete":false,"invalidSourcesPassed":[]},"liquidityAvailable":true,"minBuyAmount":"671366239144931","mode":"exact-in","route":{"fills":[{"from":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","to":"0x4200000000000000000000000000000000000006","source":"Uniswap_V3","proportionBps":"10000","poolFeePpm":100}],"tokens":[{"address":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","symbol":"USDC"},{"address":"0x4200000000000000000000000000000000000006","symbol":"WETH"}]},"sellAmount":"1000000","sellToken":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","tokenMetadata":{"buyToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"},"sellToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"}},"totalNetworkFee":"2704845944269","zid":"0x54266d2b28de324c9db79cff","permit2":{"type":"Permit2","hash":"0x333d178c536f07c1953e7033d81ab4c085cffcbcc58d89bb923a7f593bff5865","eip712":{"types":{"EIP712Domain":[{"name":"name","type":"string"},{"name":"chainId","type":"uint256"},{"name":"verifyingContract","type":"address"}],"PermitTransferFrom":[{"name":"permitted","type":"TokenPermissions"},{"name":"spender","type":"address"},{"name":"nonce","type":"uint256"},{"name":"deadline","type":"uint256"}],"TokenPermissions":[{"name":"token","type":"address"},{"name":"amount","type":"uint256"}]},"domain":{"name":"Permit2","chainId":8453,"verifyingContract":"0x000000000022d473030f116ddee9f6b43ac78ba3"},"message":{"permitted":{"token":"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","amount":"1000000"},"spender":"0x7130a552999c7e2cae6b38f9336e90c457abd47d","nonce":"2241959297937691820908574931991754","deadline":"1796934976"},"primaryType":"PermitTransferFrom"}},"transaction":{"to":"0x7130a552999c7e2cae6b38f9336e90c457abd47d","data":"0x1fff991f000000000000000000000000deadbeefdeadbeefdeadbeefdeadbeefdeadbeef00000000000000000000000042000000000000000000000000000000000000060000000000000000000000000000000000000000000000000002629aa232cbe300000000000000000000000000000000000000000000000000000000000000a054266d2b28de324c9db79cff0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000003e0000000000000000000000000000000000000000000000000000000000000008000000000000000000000000000000000000000000000000000000000000001e00000000000000000000000000000000000000000000000000000000000000300000000000000000000000000000000000000000000000000000000000000012438c9c147000000000000000000000000833589fcd6edb6e08f4c7c32d4f71b54bda0291300000000000000000000000000000000000000000000000000000000000005dc000000000000000000000000833589fcd6edb6e08f4c7c32d4f71b54bda02913000000000000000000000000000000000000000000000000000000000000002400000000000000000000000000000000000000000000000000000000000000a00000000000000000000000000000000000000000000000000000000000000044a9059cbb000000000000000000000000ad01c20d5886137e056775af56915de824c8fce50000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000e48d68a1560000000000000000000000007130a552999c7e2cae6b38f9336e90c457abd47d00000000000000000000000000000000000000000000000000000000000f424000000000000000000000000000000000000000000000000000000000000000800000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000
```

**Simulation**

{
  "attempted": true,
  "ok": false,
  "reason": null,
  "revert": {
    "kind": "Permit2Error",
    "name": "InvalidSignatureLength",
    "args": []
  },
  "targetCode": "has-code"
}

**Advice** Approve the reported spender for at least the quoted sell amount before submitting; Fund the taker with enough sell tokens and native gas before submitting.

**Verdict** API returned 200 with issues present; the chain reverted with InvalidSignatureLength.

## Native sell

Sell native currency.

**Request**

```json
{
  "chainId": 8453,
  "buyToken": "0x4200000000000000000000000000000000000006",
  "sellToken": "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE",
  "sellAmount": "1000000000000000",
  "taker": "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef"
}
```

**Decoded calldata**

```json
{
  "decoded": {
    "selector": "0xd0e30db0",
    "entrypoint": "weth9Deposit",
    "note": "Native-to-WETH swap: this is a WETH9 deposit call, not Settler calldata."
  },
  "permit": null,
  "slippage": {
    "quoted": "1000000000000000",
    "floor": "1000000000000000",
    "gapPpm": 0
  }
}
```

**Raw API body**

```
{"allowanceTarget":null,"blockNumber":"68721515","buyAmount":"1000000000000000","buyToken":"0x4200000000000000000000000000000000000006","fees":{"integratorFee":null,"integratorFees":null,"zeroExFee":null,"gasFee":null},"issues":{"allowance":null,"balance":{"token":"0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","actual":"191898120548698","expected":"1000000000000000"},"simulationIncomplete":false,"invalidSourcesPassed":[]},"liquidityAvailable":true,"minBuyAmount":"1000000000000000","mode":"exact-in","route":{"fills":[{"from":"0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","to":"0x4200000000000000000000000000000000000006","source":"Wrapped_Native","proportionBps":"10000","poolFeePpm":null}],"tokens":[{"address":"0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","symbol":"ETH"},{"address":"0x4200000000000000000000000000000000000006","symbol":"WETH"}]},"sellAmount":"1000000000000000","sellToken":"0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","tokenMetadata":{"buyToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"},"sellToken":{"buyTaxBps":"0","sellTaxBps":"0","transferTaxBps":"0"}},"totalNetworkFee":"635776656318","zid":"0x9dd733b2bf66a9bf25d84ed1","permit2":null,"transaction":{"to":"0x4200000000000000000000000000000000000006","data":"0xd0e30db056a993cd9dd733b2bf66a9bf25d84ed10000000000000000000000000000000000000000","gas":"67727","gasPrice":"9376302","value":"1000000000000000"}}
```

**Simulation**

null

**Advice** Fund the taker with enough sell tokens and native gas before submitting.

**Verdict** API returned a quote; not simulated (no transaction or simulation disabled).

**Why it happened**

- Native-to-WETH swap: this is a WETH9 deposit call, not Settler calldata.

