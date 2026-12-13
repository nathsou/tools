/** A small command palette shared by every tool: jump straight to an action on any page. */
type Command={title:string;tool:string;path:string;keywords:string};
const commands:Command[]=[
  {title:'Home',tool:'Tools',path:'',keywords:'start drop file index'},
  {title:'Encrypt a file',tool:'Age',path:'age/',keywords:'passphrase public key seal protect'},
  {title:'Decrypt an .age file',tool:'Age',path:'age/?mode=decrypt',keywords:'open unlock'},
  {title:'Make a key pair',tool:'Age',path:'age/?mode=keys',keywords:'generate identity public secret x25519'},
  {title:'Send a file to another device',tool:'Drop',path:'drop/',keywords:'share transfer peer browser'},
  {title:'Receive a file',tool:'Drop',path:'drop/?mode=receive',keywords:'join invitation link'},
  {title:'Open a vault',tool:'Crypte',path:'crypte/',keywords:'cryptomator uvf unlock browse'},
  {title:'Create a vault',tool:'Crypte',path:'crypte/?mode=create',keywords:'new cryptomator uvf'}
];
const svg=(paths:string[],size=18)=>{
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
  for(const [name,value] of Object.entries({width:String(size),height:String(size),viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'2','stroke-linecap':'round','aria-hidden':'true'}))icon.setAttribute(name,value);
  for(const d of paths){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);icon.append(path);}
  return icon;
};
export const searchIcon=()=>svg(['M16 16l5 5','M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],16);
let dialog:HTMLDialogElement|undefined;

export function openPalette(root:URL):void {
  dialog?.remove();
  const current=document.createElement('dialog');dialog=current;current.className='palette';current.setAttribute('aria-label','Go to an action');
  const form=document.createElement('form');form.method='dialog';
  const label=document.createElement('label');label.className='palette-search';
  const field=document.createElement('input');field.type='search';field.placeholder='What do you want to do?';field.setAttribute('aria-label','Search actions');field.autocomplete='off';
  field.setAttribute('role','combobox');field.setAttribute('aria-expanded','true');field.setAttribute('aria-controls','palette-results');
  label.append(searchIcon(),field);
  const list=document.createElement('ul');list.id='palette-results';list.setAttribute('role','listbox');
  form.append(label,list);current.append(form);document.body.append(current);
  let matches:Command[]=[],active=0;
  const render=()=>{
    const words=field.value.toLowerCase().split(/\s+/).filter(Boolean);
    matches=commands.filter(command=>words.every(word=>`${command.title} ${command.tool} ${command.keywords}`.toLowerCase().includes(word)));
    active=Math.min(active,Math.max(0,matches.length-1));list.replaceChildren();
    if(!matches.length){const empty=document.createElement('li');empty.className='palette-empty';empty.textContent='No matching actions.';list.append(empty);return;}
    matches.forEach((command,index)=>{
      const item=document.createElement('li'),link=document.createElement('a'),tag=document.createElement('small');
      link.href=new URL(command.path,root).href;link.setAttribute('role','option');link.setAttribute('aria-selected',String(index===active));link.id=`palette-${index}`;
      link.textContent=command.title;tag.textContent=command.tool;link.append(tag);item.append(link);list.append(item);
    });
    field.setAttribute('aria-activedescendant',`palette-${active}`);
  };
  field.addEventListener('input',()=>{active=0;render();});
  field.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(matches.length){active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length;render();}}
    if(event.key==='Enter'){event.preventDefault();const target=matches[active];if(target)location.href=new URL(target.path,root).href;}
  });
  current.addEventListener('click',event=>{if(event.target===current)current.close();});
  current.addEventListener('close',()=>{current.remove();if(dialog===current)dialog=undefined;});
  render();current.showModal();field.focus();
}

/** Wires the top bar's search button, and ⌘K / Ctrl K unless the page handles that shortcut itself. */
export function installPalette(root:URL,shortcut=true):void {
  if(!/Mac|iPhone|iPad/.test(navigator.platform))for(const key of document.querySelectorAll('.tools-search kbd'))key.textContent='Ctrl K';
  for(const button of document.querySelectorAll<HTMLButtonElement>('.tools-search'))button.addEventListener('click',()=>openPalette(root));
  if(shortcut)window.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openPalette(root);}});
}
