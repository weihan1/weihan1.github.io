(()=>{
const $=id=>document.getElementById(id),figure=$('method-figure');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const compact=matchMedia('(max-width:1000px)');
const palette=['#bba5e4','#84c4ca','#dfad89','#c4cb8c','#d593ae','#8baed8','#d2bd91','#8cbca4','#b9a1bf','#cba29a','#94a8cb','#d7b1d3','#a5c6b3','#c4b7da','#a6c8db'];
let input='image',stage=0,k=8,output='features',data=window.TENON_VIDEO_DATA.method,views=[],visible=false,queued=false,drawing=false,walkTimer=null,hoveredPart=null;

const details=[
  ()=>({label:'OBSERVATION',title:'Start with what you can see.',copy:input==='image'?'A frozen DINOv3 encoder turns the image into patch tokens. These tokens condition both flow stages through cross-attention, guiding the generated shape and its part structure.':'A frozen Utonia encoder extracts features from the visible 3D points. Learned conditioning layers supply these features and spatial information to the flows. The points are expressed in the canonical object frame.'}),
  ()=>({label:'CONDITIONAL GENERATION',title:'Generate one shared representation.',copy:'Two conditional flow stages first generate the sparse latent support, then its co-latent features. The representation is shared across the object; there is no separate generation stage for each part.'}),
  ()=>({label:'STRUCTURED CO-LATENT',title:'One representation, two kinds of information.',copy:'The sparse co-latent jointly encodes geometry and part membership. The occupied cells show its spatial structure. Feature colors are a PCA visualization, rather than semantic part labels.'}),
  ()=>({label:'SHARED DECODING',title:'Recover shape and membership together.',copy:'A shared decoder reconstructs geometry and predicts a continuous membership embedding at each active voxel. During training, the part objective brings embeddings from the same part together and separates different parts.'}),
  ()=>({label:'PART EXTRACTION',title:'Choose the decomposition afterward.',copy:`Ward clustering groups similar embeddings with spatial adjacency constraints. At K = ${k}: ${data?.cut_descriptions?.[k]||'choose a coarser or finer grouping.'} The partition changes, while the ${data?.faces.toLocaleString()||'13,906'}-face surface stays fixed. Generation does not need to run again.`})
];

function stopWalk(){
  clearTimeout(walkTimer);walkTimer=null;figure.classList.remove('is-playing');
}

function queueWalk(delay=4200){
  stopWalk();
  if(!visible||document.hidden||reduced)return;
  figure.classList.add('is-playing');
  walkTimer=setTimeout(()=>{
    walkTimer=null;const next=(stage+1)%5;
    if(next===0||next===3||next===4)setOutput(next===4?'parts':'features',true);
    setStage(next,true);queueWalk();
  },delay);
}

function setStage(next,automatic=false,head=null){
  if(!automatic)queueWalk(10000);stage=next;
  figure.querySelector('.method-inspector').setAttribute('aria-live',automatic?'off':'polite');
  document.querySelectorAll('[data-method-stage]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.methodStage)===stage)));
  document.querySelectorAll('[data-method-node]').forEach(node=>node.classList.toggle('is-active',Number(node.dataset.methodNode)===stage));
  document.querySelectorAll('[data-method-head]').forEach(button=>button.setAttribute('aria-pressed',String(head===button.dataset.methodHead)));
  figure.dataset.head=head||'';
  const text=details[stage]();
  if(head==='geometry')Object.assign(text,{title:'The geometry head defines the surface.',copy:'The geometry branch reconstructs O-Voxel geometry, which is converted into a triangle mesh. This is the surface being partitioned: changing the requested part count does not change its vertices or faces.'});
  if(head==='embedding')Object.assign(text,{title:'The part head predicts membership features.',copy:'The part head predicts a continuous embedding at each active voxel. Similarity between embeddings encodes which regions belong together. PCA colors make these high-dimensional features visible; clustering converts the features into discrete parts.'});
  $('method-detail-kicker').textContent=text.label;$('method-detail-title').textContent=text.title;$('method-detail-copy').textContent=text.copy;
  updateWires();
}

function selectInput(mode){
  input=mode;figure.dataset.input=input;document.querySelectorAll('[data-method-input]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.methodInput===input)));
  $('method-input-image').src=`assets/method/input-${input==='image'?'image':'points'}.webp`;
  $('method-input-image').alt=input==='image'?'The paper’s toaster image condition':'Partial point cloud of the paper’s toaster example';
  $('method-encoder-name').textContent=input==='image'?'DINOv3':'Utonia';
  $('method-token-name').textContent=input==='image'?'Image patch tokens':'Point features + position';
  setStage(0);
}

// Ports always finish perpendicular to their module edge. A shared trunk
// branches into the decoder heads, instead of two overlapping S-curves.
function updateWires(){
  const root=$('pipeline-layout'),rect=root.getBoundingClientRect();if(!rect.width)return;
  $('pipeline-wires').setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
  const point=(element,side,fraction=.5)=>{
    const b=element.getBoundingClientRect();
    return {x:b.left-rect.left+(side==='left'?-6:side==='right'?b.width+2:b.width*fraction),y:b.top-rect.top+(side==='top'?-6:side==='bottom'?b.height+2:b.height*fraction)};
  };
  const rounded=points=>{
    let path=`M ${points[0].x} ${points[0].y}`;
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1],ab=Math.hypot(b.x-a.x,b.y-a.y),bc=Math.hypot(c.x-b.x,c.y-b.y),r=Math.min(7,ab/2,bc/2);
      if(!ab||!bc)continue;
      path+=` L ${b.x+(a.x-b.x)*r/ab} ${b.y+(a.y-b.y)*r/ab} Q ${b.x} ${b.y} ${b.x+(c.x-b.x)*r/bc} ${b.y+(c.y-b.y)*r/bc}`;
    }
    const end=points.at(-1);return path+` L ${end.x} ${end.y}`;
  };
  const elbow=(a,b)=>{if(Math.abs(a.y-b.y)<8)return [a,{x:b.x,y:a.y}];const x=(a.x+b.x)/2;return [a,{x,y:a.y},{x,y:b.y},b];};
  const encoder=$('method-encoder-port'),flow=$('method-flow-port'),latent=$('method-latent-host'),latentNode=latent.closest('.pipeline-node'),geo=$('method-geometry-head'),emb=$('method-embedding-head'),result=$('method-output-host');
  const group=$('method-connections');group.replaceChildren();
  const add=(points,stages,decoder=false,arrow=true)=>{
    points=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.01);
    if(points.length<2)return;
    const ns='http://www.w3.org/2000/svg',link=document.createElementNS(ns,'g');
    link.classList.add('connection-link');if(decoder)link.classList.add('decoder-connection');if(stages.includes(stage))link.classList.add('is-active');
    const path=document.createElementNS(ns,'path'),shaft=points.map(p=>({...p}));
    path.classList.add('connection');if(!arrow)path.classList.add('connection-trunk');if(stages.includes(stage))path.classList.add('is-active');
    let tip;
    if(arrow){
      const end=points.at(-1),previous=[...points].slice(0,-1).reverse().find(p=>Math.hypot(end.x-p.x,end.y-p.y)>.01);
      const length=Math.hypot(end.x-previous.x,end.y-previous.y),dx=(end.x-previous.x)/length,dy=(end.y-previous.y)/length;
      const head=Math.min(6,length*.7),width=head*2.8/6,base={x:end.x-dx*head,y:end.y-dy*head};shaft[shaft.length-1]=base;
      tip=document.createElementNS(ns,'polygon');tip.classList.add('connection-tip');
      tip.setAttribute('points',`${end.x},${end.y} ${base.x-dy*width},${base.y+dx*width} ${base.x+dy*width},${base.y-dx*width}`);
    }
    // Stop at the arrowhead base: a round line cap must never cover the point.
    path.setAttribute('d',rounded(shaft));link.append(path);if(tip)link.append(tip);group.append(link);
  };
  add(elbow(point(encoder,'right'),point(flow,'left',.75)),[0,1]);
  if(compact.matches){
    const a=point(flow,'bottom'),b=point(latentNode,'top'),y=(a.y+b.y)/2;
    add([a,{x:a.x,y},{x:b.x,y},b],[1,2]);
    const start=point(latent,'bottom'),g=point(geo,'left'),e=point(emb,'left'),x=g.x-12,y2=start.y+12;
    add([start,{x:start.x,y:y2},{x,y:y2},{x,y:g.y}],[2,3],true,false);
    add([{x,y:g.y},g],[2,3],true);
    add([{x,y:g.y},{x,y:e.y},e],[2,3],true);
  }else{
    add(elbow(point(flow,'right'),point(latent,'left')),[1,2]);
    const a=point(latent,'right'),g=point(geo,'left'),e=point(emb,'left'),x=(a.x+g.x)/2,hub={x,y:a.y};
    add([a,hub],[2,3],true,false);
    add([hub,{x,y:g.y},g],[2,3],true);
    add([hub,{x,y:e.y},e],[2,3],true);
  }
  add(elbow(point(geo,'right'),point(result,'left',.25)),[3,4],true);
  add(elbow(point(emb,'right'),point(result,'left',.75)),[3,4],true);
}

function observeWires(){
  const root=$('pipeline-layout'),observer=new ResizeObserver(updateWires);
  [root,...root.querySelectorAll('.pipeline-node,.method-webgl-view,.method-head,.method-encoder,.method-flow-module')].forEach(el=>observer.observe(el));
  compact.addEventListener('change',updateWires);
  document.fonts.ready.then(updateWires);
}

function scheduleRender(){
  if(queued||drawing||!visible||!views.length)return;
  queued=true;requestAnimationFrame(()=>{
    queued=false;if(!visible)return;drawing=true;let moving=false;
    try{for(const view of views){moving=view.controls.update()||moving;view.draw();}}
    finally{drawing=false;}
    if(moving)scheduleRender();
  });
}


function setOutput(next,automatic=false){output=next;$('method-output-canvas').src='assets/method/'+(next==='parts'?'parts-'+k:'features')+'.webp';$('method-output-label').textContent=next==='parts'?'Partition · K = '+k:'Part embeddings · PCA';document.querySelectorAll('[data-method-output]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.methodOutput===next)));if(!automatic)setStage(next==='parts'?4:3);}
function selectK(next){k=next;document.querySelectorAll('[data-method-k]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.methodK)===k)));setOutput('parts');}
document.querySelectorAll('[data-method-input]').forEach(b=>b.onclick=()=>selectInput(b.dataset.methodInput));
document.querySelectorAll('[data-method-stage]').forEach(b=>b.onclick=()=>setStage(Number(b.dataset.methodStage)));
document.querySelectorAll('[data-method-head]').forEach(b=>b.onclick=()=>{if(b.dataset.methodHead==='embedding'){setOutput('features',true);setStage(3,false,'embedding');}else setStage(3,false,'geometry');});
document.querySelectorAll('[data-method-output]').forEach(b=>b.onclick=()=>setOutput(b.dataset.methodOutput));
document.querySelectorAll('[data-method-k]').forEach(b=>b.onclick=()=>selectK(Number(b.dataset.methodK)));
figure.querySelectorAll('.method-model-loading').forEach(el=>el.hidden=true);figure.dataset.ready='true';
observeWires();
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)queueWalk();else stopWalk();},{rootMargin:'150px'}).observe(figure);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalk();else queueWalk();});setStage(0,true);setOutput('features',true);

})();
