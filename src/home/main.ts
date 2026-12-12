import {installPalette} from '../shell/palette';
import {openWithHandoff,type Handoff} from '../lib/handoff';
import {getRecents} from '../lib/database';
import {formatSize,type Source} from '../lib/types';

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const root=new URL('./',location.href);root.search='';root.hash='';
type Family='cryptomator'|'uvf';
type Item={kind:'file';file:File;age:boolean}|{kind:'folder';name:string;count?:number;family?:Family;source:()=>Promise<Source>};
type Action={title:string;detail:string;tool:string;icon:string;primary?:boolean;run:()=>void};
const icons={
  lock:'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock:'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
  send:'M12 15V4 M7.5 8.5 12 4l4.5 4.5 M4 14v5h16v-5',
  vault:'M4 5h16v13H4z M7 18v2 M17 18v2 M14.5 11.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  plus:'M12 5v14 M5 12h14'
};
const vaultFiles:Record<string,Family>={'vault.cryptomator':'cryptomator','masterkey.cryptomator':'cryptomator','vault.uvf':'uvf'};

function svg(d:string,size=20){
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [name,value] of Object.entries({width:String(size),height:String(size),viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(name,value);
  path.setAttribute('d',d);icon.append(path);return icon;
}
function notice(message=''){$('notice').textContent=message;$('notice').hidden=!message;}
const toolURL=(path:string)=>new URL(path,root);
function handOff(path:string,payload:Handoff|Promise<Handoff>){
  if(!openWithHandoff(toolURL(path),payload))notice('Your browser blocked the new tab. Allow pop-ups for this site, or open the tool and choose the file there.');
}
async function isAge(file:File):Promise<boolean>{
  if(file.name.toLowerCase().endsWith('.age'))return true;
  const head=await file.slice(0,64).text().catch(()=>'');
  return head.startsWith('age-encryption.org/v1\n')||head.startsWith('-----BEGIN AGE ENCRYPTED FILE-----');
}

function actionsFor(item:Item):Action[]{
  if(item.kind==='file'){
    const file=item.file,send:Action={title:item.age?'Send it as is':'Send to another device',detail:item.age?'It stays encrypted on the other device too':'Direct, encrypted browser-to-browser transfer',tool:'Drop',icon:icons.send,run:()=>handOff('drop/',{action:'send',file})};
    if(item.age)return [{title:'Decrypt it',detail:`Unlock with its passphrase or secret key, then save ${file.name.replace(/\.age$/i,'')||'the file'}`,tool:'Age',icon:icons.unlock,primary:true,run:()=>handOff('age/',{action:'decrypt',file})},send];
    return [{title:'Encrypt with age',detail:`Save ${file.name}.age, readable with any age tool`,tool:'Age',icon:icons.lock,primary:true,run:()=>handOff('age/',{action:'encrypt',file})},send];
  }
  if(item.family)return [{title:'Unlock and browse',detail:'Password or passkey · browse, preview and manage files',tool:'Crypte',icon:icons.unlock,primary:true,run:()=>handOff('crypte/',item.source().then(source=>({action:'open-vault',source})))}];
  return [{title:'Create a new vault',detail:'This folder isn’t a vault. Make an empty vault, then add files to it',tool:'Crypte',icon:icons.plus,primary:true,run:()=>{location.href=toolURL('crypte/?mode=create').href;}}];
}
function show(item:Item|undefined){
  notice();
  $('detected').hidden=!item;
  if(!item)return;
  const name=item.kind==='file'?item.file.name:`${item.name}/`;
  const extension=item.kind==='file'?(item.age?'age':(/\.([a-z0-9]{1,4})$/i.exec(item.file.name)?.[1]??'file')):item.family?'vault':'dir';
  $('detected-badge').textContent=extension;$('detected-name').textContent=name;
  $('detected-meta').textContent=item.kind==='file'
    ?`${formatSize(item.file.size)} · ${item.age?'age encrypted file':item.file.type||'File'}`
    :item.family?`${item.family==='uvf'?'UVF':'Cryptomator'} vault`:`Folder${item.count===undefined?'':` · ${item.count} ${item.count===1?'item':'items'}`}`;
  const list=$('actions');list.replaceChildren();
  for(const action of actionsFor(item)){
    const entry=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.className=`action${action.primary?' primary':''}`;
    const iconBox=document.createElement('span');iconBox.className='action-icon';iconBox.append(svg(action.icon));
    const text=document.createElement('span');text.className='action-text';
    const title=document.createElement('strong');title.textContent=action.title;const detail=document.createElement('span');detail.textContent=action.detail;text.append(title,detail);
    const tool=document.createElement('span');tool.className='action-tool';tool.textContent=action.tool;
    const chevron=svg('M9 6l6 6-6 6',18);chevron.classList.add('action-chevron');
    button.append(iconBox,text,tool,chevron);button.addEventListener('click',action.run);
    entry.append(button);list.append(entry);
  }
  ($('actions').querySelector('button') as HTMLButtonElement|null)?.focus();
}

async function useFile(file:File){show({kind:'file',file,age:await isAge(file)});}
async function vaultFamily(names:Iterable<string>):Promise<Family|undefined>{for(const name of names){const family=vaultFiles[name];if(family)return family;}return undefined;}
async function useHandle(handle:FileSystemDirectoryHandle){
  const names:string[]=[];
  for await(const name of (handle as FileSystemDirectoryHandle&{keys():AsyncIterable<string>}).keys()){names.push(name);if(names.length>5000)break;}
  show({kind:'folder',name:handle.name,count:names.length,family:await vaultFamily(names),source:async()=>({type:'handle',handle})});
}
function useFileList(files:File[]){
  const name=files[0]?.webkitRelativePath.split('/')[0]||'Folder';
  const entries=files.map(file=>({file,path:file.webkitRelativePath.split('/').slice(1).join('/')}));
  const top=new Set(entries.map(entry=>entry.path.split('/')[0]));
  void vaultFamily(entries.filter(entry=>!entry.path.includes('/')).map(entry=>entry.path)).then(family=>show({kind:'folder',name,count:top.size,family,source:async()=>({type:'files',name,files:entries})}));
}
/** Reads a dropped folder without native handles (Firefox, Safari): names first, files only when handed off. */
async function useEntry(entry:FileSystemDirectoryEntry){
  const children=(directory:FileSystemDirectoryEntry)=>new Promise<FileSystemEntry[]>((resolve,reject)=>{
    const reader=directory.createReader(),all:FileSystemEntry[]=[];
    const next=()=>reader.readEntries(batch=>{if(!batch.length)resolve(all);else{all.push(...batch);next();}},reject);next();
  });
  const top=await children(entry);
  const collect=async():Promise<Source>=>{
    const files:{path:string;file:File}[]=[];
    const walk=async(items:FileSystemEntry[],prefix:string)=>{
      for(const item of items){
        const path=prefix+item.name;
        if(item.isDirectory)await walk(await children(item as FileSystemDirectoryEntry),`${path}/`);
        else files.push({path,file:await new Promise<File>((resolve,reject)=>(item as FileSystemFileEntry).file(resolve,reject))});
      }
    };
    await walk(top,'');return {type:'files',name:entry.name,files};
  };
  show({kind:'folder',name:entry.name,count:top.length,family:await vaultFamily(top.filter(item=>item.isFile).map(item=>item.name)),source:collect});
}

async function dropped(data:DataTransfer){
  const items=[...data.items].filter(item=>item.kind==='file');
  if(items.length!==1){notice(items.length?'Drop one file or folder at a time.':'');return;}
  const item=items[0] as DataTransferItem&{getAsFileSystemHandle?:()=>Promise<FileSystemHandle|null>};
  // Every DataTransferItem accessor must be called before the first await.
  const handle=item.getAsFileSystemHandle?.(),entry=item.webkitGetAsEntry(),file=item.getAsFile();
  try{
    const native=await handle;
    if(native?.kind==='directory'){await useHandle(native as FileSystemDirectoryHandle);return;}
    if(entry?.isDirectory){await useEntry(entry as FileSystemDirectoryEntry);return;}
    if(file)await useFile(file);
  }catch(e){notice(e instanceof Error?e.message:'That item could not be read.');}
}

function pasted(event:ClipboardEvent){
  if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
  const data=event.clipboardData;if(!data)return;
  if(data.files.length){event.preventDefault();void dropped(data);return;}
  const text=data.getData('text').trim();
  try{
    const url=new URL(text),drop=toolURL('drop/');
    if(url.origin===drop.origin&&url.pathname===drop.pathname&&url.hash.length>1){event.preventDefault();location.href=url.href;return;}
  }catch{/* Not a link. */}
  if(text)notice('Paste a file, or a Drop invitation link made on this site.');
}

async function chooseFolder(){
  if(!window.showDirectoryPicker){$<HTMLInputElement>('folder-input').click();return;}
  try{await useHandle(await window.showDirectoryPicker({mode:'readwrite',id:'crypte-vault'}));}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))notice(e instanceof Error?e.message:'That folder could not be opened.');}
}

async function recents(){
  let vaults:{name:string;opened:number}[]=[];
  try{vaults=(await getRecents()).toSorted((a,b)=>b.opened-a.opened).slice(0,4);}catch{/* Browser storage is optional. */}
  $('recents-empty').hidden=vaults.length>0;$('recents-note').hidden=!vaults.length;
  for(const vault of vaults){
    const item=document.createElement('li'),link=document.createElement('a'),text=document.createElement('span'),name=document.createElement('strong'),when=document.createElement('small'),open=document.createElement('span');
    link.href=toolURL('crypte/').href;text.className='recent-text';name.textContent=vault.name;
    when.textContent=`Opened ${new Date(vault.opened).toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
    open.className='recent-open';open.textContent='Open';text.append(name,when);link.append(svg(icons.lock,18),text,open);item.append(link);$('recents').append(item);
  }
}

$('choose-file').addEventListener('click',()=>$<HTMLInputElement>('file-input').click());
$('choose-folder').addEventListener('click',()=>void chooseFolder());
$<HTMLInputElement>('file-input').addEventListener('change',event=>{const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];input.value='';if(file)void useFile(file);});
$<HTMLInputElement>('folder-input').addEventListener('change',event=>{const input=event.currentTarget as HTMLInputElement,files=[...input.files??[]];input.value='';if(files.length)useFileList(files);});
$('clear').addEventListener('click',()=>{show(undefined);$('choose-file').focus();});
let depth=0;
window.addEventListener('dragenter',event=>{if(event.dataTransfer?.types.includes('Files')){depth++;document.body.classList.add('dragging');}});
window.addEventListener('dragleave',()=>{depth=Math.max(0,depth-1);if(!depth)document.body.classList.remove('dragging');});
window.addEventListener('dragover',event=>event.preventDefault());
window.addEventListener('drop',event=>{event.preventDefault();depth=0;document.body.classList.remove('dragging');if(event.dataTransfer)void dropped(event.dataTransfer);});
window.addEventListener('paste',pasted);
installPalette(root);
void recents();
