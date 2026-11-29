// App-first, fast-cut founder ads (15 s). Real DYNOMARK screens (demo account, labelled sample data) in big phone
// frames, with two quick flashes of licensed climbing footage (store/video/source, never committed or uploaded).
// Usage: node store/capture-ad-screens.mjs (once), then: node store/make-ads-v2.mjs [reels|tiktok|square|wide ...]
//   PREVIEW=0.5,2.4,... renders stills only (store/video/out/v2-<format>-<t>.jpg).
// Output: store/video/out/DYNOMARK-founders-<format>-<w>x<h>.mp4
import { copyFileSync, mkdirSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const SRC = join(HERE, 'video', 'source');
const SCREENS = join(HERE, 'video', 'screens');
const OUT = join(HERE, 'video', 'out');
const WORK = join(tmpdir(), 'dynomark-ads-v2');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FPS = 30, DUR = 15;
const ROBOTO = readFileSync(join(HERE, '../node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2')).toString('base64');
const img = (n) => 'data:image/png;base64,' + readFileSync(join(SCREENS, n + '.png')).toString('base64');
const SHOTS = Object.fromEntries(['tap-0', 'tap-1', 'tap-2', 'tap-3', 'warmup', 'projects', 'hangboard'].map((n) => [n, img(n)]));

// Background track: footage only in the two flashes; the overlay paints the app scenes itself.
// [kind, file, start s, length s]
const BG = [
  ['clip', 'GettyImages-1295625863.mov', 0.8, 1.1], // hand slaps the hold
  ['black', null, 0, 8.9],
  ['clip', 'GettyImages-1227595750.mov', 24.0, 1.4], // top hold
  ['black', null, 0, 3.6],
];
const FOCUS = { tall: [0.36, 0, 0.52, 0], square: [0.36, 0, 0.5, 0] };

const FORMATS = {
  reels: { w: 1080, h: 1920, kind: 'tall', safe: { top: 230, bottom: 430, left: 72, right: 150 } },
  tiktok: { w: 1080, h: 1920, kind: 'tall', safe: { top: 170, bottom: 500, left: 72, right: 160 } },
  square: { w: 1080, h: 1080, kind: 'square', safe: { top: 64, bottom: 64, left: 64, right: 64 } },
  wide: { w: 1920, h: 1080, kind: 'wide', safe: { top: 72, bottom: 72, left: 96, right: 96 } },
};

const LETTERS = ['M0,0H58L82,24V76L58,100H0ZM26,26V74H50L56,68V32L50,26Z', 'M94,0H122L136,26L150,0H178L149,54V100H123V54Z',
  'M190,100V0H218L246,48V0H272V100H244L216,52V100Z', 'M308,0H342L366,24V76L342,100H308L284,76V24ZM316,26H334L340,32V68L334,74H316L310,68V32Z',
  'M378,100V0H408L430,40L452,0H482V100H456V46L436,82H424L404,46V100Z', 'M494,100V24L518,0H554L578,24V100H552V68H520V100ZM520,44H552V32L546,26H526L520,32Z',
  'M590,0H650L674,24V46L660,60L676,100H647L635,68H616V100H590ZM616,26V44H642L648,38V32L642,26Z', 'M686,0H712V38L742,0H772L734,48L772,100H741L712,60V100H686Z'];

function page(f) {
  return `<!doctype html><html><head><style>
@font-face{font-family:DM;src:url(data:font/woff2;base64,${ROBOTO}) format('woff2');font-weight:100 900}
*{box-sizing:border-box}
html,body{margin:0;width:${f.w}px;height:${f.h}px;overflow:hidden;background:transparent;font-family:DM,sans-serif;color:#F2F1EC}
.abs{position:absolute}
.hl{font-weight:900;text-transform:uppercase;line-height:.88;letter-spacing:-.025em;white-space:nowrap}
.hl span{display:block;width:max-content;transform-origin:0 100%}
.lime{color:#C6F432}.orange{color:#FF8A3D}
.phone{position:absolute;overflow:hidden;border-radius:64px 64px 0 0;border:10px solid #2a2c31;border-bottom:none;background:#111214;box-shadow:0 60px 120px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.07)}
.phone .scr{position:absolute;left:0;top:0;width:100%;transform-origin:0 0}
.phone .scr img{display:block;width:100%;position:absolute;left:0;top:0}
.ring{position:absolute;border-radius:50%;border:8px solid #C6F432;pointer-events:none}
.box{position:absolute;border:7px solid #C6F432;border-radius:22px;box-shadow:0 0 40px rgba(198,244,50,.55)}
.chip{font-weight:800;letter-spacing:.14em;text-transform:uppercase}
</style></head><body><div id="root"></div>
<script>
const F=${JSON.stringify(f)}, SHOTS=${JSON.stringify(SHOTS)}, LETTERS=${JSON.stringify(LETTERS)};
const W=F.w,H=F.h,S=F.safe,TALL=F.kind==='tall',WIDE=F.kind==='wide',SQ=F.kind==='square';
const root=document.getElementById('root');
const el=(html,parent)=>{const d=document.createElement('div');d.innerHTML=html.trim();const n=d.firstChild;(parent||root).appendChild(n);return n};
const clamp=(x)=>Math.max(0,Math.min(1,x));
const outBack=(x)=>{const c=1.9;x=clamp(x)-1;return 1+(c+1)*x*x*x+c*x*x};
const outExpo=(x)=>{x=clamp(x);return x===1?1:1-Math.pow(2,-10*x)};
const inExpo=(x)=>{x=clamp(x);return x===0?0:Math.pow(2,10*x-10)};
const prog=(t,a,d)=>clamp((t-a)/d);
function logo(h,color){
  const k=Math.random().toString(36).slice(2);
  return '<svg viewBox="-38 -14 832 118" height="'+h+'" width="'+(h*832/118)+'" style="display:block;overflow:visible">'
   +'<defs><mask id="m'+k+'" maskUnits="userSpaceOnUse" x="-38" y="-14" width="832" height="118"><rect x="-38" y="-14" width="832" height="118" fill="#fff"/>'
   +'<line x1="-34" y1="98" x2="760" y2="10" stroke="#000" stroke-width="7"/></mask></defs>'
   +'<g mask="url(#m'+k+')"><g transform="skewX(-14)" fill="'+color+'">'+LETTERS.map((d,i)=>'<path class="L" d="'+d+'" fill-rule="evenodd"/>').join('')+'</g></g>'
   +'<circle class="hold" cx="778" cy="-2" r="10" fill="#FF8A3D"/></svg>';
}

// ---------- scenes ----------
const SC=[ // [start, end, kind, line1, line2, line2 class]
  [0.0,1.1,'clip','Every send','counts.','lime'],
  [1.1,3.6,'log','Log it in','3 taps.','lime'],
  [3.6,5.2,'warm','Warm up','smarter.','lime'],
  [5.2,7.0,'chart','Watch your','grades climb.','lime'],
  [7.0,8.6,'proj','Chase your','projects.','orange'],
  [8.6,10.0,'hang','Hang','smarter.','lime'],
  [10.0,11.4,'clip','Send','harder.','orange'],
];
const END=11.4;

// Layout per format.
const L = TALL ? {head:{x:S.left,y:S.top+24,size:158,maxW:W-S.left-S.right}, phone:{w:770,cx:W/2-28,top:690}, chart:{x:S.left,y:700,w:W-S.left-S.right,h:700}}
      : WIDE ? {head:{x:S.left,y:0,size:138,maxW:840,vcenter:true}, phone:{w:590,cx:1430,top:96}, chart:{x:1010,y:180,w:810,h:700}}
      : {head:{x:S.left,y:S.top+8,size:104,maxW:W-2*S.left-300}, phone:{w:540,cx:W-S.right-300,top:300}, chart:{x:S.left,y:330,w:W-2*S.left,h:640}};

// App background for app scenes (the footage shows through only in clip scenes).
const bg=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;background:#111214"></div>');
bg.innerHTML='<svg class="abs" viewBox="0 0 100 100" preserveAspectRatio="none" style="left:0;bottom:0;width:100%;height:42%"><polygon points="0,100 0,62 14.29,50 28.57,56 42.86,35 57.14,44 71.43,22 85.71,36 100,28 100,100" fill="#C6F432" fill-opacity="0.07"/></svg>';

// Scrim for clip scenes.
const scrim=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;background:'+(WIDE?'linear-gradient(90deg,rgba(10,11,13,.85),rgba(10,11,13,.5) 45%,rgba(10,11,13,0) 70%)':'linear-gradient(0deg,rgba(10,11,13,.92),rgba(10,11,13,.7) 35%,rgba(10,11,13,0) 60%)')+'"></div>');

// Phone.
const PW=L.phone.w, PX=L.phone.cx-PW/2, PT=L.phone.top, PH=H-PT+40, INNER=PW-20, IMGH=INNER*2556/1179;
const phone=el('<div class="phone" style="left:'+PX+'px;top:'+PT+'px;width:'+PW+'px;height:'+PH+'px"><div class="scr"></div></div>');
const scr=phone.querySelector('.scr');
const imgs={};
for(const k of Object.keys(SHOTS)){imgs[k]=el('<img src="'+SHOTS[k]+'">',scr);imgs[k].style.display='none';}
const overlay=el('<div class="abs" style="left:0;top:0;width:'+INNER+'px;height:'+IMGH+'px"></div>',scr);
const VIEW=(TALL?H-S.bottom:H)-PT-10; // visible screen height that matters
// Show image k with point (fx,fy) of the screenshot at the visible centre, zoomed z around that point.
function cam(k,fy,z){
  for(const n in imgs) imgs[n].style.display=n===k?'block':'none';
  const vy=Math.min(VIEW,PH)*0.5;
  let y=vy-fy*IMGH*z;
  y=Math.min(0,Math.max(y,PH-IMGH*z)); // never show past the top or the bottom of the screenshot
  scr.style.transform='translate('+(-(z-1)*INNER*0.5)+'px,'+y+'px) scale('+z+')';
}
// Tap ring at screenshot fraction (fx,fy).
const ring=el('<div class="ring"></div>',overlay);
function tap(fx,fy,p){
  if(p<=0||p>=1){ring.style.display='none';return}
  ring.style.display='block';
  const r=40+outExpo(p)*110;
  ring.style.left=(fx*INNER-r)+'px';ring.style.top=(fy*IMGH-r)+'px';ring.style.width=ring.style.height=(2*r)+'px';
  ring.style.opacity=(1-p)*0.95;
}
// Highlight box (fractions of the screenshot).
const box=el('<div class="box"></div>',overlay);
function hi(x0,y0,x1,y1,o){box.style.display=o>0?'block':'none';box.style.left=(x0*INNER)+'px';box.style.top=(y0*IMGH)+'px';box.style.width=((x1-x0)*INNER)+'px';box.style.height=((y1-y0)*IMGH)+'px';box.style.opacity=o;}
// Project bar overlay (Purple roof card in projects.png): track x 87..836, y ~1093 of 923x2000.
const bar=el('<div class="abs" style="height:'+(0.0105*IMGH)+'px;border-radius:99px;background:#FF8A3D;box-shadow:0 0 30px rgba(255,138,61,.8)"></div>',overlay);
const sent=el('<div class="abs" style="font-weight:900;color:#111214;background:#FF8A3D;border-radius:18px;padding:8px 26px;font-size:'+(INNER*0.13)+'px;letter-spacing:-.02em;transform-origin:center"></div>',overlay);
sent.textContent='SENT.';

// Headlines.
const heads=SC.map(([a,b,kind,l1,l2,cls])=>{
  const n=el('<div class="abs hl" style="left:'+L.head.x+'px;font-size:'+L.head.size+'px"><span>'+l1+'</span><span class="'+cls+'">'+l2+'</span></div>');
  const spans=[...n.querySelectorAll('span')];
  let fs=L.head.size; while(fs>48&&Math.max(...spans.map((x)=>x.scrollWidth))>L.head.maxW){fs-=4;n.style.fontSize=fs+'px'}
  if(kind==='clip'){n.style.top='';n.style.bottom=(TALL?S.bottom+30:S.bottom+10)+'px'}
  else if(L.head.vcenter){n.style.top=(H/2-n.offsetHeight/2-40)+'px'}
  else n.style.top=L.head.y+'px';
  return {n,a,b,spans,kind};
});

// Chart scene (drawn here; sample data): top boulder per month, V3 -> V6.
const CH=L.chart;
const chart=el('<div class="abs" style="left:'+CH.x+'px;top:'+CH.y+'px;width:'+CH.w+'px;height:'+CH.h+'px"></div>');
const vals=[3,3,4,3,4,4,5,4,5,5,6,6];
const cw=CH.w, chh=CH.h-120;
const px=(i)=>40+i*(cw-80)/(vals.length-1), py=(v)=>chh-((v-2.5)/4)*chh;
let grid='';for(let v=3;v<=6;v++)grid+='<line x1="0" x2="'+cw+'" y1="'+py(v)+'" y2="'+py(v)+'" stroke="#2E3035" stroke-width="3"/><text x="0" y="'+(py(v)-12)+'" fill="#9A9CA3" font-size="'+(TALL?34:28)+'" font-weight="700" font-family="DM">V'+v+'</text>';
const path=vals.map((v,i)=>(i?'L':'M')+px(i)+','+py(v)).join(' ');
chart.innerHTML='<svg width="'+cw+'" height="'+chh+'" style="overflow:visible">'+grid
  +'<path class="area" d="'+path+' L'+px(vals.length-1)+','+chh+' L'+px(0)+','+chh+' Z" fill="#C6F432" fill-opacity="0.12"/>'
  +'<path class="line" d="'+path+'" fill="none" stroke="#C6F432" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>'
  +'<circle class="dot" r="20" fill="#FF8A3D" stroke="#111214" stroke-width="6"/></svg>'
  +'<div class="cnt abs" style="'+(TALL?'right:0;top:-210px;text-align:right':'left:90px;top:-10px;text-align:left')+'"><div class="num" style="font-weight:900;font-size:'+(TALL?150:110)+'px;line-height:.9;color:#C6F432">+3</div><div style="font-weight:800;font-size:'+(TALL?40:32)+'px;letter-spacing:.08em">V-GRADES</div></div>'
  +'<div class="abs" style="left:0;bottom:0;font-weight:600;font-size:'+(TALL?30:24)+'px;color:#9A9CA3">Top boulder per month · sample data</div>';
const cLine=chart.querySelector('.line'),cArea=chart.querySelector('.area'),cDot=chart.querySelector('.dot'),cNum=chart.querySelector('.num'),cCnt=chart.querySelector('.cnt');
const LEN=cLine.getTotalLength();cLine.style.strokeDasharray=LEN;

// Hangboard callout.
const hangTxt=el('<div class="abs" style="font-weight:900;text-transform:uppercase;line-height:.95;letter-spacing:-.02em"></div>');
hangTxt.innerHTML='<div style="font-size:'+(TALL?64:WIDE?58:46)+'px">+10 lb</div><div class="lime" style="font-size:'+(TALL?120:WIDE?104:84)+'px">= 107%</div><div style="font-size:'+(TALL?40:WIDE?36:28)+'px;color:#D5D6DA">body weight</div>';
if(TALL){hangTxt.style.left=S.left+'px';hangTxt.style.top=(L.head.y+330)+'px'}else if(WIDE){hangTxt.style.left=S.left+'px';hangTxt.style.top='640px'}else{hangTxt.style.left=S.left+'px';hangTxt.style.top='560px'}

// Small note on app scenes.
const note=el('<div class="abs" style="font-weight:600;font-size:'+(TALL?26:22)+'px;color:#9A9CA3;letter-spacing:.02em">App screens show sample data</div>');
if(WIDE){note.style.left=S.left+'px';note.style.bottom=S.bottom+'px'}else if(TALL){note.style.right=(S.right+10)+'px';note.style.top=(S.top-40)+'px'}else{note.style.left=S.left+'px';note.style.bottom=(S.bottom-30)+'px'}

// Small logo during the scenes.
const topLogo=el('<div class="abs">'+logo(TALL?40:34,'#F2F1EC')+'</div>');
if(WIDE){topLogo.style.left=S.left+'px';topLogo.style.top=S.top+'px'}else if(TALL){topLogo.style.left=S.left+'px';topLogo.style.top=(S.top-60)+'px'}else{topLogo.style.right=S.right+'px';topLogo.style.top=(S.top+8)+'px'}

// Cut flash: lime band sweep.
const wipe=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;overflow:hidden"><div class="b1 abs" style="background:#C6F432"></div><div class="b2 abs" style="background:#FF8A3D"></div></div>');
const b1=wipe.querySelector('.b1'),b2=wipe.querySelector('.b2'),diag=Math.hypot(W,H);
[b1,b2].forEach((b,i)=>{b.style.width=(i?diag*0.05:diag*0.3)+'px';b.style.height=(diag*2)+'px';b.style.left=(W/2)+'px';b.style.top=(H/2-diag)+'px'});
const CUTS=[1.1,3.6,5.2,7.0,8.6,10.0,END];

// End card.
const end=el('<div class="abs" style="left:0;top:0;width:'+W+'px;height:'+H+'px;background:#111214;overflow:hidden"></div>');
end.innerHTML='<svg class="abs ridge" viewBox="0 0 100 100" preserveAspectRatio="none" style="left:0;top:0;width:100%;height:100%"><polygon points="0,100 0,88 14.29,82 28.57,85 42.86,74 57.14,79 71.43,68 85.71,75 100,71 100,100" fill="#C6F432" fill-opacity="0.14"/></svg>';
const ew=TALL?W-2*S.left-40:WIDE?900:W-2*S.left-120;
const box2=el('<div class="abs" style="left:0;width:'+W+'px;display:flex;flex-direction:column;align-items:center;text-align:center"></div>',end);
const fsBig=TALL?170:WIDE?150:118;
box2.innerHTML='<div class="elogo">'+logo(ew*118/832,'#F2F1EC')+'</div>'
 +'<div class="echip chip" style="margin-top:'+(TALL?60:34)+'px;font-size:'+(TALL?36:28)+'px;color:#111214;background:#FF8A3D;padding:10px 24px;border-radius:12px;transform:skewX(-10deg)">Founding members</div>'
 +'<div class="ebig hl" style="margin-top:'+(TALL?30:18)+'px;font-size:'+fsBig+'px;text-align:center"><span style="margin:0 auto">Pro free</span><span class="lime" style="margin:0 auto">for life.</span></div>'
 +'<div class="edate" style="margin-top:'+(TALL?40:22)+'px;font-weight:800;font-size:'+(TALL?52:WIDE?44:38)+'px">Download by Tue 15 Dec</div>'
 +'<div class="ecta" style="margin-top:'+(TALL?44:24)+'px;background:#C6F432;color:#111214;border-radius:999px;padding:'+(TALL?'26px 56px':'18px 44px')+';font-weight:900;font-size:'+(TALL?48:WIDE?40:34)+'px">Free on the App Store</div>'
 +'<div class="efine" style="margin-top:'+(TALL?30:18)+'px;font-weight:600;font-size:'+(TALL?26:WIDE?22:20)+'px;color:#9A9CA3">iPhone · founding offer for first downloads by 15 Dec 2026 (Pacific)</div>';
const midTop=TALL?(S.top+(H-S.bottom))/2:H/2;
box2.style.top=(midTop-box2.offsetHeight/2)+'px';
const eL=[...end.querySelectorAll('path.L')],eHold=end.querySelector('.hold'),eChip=end.querySelector('.echip'),eBig=[...end.querySelectorAll('.ebig span')],eDate=end.querySelector('.edate'),eCta=end.querySelector('.ecta'),eFine=end.querySelector('.efine'),ridge=end.querySelector('.ridge');

window.render=(t)=>{
  const sc=SC.find(([a,b])=>t>=a&&t<b);
  const kind=sc?sc[2]:'end';
  const isClip=kind==='clip';
  bg.style.display=isClip||kind==='end'?'none':'block';
  scrim.style.display=isClip?'block':'none';
  topLogo.style.display=kind==='end'?'none':'block';
  note.style.display=['log','warm','proj','hang','chart'].includes(kind)?'block':'none';
  heads.forEach(({n,a,b,spans})=>{
    const on=t>=a&&t<b;n.style.display=on?'block':'none';if(!on)return;
    spans.forEach((s,i)=>{
      const p=prog(t,a+0.02+i*0.08,0.3),q=outBack(p);
      s.style.opacity=clamp(p*4);
      s.style.transform='skewX(-9deg) translateX('+((1-q)*-0.4*W)+'px) scale('+(1+(1-outExpo(p))*0.35)+')';
    });
  });
  // Phone scenes
  const ph=['log','warm','proj','hang'].includes(kind);
  phone.style.display=ph?'block':'none';ring.style.display='none';box.style.display='none';bar.style.display='none';sent.style.display='none';
  if(ph){
    const a=sc[0], lt=t-a;
    const enter=outBack(prog(t,a,0.35));
    let rot=TALL?0:WIDE?3:2;
    phone.style.transform='translateY('+((1-enter)*H*0.5)+'px) rotate('+(rot*(1-enter)*4+rot)+'deg)';
    if(kind==='log'){
      // taps: V5 at 0.45 s, Flash at 1.0 s, Log at 1.55 s (scene time)
      const k=lt<0.55?'tap-0':lt<1.1?'tap-1':lt<1.85?'tap-2':'tap-3';
      const z=1.05+0.08*outExpo(prog(lt,0.4,0.3))-0.05*outExpo(prog(lt,1.6,0.3));
      cam(k,k==='tap-3'?0.72:0.70,z);
      if(lt<0.95) tap(0.928,0.5275,prog(lt,0.42,0.45));
      else if(lt<1.5) tap(0.271,0.7415,prog(lt,0.97,0.45));
      else if(lt<1.85) tap(0.586,0.853,prog(lt,1.45,0.4));
    }
    if(kind==='warm'){
      cam('warmup',0.46,1.12+0.06*prog(lt,0,1.6));
      const chips=[[0.09,0.393,0.279,0.448],[0.302,0.393,0.493,0.448],[0.515,0.393,0.704,0.448],[0.09,0.458,0.279,0.514]];
      const i=Math.min(3,Math.floor(Math.max(0,lt-0.3)/0.28));
      if(lt>0.3) hi(...chips[i],1);
    }
    if(kind==='proj'){
      cam('projects',0.55,1.08+0.07*prog(lt,0,1.6));
      bar.style.display='block';
      const fill=lt<0.5?0.45+0.35*outExpo(prog(lt,0.1,0.4)):0.80+0.20*outExpo(prog(lt,0.75,0.35));
      const x0=87/923,x1=836/923;
      bar.style.left=(x0*INNER)+'px';bar.style.top=(1088/2000*IMGH)+'px';bar.style.width=((x1-x0)*fill*INNER)+'px';
      if(lt>1.05){sent.style.display='block';const p=outBack(prog(lt,1.05,0.3));sent.style.left=(0.52*INNER)+'px';sent.style.top=(0.455*IMGH)+'px';sent.style.transform='rotate(-8deg) scale('+(0.2+0.8*p+ (1-clamp(prog(lt,1.05,0.15)))*0.6)+')';sent.style.opacity=clamp(prog(lt,1.05,0.08));}
    }
    if(kind==='hang'){
      cam('hangboard',0.47,1.1+0.12*outExpo(prog(lt,0.2,0.6)));
      const pulse=0.6+0.4*Math.sin(lt*10);
      if(lt>0.25) hi(87/923,903/2000,836/923,1078/2000,pulse);
    }
  }
  hangTxt.style.display=kind==='hang'&&WIDE?'block':'none';
  if(kind==='hang'){const lt=t-sc[0];const p=outBack(prog(lt,0.35,0.35));hangTxt.style.opacity=clamp(prog(lt,0.35,0.1));hangTxt.style.transform='translateX('+((1-p)*-200)+'px)';}
  // Chart
  chart.style.display=kind==='chart'?'block':'none';
  if(kind==='chart'){
    const lt=t-5.2,p=outExpo(prog(lt,0.15,1.2));
    cLine.style.strokeDashoffset=LEN*(1-p);cArea.style.opacity=p;
    const pt=cLine.getPointAtLength(LEN*p);cDot.setAttribute('cx',pt.x);cDot.setAttribute('cy',pt.y);
    cNum.textContent='+'+Math.round(3*outExpo(prog(lt,0.3,1.1)));
    const cp=outBack(prog(lt,0.2,0.4));cCnt.style.transform='scale('+(0.4+0.6*cp)+')';cCnt.style.transformOrigin=TALL?'100% 0':'0 0';
  }
  // Cuts
  let sh=false;for(const c of CUTS){const p=prog(t,c-0.09,0.18);if(p>0&&p<1){sh=true;const x=(-1+2*p)*(W/2+diag*0.3);b1.style.transform='translateX('+x+'px) rotate(28deg)';b2.style.transform='translateX('+(x-diag*0.2)+'px) rotate(28deg)';}}
  wipe.style.display=sh?'block':'none';
  // End card
  end.style.display=t>=END?'block':'none';
  if(t>=END){
    const e=t-END;
    ridge.style.transform='translateY('+((1-outExpo(prog(e,0,0.6)))*30)+'%)';
    eL.forEach((L,i)=>{const p=outBack(prog(e,0.05+i*0.04,0.35));L.style.opacity=clamp(prog(e,0.05+i*0.04,0.1));L.style.transform='translateY('+((1-p)*-70)+'px)'});
    eHold.style.transformBox='fill-box';eHold.style.transformOrigin='center';eHold.style.transform='scale('+(outBack(prog(e,0.45,0.3))+0.0001)+')';
    const cp=outBack(prog(e,0.55,0.3));eChip.style.opacity=clamp(prog(e,0.55,0.1));eChip.style.transform='skewX(-10deg) scale('+(0.5+0.5*cp)+')';
    eBig.forEach((s,i)=>{const p=outBack(prog(e,0.75+i*0.12,0.35));s.style.opacity=clamp(prog(e,0.75+i*0.12,0.1));s.style.transform='skewX(-9deg) scale('+(1.6-0.6*p)+')';});
    [[eDate,1.25],[eCta,1.45],[eFine,1.65]].forEach(([n,a])=>{const p=outExpo(prog(e,a,0.4));n.style.opacity=clamp(p);n.style.transform='translateY('+((1-p)*30)+'px)'});
    if(e>2.1)eCta.style.transform='scale('+(1+0.04*Math.sin((e-2.1)*Math.PI*2/0.8))+')';
  }
};
</script></body></html>`;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error(cmd + ' failed: ' + r.status);
}

function geo(f, i) {
  if (f.kind === 'wide') return `scale=${f.w}:${f.h}`;
  const cw = f.kind === 'tall' ? Math.round((1080 * f.w) / f.h / 2) * 2 : 1080;
  const cx = Math.round(Math.min(1920 - cw, Math.max(0, FOCUS[f.kind][i] * 1920 - cw / 2)));
  return `crop=${cw}:1080:${cx}:0,scale=${f.w}:${f.h}`;
}

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FORMATS);
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 600000 });
try {
  for (const name of want) {
    const f = FORMATS[name];
    const dir = join(WORK, name);
    if (existsSync(dir)) rmSync(dir, { recursive: true });
    mkdirSync(dir, { recursive: true });
    const pg = await browser.newPage();
    await pg.setViewport({ width: f.w, height: f.h, deviceScaleFactor: 1 });
    await pg.setContent(page(f), { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);

    // Background segments.
    const segs = [];
    for (const [i, [kind, file, ss, len]] of BG.entries()) {
      const seg = join(WORK, `${name}-bg${i}.mp4`);
      if (kind === 'clip') {
        const z = `scale=w='trunc(${f.w}*(1+0.1*t/${len})/2)*2':h=-2:eval=frame,crop=${f.w}:${f.h}`;
        run('ffmpeg', ['-v', 'error', '-y', '-ss', String(ss), '-t', String(len), '-i', join(SRC, file),
          '-vf', `fps=${FPS},setpts=PTS-STARTPTS,${geo(f, i)},${z},setsar=1,eq=contrast=1.1:saturation=1.2,format=yuv420p`,
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-r', String(FPS), seg]);
      } else {
        run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=0x111214:s=${f.w}x${f.h}:d=${len}:r=${FPS}`,
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', seg]);
      }
      segs.push(`file '${seg.replaceAll('\\', '/')}'`);
    }
    const listFile = join(WORK, `${name}-list.txt`);
    writeFileSync(listFile, segs.join('\n') + '\n');
    const bgFile = join(WORK, `${name}-bg.mp4`);
    run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', bgFile]);

    if (process.env.PREVIEW) {
      for (const t of process.env.PREVIEW.split(',').map(Number)) {
        await pg.evaluate((t) => window.render(t), t);
        const png = join(dir, `p-${t}.png`);
        await pg.screenshot({ path: png, omitBackground: true });
        run('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', bgFile, '-i', png, '-filter_complex', '[0:v][1:v]overlay=0:0', '-frames:v', '1', join(OUT, `v2-${name}-${t}.jpg`)]);
      }
      await pg.close();
      console.log('preview', name);
      continue;
    }
    const frames = FPS * DUR;
    for (let i = 0; i < frames; i++) {
      await pg.evaluate((t) => window.render(t), i / FPS);
      await pg.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png'), omitBackground: true });
      if (i % 90 === 0) console.log(name, 'frame', i, '/', frames);
    }
    await pg.close();
    const outTmp = join(WORK, `${name}.mp4`);
    run('ffmpeg', ['-v', 'error', '-y', '-i', bgFile, '-framerate', String(FPS), '-i', join(dir, '%04d.png'),
      '-f', 'lavfi', '-t', String(DUR), '-i', 'anullsrc=r=48000:cl=stereo',
      '-filter_complex', '[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[o]', '-map', '[o]', '-map', '2:a',
      '-t', String(DUR), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outTmp]);
    copyFileSync(outTmp, join(OUT, `DYNOMARK-founders-${name}-${f.w}x${f.h}.mp4`));
    console.log('done', name);
  }
} finally {
  await browser.close();
}
