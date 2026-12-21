(()=>{
const $=id=>document.getElementById(id),data=window.TENON_VIDEO_DATA,assets=data.book,book=$('assembly-book');
const slider = $('depth-slider');
const stops = $('depth-stops');
const contentsButton = $('contents-button'), contentsList = $('contents-list');
const thumbStrip = $('page-dots'), thumbCaption = $('book-thumb-caption');
let hoveredThumb = null;
function setThumbCaption(i){
 if(!thumbCaption)return;
 const entry=assets[i];
 if(!entry)return;
 const counter=document.createTextNode(`${two(i+1)} / ${two(assets.length)}`);
 const sep1=document.createElement('span');sep1.className='book-thumb-sep';sep1.setAttribute('aria-hidden','true');sep1.textContent='·';
 const name=document.createElement('strong');name.textContent=entry.name;
 const sep2=document.createElement('span');sep2.className='book-thumb-sep book-thumb-kind';sep2.setAttribute('aria-hidden','true');sep2.textContent='·';
 const kind=document.createElement('span');kind.className='book-thumb-kind';kind.textContent=entry.input_label;
 thumbCaption.replaceChildren(counter,sep1,name,sep2,kind);
}
function syncThumbs(scroll=true,instant=false){
 const buttons=thumbStrip.querySelectorAll('button');
 buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
 if(hoveredThumb===null)setThumbCaption(index);
 const active=buttons[index];
 if(!scroll||!active||thumbStrip.scrollWidth<=thumbStrip.clientWidth+2)return;
 const pad=8,r=active.getBoundingClientRect(),s=thumbStrip.getBoundingClientRect();
 const offset=r.left<s.left+pad?r.left-(s.left+pad):r.right>s.right-pad?r.right-(s.right-pad):0;
 if(offset)thumbStrip.scrollBy({left:offset,behavior:reduced||instant?'instant':'smooth'});
}
let resumeAfterSeek=false;
let video=$('book-video');
let index=Math.max(0,assets.findIndex(a=>a.id===new URLSearchParams(location.search).get('example'))),changing=false,currentK=null,inView=false;
const two=n=>String(n).padStart(2,'0'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mobile=matchMedia('(max-width:760px)'),template=video.cloneNode(false),prepared=new Map();
template.removeAttribute('id');let warmTimer;
function prepare(next){
 if(prepared.has(next))return prepared.get(next);
 const a=assets[next],revision=a.video_revision?'?v='+a.video_revision:'',clip=template.cloneNode(false);
 clip.muted=true;clip.defaultMuted=true;clip.playsInline=true;clip.loop=false;clip.preload='auto';clip.poster=a.poster+revision;clip.src=a.video+revision;
 const images=[a.input_image,a.poster+revision].map(src=>{const image=new Image();image.src=src;return image.decode().catch(()=>{});});
 const entry={video:clip,images:Promise.all(images)};prepared.set(next,entry);clip.load();return entry;
}
function warmNeighbors(){
 if(changing)return;
 const keep=new Set([index,Math.max(0,index-1),(index+1)%assets.length]);
 for(const next of keep)prepare(next);
 for(const [key,entry]of prepared)if(!keep.has(key)){entry.video.pause();entry.video.removeAttribute('src');entry.video.load();prepared.delete(key);}
}
function queueWarm(){clearTimeout(warmTimer);warmTimer=setTimeout(warmNeighbors,80);}
function bounded(promise,ms=650){return new Promise(resolve=>{const timer=setTimeout(resolve,ms);Promise.resolve(promise).then(()=>{clearTimeout(timer);resolve();},()=>{clearTimeout(timer);resolve();});});}
function firstFrame(clip){
 if(clip.readyState>=2&&!clip.seeking)return Promise.resolve();
 return new Promise(resolve=>{
  const events=['loadeddata','canplay','seeked','error'],done=()=>{clearTimeout(timer);events.forEach(name=>clip.removeEventListener(name,check));resolve();};
  const check=e=>{if(e.type==='error'||(clip.readyState>=2&&!clip.seeking))done();},timer=setTimeout(done,650);
  events.forEach(name=>clip.addEventListener(name,check));
 });
}
function navigation(){
 $('previous-page').disabled=changing||index===0;$('next-page').disabled=changing||index===assets.length-1;$('contents-button').disabled=changing;
 document.querySelectorAll('#page-dots button').forEach(b=>b.disabled=changing);
 slider.disabled=changing;
 book.setAttribute('aria-busy',String(changing));
}
function useVideo(clip){
 if(clip===video)return;
 resumeAfterSeek=false;
 const old=video;old.pause();
 for(const name of ['timeupdate','loadedmetadata','seeked'])old.removeEventListener(name,phase);
 old.removeEventListener('ended',advance);old.removeAttribute('id');
 clip.id='book-video';old.replaceWith(clip);video=clip;
 for(const name of ['timeupdate','loadedmetadata','seeked'])video.addEventListener(name,phase);
 video.addEventListener('ended',advance);
 if(old.readyState>=1&&old.currentTime>0)old.currentTime=0;
}
function play(autoplay){if(autoplay&&inView&&!document.hidden)video.play().catch(()=>{});}
function inventory(cut){
 if(currentK===cut.k)return;currentK=cut.k;$('inventory-count').textContent=cut.k+' parts';
 $('part-list').replaceChildren(...cut.images.map((src,i)=>{const item=document.createElement('div');item.className='part-chip';const image=document.createElement('img');image.src=src;image.alt='Part '+two(i+1);const label=document.createElement('span');label.textContent=two(i+1);item.append(image,label);return item;}));
}
function phase(){
 const a=assets[index],cuts=a.cuts,t=video.currentTime;
 const n=t<2.5?-1:Math.min(cuts.length-1,Math.floor((t-2.5)/3));
 const cut=n<0?cuts.find(c=>c.k===a.default_k):cuts[n];inventory(cut);
 const step=n+1;
 const label=stops.children[step].textContent;
 slider.value=step;
 slider.setAttribute('aria-valuetext',label);
 slider.style.setProperty('--fill',100*step/cuts.length+'%');
 $('depth-label').textContent=label;
 Array.from(stops.children).forEach((stop,i)=>stop.classList.toggle('selected',i===step));
}
function setStops(cutCount){
 const labels=['Textured','Coarse','Medium','Fine','Extra fine'].slice(0,cutCount+1);
 slider.max=cutCount;
 $('granularity-control').style.setProperty('--stops',labels.length);
 stops.replaceChildren(...labels.map(label=>{
  const stop=document.createElement('span');
  stop.textContent=label;
  return stop;
 }));
}
slider.addEventListener('input',()=>{
 const step=Number(slider.value);
 resumeAfterSeek ||= !video.paused;
 video.pause();
 video.currentTime=step===0?0:2.5+(step-1)*3+0.2;
 phase();
});
function finishSeek(){
 if(resumeAfterSeek)play(true);
 resumeAfterSeek=false;
}
for(const event of ['change','pointerup','pointercancel','blur'])slider.addEventListener(event,finishSeek);
function show(next,autoplay=!reduced){
 index=next;const a=assets[index];currentK=null;useVideo(prepare(next).video);video.pause();if(video.currentTime>0)video.currentTime=0;
 $('asset-title').textContent=a.name;
 $('input-image').src=a.input_image;$('input-image').alt=a.name+': '+a.input_label;$('input-label').textContent=a.input_label;
 $('left-page-number').textContent=two(index*2+1);$('right-page-number').textContent=two(index*2+2);
 setStops(a.cuts.length);
 syncThumbs();
 $('contents-list').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
 phase();navigation();play(autoplay);if(!changing)queueWarm();
}
function copyPaper(source){
 const copy=source.cloneNode(true);copy.querySelectorAll('[data-video-book-turn]').forEach(el=>el.remove());
 const originals=[...source.querySelectorAll('video')].filter(el=>!el.closest('[data-video-book-turn]'));
 copy.querySelectorAll('video').forEach((el,i)=>{
  const original=originals[i];let still;
  if(original?.readyState>=2){
   try{still=document.createElement('canvas');still.width=original.videoWidth;still.height=original.videoHeight;still.getContext('2d').drawImage(original,0,0);}catch{still=null;}
  }
  if(!still){still=new Image();still.src=original?.poster||'';}
  still.className='video-book-still';still.style.cssText='display:block;width:100%;height:100%;object-fit:contain;background:#292a36';el.replaceWith(still);
 });
 const list=source.querySelector('.part-list'),copiedList=copy.querySelector('.part-list');
 if(list&&copiedList&&list.scrollTop){
  const inner=document.createElement('div');inner.className='part-list snapshot-inventory';inner.style.cssText=`max-height:none;overflow:visible;transform:translateY(-${list.scrollTop}px);margin-top:0`;
  inner.append(...copiedList.childNodes);copiedList.append(inner);copiedList.style.display='block';copiedList.style.height=list.clientHeight+'px';
 }
 copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));copy.classList.add('book-paper-copy','video-page-copy');copy.inert=true;return copy;
}
function pageTurn(forward){
 const small=mobile.matches,sign=forward?-1:1,animations=[],layer=document.createElement('div'),oldMinimum=book.style.minHeight;
 const height=book.getBoundingClientRect().height;book.style.minHeight=height+'px';
 layer.className='book-turn-layer video-book-turn '+(forward?'turn-forward':'turn-backward')+(small?' video-turn-mobile':'');layer.dataset.videoBookTurn='';layer.setAttribute('aria-hidden','true');layer.inert=true;
 layer.style.perspective=Math.max(2400,book.clientWidth*4.2)+'px';
 let sheet,back;
 if(small){layer.append(copyPaper(book));}
 else{
  const stationary=document.createElement('div');stationary.className='book-turn-static';stationary.append(copyPaper(book.querySelector(forward?':scope > .left-page':':scope > .right-page')));
  sheet=document.createElement('div');sheet.className='book-turn-sheet';
  const front=document.createElement('div');front.className='book-turn-face book-turn-front';front.append(copyPaper(book.querySelector(forward?':scope > .right-page':':scope > .left-page')));
  back=document.createElement('div');back.className='book-turn-face book-turn-back';sheet.append(front,back);layer.append(stationary,sheet);
 }
 book.append(layer);book.classList.add('is-page-turning');
 const lift=small?null:sheet.animate([{transform:'rotateY(0deg)'},{transform:`rotateY(${sign*8}deg)`}],{duration:100,easing:'ease-out',fill:'forwards'});
 if(lift){animations.push(lift);lift.finished.catch(()=>{});}
 const finishOnResize=()=>animations.forEach(a=>{try{a.finish();}catch{}});window.addEventListener('resize',finishOnResize);
 return{
  async finish(){
   if(small){
    const fade=layer.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${sign*18}px)`}],{duration:340,easing:'cubic-bezier(.2,.65,.25,1)',fill:'forwards'});animations.push(fade);await fade.finished;
   }else{
    await lift.finished;
    back.append(copyPaper(book.querySelector(forward?':scope > .left-page':':scope > .right-page')));
    const turn=sheet.animate([{transform:`rotateY(${sign*8}deg)`},{transform:`rotateY(${sign*90}deg)`,offset:.46},{transform:`rotateY(${sign*180}deg)`}],{duration:540,easing:'cubic-bezier(.35,.02,.2,1)',fill:'forwards'});
    animations.push(turn);await turn.finished;
   }
  },
  remove(){window.removeEventListener('resize',finishOnResize);animations.forEach(a=>a.cancel());layer.remove();book.classList.remove('is-page-turning');book.style.minHeight=oldMinimum;}
 };
}
async function turn(next,forward=next>index,autoplay=!reduced){
 if(changing||next<0||next>=assets.length)return;
 setContentsOpen(false);
 if(next===index)return;video.pause();
 const transition=reduced?null:pageTurn(forward);changing=true;navigation();clearTimeout(warmTimer);
 try{
  const entry=prepare(next);await Promise.all([firstFrame(entry.video),bounded(entry.images)]);
  show(next,false);if(transition)await transition.finish();
 }finally{transition?.remove();changing=false;navigation();queueWarm();play(autoplay);}
}
thumbStrip.replaceChildren(...assets.map((entry,i)=>{
 const b=document.createElement('button');
 b.type='button';
 b.className='page-dot';
 b.title=entry.name;
 b.setAttribute('aria-label',`${entry.name} (${i+1} of ${assets.length})`);
 b.setAttribute('aria-current',String(i===index));
 const revision=entry.video_revision?'?v='+entry.video_revision:'';
 const img=document.createElement('img');
 img.src=`assets/public/thumbs/book-${entry.id}.webp${revision}`;
 img.alt='';
 img.width=256;
 img.height=192;
 img.decoding='async';
 img.onerror=()=>{img.onerror=null;img.src=entry.poster+revision;};
 b.append(img);
 b.onclick=()=>turn(i);
 b.onpointerenter=()=>{hoveredThumb=i;setThumbCaption(i);};
 b.onfocus=()=>{hoveredThumb=i;setThumbCaption(i);};
 b.onblur=()=>{hoveredThumb=null;setThumbCaption(index);};
 return b;
}));
thumbStrip.onpointerleave=()=>{hoveredThumb=null;setThumbCaption(index);};
let lastStripWidth=thumbStrip.clientWidth;
new ResizeObserver(()=>{const w=thumbStrip.clientWidth;if(w&&w!==lastStripWidth){lastStripWidth=w;syncThumbs(true,true);}}).observe(thumbStrip);
$('contents-list').replaceChildren(...assets.map((a,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=two(i+1)+' '+a.name;b.onclick=()=>turn(i);li.append(b);return li;}));
function setContentsOpen(open){
 contentsList.hidden=!open;
 contentsButton.setAttribute('aria-expanded',String(open));
}
contentsButton.onclick=()=>setContentsOpen(contentsList.hidden);
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||event.defaultPrevented||contentsList.hidden)return;
 const returnFocus=contentsList.contains(document.activeElement)||document.activeElement===contentsButton;
 setContentsOpen(false);
 if(returnFocus){
   event.preventDefault();
   contentsButton.focus();
 }
});
$('previous-page').onclick=()=>turn(Math.max(0,index-1));$('next-page').onclick=()=>turn(Math.min(assets.length-1,index+1));
const advance=()=>{if(video.ended&&inView&&!document.hidden)turn((index+1)%assets.length,true,true);};
const moveInventory=()=>$(mobile.matches?'mobile-inventory-slot':'inventory-home').append($('inventory'));mobile.addEventListener('change',moveInventory);moveInventory();
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView&&!changing){if(video.ended)advance();else if(!reduced)video.play().catch(()=>{});}else if(!inView)video.pause();},{threshold:.15}).observe($('viewport'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});show(index);
})();
