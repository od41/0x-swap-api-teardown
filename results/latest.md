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
