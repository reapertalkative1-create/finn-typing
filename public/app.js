'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const input=$('typing'), passage=$('passageRows'), dialog=$('dialog');
  const keyboard=new FinnieKeyboard($('keyboard'),{target:input,telexFallback:true,flashMs:75});
  const motion=$('motionToggle'); const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let motionEnabled=!reduced.matches;
  try { const saved=localStorage.getItem('finnie-motion'); if(saved!==null)motionEnabled=saved==='on'; }catch{}
  function updateMotion(){document.body.classList.toggle('motion-off',!motionEnabled);motion.setAttribute('aria-pressed',String(motionEnabled));motion.querySelector('.motion-on-icon').hidden=!motionEnabled;motion.querySelector('.motion-off-icon').hidden=motionEnabled;}
  motion.addEventListener('click',()=>{motionEnabled=!motionEnabled;updateMotion();try{localStorage.setItem('finnie-motion',motionEnabled?'on':'off')}catch{}});updateMotion();
  function syncKeyboard(){keyboard.lastValue=input.value;keyboard.deleted=null;keyboard.pendingCodes.clear();}

  const passages=[
    ['Mỗi ngày là một cơ hội để học hỏi và làm việc tốt hơn. Hãy giữ tinh thần vui vẻ và chăm chỉ. Buổi sáng, tôi thường đọc sách và chuẩn bị công việc cho ngày mới.','Bầu trời trong xanh và những con sóng nhẹ mang đến cảm giác bình yên. Chúng ta cùng nhau học tập, làm việc và chăm sóc gia đình.','Một thói quen tốt bắt đầu từ những việc nhỏ. Hãy dành thời gian luyện tập mỗi ngày để tiến bộ từng bước.'],
    ['Thành công không đến từ may mắn mà đến từ sự kiên trì, kỷ luật và nỗ lực bền bỉ mỗi ngày. Trong công việc, sự chính xác và tinh thần trách nhiệm giúp chúng ta xây dựng niềm tin với đồng nghiệp.','Khi biết lắng nghe và chia sẻ, mọi người có thể phối hợp hiệu quả hơn. Mỗi thử thách đều đem lại cơ hội để khám phá những khả năng mới của bản thân.','Một môi trường làm việc tích cực khuyến khích tinh thần hợp tác và sự sáng tạo. Việc quản lý thời gian hợp lý giúp chúng ta hoàn thành nhiệm vụ đúng tiến độ.'],
    ['Khả năng thích nghi với những thay đổi, tư duy phản biện và kỹ năng giao tiếp hiệu quả là nền tảng quan trọng của sự phát triển bền vững. Những trải nghiệm thực tiễn giúp mỗi người nhận thức sâu sắc hơn về giá trị của sự hợp tác, tính chuyên nghiệp và khả năng giải quyết vấn đề.','Trong quá trình chuyển đổi số, việc phân tích thông tin một cách khách quan và bảo đảm tính chính xác của dữ liệu đóng vai trò thiết yếu. Chúng ta cần chủ động cập nhật kiến thức, đồng thời xây dựng quy trình kiểm tra minh bạch.','Sự kết hợp giữa tư duy hệ thống, khả năng quản trị rủi ro và năng lực thích ứng giúp tổ chức phát triển ổn định trong bối cảnh thị trường biến động.']
  ];
  const common='tôi bạn chúng ta người nhà ngày tháng năm việc làm học đi đến về có không được là của và trong ngoài trên dưới trước sau một hai ba nhiều ít rất cũng đang sẽ đã mới cũ tốt đẹp vui buồn sáng chiều tối hôm nay mai đây đó này kia biết nghĩ nói nghe nhìn đọc viết ăn uống sống yêu thương thời gian công việc gia đình bạn bè trường lớp đường phố thành phố đất nước thế giới cuộc sống mỗi lần luôn thường cùng nhau giúp cần muốn phải thể nào vì sao khi nếu nhưng hoặc với cho từ bằng theo giữa lại còn hơn nhất đúng sai nhanh chậm lớn nhỏ cao thấp xa gần mở đóng tìm hiểu hỏi đáp giữ lấy đưa nhận gửi chờ gặp chạy đứng ngồi nghỉ chơi sách bàn ghế cửa phòng cây hoa trời mưa nắng gió biển núi sông xanh đỏ trắng vàng đen tiếng chữ câu chuyện lời cảm ơn xin lỗi'.split(' ');
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('vi',{granularity:'grapheme'}):null;
  const graphemes=s=>segmenter?Array.from(segmenter.segment(s.normalize('NFC')),x=>x.segment):Array.from(s.normalize('NFC'));
  const split=s=>s.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
  let words=[], done=[], current='', composing=false, startAt=null, endAt=null, timer=null, nodes=[];
  const duration=()=>Number($('duration').value);
  function build(){let bank=[...new Set([...common,...split(passages[0].join(' ').toLocaleLowerCase('vi')).map(w=>w.replace(/[.,!?;:]/gu,''))])];bank=bank.filter(w=>graphemes(w).length<=4);const pool=bank.slice();let output=[];while(output.length<600){const shuffled=pool.slice();for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}output.push(...shuffled);}return output.slice(0,600);}
  // Credit only complete, exact submitted words. Spaces do not earn points.
  function scoreWord(typed,target,committed=false){
    const a=graphemes(typed),b=graphemes(target),exact=typed.normalize('NFC')===target.normalize('NFC');
    if(committed)return {good:exact?b.length:0,bad:exact?0:Math.max(a.length,b.length),exact};
    const prefix=a.length<=b.length&&a.every((c,i)=>c===b[i]);
    return {good:0,bad:prefix?0:a.length,exact};
  }
  function stats(){let good=0,bad=0,right=0,wrong=0;for(let i=0;i<done.length;i++){const s=scoreWord(done[i].text,words[i],true);good+=s.good;bad+=s.bad;s.exact?right++:wrong++;}if(!composing&&current&&done.length<words.length)bad+=scoreWord(current,words[done.length]).bad;const sec=startAt===null?0:Math.max(0,Math.min(duration(),((endAt??performance.now())-startAt)/1000));return {good,bad,right,wrong,sec,remaining:Math.max(0,Math.ceil(duration()-sec)),speed:sec>=1?Math.round(good*12/sec):0,accuracy:good+bad?Math.round(good*100/(good+bad)):0};}
  function metrics(){const s=stats();$('time').textContent=s.remaining;$('speed').textContent=s.speed;$('accuracy').textContent=s.accuracy+'%';$('correct').textContent=s.good;$('wrong').textContent=s.bad;return s;}
  // Keep the reference text fixed: excess input is reported separately, not appended to the sample.
  function renderWord(i){
    const el=nodes[i];if(!el)return;
    const entry=done[i],active=i===done.length&&endAt===null;
    const target=graphemes(words[i]),typed=graphemes(entry?.text??(active?current:''));
    const excess=Math.max(0,typed.length-target.length);
    el.className='word'+(active?' current':entry?entry.text===words[i]?' completed':' incorrect':'')+(excess?' has-extra':'');
    const frag=document.createDocumentFragment();
    for(let j=0;j<target.length;j++){
      const span=document.createElement('span');
      span.className='letter '+(entry?(entry.text===words[i]?'good':'bad'):j<typed.length?(active&&composing?'composing':typed[j]===target[j]?'pending':'bad'):'pending');
      span.textContent=target[j];frag.append(span);
    }
    el.replaceChildren(frag);
    if(excess)el.title='Gõ thừa '+excess+' ký tự';else el.removeAttribute('title');
    if(active){
      const notice=$('notice');notice.classList.toggle('extra-notice',excess>0&&!composing);
      if(excess&&!composing){
        const preview=typed.slice(target.length,target.length+12).join('');
        notice.textContent='Gõ thừa '+excess+' ký tự: '+preview+(excess>12?'…':'');
      }else notice.textContent='Gõ từng từ rồi nhấn Space để chuyển từ.';
    }
  }
  function align(){
    const node=nodes[Math.min(done.length,nodes.length-1)];if(!node)return;
    const p=passage.getBoundingClientRect(),c=node.getBoundingClientRect();
    const top=c.top-p.top+passage.scrollTop;
    if(c.top<p.top-1||c.bottom>p.bottom+1)passage.scrollTop=top;
  }
  function renderAll(){const frag=document.createDocumentFragment();nodes=words.map((w,i)=>{const el=document.createElement('span');el.className='word';el.textContent=w;frag.append(el,document.createTextNode(' '));return el;});passage.replaceChildren(frag);passage.scrollTop=0;$('notice').classList.remove('extra-notice');if(words.length)renderWord(0);metrics();}
  // Expand only the practice text; preserve keyboard size and complete visible rows.
  const practicePanel=$('passage'), shell=document.querySelector('.shell');
  function practiceLayout(budget,maxFont,baseFont){
    const minFont=Math.max(baseFont,Math.min(24,maxFont));
    let lines=2;
    for(let n=3;n<=4;n++){if(budget>=n*1.5*Math.max(minFont,maxFont-4))lines=n;}
    return {lines,font:Math.max(baseFont,Math.min(maxFont,Math.floor(budget/(lines*1.5))))};
  }
  function fitPractice(){
    practicePanel.style.removeProperty('--practice-font');
    practicePanel.style.removeProperty('--practice-lines');
    if(window.innerWidth>=1000){
      const baseFont=parseFloat(getComputedStyle(practicePanel).fontSize);
      const budget=passage.clientHeight+window.innerHeight-shell.getBoundingClientRect().bottom-12;
      const maxFont=Math.max(baseFont,Math.min(38,Math.max(28,Math.round(window.innerWidth*.019))));
      const {lines,font}=practiceLayout(budget,maxFont,baseFont);
      practicePanel.style.setProperty('--practice-font',font+'px');
      practicePanel.style.setProperty('--practice-lines',String(lines));
      // Account for browser rounding and wrapped controls, without shrinking the keyboard.
      if(shell.getBoundingClientRect().bottom>window.innerHeight-2){
        practicePanel.style.removeProperty('--practice-font');
        practicePanel.style.removeProperty('--practice-lines');
      }
    }
    align();
  }
  let layoutFrame=0;
  function queuePracticeLayout(){cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(fitPractice);}
  function focus(){if(!input.disabled)input.focus({preventScroll:true});}
  function reset(fresh=false){clearInterval(timer);timer=null;startAt=endAt=null;done=[];current='';composing=false;input.value='';keyboard.reset();syncKeyboard();if(fresh||!words.length)words=build();input.disabled=!words.length;$('notice').textContent='Gõ từng từ rồi nhấn Space để chuyển từ.';renderAll();}
  function tick(){if(metrics().remaining===0)finish();}
  function start(){if(startAt!==null||!words.length)return;startAt=performance.now();timer=setInterval(tick,100);}
  function showResult(){const s=metrics();const values={rSpeed:s.speed,rAccuracy:s.accuracy+'%',rTime:s.sec.toFixed(1)+' giây',rRight:s.right,rWrong:s.wrong,rGood:s.good,rBad:s.bad,resultStatus:endAt!==null?'Đã hoàn thành bài đánh máy':startAt!==null?'Kết quả tạm thời – thời gian vẫn chạy':'Chưa bắt đầu bài đánh máy'};for(const [id,value] of Object.entries(values))$(id).textContent=value;if(!dialog.open)dialog.showModal();}
  function finish(){if(startAt===null||endAt!==null)return;endAt=performance.now();clearInterval(timer);timer=null;composing=false;if(current&&done.length<words.length){const i=done.length;done.push({text:current,space:false});current='';renderWord(i);}input.value='';syncKeyboard();input.disabled=true;metrics();$('notice').classList.remove('extra-notice');$('notice').textContent='Đã hoàn thành bài đánh máy.';showResult();}
  function changed(){if(endAt!==null||!words.length||composing)return;const raw=input.value.normalize('NFC');if(raw.trim()&&startAt===null)start();if(startAt!==null&&stats().remaining===0){finish();return;}const parts=raw.split(/\s+/u);const tail=parts.pop()??'';for(const text of parts){if(!text||done.length>=words.length)continue;const i=done.length;done.push({text,space:i<words.length-1});renderWord(i);}current=done.length<words.length?tail:'';if(input.value!==current){input.value=current;syncKeyboard();}if(done.length>=words.length){finish();return;}renderWord(done.length);align();metrics();}
  input.addEventListener('compositionstart',()=>{if(input.disabled)return;composing=true;});
  input.addEventListener('input',e=>{if(endAt!==null)return;if(composing||e.isComposing){current=input.value.normalize('NFC');if(current)start();renderWord(done.length);align();return;}changed();});
  input.addEventListener('compositionend',()=>{composing=false;if(endAt===null)changed();});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!composing&&e.keyCode!==229){e.preventDefault();if(input.value.trim()){input.value+=' ';changed();syncKeyboard();}}});
  $('keyboard').addEventListener('finnie-key',e=>{if(e.detail.code==='Enter'&&!input.disabled&&!composing){e.preventDefault();if(input.value.trim()){input.value+=' ';changed();syncKeyboard();}focus();}});
  for(const ev of ['paste','drop'])input.addEventListener(ev,e=>e.preventDefault());
  input.addEventListener('beforeinput',e=>{if(e.inputType==='insertFromPaste'||e.inputType==='insertFromDrop')e.preventDefault();});
  $('reset').addEventListener('click',()=>{reset();focus();});$('refresh').addEventListener('click',()=>{reset(true);focus();});$('duration').addEventListener('change',()=>{reset();focus();});
  $('result').addEventListener('click',showResult);$('close').addEventListener('click',()=>dialog.close());$('resultBack').addEventListener('click',()=>dialog.close());$('retry').addEventListener('click',()=>{dialog.close();reset();focus();});dialog.addEventListener('close',focus);window.addEventListener('resize',queuePracticeLayout);
  // Focus before the native default action, without synthesizing text or altering IME.
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||input.disabled||dialog.open||document.activeElement===input||!words.length)return;
    const active=document.activeElement;
    if(active?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'))return;
    if(e.metaKey||((e.ctrlKey||e.altKey)&&!e.getModifierState('AltGraph')))return;
    const printable=typeof e.key==='string'&&Array.from(e.key).length===1;
    const imeKey=(e.isComposing||e.keyCode===229||e.key==='Process'||e.key==='Unidentified')&&/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote)$/.test(e.code);
    if(!printable&&!imeKey)return;
    if(e.key===' '&&active?.closest('button, a[href], [role="button"]'))return;
    focus();
  },true);
  reset(true);
  fitPractice();
  const layoutObserver=new ResizeObserver(queuePracticeLayout);
  layoutObserver.observe($('keyboard'));
  // Desktop is ready to type immediately; avoid opening the mobile software keyboard.
  if(!window.matchMedia('(pointer: coarse)').matches)focus();
})();
