import { decodeAbiParameters, decodeFunctionData, toFunctionSelector, type Hex } from 'viem';
import type { QuoteResponse } from './types.js';
const slippage = { type: 'tuple', name: 'slippage', components: [{type:'address',name:'recipient'},{type:'address',name:'buyToken'},{type:'uint256',name:'minAmountOut'}] } as const;
const candidates = [
  ['execute', `execute((address,address,uint256),bytes[],bytes32)`],
  ['executeWithPermit', `executeWithPermit((address,address,uint256),bytes[],bytes32,bytes)`],
  ['executeMetaTxn', `executeMetaTxn((address,address,uint256),bytes[],bytes32,address,bytes)`],
  ['allowanceHolderExec', `exec(address,address,uint256,address,bytes)`],
] as const;
export function decodeSwapCalldata(hex: Hex) {
  const selector = hex.slice(0, 10).toLowerCase();
  const found = candidates.find(([, sig]) => toFunctionSelector(sig).toLowerCase() === selector);
  if (!found) return { selector, entrypoint: null };
  const [entrypoint, signature] = found;
  try {
    const abi = [{ type:'function', name:entrypoint === 'allowanceHolderExec' ? 'exec' : entrypoint, stateMutability:'nonpayable', inputs: entrypoint === 'allowanceHolderExec' ? [{type:'address'},{type:'address'},{type:'uint256'},{type:'address'},{type:'bytes'}] : entrypoint === 'execute' ? [slippage,{type:'bytes[]'},{type:'bytes32'}] : entrypoint === 'executeWithPermit' ? [slippage,{type:'bytes[]'},{type:'bytes32'},{type:'bytes'}] : [slippage,{type:'bytes[]'},{type:'bytes32'},{type:'address'},{type:'bytes'}], outputs:[] }] as const;
    const decoded = decodeFunctionData({ abi, data: hex });
    const args = decoded.args as readonly unknown[];
    if (entrypoint === 'allowanceHolderExec') return { selector, entrypoint, actionBytes: String((args[4] as Hex).length / 2 - 1) };
    const s = args[0] as readonly unknown[]; const actions = args[1] as readonly Hex[];
    return { selector, entrypoint, slippage: { recipient:s[0], buyToken:s[1], minAmountOut:s[2] }, zid: args[2], actionCount: actions.length, actionBytes: actions.reduce((n,a)=>n + a.length/2-1,0), ...(entrypoint === 'executeWithPermit' ? { permitLength:(args[3] as Hex).length/2-1 } : entrypoint === 'executeMetaTxn' ? { permitLength:(args[4] as Hex).length/2-1 } : {}) };
  } catch { return { selector, entrypoint }; }
}
export function decodePermit2(permit2: any) {
  if (!permit2 || typeof permit2 !== 'object') return null;
  const domain = permit2.eip712?.domain ?? permit2.domain ?? {}; const message = permit2.eip712?.message ?? permit2.message ?? {};
  return { domain: { name:domain.name, chainId:domain.chainId, verifyingContract:domain.verifyingContract }, permitted: { token:message.permitted?.token, amount:message.permitted?.amount }, nonce:message.nonce, deadline:message.deadline, hasWitness: Object.keys(permit2.eip712?.types ?? permit2.types ?? {}).includes('PermitWitnessTransferFrom') };
}
export function quoteSlippageGap(res: QuoteResponse) {
  const exactOut = res.mode === 'exact-out'; const quoted = BigInt(String(exactOut ? res.maxSellAmount : res.buyAmount)); const floor = BigInt(String(exactOut ? res.sellAmount : res.minBuyAmount));
  return { quoted: String(quoted), floor: String(floor), gapPpm: quoted === 0n ? 0 : Number((quoted - floor) * 1_000_000n / quoted), ...(exactOut ? { semantics:'maxSellAmount' } : {}) };
}
