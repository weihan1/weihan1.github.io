(()=>{
const $=id=>document.getElementById(id),base='assets/benchmarks/',reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const catalog=window.TENON_VIDEO_DATA.benchmarks,numbers=window.TENON_VIDEO_DATA.numbers;
const methodColors={ours:'#c4a7ed',partfield:'#7dadbf',partsam:'#b9bd83',p3sam:'#c596a4',trellis_partfield:'#7dadbf',partcrafter:'#c693a3',omnipart:'#8cb9a5',partpacker:'#d2ae7f'};
const datasetNames={physx:'PhysX-Mobility',simready:'SimReady',partobjaverse:'PartObjaverse-Tiny'};
let task='vae',dataset='all',exampleDataset='all',setting='GT-K',group='parts',asset,inView=false,resumeAfterReference=false;const saved={};
const node=(tag,classes,text)=>{const el=document.createElement(tag);if(classes)el.className=classes;if(text!==undefined)el.textContent=text;return el;},format=(v,c)=>v.toFixed(c.decimals),video=$('bench-video');
video.loop=false;
function rankAt(rows,index,direction){
  const unique=[...new Set(rows.map(r=>r.values[index]))].sort((a,b)=>direction==='lower'?a-b:b-a);
  return value=>unique.indexOf(value);
}

function renderCharts(){
  if(!numbers)return;const table=numbers[task],charts=$('bench-charts');charts.replaceChildren();charts.classList.toggle('generation-charts',task==='generation');
  $('bench-legend').replaceChildren(...table.rows.map(row=>{const item=node('span');item.style.setProperty('--method-color',methodColors[row.id]);item.append(node('i'),document.createTextNode(row.id==='ours'?'TENON (ours)':row.name));return item;}));
  const selected=table.columns.map((column,index)=>({column,index})).filter(({column})=>task==='vae'?column.setting===setting&&(dataset==='all'||column.dataset===dataset):column.group===group);
  for(const {column,index} of selected){
    const chart=node('article','bench-chart'),name=task==='vae'?table.datasets.find(d=>d.id===column.dataset).name:column.name;
    chart.append(node('h4','',name));
    const context=task==='vae'?`${column.setting} · face-based mIoU (%) · higher is better`:`${group==='parts'?'Part-level':'Whole-object'} geometry · ${column.direction==='lower'?'lower':'higher'} is better`;
    chart.append(node('p','bench-chart-context',context));const bars=node('div','bench-chart-bars');
    const maximum=task==='vae'?(column.setting==='GT-K'?70:80):column.name.startsWith('F1')?1:Math.ceil(Math.max(...table.rows.map(r=>r.values[index]))*11)/10;
    const minimum=task==='vae'?(column.setting==='Best-K'?(column.dataset==='simready'?40:50):(table.rows.every(row=>row.values[index]>=50)?50:0)):0;
    chart.dataset.axisMin=minimum;chart.dataset.axisMax=maximum;
    for(const row of table.rows){
      const value=row.values[index],bar=node('div','bench-bar-row'+(row.id==='ours'?' is-ours':''));bar.tabIndex=0;bar.setAttribute('role','img');bar.dataset.method=row.id;bar.dataset.value=value;
      bar.style.setProperty('--method-color',methodColors[row.id]);bar.style.setProperty('--bar-width',`${Math.max(0,Math.min(100,(value-minimum)/(maximum-minimum)*100))}%`);
      const label=node('div','bench-bar-label');label.append(node('span','',row.id==='ours'?'TENON (ours)':row.name),node('strong','',format(value,column)));
      const track=node('div','bench-bar-track');track.append(node('div','bench-bar-fill'));
      const detail=`${row.name} · ${task==='vae'?name+' · '+column.setting:context.split(' · ')[0]} · ${column.name}: ${format(value,column)}`;
      bar.setAttribute('aria-label',detail);bar.append(label,track,node('span','bench-bar-tooltip',detail));bars.append(bar);
    }
    const axis=node('div','bench-chart-axis');axis.append(node('span','',String(minimum)),node('span','',String(maximum)));chart.append(bars,axis);charts.append(chart);
  }
  $('bench-download').href=base+task+'-results.csv';renderTable();
}

function renderTable(){
  const data=numbers[task],wrap=node('div','bench-table-scroll'),table=node('table','bench-table'),head=node('thead'),groups=node('tr'),method=node('th','','Method');method.rowSpan=2;method.scope='col';groups.append(method);
  const labels=task==='vae'?['PhysX-Mobility · 438 assets','SimReady · 86 assets']:['Whole-object geometry','Part-level geometry'];
  labels.forEach(label=>{const cell=node('th','',label);cell.colSpan=task==='vae'?2:3;cell.scope='colgroup';groups.append(cell);});
  const columns=node('tr');data.columns.forEach(c=>{const cell=node('th','',task==='vae'?c.setting+' mIoU (%)':c.name+(c.direction==='lower'?' · lower':' · higher'));cell.scope='col';columns.append(cell);});head.append(groups,columns);
  const body=node('tbody'),ranks=data.columns.map((c,i)=>rankAt(data.rows,i,c.direction));
  for(const row of data.rows){const tr=node('tr',row.id==='ours'?'is-ours':'');tr.append(node('td','',row.id==='ours'?'TENON (ours)':row.name));row.values.forEach((v,i)=>{const rank=ranks[i](v),cell=node('td',rank===0?'best':rank===1?'second':'',format(v,data.columns[i]));tr.append(cell);});body.append(tr);}
  table.append(head,body);wrap.append(table);$('bench-table-body').replaceChildren(wrap);
}

function renderSettings(){
  const options=task==='vae'?['GT-K','Best-K']:['parts','whole'];$('bench-settings').replaceChildren();
  for(const option of options){const b=node('button','',task==='vae'?option:option==='parts'?'Part-level geometry':'Whole-object geometry');b.type='button';b.setAttribute('aria-pressed',String(option===(task==='vae'?setting:group)));b.onclick=()=>{if(task==='vae')setting=option;else group=option;renderSettings();renderCharts();};$('bench-settings').append(b);}
  const select=$('bench-dataset');select.replaceChildren();
  const datasets=task==='vae'?[['all','All datasets'],['physx','PhysX-Mobility'],['simready','SimReady']]:[['all','Combined test set · 406 assets']];
  for(const [value,label] of datasets){const option=node('option','',label);option.value=value;select.append(option);}select.value=dataset;
}


function availableExamples(){return catalog.examples[task].filter(a=>exampleDataset==='all'||a.dataset===exampleDataset);}
function filters(){
 const host=$('bench-example-filter');host.replaceChildren();
 for(const id of ['all',...new Set(catalog.examples[task].map(a=>a.dataset))]){const count=catalog.examples[task].filter(a=>id==='all'||a.dataset===id).length,b=node('button','',`${id==='all'?'All examples':datasetNames[id]} · ${count}`);b.type='button';b.dataset.exampleDataset=id;b.setAttribute('aria-pressed',String(id===exampleDataset));b.onclick=()=>{exampleDataset=id;filters();const examples=availableExamples();if(!examples.includes(asset))show(examples[0]);else examplesUI();};host.append(b);}
}
function examplesUI(){
 const strip=$('bench-examples'),scroll=strip.scrollLeft;strip.replaceChildren();
 for(const a of availableExamples()){const b=node('button','bench-example');b.type='button';b.dataset.benchExample=a.id;b.setAttribute('aria-pressed',String(a===asset));const im=node('img');im.src=base+a.input;im.alt='';im.width=70;im.height=60;im.loading='lazy';const label=node('span');label.append(node('strong','',a.name),node('small','',datasetNames[a.dataset]+` · GT K=${a.gt_k}`));b.append(im,label);b.onclick=()=>show(a);strip.append(b);}strip.scrollLeft=scroll;
 const selected=strip.querySelector('[aria-pressed=true]');if(selected){const r=selected.getBoundingClientRect(),s=strip.getBoundingClientRect(),offset=r.left<s.left?r.left-s.left:r.right>s.right?r.right-s.right:0;if(offset)strip.scrollBy({left:offset,behavior:reduced?'instant':'smooth'});}
}
function show(a,autoplay=!reduced){
 asset=a;saved[task]=a.id;const revision=a.video_revision?'?v='+a.video_revision:'';video.pause();video.poster=a.poster+revision;video.src=a.video+revision;video.load();
 $('bench-viewer-title').textContent=a.name;$('bench-example-dataset').textContent=datasetNames[a.dataset];
 $('bench-example-protocol').hidden=task==='vae';
 $('bench-example-protocol').textContent=task==='generation'?'The same input image conditions all methods. TENON, TRELLIS.2 + PartField and PartCrafter receive GT-K; OmniPart and PartPacker produce their own counts.':'';
 $('bench-display-note').textContent=a.readout_note||'';$('bench-display-note').hidden=!a.readout_note;
 const reference=$('bench-reference');reference.hidden=task!=='generation';if(task==='generation'){$('bench-reference-thumb').src=base+a.input;reference.setAttribute('aria-label','Enlarge input image for '+a.name);}
 examplesUI();if(autoplay&&inView&&!document.hidden&&!dialog.open)video.play().catch(()=>{});
 try{const url=new URL(location);url.searchParams.set('bench',task);url.searchParams.set('bench-example',a.id);history.replaceState(null,'',url);}catch{}
}
function selectTask(next){
 task=next;dataset='all';exampleDataset='all';document.querySelectorAll('[data-bench-task]').forEach(b=>{const on=b.dataset.benchTask===task;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});$('bench-panel').setAttribute('aria-labelledby','bench-tab-'+task);renderSettings();renderCharts();filters();show(catalog.examples[task].find(a=>a.id===saved[task])||catalog.examples[task][0]);
}
$('bench-dataset').onchange=e=>{dataset=e.target.value;renderCharts();};
document.querySelectorAll('[data-bench-task]').forEach(b=>b.onclick=()=>selectTask(b.dataset.benchTask));
document.querySelectorAll('[data-bench-task]').forEach(b=>b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'vae':e.key==='End'?'generation':task==='vae'?'generation':'vae';selectTask(next);document.querySelector(`[data-bench-task=${next}]`).focus();}));
for(const [id,sign]of [['previous',-1],['next',1]])$('bench-examples-'+id).onclick=()=>$('bench-examples').scrollBy({left:sign*$('bench-examples').clientWidth*.8,behavior:reduced?'instant':'smooth'});
const arrows=()=>{const n=$('bench-examples');$('bench-examples-previous').disabled=n.scrollLeft<2;$('bench-examples-next').disabled=n.scrollLeft+n.clientWidth>=n.scrollWidth-2;};$('bench-examples').addEventListener('scroll',arrows);new ResizeObserver(arrows).observe($('bench-examples'));
$('bench-reset').onclick=()=>{video.currentTime=0;video.play().catch(()=>{});};$('bench-expand').onclick=()=>{if(video.requestFullscreen)video.requestFullscreen();else video.webkitEnterFullscreen?.();};
document.querySelectorAll('[data-video-jump]').forEach(b=>b.onclick=()=>{video.currentTime=Number(b.dataset.videoJump);video.play().catch(()=>{});});
const dialog=$('bench-reference-dialog');$('bench-reference').onclick=()=>{resumeAfterReference=!video.paused;video.pause();$('bench-reference-full').src=base+(asset.reference_image||asset.input);$('bench-reference-full').alt='Shared input image for '+asset.name;$('bench-reference-caption').textContent=asset.name+' · Shared input for all methods';dialog.showModal();};$('bench-reference-close').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
function advance(){if(!video.ended||!inView||document.hidden||dialog.open)return;const examples=availableExamples(),index=examples.indexOf(asset);if(examples.length)show(examples[(index+1)%examples.length],true);}
video.addEventListener('ended',advance);
dialog.addEventListener('close',()=>{if(video.ended)advance();else if(resumeAfterReference&&inView&&!document.hidden)video.play().catch(()=>{});resumeAfterReference=false;});
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView&&!dialog.open){if(video.ended)advance();else if(!reduced)video.play().catch(()=>{});}else if(!inView)video.pause();},{threshold:.15}).observe(video);
document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();else if(video.ended)advance();});
const params=new URLSearchParams(location.search),initial=params.get('bench')==='generation'?'generation':'vae';saved[initial]=params.get('bench-example');selectTask(initial);
})();
