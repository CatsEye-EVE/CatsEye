// The stickers of the Discord server as frames: node tools/stickers/draw.js <folder with the stones> <folder for the frames>
// Called by make.py. A cat with the eyes of the logo, and the four tiers with their stone (tools/gems) in its paws.
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.resolve(__dirname, '..', '..'), [stones, out] = process.argv.slice(2);
// 320 x 320; t runs from 0 to 1 over the loop.
const TAU=Math.PI*2, ez=x=>x<=0?0:x>=1?1:x*x*(3-2*x), bump=(t,a,b,c,d)=>ez((t-a)/(b-a))*(1-ez((t-c)/(d-c))), wave=(t,k=1,p=0)=>Math.sin((t*k+p)*TAU);
const T="font-family:'Saira Semi Condensed';font-weight:700;";
const INK='#17100f', FIRE='#ff6a35', PALE='#fff4ea';
const defs=`<defs>
 <radialGradient id="iris" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="34"><stop offset="0" stop-color="#fff0b5"/><stop offset=".3" stop-color="#ffc24f"/><stop offset=".62" stop-color="#f77a22"/><stop offset="1" stop-color="#c5300f"/></radialGradient>
 <linearGradient id="fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33211d"/><stop offset=".5" stop-color="#1d1413"/><stop offset="1" stop-color="#120c0c"/></linearGradient>
 <linearGradient id="ear" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a45"/><stop offset="1" stop-color="#7a2010"/></linearGradient>
 <filter id="cut" x="0" y="0" width="320" height="320" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="4"/><feComponentTransfer result="o"><feFuncA type="linear" slope="14" intercept="-1.1"/></feComponentTransfer><feFlood flood-color="#fffaf5"/><feComposite in2="o" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
// one eye round (0,0); the left one is mirrored. open 0..1, pupil 1 = slit, look = -1..1
function eye(side,o){
  const {open=1,pupil=1,look=0,big=1}=o, mood=side<0&&o.moodL||o.mood||'open', m=side<0?'scale(-1,1)':'';
  const at=`translate(${160+side*47},${149})`;
  if(mood==='happy')return `<g transform="${at} ${m}"><path d="M-27,11 C-15,-17 13,-19 29,5" fill="none" stroke="#ffb04a" stroke-width="9" stroke-linecap="round"/></g>`;
  if(mood==='x')return `<g transform="${at} ${m}"><path d="M-20,-17L20,17M20,-17L-20,17" fill="none" stroke="#ff8d3f" stroke-width="9.5" stroke-linecap="round"/></g>`;
  if(mood==='closed')return `<g transform="${at} ${m}"><path d="M-28,0 C-14,17 12,18 30,-3" fill="none" stroke="#ff8d3f" stroke-width="8" stroke-linecap="round"/></g>`;
  if(mood==='wide'){const g=o.gaze||0,R=25+8*g;return `<g transform="${at} ${m}"><circle r="${R+3}" fill="#ff5a1f" opacity=".55" filter="url(#soft)"/><circle r="${R}" fill="url(#iris)" stroke="#ff6a35" stroke-width="3"/><ellipse rx="${5+11*g}" ry="${20-1*g}" fill="#160505"/><circle cx="${-side*9}" cy="-10" r="6.5" fill="#fff"/><circle cx="${side*7}" cy="9" r="3" fill="#fff" opacity=".8"/><path d="M-22,${-R-9-7*g} Q2,${-R-20-9*g} 26,${-R-5-6*g}" fill="none" stroke="#ff9a58" stroke-width="7" stroke-linecap="round"/></g>`;}
  const up=-27*big*open+9*(1-open), sh=`M-32,10 C-20,${up} 10,${up-9} 37,-13 C35,14 14,28 -6,25 C-18,23 -27,18 -32,10Z`, id=`e${side<0?'l':'r'}`, px=look*side*11, w=5.4*pupil;
  return `<g transform="${at} ${m}"><clipPath id="${id}"><path d="${sh}"/></clipPath><path d="${sh}" fill="#ff5a1f" opacity=".55" filter="url(#soft)"/>
   <g clip-path="url(#${id})"><rect x="-50" y="-60" width="110" height="110" fill="#7a1a08"/><g transform="translate(${px},0)"><circle r="33" fill="url(#iris)"/>
    <path d="M0,${-27} C${w*1.35},-12 ${w*1.35},12 0,27 C${-w*1.35},12 ${-w*1.35},-12 0,${-27}Z" fill="#160505"/><circle cx="${-side*10}" cy="-10" r="5.5" fill="#fff" opacity=".95"/></g></g>
   <path d="M-34,12 C-22,${up-3} 8,${up-13} 45,-21 C28,${up+4} 0,${up+5} -34,12Z" fill="#ff9a58" stroke="#ff6a35" stroke-width="1.5" stroke-linejoin="round"/></g>`;
}
function head(o={}){
  const {dy=0,tilt=0,ear=0,mouth='w',blush=0}=o;
  const e=ear; // ears laid back when 1
  return `<g transform="translate(0,${dy}) rotate(${tilt} 160 200)">
   <path d="M64,146 C56,112 ${56-e*14},${72+e*22} ${66-e*18},${30+e*34} C${88-e*6},${40+e*18} 112,58 128,74 C148,69 172,69 192,74 C208,58 ${232+e*6},${40+e*18} ${254+e*18},${30+e*34} C${264+e*14},${72+e*22} 264,112 256,146 L272,158 L259,167 L270,182 L252,186 C238,216 202,232 160,232 C118,232 82,216 68,186 L50,182 L61,167 L48,158Z" fill="url(#fur)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
   <path d="M${76-e*14},${50+e*28} C94,62 106,72 113,82 C98,88 84,98 74,112 C70,92 ${70-e*8},${70+e*14} ${76-e*14},${50+e*28}Z" fill="url(#ear)"/><path d="M${244+e*14},${50+e*28} C226,62 214,72 207,82 C222,88 236,98 246,112 C250,92 ${250+e*8},${70+e*14} ${244+e*14},${50+e*28}Z" fill="url(#ear)"/>
   <path d="M${76-e*14},${50+e*28} L93,95 M${244+e*14},${50+e*28} L227,95" stroke="#ffb088" stroke-width="2" opacity=".7"/>
   <path d="${o.mood==='wide'?'M152,78L155,90M168,78L165,90M160,75V92':'M150,84L154,104M170,84L166,104M160,80V106'}" stroke="#ff6a35" stroke-width="4" stroke-linecap="round" opacity=".75"/>
   ${eye(-1,o)}${eye(1,o)}
   ${blush?`<ellipse cx="88" cy="190" rx="15" ry="8" fill="#ff5a4a" opacity=".55"/><ellipse cx="232" cy="190" rx="15" ry="8" fill="#ff5a4a" opacity=".55"/>`:''}
   <path d="M151,183 H169 L160,192Z" fill="#ff7d4d" stroke="#ff7d4d" stroke-width="3" stroke-linejoin="round"/>
   ${mouth==='w'?`<path d="M143,199 C147,208 157,207 160,196 C163,207 173,208 177,199" fill="none" stroke="#ff9a6a" stroke-width="4" stroke-linecap="round"/>`:''}
   ${mouth==='open'?`<path d="M146,199 C152,203 168,203 174,199 C176,214 168,222 160,222 C152,222 144,214 146,199Z" fill="#a3230f" stroke="#ff9a6a" stroke-width="3"/><path d="M152,215 C156,210 164,210 168,215 C166,219 154,219 152,215Z" fill="#ff8f7a"/>`:''}
   ${mouth==='o'?`<ellipse cx="160" cy="209" rx="${o.gape||9}" ry="${(o.gape||9)*1.25}" fill="#5c0f06" stroke="#ff9a6a" stroke-width="3.5"/>`:''}
   ${mouth==='flat'?`<path d="M146,204 H174" stroke="#ff9a6a" stroke-width="4" stroke-linecap="round"/>`:''}
   <g stroke="#ffb596" stroke-width="2.4" stroke-linecap="round" opacity=".75"><path d="M106,196L76,192M107,204L79,206M214,196L244,192M213,204L241,206"/></g></g>`;
}
const text=(s,x,y,size,fill=PALE,rot=0,sp=1)=>`<text x="${x}" y="${y}" text-anchor="middle" transform="rotate(${rot} ${x} ${y})" style="${T}font-size:${size}px;letter-spacing:${sp}px;paint-order:stroke" stroke="${INK}" stroke-width="13" stroke-linejoin="round" fill="${fill}">${s}</text>`;
const paw=(x,y,r,len=90)=>`<g transform="translate(${x},${y}) rotate(${r})"><path d="M-19,0 C-24,-30 24,-30 19,0 L17,${len} H-17Z" fill="url(#fur)" stroke="#ff8a55" stroke-width="3.5" stroke-linejoin="round"/><path d="M-7,-20V-8M7,-20V-8" stroke="#ff8a55" stroke-width="3.5" stroke-linecap="round"/></g>`;
const heart=(x,y,s,c='#ff4a55',o=1)=>`<path transform="translate(${x},${y}) scale(${s})" opacity="${o}" d="M0,8 C-14,-3 -10,-14 -4,-12 C-1,-11 0,-8 0,-7 C0,-8 1,-11 4,-12 C10,-14 14,-3 0,8Z" fill="${c}" stroke="${INK}" stroke-width="1.6"/>`;
const star=(x,y,r,o=1,c='#ffd98a')=>r<.5?'':`<path transform="translate(${x},${y})" opacity="${o}" d="M0,${-r}C${r*.12},${-r*.12} ${r*.12},${-r*.12} ${r},0C${r*.12},${r*.12} ${r*.12},${r*.12} 0,${r}C${-r*.12},${r*.12} ${-r*.12},${r*.12} ${-r},0C${-r*.12},${-r*.12} ${-r*.12},${-r*.12} 0,${-r}Z" fill="${c}"/>`;
const coin=(x,y,f=1)=>{const w=Math.max(.14,Math.abs(f));return `<g transform="translate(${x},${y}) scale(${w},1)"><circle r="23" fill="#ffc53d" stroke="${INK}" stroke-width="5"/><circle r="15.5" fill="#ffdf85" stroke="#d98d12" stroke-width="2.5"/><path d="M0,-11C5,-5 5,5 0,11C-5,5 -5,-5 0,-11Z" fill="#a85a08"/></g>`;};
const tag=(x,y,rot)=>`<g transform="translate(${x},${y}) rotate(${rot})"><path d="M0,-6V16" stroke="#ffe3c9" stroke-width="4"/><path d="M0,8L32,34V98H-32V34Z" fill="#ffc24f" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cy="31" r="6" fill="${INK}"/><text y="79" text-anchor="middle" style="${T}font-size:36px" fill="#5a1d08">ISK</text></g>`;
const limb=(d,w,c)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const blink=(t,at)=>1-bump(t,at,at+.05,at+.07,at+.13)*.97;
const S={
 'o7':t=>{const k=bump(t,.08,.2,.7,.84);
   return `<g transform="translate(${20*(1-k)},${150*(1-k)})">${limb('M286,196L240,262',45,'#ff8a55')+limb('M286,196L240,262',38,'#1d1413')}</g>`+head({tilt:-3*k,open:blink(t,.9),mouth:'w'})+`<g transform="translate(${20*(1-k)},${150*(1-k)})">${limb('M236,118L286,196',45,'#ff8a55')+limb('M236,118L286,196',38,'#1d1413')+limb('M286,196L276,211',38,'#1d1413')}<path d="M222,107l9,11M233,100l6,12" stroke="#ff8a55" stroke-width="3.5" stroke-linecap="round"/></g>`+text('o7',92,294,92);},
 'gf':t=>{const j=Math.abs(wave(t,1)),q=(a)=>Math.max(0,wave(t,1,a));return ['',head({mood:'happy',mouth:'open',dy:-9*j,blush:1})+text('GF',160,298,94,'#ffc24f',0,4),star(34,70,24*q(.1))+star(290,56,28*q(-.02))+star(276,214,18*q(.5))+star(48,226,16*q(.4))];},
 'gate-camp':t=>{const p=.5+.5*wave(t,2);let r='';for(const q of [0,.5]){const f=(t+q)%1;r+=`<circle cx="160" cy="146" r="${70+f*82}" fill="none" stroke="#ff3b2a" stroke-width="${7*(1-f)}" opacity="${(1-f)*.95}"/>`;}
   return [r,head({open:.62,pupil:.7,look:wave(t,1)*.9,ear:.35,mouth:'flat'})+`<g transform="translate(262,52) scale(${1+.1*p})"><path d="M0,-32L33,25H-33Z" fill="${p>.5?'#ff3b2a':'#d92514'}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M0,-13V7M0,15.5V16" stroke="#fff" stroke-width="7.5" stroke-linecap="round"/></g>`+text('GATE CAMP!',160,290,57,'#ff5a3a',0,0)];},
 'hot-drop':t=>{const k=ez(t/.16)*(1-ez((t-.88)/.12)),sh=k*Math.sin(t*TAU*9)*3;let ray='';for(let i=0;i<14;i++){const a=i/14*TAU+t*TAU/14,R=120+34*k+(i%2?0:14);ray+=`<path d="M${160+Math.cos(a-.07)*40},${140+Math.sin(a-.07)*40}L${160+Math.cos(a)*R},${140+Math.sin(a)*R}L${160+Math.cos(a+.07)*40},${140+Math.sin(a+.07)*40}Z" fill="#7fd4ff" opacity="${.25+.65*k}"/>`;}
   return [ray,`<g transform="translate(${sh},0)">${head({mood:'wide',gaze:k,ear:k,mouth:'o',gape:6+7*k})}</g>`+text('HOT DROP!',160,291,61,'#8fdcff',0,0)];},
 'afk':t=>{const b=wave(t,1);let z='';for(const q of [0,.33,.66]){const f=(t+q)%1,k=Math.min(1,f*5)*Math.min(1,(1-f)*5);if(k>.08)z+=text('Z',250+f*36+Math.sin(f*7)*5,128-f*82,(26+f*30)*k,'#9fc6ff',10);}
   return `<g transform="translate(-22,0)">${head({mood:'closed',mouth:'w',dy:4+3*b,tilt:-5+1.2*b,ear:.3})}</g>`+z+text('AFK',150,296,86,'#9fc6ff',0,3);},
 'thanks':t=>{let h='';for(const [q,x,s,d] of [[0,46,1.7,1],[.4,276,2.1,-1],[.7,250,1.3,1]]){const f=(t+q)%1;{const k=Math.min(1,f*6)*Math.min(1,(1-f)*4);if(k>.08)h+=heart(x+Math.sin(f*8)*6*d,120-f*78,s*(.8+.5*f)*k);}}
   return head({mood:'happy',mouth:'open',blush:1,tilt:4*wave(t,1)})+h+text('THANKS!',160,291,70,'#ff8f8a',0,1);},
 'fixed':t=>{const k=wave(t,2);const c=ez(t/.14)*(1-ez((t-.93)/.07));return head({moodL:bump(t,.0,.05,.42,.5)>.5?'happy':'open',tilt:-3,mouth:'open'})+`<g transform="translate(258,176) rotate(${14+k*13})"><path d="M-8,70L-8,-12C-26,-20 -28,-44 -12,-56L-12,-34L0,-27L12,-34L12,-56C28,-44 26,-20 8,-12L8,70C8,80 -8,80 -8,70Z" fill="#c9d3dc" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`+paw(258,214,8,60)+`<g transform="translate(52,58) scale(${.2+.8*c})" opacity="${c}"><circle r="30" fill="#2fbf71" stroke="${INK}" stroke-width="6"/><path d="M-13,1L-4,11L14,-10" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`+text('FIXED!',150,293,78,'#63e39c',0,1);},
 'i-see-you':t=>{const l=t<.5?L(-1,1,ez((t-.1)/.16)):L(1,-1,ez((t-.62)/.16));return head({look:l,pupil:1+.8*bump(t,.3,.4,.5,.6),open:.9*blink(t,.82),mouth:'flat',tilt:l*2})+text('I SEE YOU',160,290,62,'#ffc24f',0,1);},
 'wtb':t=>{const u=Math.sin(Math.min(1,t/.8)*Math.PI),c=t<.8?u:0,y=186-c*128;
   return head({mood:'wide',gaze:.55+.45*c,mouth:'open',dy:-3*c,tilt:-3})+paw(262,226+(t>.8?5*Math.sin((t-.8)*5*Math.PI):0),-6,60)+coin(262,y,t<.8?Math.cos(t/.8*TAU*1.5+Math.PI)*-1:1)+text('WTB',142,296,88,'#63e39c',0,2);},
 'wts':t=>{const w=wave(t,1),l=bump(t,.02,.08,.5,.58)>.5;return head({moodL:l?'happy':'open',mouth:'open',tilt:-3+2*w,blush:l?1:0})+paw(262,136,4,96)+tag(260,136,13*w)+text('WTS',132,296,88,'#ff9d42',0,2);},
 'rip':t=>{const b=wave(t,1),h=(o)=>`<ellipse cx="160" cy="${49-5*b}" rx="50" ry="14" fill="none" ${o}/>`;
   return ['',`<g transform="translate(8,22) scale(.95)">${head({mood:'x',mouth:'flat',tilt:3+2*wave(t,1,.2),ear:.45})}</g>`+h(`stroke="${INK}" stroke-width="17"`)+h('stroke="#ffd45c" stroke-width="8"')+text('RIP',160,298,88,'#cfd9e6',0,4),star(50,64,16*Math.max(0,wave(t,1,.05)),1,'#fff2c4')+star(272,74,20*Math.max(0,wave(t,1,.45)),1,'#fff2c4')];},
};
const L=(a,b,t)=>a+(b-a)*t;
// a pose that says it all comes first: it is the still picture of people who turn animations off
const FIRST={'o7':.4,'gf':.25,'gate-camp':.22,'hot-drop':.5,'afk':.5,'thanks':.3,'fixed':.25,'i-see-you':.45,'wtb':.3,'wts':.2,'rip':.12};
// the four tiers: the stone of the app in the cat's paws
const TIER={silver:['SILVER',84,['#ffffff','#aebccb'],78],ruby:['RUBY',96,['#ffb3c0','#e0355a'],74],obsidian:['OBSIDIAN',68,['#e2d8ff','#8566e0'],52],vip:['VIP',104,['#fff3bf','#eaa91c'],78]};
const PTS=[[70,60,17,.05],[252,82,20,.4],[236,34,13,.72],[92,150,12,.6]];
function tier(k,t,img){const [name,size,[c1,c2],pw]=TIER[k];let x='';for(const [a,b,r,q] of PTS){const f=(t+q)%1;x+=star(a,b,r*Math.max(0,Math.sin(f*Math.PI*2)),1,'#fff');}
  return [`<circle cx="160" cy="116" r="128" fill="url(#halo)"/>`,`<defs><linearGradient id="nm" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${c1}"/><stop offset=".85" stop-color="${c2}"/></linearGradient><radialGradient id="halo"><stop offset=".55" stop-color="${c2}" stop-opacity=".55"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></radialGradient></defs>
   <image href="${img}" x="52" y="4" width="216" height="216"/>${paw(160-pw,196,24,50)}${paw(160+pw,196,-24,50)}`+text(name,160,298,size,'url(#nm)',0,2),x];}
const wrap=r=>{const [back,main,top='']=Array.isArray(r)?r:['',r];return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320" style="display:block">${defs}<g transform="translate(5,5) scale(.97)">${back}</g><g filter="url(#cut)"><g transform="translate(5,5) scale(.97)">${main}</g></g><g transform="translate(5,5) scale(.97)">${top}</g></svg>`;};
const svg=(k,t,img)=>wrap(TIER[k]?tier(k,t,img):S[k]((t+FIRST[k])%1));
const fontCss = fs.readFileSync(path.join(root, 'app', 'fonts.css'), 'utf8').split('\n').filter((x) => x.includes("'Saira Semi Condensed'")).join('\n')
  .replace(/url\(\.\.\/assets\/fonts\/([^)]+)\)/g, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')})`);
const two = (i) => String(i).padStart(2, '0'), jobs = [...Object.keys(S).map((n) => [n, 28]), ...Object.keys(TIER).map((n) => [n, 20])];
module.exports = { head, limb, paw, coin, heart, star, text, defs, fontCss, INK };
if (require.main === module) (async () => {
  const b = await chromium.launch();
  await Promise.all([0, 1, 2, 3].map(async (w) => {
    const q = await b.newPage({ viewport: { width: 320, height: 320 } });
    await q.setContent(`<style>${fontCss} html,body{margin:0;background:transparent}</style><div id="r"><span style="font:700 40px 'Saira Semi Condensed'">GF</span></div>`);
    await q.evaluate(() => document.fonts.ready);
    for (let j = w; j < jobs.length; j += 4) {
      const [n, N] = jobs[j];
      for (let i = 0; i < N; i++) {
        const img = TIER[n] ? 'data:image/png;base64,' + fs.readFileSync(path.join(stones, `${n}_${two(i)}.png`)).toString('base64') : '';
        await q.evaluate(async (h) => { document.getElementById('r').innerHTML = h; const im = document.querySelector('image'); if (im) { const x = new Image(); x.src = im.getAttribute('href'); await x.decode(); } }, svg(n, i / N, img));
        await q.screenshot({ path: path.join(out, `${n}_${two(i)}.png`), omitBackground: true });
      }
    }
  }));
  await b.close();
})();
