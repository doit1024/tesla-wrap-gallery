import './lab.css';
import { collection, artwork, photoDesign } from './collection.js';
import { detectLayout } from './teslaTemplate.js';
import { setupPrint } from './print.js';

const $=id=>document.getElementById(id);
export function startLab({gallery,initialLab,openEditor,upload,current}){
  let index=0,active=false,playing=0,personal=null,style=0,item,toastTimer;
  const lab=document.body;
  const selected=(selector,test)=>document.querySelectorAll(selector).forEach((btn,i)=>{
    const yes=test(btn,i);
    btn.classList.toggle('active',yes);btn.setAttribute('aria-pressed',String(yes));
  });
  function toast(msg){
    clearTimeout(toastTimer);$('lab-toast').hidden=false;$('lab-toast').textContent=msg;
    toastTimer=setTimeout(()=>$('lab-toast').hidden=true,3500);
  }
  function vehicleChanged(id,loading){
    selected('[data-model]',b=>b.dataset.model===id);
    document.querySelectorAll('[data-model], .poster-open').forEach(b=>b.disabled=loading);
  }
  for(const b of document.querySelectorAll('[data-model]'))b.onclick=async()=>{
    try{await gallery.setVehicle(b.dataset.model)}
    catch{vehicleChanged(gallery.getVehicle(),false);$('loader').classList.add('hidden');toast('车型加载失败，请重试')}
  };
  vehicleChanged(gallery.getVehicle(),false);
  function stop(){
    if(playing)clearInterval(playing);
    playing=0;$('play').setAttribute('aria-pressed','false');
    $('play').querySelector('span').textContent='自动演示';
    $('play').querySelector('path').setAttribute('d','M6 4 20 12 6 20Z');
  }
  function show(i,animate=true,fromWhite=false){
    if(personal){
      style=(i+3)%3;item=photoDesign(personal.image,style);
      selected('[data-style]',(_,n)=>n===style);
    }else{
      index=(i+collection.length)%collection.length;item=collection[index];
      selected('#themes button',(_,n)=>n===index);
    }
    $('themes').hidden=!!personal;$('personal').hidden=!personal;
    $('edition').textContent=item.no;$('edition-title').textContent=item.name;
    $('edition-sub').textContent=item.caption;$('design-name').textContent=item.title;
    lab.style.setProperty('--sky',item.sky);lab.style.setProperty('--ink',item.ink);
    document.title=item.name+' · WRAP LAB';
    const canvas=artwork(item);item={...item,canvas};gallery.paintStage(canvas,animate,fromWhite);
    if(!personal){
      history.replaceState(null,'','#lab-'+item.title.toLowerCase());
    }
  }
  function move(step){show((personal?style:index)+step)}
  collection.forEach((design,n)=>{
    const btn=document.createElement('button'),img=new Image();
    const thumb=document.createElement('canvas');thumb.width=300;thumb.height=172;
    thumb.getContext('2d').drawImage(artwork(design),580,0,890,512,0,0,300,172);
    img.src=thumb.toDataURL();img.alt='';btn.append(img,design.name);
    btn.onclick=()=>{stop();show(n,true,n===index)};
    $('themes').append(btn);
  });
  function enter(){
    active=true;lab.classList.add('lab');gallery.showStage(true);gallery.setStudioDrawerOpen(false);
    $('studio-drawer').hidden=true;
    show(personal?style:index,false);
  }
  function leave(){
    stop();active=false;lab.classList.remove('lab');gallery.showStage(false);
    history.replaceState(null,'',gallery.getStudio()?'#custom-livery':'#'+current().id);
    document.title='Tesla · 车衣材质展廊';
  }
  $('home').onclick=enter;
  $('paints').onclick=()=>{leave();gallery.goToIndex(0)};
  $('edit').onclick=()=>{leave();openEditor()};
  $('prev').onclick=()=>{stop();move(-1)};$('next').onclick=()=>{stop();move(1)};
  $('reset-cam').onclick=()=>gallery.showStage(true);
  $('play').onclick=()=>{
    if(playing)return stop();
    gallery.showStage(true);show(personal?style:index,true,true);
    $('play').setAttribute('aria-pressed','true');$('play').querySelector('span').textContent='暂停演示';
    $('play').querySelector('path').setAttribute('d','M6 4h4v16H6ZM14 4h4v16h-4Z');
    playing=setInterval(()=>{if(!document.hidden)move(1)},3300);
  };
  document.addEventListener('keydown',e=>{
    if(!active||$('print').open||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='Escape')stop();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();e.stopPropagation();stop();move(e.key==='ArrowLeft'?-1:1);
    }
  },true);
  $('create').onclick=()=>{stop();$('photo').click()};
  $('photo').onchange=async()=>{
    const file=$('photo').files[0];$('photo').value='';if(!file)return;
    const previous=personal;
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();image.src=url;await image.decode();
      if(file.type==='image/png' && detectLayout(image)>=0){
        leave();openEditor();await upload(file);return;
      }
      personal={image,file};
      gallery.showStage(true);gallery.setViewAngle(.16,-.1);show(0);
    }catch{personal=previous;toast('无法读取图案，请使用内容清晰的 PNG、JPG 或 WebP 图片。')}
    finally{URL.revokeObjectURL(url)}
  };
  for(const b of document.querySelectorAll('[data-style]'))b.onclick=()=>{stop();show(Number(b.dataset.style))};
  $('originals').onclick=()=>{stop();personal=null;show(index)};
  $('refine').onclick=()=>{leave();openEditor();upload(personal.file)};
  function printItem(){
    if(active)return item;
    const st=gallery.customLivery.getState(),custom=gallery.getStudio();
    return {title:custom?'CUSTOM':current().name.split(' ')[0],name:custom?'自定义涂装':current().name,
      no:custom?'✳':$('wrap-counter').textContent.split('/')[0].trim(),ink:'#172635',sky:'#d9e3ed',accent:custom?st.baseColor:'#638dac',caption:'TESLA SKIN STUDIO',
      angle:custom?(st.projection==='top'?4:st.side===1?2:0):0};
  }
  setupPrint(gallery,printItem,stop);
  const chosen=collection.findIndex(it=>'#lab-'+it.title.toLowerCase()===location.hash);
  if(chosen>=0)index=chosen;
  if(initialLab)enter();else lab.classList.remove('lab');
  return {leave,vehicleChanged};
}
