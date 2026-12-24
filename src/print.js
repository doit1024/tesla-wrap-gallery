const $=id=>document.getElementById(id);
const sizes={portrait:[1200,1600],story:[1080,1920],square:[1200,1200]};
const angles=[[.44,-.18],[.04,-.06],[2.64,-.22],[-2.53,-.16],[Math.PI/2,-.98]];

export function renderPrint(item,vehicle,hero,detail,format,title) {
  const [w,h]=sizes[format], paper=document.createElement('canvas');
  paper.width=w;paper.height=h;
  const c=paper.getContext('2d');
  c.scale(w/1200,w/1200);
  const height=h*1200/w, story=format==='story',square=format==='square';
  const bg=c.createLinearGradient(0,0,0,height);
  bg.addColorStop(0,item.sky);bg.addColorStop(.48,'#fafafa');bg.addColorStop(1,item.sky);
  c.fillStyle=bg;c.fillRect(0,0,1200,height);
  function type(str,x,y,size,weight=700,italic=false,width=1080,col=item.ink,align='left'){
    c.textAlign=align;c.fillStyle=col;
    c.font=(italic?'italic ':'')+weight+' '+size+'px "Helvetica Neue",Arial,"PingFang SC",sans-serif';
    c.fillText(str,x,y,width);
  }
  function line(y){c.fillStyle=item.ink;c.fillRect(62,y,1076,2)}
  type('WRAP LAB',60,87,40,1000,true);
  type('TESLA   /   '+vehicle.toUpperCase(),1140,87,27,650,false,520,item.ink,'right');line(112);
  const headline=title.trim()||item.title;
  type(headline,589,story?440:square?318:363,story?298:square?220:252,1000,true,1080,item.ink,'center');
  const y=story?835:square?604:654;
  c.drawImage(hero,0,y-352,1200,704);
  if(!square){
    const strip=story?1270:985;
    c.save();c.beginPath();c.rect(62,strip,1076,story?510:370);c.clip();
    c.fillStyle=item.ink;c.fillRect(62,strip,1076,520);
    if(item.canvas){
      c.globalAlpha=.26;
      c.drawImage(item.canvas,62,strip,story?2040:1480,story?510:370);c.globalAlpha=1;
    }
    c.drawImage(detail,-172,strip-(story?340:410),1610,945);
    c.restore();
  }
  const footer=height-185;
  line(footer);
  type(item.name,60,footer+93,63,900,false,680);
  type(item.caption,62,footer+139,25,500);
  type('SKIN   /   '+item.no,1139,footer+79,29,650,false,400,item.ink,'right');
  for(const [i,col] of [item.ink,item.accent,'#fff'].entries()){
    c.fillStyle=col;c.fillRect(978+i*56,footer+107,49,22);
  }
  return paper;
}

export function setupPrint(gallery,openItem,onOpen){
  let format='portrait',angle=0,item,hero,detail,png,url,version=0;
  const dialog=$('print'),title=$('print-title'),link=$('save-print');
  function render(){
    const token=++version;
    const print=renderPrint(item,gallery.getVehicle()==='model-y'?'Model Y':'Model 3',hero,detail,format,title.value);
    for(const b of dialog.querySelectorAll('[data-format]'))b.classList.toggle('active',b.dataset.format===format);
    link.removeAttribute('href');link.textContent='正在生成…';$('share-print').hidden=true;
    print.toBlob(blob=>{
      if(token!==version||!blob)return;
      if(url)URL.revokeObjectURL(url);
      url=URL.createObjectURL(blob);png=new File([blob],'wrap-lab-'+format+'.png',{type:'image/png'});
      $('preview').src=link.href=url;link.download=png.name;
      link.textContent='下载 PNG';
      $('dimensions').textContent=print.width+' × '+print.height+' px';
      $('share-print').hidden=!navigator.canShare?.({files:[png]});
    });
  }
  function shoot(){
    const [yaw,pitch]=angles[angle];
    hero=gallery.photograph({w:1800,h:1056,yaw,pitch,width:angle===4?9.7:5.55});
    render();
  }
  function open(){
    onOpen();item=openItem();title.value=item.title;
    angle=item.angle||0;
    detail=gallery.photograph({w:1800,h:1056,yaw:angle===2?Math.PI:0,pitch:-.04,width:3.18});
    shoot();dialog.showModal();$('close-print').focus();
  }
  document.querySelectorAll('.poster-open').forEach(b=>b.onclick=open);
  $('close-print').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{version++;if(url)URL.revokeObjectURL(url);hero=detail=png=null});
  $('view-print').onclick=()=>{angle=(angle+1)%angles.length;shoot()};
  title.oninput=render;
  for(const b of dialog.querySelectorAll('[data-format]'))b.onclick=()=>{format=b.dataset.format;render()};
  $('share-print').onclick=async()=>{
    try{await navigator.share({files:[png]})}catch(e){if(e.name!=='AbortError')$('dimensions').textContent='当前浏览器无法分享，请下载 PNG'}
  };
}
