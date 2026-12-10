import { createPublicClient, http, type Address, type Hex } from 'viem';
import { decodeRevert } from '../errors.js';
export async function simulateTransaction(client: ReturnType<typeof createPublicClient>, tx: {to: Address; data: Hex; value?: string}, from: Address) {
  let targetCode:'has-code'|'no-code'|'unknown'='unknown'; try { targetCode = (await client.getCode({address:tx.to})) ? 'has-code' : 'no-code'; } catch { /* unknown */ }
  try { await client.call({to:tx.to,data:tx.data,value:tx.value ? BigInt(tx.value) : undefined,account:from}); return {attempted:true,ok:true,reason:null,revert:null,targetCode}; }
  catch (error) { const message=error instanceof Error ? error.message : String(error); const match=message.match(/0x[0-9a-fA-F]{8,}/); return {attempted:true,ok:false,reason:match ? null : message,revert:match ? decodeRevert(match[0] as Hex) : null,targetCode}; }
}
export { http };
