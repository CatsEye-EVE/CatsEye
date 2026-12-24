// Pictures of the Discord server: assets/brand/discord/ (animated and still icon, invite background, server banner).
// Needs Playwright (Chromium) and ffmpeg:  node tools/discord_kit.js [output folder]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'assets', 'brand', 'discord'));
global.window = {}; require('../data/map.js'); const M = window.WC_MAP;
let s=11;const R=()=>(s=(s*16807)%2147483647)/2147483647;
// Cat's Eye, warm version, redrawn as vectors in an 824 x 824 space (traced from the server's icon)
const L=(a,b,t)=>a+(b-a)*t;
function eye({pupil=1,blink=0,glow=1,rings=true,sweep=null,id='e'}={}){
  // opening: upper edge (under the brow) and lower edge, same number of points so that a blink can blend them
  const up=[[150,520],[215,425],[330,372],[430,352],[560,318],[660,300],[705,330]];
  const lo=[[150,520],[215,560],[300,628],[400,645],[500,622],[610,520],[705,330]];
  const mid=up.map((p,i)=>[L(p[0],lo[i][0],blink),L(p[1],lo[i][1]-6,blink)]);
  const sm=(P)=>{let d='';for(let i=0;i<P.length-1;i++){const a=P[i-1]||P[i],b=P[i],c=P[i+1],e=P[i+2]||c;
    d+=`C${b[0]+(c[0]-a[0])/6},${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6},${c[1]-(e[1]-b[1])/6} ${c[0]},${c[1]} `;}return d;};
  const open=`M${mid[0]} ${sm(mid)} L${lo[6]} ${sm([...lo].reverse())} Z`;
  const pw=31*pupil, cx=431, cy=486;
  const pup=`M${cx},${cy-118} C${cx+pw*1.25},${cy-52} ${cx+pw*1.25},${cy+52} ${cx},${cy+116} C${cx-pw*1.25},${cy+52} ${cx-pw*1.25},${cy-52} ${cx},${cy-118}Z`;
  let rays='';let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<260;i++){const a=i/260*Math.PI*2+r()*.04,r0=22+r()*26,r1=70+r()*62;
    rays+=`<line x1="${cx+Math.cos(a)*r0*.8}" y1="${cy+Math.sin(a)*r0*1.6}" x2="${cx+Math.cos(a)*r1}" y2="${cy+Math.sin(a)*r1*.95}" stroke="${r()>.45?'#ffd27a':'#7a1204'}" stroke-width="${1+r()*3}" opacity="${.1+r()*.38}"/>`;}
  const brow='M6,584 C60,520 130,455 215,405 C330,340 450,312 560,277 C650,248 740,208 822,168 C776,216 736,250 688,284 C676,293 664,297 650,299 C560,309 480,326 402,350 C330,372 262,408 196,446 C130,486 66,540 6,584Z';
  const ear='M150,444 C176,370 222,306 282,259 C292,292 310,320 336,341 C300,352 262,372 232,392 C204,410 176,428 150,444Z';
  const right='M822,170 C792,250 762,318 734,376 C708,430 676,480 636,526 C586,582 508,651 392,651 C330,649 280,627 248,590 C228,566 220,540 206,498 C226,520 236,546 254,570 C288,616 342,640 400,642 C492,638 562,588 612,524 C650,462 678,404 688,340 C692,322 700,306 712,294 C752,254 788,212 822,170Z';
  const left='M6,584 C70,540 138,508 206,498 C216,528 226,556 246,584 C222,560 180,548 140,549 C92,551 46,566 6,584Z';
  const ring=(R,o)=>`<circle cx="497" cy="432" r="${R}" fill="none" stroke="#c9654a" stroke-width="2.4" opacity="${o}"/>`;
  let g='';
  if(rings){g+=ring(362,.42)+ring(498,.3);
    g+=`<g stroke="#c9654a" stroke-width="2.4" opacity=".4"><path d="M497,-80V150M497,662V950M-80,470H112M880,470H960"/><path d="M204,78L246,140M744,96L704,140M150,798L190,744M812,772L772,724"/></g>`;}
  if(sweep!==null){let w='';for(let i=0;i<26;i++){const a0=(sweep-i*2.2)*Math.PI/180,a1=(sweep-(i+1.15)*2.2)*Math.PI/180,R=498;
      w+=`<path d="M497,432L${497+Math.cos(a0)*R},${432+Math.sin(a0)*R}A${R},${R} 0 0 0 ${497+Math.cos(a1)*R},${432+Math.sin(a1)*R}Z" fill="#ff6a2c" opacity="${.13*(1-i/26)}"/>`;}
    const a=sweep*Math.PI/180;w+=`<line x1="497" y1="432" x2="${497+Math.cos(a)*498}" y2="${432+Math.sin(a)*498}" stroke="#ff8a4c" stroke-width="2.5" opacity=".45"/>`;g+=w;}
  const lines=`<path d="${left}" fill="url(#${id}d)" stroke="#e0533a" stroke-width="3"/><path d="${right}" fill="url(#${id}r)" stroke="#f0563a" stroke-width="3"/>
    <path d="${ear}" fill="url(#${id}a)" stroke="#ff6a40" stroke-width="4"/><path d="M282,259L236,388" stroke="#ff8a58" stroke-width="3" opacity=".75"/>
    <path d="${brow}" fill="url(#${id}b)" stroke="#f5602f" stroke-width="3"/><path d="M40,556 C150,455 300,372 470,322 C560,296 640,272 740,218" fill="none" stroke="#ffd9a0" stroke-width="6" opacity=".5" filter="url(#${id}t)"/>`;
  return `<defs>
    <radialGradient id="${id}i" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="136"><stop offset="0" stop-color="#fff3c4"/><stop offset=".26" stop-color="#ffcb62"/><stop offset=".46" stop-color="#f9862a"/><stop offset=".7" stop-color="#cf3d14"/><stop offset="1" stop-color="#7a1206"/></radialGradient>
    <linearGradient id="${id}b" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ff9a5a"/><stop offset=".45" stop-color="#ffab66"/><stop offset=".75" stop-color="#c9501f"/><stop offset="1" stop-color="#ff7a48"/></linearGradient>
    <linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9552a"/><stop offset="1" stop-color="#5a1a0c"/></linearGradient>
    <linearGradient id="${id}r" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c93a1c"/><stop offset=".22" stop-color="#5c130a"/><stop offset=".42" stop-color="#a52c16"/><stop offset=".62" stop-color="#ff8a5c"/><stop offset="1" stop-color="#a8301a"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9502c"/><stop offset="1" stop-color="#3a0d08"/></linearGradient>
    <clipPath id="${id}c"><path d="${open}"/></clipPath>
    <filter id="${id}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="${id}t" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter><filter id="${id}s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter></defs>
   ${g}
   <path d="M60,575 L210,425 L430,345 L700,290 L770,230 L690,470 L560,610 L400,655 L270,610 L200,545Z" fill="#0a0303" opacity=".9" filter="url(#${id}s)"/><g filter="url(#${id}g)" opacity="${.85*glow}">${lines.replace(/url\([^)]*\)/g,'#f01c04')}</g>
   ${blink>.03?`<path d="M${up[0]} ${sm(up)} L${mid[6]} ${sm([...mid].reverse())}Z" fill="#3a0a05" opacity=".9"/>`:""}
   <g clip-path="url(#${id}c)"><ellipse cx="${cx}" cy="${cy}" rx="150" ry="140" fill="#ff4a14" opacity="${.5*glow}" filter="url(#${id}g)"/>
     <ellipse cx="${cx}" cy="${cy}" rx="131" ry="124" fill="url(#${id}i)"/><g filter="url(#${id}t)">${rays}</g>
     <ellipse cx="${cx}" cy="${cy}" rx="131" ry="124" fill="none" stroke="#f2452a" stroke-width="5"/>
     <path d="${pup}" fill="none" stroke="#fff0b8" stroke-width="9" opacity="${.75*glow}" filter="url(#${id}s)"/>
     <path d="${pup}" fill="#140302" stroke="#ffe7a0" stroke-width="2.5"/>
     <path d="M${mid[0]} ${sm(mid)}" fill="none" stroke="#1a0302" stroke-width="60" opacity=".8" filter="url(#${id}s)"/></g>
   ${blink>.03?`<path d="M${mid[0]} ${sm(mid)}" fill="none" stroke="#ff7b47" stroke-width="7" opacity="${Math.min(1,blink*1.6)}"/>`:''}
   <g filter="url(#${id}s)" opacity="${.5*glow}">${lines}</g>${lines}`;
}
const stars=(w,h,n)=>{let o='';for(let i=0;i<n;i++){const b=R();o+=`<circle cx="${(R()*w).toFixed(1)}" cy="${(R()*h).toFixed(1)}" r="${(.4+b*b*1.5).toFixed(2)}" fill="${R()>.75?'#ffb98a':'#cfd8e6'}" opacity="${(.12+b*.5).toFixed(2)}"/>`;}return o;};
// New Eden from the project's own map: real positions (light years) and gates
const map=(cx,cy,k,op=1,r=1.7)=>{const P=M.s.map(a=>[cx+a[5]*k,cy-a[7]*k,a[8]]);let l='',d='';
  for(let i=0;i<M.g.length;i+=2){const a=P[M.g[i]],b=P[M.g[i+1]];if(a&&b)l+=`M${a[0].toFixed(1)},${a[1].toFixed(1)}L${b[0].toFixed(1)},${b[1].toFixed(1)}`;}
  for(const p of P){const c=p[2]>=.45?'#8fb4d6':p[2]>0?'#ffb05c':'#ff5a34';d+=`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${c}"/>`;}
  return `<g opacity="${op}"><path d="${l}" stroke="#ff7a4a" stroke-width=".7" opacity=".28" fill="none"/><g opacity=".75">${d}</g></g>`;};
const BG=(w,h)=>`<defs><radialGradient id="bgA" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#160b0a"/><stop offset=".55" stop-color="#0a0708"/><stop offset="1" stop-color="#050506"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#bgA)"/>`;
const fontCss=fs.readFileSync(path.join(root,'app','fonts.css'),'utf8').split('\n').filter(x=>x.includes("'Saira Semi Condensed'")).join('\n')
  .replace(/url\(\.\.\/assets\/fonts\/([^)]+)\)/g,(m,f)=>`url(data:font/woff2;base64,${fs.readFileSync(path.join(root,'assets','fonts',f)).toString('base64')})`);
const T="font-family:'Saira Semi Condensed';";
const glow=(id,x,y,rx,ry,c,o)=>`<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
const invite=()=>`<svg width="1920" height="1080" viewBox="0 0 1920 1080">${BG(1920,1080)}${glow('q1',330,520,620,520,'#c22a0a',.34)}${glow('q2',1620,560,620,520,'#7a2410',.3)}${glow('q3',960,1180,1100,420,'#1b3a5c',.35)}
 ${stars(1920,1080,520)}${map(1040,560,17.5,.8,2)}
 <defs><linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#060405" stop-opacity=".78"/><stop offset=".3" stop-color="#060405" stop-opacity=".3"/><stop offset=".5" stop-color="#060405" stop-opacity="0"/><stop offset=".68" stop-color="#060405" stop-opacity=".45"/><stop offset="1" stop-color="#060405" stop-opacity=".8"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#sh)"/>
 <g transform="translate(136,300) scale(.57)">${eye({id:'v',rings:true})}</g>
 <g text-anchor="middle" transform="translate(1536,0)"><text y="560" style="${T}font-weight:700;font-size:94px;letter-spacing:9px" fill="#f4ece6">CAT'S EYE</text>
 <rect x="-52" y="590" width="104" height="4" fill="#ff5a2c"/>
 <text y="641" style="${T}font-weight:600;font-size:21.5px;letter-spacing:4px" fill="#d9a58f">EVE ONLINE · INTELLIGENCE · OVERVIEW</text></g></svg>`;
// Banner: the server name and a dark gradient lie over the top, so everything that matters sits in the lower two thirds
const banner=()=>`<svg width="1920" height="1080" viewBox="0 0 960 540">${BG(960,540)}${glow('w1',250,350,420,300,'#c22a0a',.42)}${glow('w2',800,420,360,260,'#1b3a5c',.4)}
 ${stars(960,540,240)}${map(640,290,9.6,.5,1.25)}<defs><radialGradient id="tx"><stop offset="0" stop-color="#070506" stop-opacity=".8"/><stop offset="1" stop-color="#070506" stop-opacity="0"/></radialGradient></defs><ellipse cx="680" cy="355" rx="360" ry="150" fill="url(#tx)"/>
 <g transform="translate(26,128) scale(.47)">${eye({id:'n',rings:false})}</g>
 <text x="432" y="372" style="${T}font-weight:700;font-size:112px;letter-spacing:3px" fill="#fff6ef">CAT'S EYE</text>
 <text x="436" y="426" style="${T}font-weight:600;font-size:38px;letter-spacing:4.5px" fill="#ffb394">EVE ONLINE TOOLS</text></svg>`;
const N=72,FPS=20,st=stars(824,824,70);
const e=x=>x<=0?0:x>=1?1:x*x*(3-2*x);const bump=(t,a,b,c,d)=>e((t-a)/(b-a))*(1-e((t-c)/(d-c)));
const frame=(t,sw=true)=>`<svg width="512" height="512" viewBox="0 0 824 824" style="display:block">${BG(824,824)}<g opacity=".8">${st}</g><g transform="translate(412,414) scale(.86) translate(-416,-412)">${eye({id:'i',blink:bump(t,.45,.62,.66,.86)*.97,pupil:1+.75*bump(t,1.0,1.45,2.3,2.9),glow:1+.28*Math.sin(t/3.6*Math.PI*2),sweep:sw?-100+t/3.6*360:null})}</g></svg>`;
module.exports={eye};
if(require.main===module)(async()=>{
  fs.mkdirSync(out,{recursive:true});const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'discord-kit-')),b=await chromium.launch();
  const shot=async(html,w,h,scale,file)=>{const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:scale});
    await p.setContent(`<style>${fontCss} body{margin:0;background:#050506}svg{display:block}</style>${html}`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
    await p.screenshot({path:path.join(out,file)});await p.close();};
  await shot(invite(),1920,1080,1,'invite-background-1920x1080.png');
  await shot(banner().replace('width="1920" height="1080"','width="960" height="540"'),960,540,1,'server-banner-960x540.png');
  await shot(frame(0,false),512,512,2,'server-icon-static.png');
  await Promise.all([0,1,2,3].map(async k=>{const p=await b.newPage({viewport:{width:512,height:512}});await p.setContent('<body style="margin:0"><div id="r"></div>');
    for(let i=k;i<N;i+=4){await p.evaluate(h=>{document.getElementById('r').innerHTML=h;},frame(i/FPS));await p.screenshot({path:path.join(tmp,String(i).padStart(3,'0')+'.png')});}}));
  await b.close();
  execFileSync('ffmpeg',['-v','error','-y','-framerate',String(FPS),'-i',path.join(tmp,'%03d.png'),'-vf','split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0',path.join(out,'server-icon-animated.gif')]);
  fs.rmSync(tmp,{recursive:true});
})();
