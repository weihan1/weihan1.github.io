(()=>{
const $=id=>document.getElementById(id),data=window.TENON_VIDEO_DATA.robotics,video=$('robot-video');
video.src=data.video;video.poster=data.poster;
video.muted=true;video.defaultMuted=true;video.playsInline=true;
const fixedSpeed=()=>{video.defaultPlaybackRate=2;if(video.playbackRate!==2)video.playbackRate=2;};fixedSpeed();
for(const event of ['loadedmetadata','play','ratechange'])video.addEventListener(event,fixedSpeed);
const host=$('robot-assets');host.replaceChildren();
for(const asset of data.assets){
 const card=document.createElement('article');card.className='robot-asset';card.dataset.asset=asset.id;card.setAttribute('aria-current','false');const title=document.createElement('span');title.className='robot-asset-title';const name=document.createElement('strong');name.textContent=asset.name;const k=document.createElement('small');k.textContent='K = '+asset.k;title.append(name,k);const images=document.createElement('div');images.className='robot-asset-images';
 for(const [file,caption]of [[asset.input,'Partial point cloud'],[asset.parts,'Generated parts']]){const item=document.createElement('span');item.className='robot-asset-image';const image=document.createElement('img');image.src=file;image.alt=asset.name+': '+caption.toLowerCase();image.loading='lazy';image.width=600;image.height=450;const label=document.createElement('span');label.textContent=caption;item.append(image,label);images.append(item);}const tasks=document.createElement('span');tasks.className='robot-asset-tasks';tasks.textContent=asset.chapter_ids.length+' interaction'+(asset.chapter_ids.length===1?'':'s');card.append(title,images,tasks);host.append(card);
}
const update=()=>{const chapter=data.chapters.find(c=>video.currentTime>=c.start&&video.currentTime<c.end);host.querySelectorAll('[data-asset]').forEach(card=>card.setAttribute('aria-current',String(card.dataset.asset===chapter?.asset)));};
for(const event of ['timeupdate','seeked','play'])video.addEventListener(event,update);
$('robotics-viewer').dataset.ready='true';
let inView=false,pausedByPage=false,userPaused=false;
function syncPlayback(){
 if(inView&&!document.hidden){if(!userPaused&&!video.ended)video.play().catch(()=>{});}
 else if(!video.paused){pausedByPage=true;video.pause();}
}
video.addEventListener('pause',()=>{if(pausedByPage){pausedByPage=false;return;}if(!video.ended)userPaused=true;});
video.addEventListener('play',()=>{userPaused=false;});
new IntersectionObserver(entries=>{const entry=entries[0];inView=entry.isIntersecting&&entry.intersectionRatio>=.25;syncPlayback();},{threshold:[0,.25]}).observe(video);
document.addEventListener('visibilitychange',syncPlayback);
})();
