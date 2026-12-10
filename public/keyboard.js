/* FINNIE 87-key ANSI TKL virtual keyboard. Public API: new FinnieKeyboard(root,{target}); destroy(), press(code), release(code). */
(function(){'use strict';
const K=(code,label,units=1,style='',value='',shift='')=>({code,label,units,style,value,shift});
const mod=(code,label,u=1,style='')=>K(code,label,u,'mod '+style);
const symbol=(code,value,shift)=>K(code,value,1,'symbol',value,shift);
const letter=c=>K('Key'+c,c,1,'',c.toLowerCase(),c);
const letters=s=>[...s].map(letter);
const fn=(a,b,blue=false)=>Array.from({length:b-a+1},(_,i)=>K('F'+(a+i),'F'+(a+i),1,(blue?'mod ':'')+'small'));
const functions=[[mod('Escape','Esc',1,'small')],fn(1,4),fn(5,8,true),fn(9,12)];
const topNav=[mod('PrintScreen','PrtSc',1,'small'),mod('ScrollLock','ScrLk',1,'small'),mod('Pause','Pause',1,'small')];
const rows=[
 [symbol('Backquote','`','~'),...Array.from('1234567890',(v,i)=>symbol('Digit'+v,v,'!@#$%^&*()'[i])),symbol('Minus','-','_'),symbol('Equal','=','+'),mod('Backspace','← Backspace',2,'wide')],
 [mod('Tab','Tab ↹',1.5,'wide'),...letters('QWERTYUIOP'),symbol('BracketLeft','[','{'),symbol('BracketRight',']','}'),K('Backslash','\\',1.5,'symbol','\\','|')],
 [mod('CapsLock','Caps Lock',1.75,'wide'),...letters('ASDFGHJKL'),symbol('Semicolon',';',':'),symbol('Quote',"'",'"'),mod('Enter','Enter ↵',2.25,'wide')],
 [mod('ShiftLeft','⇧ Shift',2.25,'wide'),...letters('ZXCVBNM'),symbol('Comma',',','<'),symbol('Period','.','>'),symbol('Slash','/','?'),mod('ShiftRight','⇧ Shift',2.75,'wide')],
 [mod('ControlLeft','Ctrl',1.25,'wide'),mod('MetaLeft','Win',1.25,'wide'),mod('AltLeft','Alt',1.25,'wide'),K('Space','',6.25,'space',' ',' '),mod('AltRight','Alt',1.25,'wide'),mod('MetaRight','Win',1.25,'wide'),mod('ContextMenu','▤',1.25),mod('ControlRight','Ctrl',1.25,'wide')]
];
const nav=[['Insert','Home','PageUp'],['Delete','End','PageDown'],[],[null,'ArrowUp',null],['ArrowLeft','ArrowDown','ArrowRight']];
const navLabels={Insert:'Ins',Home:'Home',PageUp:'PgUp',Delete:'Del',End:'End',PageDown:'PgDn',ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→'};
const node=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e};
class FinnieKeyboard{
 constructor(root,{target=null,telexFallback=true,flashMs=75}={}){
  if(!(root instanceof HTMLElement))throw Error('Missing keyboard root');this.root=root;this.target=target;this.keys=new Map();this.physical=new Set();this.pointers=new Map();this.virtualShift=false;this.virtualCaps=false;this.hardwareCaps=false;this.cleanup=[];this.telexFallback=telexFallback;this.flashMs=Math.max(0,Math.min(150,Number(flashMs)||0));this.flashes=new Map();this.pressedAt=new Map();this.pendingCodes=new Set();this.lastValue=target?.value||'';this.deleted=null;this.virtualInput=false;
  root.classList.add('finnie-kb');root.replaceChildren();const stage=node('div','kb-stage'),board=node('div','kb-board');board.setAttribute('role','group');board.setAttribute('aria-label','Bàn phím 3D FINNIE 87 phím');stage.append(board);root.append(stage);
  const functionRow=node('div','kb-function');for(const group of functions){const g=node('div','kb-group');group.forEach(k=>g.append(this.make(k)));functionRow.append(g)}board.append(functionRow);
  const navTop=node('div','kb-nav-top');topNav.forEach(k=>navTop.append(this.make(k)));board.append(navTop);
  const main=node('div','kb-main');for(const r of rows){const row=node('div','kb-row');r.forEach(k=>row.append(this.make(k)));main.append(row)}board.append(main);
  const side=node('div','kb-nav');for(const r of nav){const row=node('div','kb-nav-row');for(const c of r)row.append(c?this.make(K(c,navLabels[c],1,c.startsWith('Arrow')?'arrow':'small')):node('span','kb-spacer'));side.append(row)}board.append(side);
  const size=()=>{const scale=Math.max(.01,Math.min(root.clientWidth/1280,1.5));root.style.setProperty('--kb-scale',scale);root.style.setProperty('--stage-h',`${420*scale}px`)};this.observer=new ResizeObserver(size);this.observer.observe(root);size();
  this.listen(window,'keydown',e=>{const c=this.resolve(e);if(c){this.pendingCodes.add(c);this.press(c)}this.hardwareCaps=e.getModifierState('CapsLock');this.sync('CapsLock')},true);
  this.listen(window,'keyup',e=>{const c=this.resolve(e);if(c){this.release(c);this.pendingCodes.delete(c)}else if(e.keyCode===229||e.key==='Process'||e.key==='Unidentified'){/* Unknown IME release: never leave an ordinary key stuck. */const candidates=[...this.physical].filter(held=>!/^(Shift|Control|Alt|Meta)/.test(held));if(candidates.length===1){this.release(candidates[0]);this.pendingCodes.delete(candidates[0])}}this.hardwareCaps=e.getModifierState('CapsLock');this.sync('CapsLock')},true);
  if(target){this.listen(target,'focus',()=>{this.lastValue=target.value;this.pendingCodes.clear();this.deleted=null});this.listen(target,'input',e=>this.observeInput(e),true);this.listen(target,'compositionstart',()=>{this.lastValue=target.value;this.deleted=null})}
  this.listen(window,'blur',()=>this.reset());this.listen(document,'visibilitychange',()=>{if(document.hidden)this.reset()});
  this.listen(root,'pointerdown',e=>{const b=e.target.closest('.kb-key');if(!b||e.button!==0)return;e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}const code=b.dataset.code;this.pointers.set(e.pointerId,code);this.sync(code);this.activate(code)});
  const end=e=>{const c=this.pointers.get(e.pointerId);if(c){this.pointers.delete(e.pointerId);this.sync(c)}};for(const type of ['pointerup','pointercancel','lostpointercapture'])this.listen(root,type,end);
  this.listen(root,'click',e=>{const b=e.target.closest('.kb-key');if(b&&e.detail===0&&!e.pointerType){this.activate(b.dataset.code)}});
 }
 listen(el,type,fn,opts){el.addEventListener(type,fn,opts);this.cleanup.push(()=>el.removeEventListener(type,fn,opts))}
 make(k){const b=node('button','kb-key '+k.style);b.type='button';b.dataset.code=k.code;b.style.setProperty('--u',k.units);b.setAttribute('aria-label',k.code==='Space'?'Space':k.label);if(k.shift&&k.style.includes('symbol')){const s=node('span','kb-shift');s.textContent=k.shift;b.append(s)}const t=node('span','kb-legend');t.textContent=k.label;b.append(t);const rays=node('span','kb-rays');rays.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)rays.append(document.createElement('i'));b.append(rays);this.keys.set(k.code,{...k,el:b});return b}
 sync(code){const key=this.keys.get(code);if(!key)return;key.el.classList.toggle('pressed',this.physical.has(code)||[...this.pointers.values()].includes(code));const latched=code==='CapsLock'&&(this.hardwareCaps||this.virtualCaps)||code==='ShiftLeft'&&this.virtualShift;key.el.classList.toggle('latched',latched);if(code==='CapsLock'||code==='ShiftLeft')key.el.setAttribute('aria-pressed',String(latched))}
 // Prefer physical scan code, even during composition. Fall back only when identifiable.
 resolve(e){if(this.keys.has(e.code))return e.code;const k=e.key||'';if(/^[a-z]$/i.test(k))return 'Key'+k.toUpperCase();if(/^\d$/.test(k))return 'Digit'+k;const named={ ' ':'Space',Spacebar:'Space',Esc:'Escape',Del:'Delete',Shift:e.location===2?'ShiftRight':'ShiftLeft',Control:e.location===2?'ControlRight':'ControlLeft',Alt:e.location===2?'AltRight':'AltLeft',Meta:e.location===2?'MetaRight':'MetaLeft'};if(this.keys.has(named[k]))return named[k];if(this.keys.has(k))return k;for(const [c,v] of this.keys)if(v.value&&(k===v.value||k===v.shift))return c;const n=e.keyCode||e.which;if(n>=65&&n<=90)return 'Key'+String.fromCharCode(n);if(n>=48&&n<=57)return 'Digit'+String.fromCharCode(n);return null}
 clearFlash(code){const timer=this.flashes.get(code);if(timer!==undefined)clearTimeout(timer);this.flashes.delete(code);this.keys.get(code)?.el.classList.remove('flash')}
 flash(code,ms=this.flashMs){if(!this.keys.has(code)||ms<=0)return;this.clearFlash(code);this.keys.get(code).el.classList.add('flash');this.flashes.set(code,setTimeout(()=>{this.flashes.delete(code);this.keys.get(code)?.el.classList.remove('flash')},ms))}
 press(code){if(!this.keys.has(code))return;this.clearFlash(code);if(!this.physical.has(code))this.pressedAt.set(code,performance.now());this.physical.add(code);this.sync(code)}
 release(code){const wasDown=this.physical.delete(code),start=this.pressedAt.get(code);this.pressedAt.delete(code);this.sync(code);if(wasDown&&start!==undefined)this.flash(code,this.flashMs-(performance.now()-start))}
 // Fallback for IME-generated replacements without an identifiable physical event.
 // Never change the input value; never interpret paste/undo as keystrokes.
 observeInput(e){const next=this.target.value,prev=this.lastValue;this.lastValue=next;const pending=new Set(this.pendingCodes);this.pendingCodes.clear();if(this.virtualInput||!this.telexFallback){this.deleted=null;return}const type=e.inputType||'';if(!['insertText','insertCompositionText','insertReplacementText','deleteContentBackward','deleteCompositionText'].includes(type)){this.deleted=null;return}
  const diff=(a,b)=>{const x=Array.from(a),y=Array.from(b);let l=0,r=0;while(l<x.length&&l<y.length&&x[l]===y[l])l++;while(r<x.length-l&&r<y.length-l&&x[x.length-1-r]===y[y.length-1-r])r++;return [x.slice(l,x.length-r).join(''),y.slice(l,y.length-r).join('')]};
  let [old,added]=diff(prev,next);const now=performance.now();if(!added&&old&&type.startsWith('delete')){this.deleted={old,before:prev,after:next,time:now};return}if(this.deleted&&now-this.deleted.time<150&&this.deleted.after===prev){const replacement=diff(this.deleted.before,next);if(replacement[0]&&replacement[1]) [old,added]=replacement}this.deleted=null;
  const plain=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/g,'').normalize('NFC');const a=plain(old),b=plain(added);let code=null;const pairs={'a:â':'KeyA','e:ê':'KeyE','o:ô':'KeyO','d:đ':'KeyD','a:ă':'KeyW','o:ơ':'KeyW','u:ư':'KeyW','uo:ươ':'KeyW','â:aa':'KeyA','ê:ee':'KeyE','ô:oo':'KeyO','đ:dd':'KeyD'};code=pairs[a+':'+b]||null;
  if(!code&&old&&added&&a===b&&old!==added){const tones={'\u0301':'KeyS','\u0300':'KeyF','\u0309':'KeyR','\u0303':'KeyX','\u0323':'KeyJ'};const mark=Array.from(added.normalize('NFD')).find(c=>tones[c]);if(mark&&!old.normalize('NFD').includes(mark))code=tones[mark]}
  if(!code&&!old&&/^[a-z0-9]$/i.test(added))code=/^[a-z]$/i.test(added)?'Key'+added.toUpperCase():'Digit'+added;
  if(code&&!pending.has(code)&&!this.physical.has(code)&&![...pending].some(c=>c!=='Backspace'&&c!=='Delete'&&c!=='Space'&&!/^(Shift|Control|Alt|Meta)/.test(c)))this.flash(code);
 }
 reset(){this.physical.clear();this.pointers.clear();this.pressedAt.clear();this.pendingCodes.clear();this.deleted=null;this.virtualShift=false;for(const code of this.keys.keys()){this.clearFlash(code);this.sync(code)}}
 activate(code){const k=this.keys.get(code);if(!k)return;const shifted=this.virtualShift||this.physical.has('ShiftLeft')||this.physical.has('ShiftRight');let value=k.value;if(value){if(code.startsWith('Key')){if(shifted!==(this.virtualCaps||this.hardwareCaps))value=k.shift}else if(shifted)value=k.shift||value}
  if(code==='ShiftLeft'||code==='ShiftRight'){this.virtualShift=!this.virtualShift;this.sync('ShiftLeft')}else if(code==='CapsLock'){this.virtualCaps=!this.virtualCaps;this.sync('CapsLock')}else if(this.virtualShift){this.virtualShift=false;this.sync('ShiftLeft')}
  const ev=new CustomEvent('finnie-key',{bubbles:true,cancelable:true,detail:{code,key:value||code,shiftKey:shifted}});if(!this.root.dispatchEvent(ev))return;
  const t=this.target;if(!t||t.disabled||t.readOnly||typeof t.setRangeText!=='function')return;try{t.focus({preventScroll:true});let a=t.selectionStart,b=t.selectionEnd,insert=value,inputType='insertText';if(a===null||b===null)return;
   if(code==='Backspace'){if(a===b&&a>0){const chars=Array.from(t.value.slice(0,a));a-=chars.at(-1).length}insert='';inputType='deleteContentBackward'}else if(code==='Delete'){if(a===b&&b<t.value.length)b+=Array.from(t.value.slice(b))[0].length;insert='';inputType='deleteContentForward'}else if(code==='Enter'){if(t.tagName!=='TEXTAREA')return;insert='\n';inputType='insertLineBreak'}else if(code==='Tab'){insert='\t'}else if(code==='ArrowLeft'||code==='ArrowRight'||code==='Home'||code==='End'){const pos=code==='ArrowLeft'?Math.max(0,a-1):code==='ArrowRight'?Math.min(t.value.length,b+1):code==='Home'?0:t.value.length;t.setSelectionRange(pos,pos);return}else if(!insert)return;
   if(a===b&&!insert)return;const before=new InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType,data:insert||null});if(!t.dispatchEvent(before))return;this.virtualInput=true;try{t.setRangeText(insert,a,b,'end');t.dispatchEvent(new InputEvent('input',{bubbles:true,inputType,data:insert||null}));}finally{this.virtualInput=false}
  }catch(err){console.warn('FINNIE virtual input:',err)}
 }
 destroy(){this.reset();this.observer.disconnect();this.cleanup.forEach(fn=>fn());this.root.replaceChildren()}
}
window.FinnieKeyboard=FinnieKeyboard;
})();
