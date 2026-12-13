import type {Source} from './types';
/**
 * Hands a file or vault folder from the tools home page to a tool opened in a new tab.
 * Files travel by same-origin postMessage between the two tabs; nothing is uploaded or stored.
 */
export type Handoff={action:'encrypt'|'decrypt'|'send';file:File}|{action:'open-vault';source:Source};
const PARAM='handoff';

export function openWithHandoff(url:URL,payload:Handoff|Promise<Handoff>):boolean {
  const nonce=crypto.randomUUID();url.searchParams.set(PARAM,nonce);
  const target=window.open(url.href,'_blank');
  if(!target)return false;
  const listener=(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==target||event.data?.type!=='tools:ready'||event.data.nonce!==nonce)return;
    window.removeEventListener('message',listener);
    void Promise.resolve(payload).then(value=>target.postMessage({type:'tools:handoff',nonce,payload:value},location.origin),()=>target.close());
  };
  window.addEventListener('message',listener);
  setTimeout(()=>window.removeEventListener('message',listener),120_000);
  return true;
}

/** True when this page was opened by the home page with a file on its way. */
export const handoffPending=():boolean=>new URLSearchParams(location.search).has(PARAM)&&Boolean(window.opener);

export function receiveHandoff(accept:(payload:Handoff)=>void):void {
  const url=new URL(location.href),nonce=url.searchParams.get(PARAM);
  if(!nonce)return;
  url.searchParams.delete(PARAM);history.replaceState(history.state,'',url);
  const opener=window.opener as Window|null;
  if(!opener)return;
  const listener=(event:MessageEvent)=>{
    if(event.origin!==location.origin||event.source!==opener||event.data?.type!=='tools:handoff'||event.data.nonce!==nonce)return;
    window.removeEventListener('message',listener);
    accept(event.data.payload as Handoff);
  };
  window.addEventListener('message',listener);
  opener.postMessage({type:'tools:ready',nonce},location.origin);
}

/** Reads and removes a ?mode= intent, such as one chosen in the command palette. */
export function takeMode():string|null {
  const url=new URL(location.href),mode=url.searchParams.get('mode');
  if(mode!==null){url.searchParams.delete('mode');history.replaceState(history.state,'',url);}
  return mode;
}
