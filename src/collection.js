// Draw the same panoramic artwork for the material, the picker and the print.
export const collection = [
  ['招财','LUCKY','幸运小猫','#752c1d','#ffe4c2','#ec3928',lucky],
  ['潮生','TIDAL','海浪与日出','#163966','#d1e1ea','#ff4c31',wave],
  ['极速','APEX','复古赛车','#251e1b','#f5dfb4','#ff5900',race],
  ['远山','RIDGE','山野日落','#124238','#c7e5d5','#ff682a',ridge],
  ['极光','PULSE','流动光谱','#382574','#e3dcff','#7351eb',pulse],
  ['夜樱','SAKURA','花见之夜','#4a183f','#f0d6e5','#c61d65',sakura],
].map(([name,title,caption,ink,sky,accent,draw],i)=>({name,title,caption,ink,sky,accent,draw,no:String(i+1).padStart(2,'0')}));
const PI=Math.PI;
function seed(n=1351) {
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
function disk(c,x,y,r,color) {
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
}
function path(c,d,col,w=0){
  const p=new Path2D(d);
  if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
  else{c.fillStyle=col;c.fill(p)}
}
function text(c,s,x,y,size,col,italic=false) {
  c.fillStyle=col;c.font=(italic?'italic ':'')+'1000 '+size+'px "Arial Black", "Helvetica Neue", sans-serif';c.fillText(s,x,y);
}
function base(c,...colors){
  const grad=c.createLinearGradient(0,0,0,512);
  colors.forEach((col,i)=>grad.addColorStop(i/(colors.length-1),col));
  c.fillStyle=grad;c.fillRect(0,0,2048,512);
}
export function artwork(item) {
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=512;
  const c=canvas.getContext('2d');c.lineJoin='round';c.lineCap='round';
  item.draw(c);
  return canvas;
}
function wave(c) {
  const rnd=seed(),foam='#fff7df',blue='#0a3973',deep='#071d47';
  base(c,'#ffead1','#fffcdf','#7cc4d2');
  disk(c,1220,209,152,'#ff3c22');
  for(let i=0;i<36;i++){
    const x=rnd()*2048,y=rnd()*225;
    c.fillStyle='#fff6da9c';c.fillRect(x,y,20+rnd()*190,2+rnd()*4);
  }
  for(let j=0;j<5;j++){
    c.save();c.translate(1380+j*39,100+15*Math.sin(j*2));
    path(c,'M0 0 Q9 -9 16 0 Q22 -12 34 -11',blue,3);c.restore();
  }
  path(c,'M1100 322L1460 155L1750 290V430H1100Z',blue);
  path(c,'M1335 213L1460 155L1580 216L1472 190L1508 222L1443 185L1398 211L1420 186Z',foam);
  function crest(x,y,s,flip) {
    c.save();c.translate(x,y);c.scale(s*flip,s);
    path(c,'M-800 360 Q-324 418 -114 109 C14 -78 235 -24 253 101 C203 28 80 93 119 176 C208 340 440 217 642 141 V600 H-800Z',deep);
    const cols=['#236cb1','#a5e3e4','#18568e','#eee9ce','#00659a','#123775','#f5f2d9'];
    for(let i=0;i<27;i++) {
      c.save();c.translate(0,i*6.9);
      path(c,'M-652 331 Q-326 365 -111 114 Q14 -39 193 43 Q44 7 13 135 C-20 258 260 360 581 163',cols[i%7],i%4===0?9:2.6);
      c.restore();
    }
    path(c,'M-308 285 Q-163 175 -88 80 C14 -42 209 -23 253 101 Q218 75 216 129 Q202 65 160 102 Q173 76 103 99 Q115 61 62 83 L86 53 Q23 75 2 113 L20 77 Q-76 161 -128 218 L-113 177Z',foam);
    for(let i=0;i<70;i++){
      const a=rnd()*2.31-2.65,xx=64+Math.cos(a)*189,yy=144+Math.sin(a)*134;
      c.save();c.translate(xx,yy);c.rotate(a+1.8);c.scale(.45+rnd()*.74,.32+rnd()*.79);
      path(c,'M-12 7 Q7 -49 44 -9 Q25 -22 20 6 Q12 -3 -11 20Z',foam);
      disk(c,24,-30,rnd()*5+1,foam);c.restore();
    }
    for(let i=0;i<175;i++)disk(c,rnd()*590-245,rnd()*250-62,rnd()*5+1,foam);
    c.restore();
  }
  crest(186,100,1,1);crest(1685,118,1.25,-1);crest(811,73,1.12,1);
  crest(1440,302,.88,-1);crest(485,333,.7,1);
  c.fillStyle='#df351c';c.fillRect(1121,191,48,91);
  text(c,'潮',1126,230,38,foam);text(c,'生',1126,271,38,foam);
}
function race(c){
  const ink='#151719',gold='#ffbb00',red='#f1430a';
  base(c,gold,'#ff9700');
  path(c,'M0 0H655L408 512H0ZM1460 0H2048V512H1140Z',ink);
  for(let j=0;j<11;j++)for(let i=0;i<17;i++)if((i+j)%2===0){
    c.save();c.translate(1560+i*44-j*26,j*48);c.transform(1,0,-.54,1,0,0);
    c.fillStyle='#fbfaf1';c.fillRect(0,0,44,48);c.restore();
  }
  path(c,'M0 327H596L456 462H0ZM1250 0H1424L1098 512H930Z',red);
  for(let i=0;i<4;i++)path(c,'M'+(630+i*24)+' 0l-245 512','#ffeab0',7);
  c.save();c.translate(918,235);c.transform(1,0,-.15,1,0,0);
  c.fillStyle=ink;c.fillRect(-206,-120,420,240);
  text(c,'07',-157,90,257,'#fff7de');c.restore();
  text(c,'APEX',1145,218,95,'#fff',true);text(c,'MOTORSPORT',1150,254,28,'#fff');
  for(let j=0;j<3;j++){c.fillStyle=['#fff','#fd6d13',ink][j];c.fillRect(0,408+j*21,2048,21)}
}
function sakura(c) {
  const rnd=seed(750);
  base(c,'#1d1235','#49204d','#251030');
  disk(c,815,199,139,'#ff929f');disk(c,852,169,113,'#ffe5d1');
  for(let j=0;j<26;j++){
    c.strokeStyle='#d876922e';c.lineWidth=2;c.beginPath();
    for(let x=0;x<2050;x+=8)c.lineTo(x,340+Math.sin(x*.008+j*.08)*39+j*6);
    c.stroke();
  }
  function bloom(x,y,r) {
    c.save();c.translate(x,y);c.rotate(rnd()*6);c.scale(r,r);
    const col=['#ff9fb9','#ffe6dc','#ff558b','#ee397b','#ffb2bb'][Math.floor(rnd()*5)];
    for(let i=0;i<5;i++){
      c.rotate(PI*2/5);
      path(c,'M0 0 C-1 -.5 -.4 -1.22 0 -.87 C.52 -1.22 .85 -.46 0 0',col);
    }
    disk(c,0,0,.19,'#fa376c');disk(c,0,0,.085,'#fff6ab');
    c.restore();
  }
  for(const side of [-1,1]){
    c.save();if(side<0){c.translate(2048,0);c.scale(-1,1)}
    const end=side<0?1110:685;
    for(let i=0;i<16;i++){
      const at=rnd()*end*.94,y=390-at*.25,d=rnd()*207-123;
      path(c,'M'+at+' '+y+'q92 -44 256 '+d,'#c57977',4);
      for(let j=0;j<15;j++){const k=rnd();bloom(at+256*k,y+d*k-13+rnd()*69,rnd()*28+8)}
    }c.restore();
  }
  for(let j=0;j<132;j++) disk(c,rnd()*2048,rnd()*512,rnd()*4,'#ffe2bb');
}
function ridge(c){
  const rnd=seed(190);
  base(c,'#fff0b0','#fcd291','#ee7e55');
  disk(c,954,216,158,'#ff6027');
  for(let j=0;j<7;j++){c.fillStyle='#ffc66f';c.fillRect(767,194+j*16,370,2+j*.8)}
  for(const [i,col] of ['#77afa0','#297f76','#155854','#063f3e','#062e33'].entries()){
    c.fillStyle=col;c.beginPath();c.moveTo(0,512);
    for(let x=0;x<=2060;x+=6){
      let y=190+i*58+70*Math.sin(.006*x+2.5*i+2)+33*Math.cos(.012*x+i*2)+rnd()*17;
      c.lineTo(x,y);
      if(i>=2 && rnd()<.58){
        const size=(12+45*rnd())*(i-1)/2.5;
        for(let j=0;j<3;j++)c.lineTo(x-size*.23,y-j*size*.24),c.lineTo(x,y-(j+2)*size*.24),c.lineTo(x+size*.23,y-j*size*.24);
      }
    }
    c.lineTo(2060,512);c.fill();
  }
  text(c,'RIDGE',1035,336,99,'#fff4ca',true);
  text(c,'35° 21′ N     /     138° 43′ E',1047,368,21,'#fff4ca');
}
function lucky(c){
  const ink='#421920',red='#ef2725',cream='#fff0cc';
  base(c,'#ffad23','#ffcc49');
  for(let j=0;j<30;j++){
    c.save();c.translate(848,240);c.rotate(j*PI/15);
    path(c,'M0 0 L-65 -1400 L65 -1400 Z','#ff6033');c.restore();
  }
  function coin(x,y,r){
    disk(c,x,y,r,ink);disk(c,x,y,r*.91,'#ffbf12');disk(c,x,y,r*.71,'#ef7722');disk(c,x,y,r*.63,'#ffdf3e');
    c.fillStyle=ink;c.fillRect(x-r*.25,y-r*.25,r*.5,r*.5);
  }
  for(let i=0;i<8;i++)coin(90+i*271,245+146*Math.cos(i*2),69);
  c.save();c.translate(857,228);
  const d='M-151 44 L-147 -144 Q-146 -172 -124 -155 L-49 -91 Q0 -102 55 -93 L132 -151 Q150 -163 148 -138 L151 15 Q165 124 0 130 Q-165 124 -151 44Z';
  path(c,d,cream);path(c,d,ink,12);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(c,'M86 -83L126 -117L126 -60Z','#fd6263');
    path(c,'M33 7Q66 -44 91 4',ink,12);disk(c,98,37,19,'#ff8173');
    path(c,'M0 31 Q14 65 37 39 M132 18L175 10 M132 40L177 53',ink,8);c.restore();
  }
  disk(c,0,23,12,ink);path(c,'M-26 -88Q-3 -3 18 -93Z','#ea6024');
  path(c,'M-91 121Q-6 154 90 121',red,24);coin(0,151,32);c.restore();
  c.save();c.translate(1090,162);c.rotate(-.12);c.fillStyle=red;c.fillRect(-16,-27,340,164);
  text(c,'招 財',-2,92,124,cream);text(c,'GOOD LUCK',3,126,26,cream);c.restore();
}
function pulse(c){
  base(c,'#240845','#381371','#080737');
  for(let j=0;j<7;j++){
    const grad=c.createLinearGradient(360,0,1640,512);
    ['#ffaf3d','#f02e89','#7814e8','#01e7ec','#463cf5','#ff388b'].forEach((col,k)=>grad.addColorStop(k/5,col));
    for(let k=0;k<24;k++){
      c.globalAlpha=1-k*.037;c.lineWidth=5;c.strokeStyle=grad;c.beginPath();
      for(let x=0;x<=2058;x+=9)c.lineTo(x,215+54*(j-3)+114*Math.sin(x*.006+j*.53+k*.018)+62*Math.sin(x*.011-j*.35)+k*3);
      c.stroke();
    }
  }
  c.globalAlpha=1;
  text(c,'PULSE',696,298,157,'#fff',true);
}

// Sample in a small canvas. Keep the original image in memory only.
export function photoDesign(image, style=0) {
  const temp=document.createElement('canvas');temp.width=temp.height=48;
  const c=temp.getContext('2d');c.drawImage(image,0,0,48,48);
  const px=c.getImageData(0,0,48,48).data;
  const bins=new Map();
  for(let i=0;i<px.length;i+=4){
    const [r,g,b,a]=px.slice(i,i+4);
    if(a<110)continue;
    const k=(r>>5)*64+(g>>5)*8+(b>>5);
    const bin=bins.get(k)||[0,0,0,0,0];
    const sat=Math.max(r,g,b)-Math.min(r,g,b);
    bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;bin[4]+=1+sat*.05;bins.set(k,bin);
  }
  const top=[...bins.values()].sort((a,b)=>b[4]-a[4])[0];
  if(!top)throw Error('图片透明区域过多，请换一张图');
  const rgb=top.slice(0,3).map(v=>v/top[3]);
  const tint=(f,v)=>'#'+rgb.map(x=>Math.round(x*f+v*(1-f)).toString(16).padStart(2,'0')).join('');
  const ink=tint(.44,12),sky=tint(.20,255),accent=tint(.94,80);
  const item={title:['CLUB','RALLY','POP'][style],name:['专属徽章','竞速车队','波普派对'][style],ink,sky,accent,no:'✳',caption:'我的创作'};
  item.draw=ctx=>{
    base(ctx,sky,style===1?accent:sky);
    const drawPhoto=(x,y,r,angle)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      disk(ctx,0,0,r+14,ink);disk(ctx,0,0,r+9,'#fff');disk(ctx,0,0,r,sky);
      ctx.clip();
      const scale=r*2/Math.min(image.width,image.height);
      const w=scale*image.width,h=scale*image.height;
      ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();
    };
    if(style===0){
      for(let i=0;i<4;i++)path(ctx,'M-80 '+(360+i*40)+' Q800 '+(270+i*40)+' 2110 '+(-140+i*40),[ink,accent,sky,ink][i],38);
      drawPhoto(856,254,142,0);
      ctx.fillStyle=sky;ctx.fillRect(1036,192,330,157);
      text(ctx,'CLUB',1056,291,99,ink,true);text(ctx,'MEMBERS ONLY',1062,331,24,ink);
    }else if(style===1){
      path(ctx,'M0 0H555L368 512H0ZM1470 0H2048V512H1230Z',ink);
      for(let i=0;i<44;i++)for(let j=0;j<3;j++)if((i+j)%2===0){ctx.fillStyle=ink;ctx.fillRect(i*48,326+48*j,48,48)}
      text(ctx,'01',718,295,202,ink,true);drawPhoto(1170,231,130,-.09);
    }else{
      for(let y=0;y<512;y+=27)for(let x=0;x<2048;x+=27)disk(ctx,x,y,4+Math.cos(x*.03)*3,accent);
      for(let i=0;i<9;i++)drawPhoto(80+i*239,243+49*Math.cos(i*2),103,Math.sin(i)*.24);
    }
  };
  return item;
}
