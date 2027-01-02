// Step two's picture: a design workspace with wireframes of the demo's own pages.
// It reads where everything sits on each real page and draws that in plain greys, so after a demo changes, run it again.
//   node workspace.js [cafe barber painter dj]   -> /tmp/hw/f-<trade>2-c.png   (needs the site on port 4173)
const {chromium}=require('playwright'),fs=require('fs');
const F=__dirname+'/../../Assets/fonts/hanken-grotesk.woff2';
const font=`@font-face{font-family:K;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(F).toString('base64')})}`;
// name, page, window width, then where it goes on the canvas: x, y, width, height shown. `at` starts lower down the page.
const P={
 cafe:{pages:['Home','Kitchen screen'],note:'Bigger photos?',pin:[470,600],on:0,layers:['Header','Headline','Order button','Photos','Menu','Find us'],frames:[['Home','cafe/',1280,250,120,440,910],['Home, phone','cafe/',390,740,120,164,560],['Kitchen screen','cafe/orders/',1280,960,120,400,262],['Menu, phone','cafe/',390,960,440,164,590,'#menu'],['Home, tablet','cafe/',820,1170,440,300,590],['Visit, phone','cafe/',390,740,730,164,300,'#visit']]},
 barber:{pages:['Home','Shop diary'],note:'Photos first',pin:[470,330],on:0,layers:['Header','Two photos','Book button','Prices','Barbers','Find us'],frames:[['Home','barber/',1280,250,120,440,910],['Home, phone','barber/',390,740,120,164,560],['Shop diary','barber/diary/',1280,960,120,400,262],['Booking, phone','barber/#book',390,960,440,164,590],['Home, tablet','barber/',820,1170,440,300,590],['Prices, phone','barber/',390,740,730,164,300,'#cuts']]},
 painter:{pages:['Home','Price a wall'],note:'Can I try a colour?',pin:[404,330],on:0,layers:['Header','Wall photo','Colours','Finished jobs','Price a wall','Contact'],frames:[['Home','painter/',1280,250,120,440,910],['Home, phone','painter/',390,740,120,164,560],['Price a wall','painter/',1280,960,120,400,262,'#price'],['Price, phone','painter/',390,960,440,164,590,'#price'],['Home, tablet','painter/',820,1170,440,300,590],['Jobs, phone','painter/',390,740,730,164,300,'#work']]},
 dj:{pages:['Home','Book a night'],note:'Can they hear these?',pin:[388,690],on:0,layers:['Name','Turntables','Play button','Records','Dates','Book a night'],frames:[['Home','dj/',1280,250,120,440,910],['Home, phone','dj/',390,740,120,164,560],['Book a night','dj/',1280,960,120,400,262,'#book'],['Records, phone','dj/',390,960,440,164,590,'#records'],['Home, tablet','dj/',820,1170,440,300,590],['Booking, phone','dj/',390,740,730,164,300,'#book']]},
};
// Runs in the page: the boxes, pictures, buttons and lines of text, in page pixels.
const read=()=>{
 // An open panel covers the page, so draw that and not what is behind it.
 const ROOT=document.querySelector('dialog[open]')||document.body;const out=[],W=innerWidth,Y=scrollY,box=r=>[r.left,r.top+Y,r.width,r.height].map(Math.round);
 const stuck=e=>{for(;e&&e!==ROOT&&e!==document.body;e=e.parentElement)if(getComputedStyle(e).position==='fixed'||(getComputedStyle(e).position==='sticky'&&getComputedStyle(e).bottom!=='auto'))return true};
 const lum=c=>{const m=c.match(/[\d.]+/g);return !m||(m[3]!==undefined&&+m[3]<.5)?null:(.3*m[0]+.59*m[1]+.11*m[2])/255};
 const LAND=document.querySelector('.plane'),land=LAND&&document.querySelector('.hero').getBoundingClientRect();
 const seen=e=>!(LAND&&e.closest('.hero'))&&!stuck(e)&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&!e.closest('.demo-bar,[aria-hidden=true] svg');
 for(const e of ROOT.querySelectorAll('*')){
  if(!seen(e))continue;const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(r.width<4||r.height<4||r.right<2||r.left>W)continue;
  const t=e.tagName;
  if(t==='IMG'||t==='VIDEO'){out.push(['pic',...box(r)]);continue}
  if(t==='CANVAS'){if(!LAND)out.push(['pic',...box(r)]);continue}
  const b=lum(s.backgroundColor),line=parseFloat(s.borderTopWidth)>0&&parseFloat(s.borderLeftWidth)>0;
  if(e.closest('svg'))continue;
  const press=(t==='BUTTON'||t==='INPUT'||t==='SELECT'||t==='TEXTAREA'||(t==='A'&&b!==null))&&(b!==null||line||t==='INPUT');
  if(press)out.push(['btn',...box(r),b!==null&&r.width>70&&t!=='INPUT'&&(b<.45||s.fontWeight>=600)?1:0]);
  else if(b!==null&&e.closest('.hero')&&r.width>W*.6&&r.width<W-2&&r.height>300)out.push(['pic',...box(r)]);
  else if(r.width>W*.9&&r.height>90&&b!==null&&b<.93)out.push(['band',...box(r)]);
  else if((line||b!==null)&&r.width<W*.9&&r.height>40)out.push(['card',...box(r)]);
 }
 const w=document.createTreeWalker(ROOT,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){
  const e=n.parentElement;if(!n.data.trim()||!seen(e)||/^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(e.tagName))continue;
  const s=getComputedStyle(e),z=parseFloat(s.fontSize),up=s.textTransform==='uppercase';const g=document.createRange();let cur=null;
  for(const m of n.data.matchAll(/\S+/g)){g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);const r=g.getBoundingClientRect();if(!r.width||r.right<0||r.left>W)continue;
   if(cur&&Math.abs(cur.y-r.top)<z*.5){cur.t+=' '+m[0];cur.R=r.right}else{cur={t:m[0],x:r.left,y:r.top,R:r.right,h:r.height};out.push(['text',cur,z,e.closest('button,a')?1:0])}}
  }
 return {land:land?box(land):null,H:ROOT===document.body?document.documentElement.scrollHeight:ROOT.scrollHeight,out:out.map(o=>o[0]==='text'?['text',Math.round(o[1].x),Math.round(o[1].y+Y),Math.round(o[1].R-o[1].x),Math.round(o[1].h),o[1].t,o[2],o[3]]:o)};
};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const draw=(d,w,k)=>{ // k: picture pixels per page pixel
 let s='';const big=17/k; // words shorter than this on the page become grey bars
 for(const [t,x,y,W,h,a,z] of d.out){
  if(t==='band')s+=`<rect x="${x}" y="${y}" width="${W}" height="${h}" fill="#e6e7ea"/>`;
  if(t==='card')s+=`<rect x="${x}" y="${y}" width="${W}" height="${h}" fill="#fff" stroke="#b9bcc3" stroke-width="${1.2/k}"/>`;
  if(t==='pic')s+=`<g stroke="#8f939c" stroke-width="${1.2/k}"><rect x="${x}" y="${y}" width="${W}" height="${h}" fill="#cfd2d8"/><path d="M${x} ${y}l${W} ${h}M${x+W} ${y}l${-W} ${h}"/></g>`;
  if(t==='btn')s+=`<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="${3/k}" fill="${a?'#5b5f69':'#fff'}" stroke="#5b5f69" stroke-width="${1.4/k}"/>`;
  if(t==='text'){const on=d.out.some(o=>o[0]==='btn'&&o[5]&&x>=o[1]-2&&x<o[1]+o[3]&&y>=o[2]-6&&y<o[2]+o[4]);
   if(z>=big){const f=Math.max(z*.72,Math.min(z*.92,W/(a.length*.5)));s+=`<text x="${x}" y="${y+h/2+f*.35}" font-size="${f}" fill="${on?'#fff':'#26282d'}">${esc(a)}</text>`}
   else s+=`<rect x="${x}" y="${y+h*.3}" width="${W}" height="${Math.max(h*.34,2/k)}" rx="${1/k}" fill="${on?'#fff':'#a3a7b0'}"/>`}
 }
 return s};
module.exports={P,read,draw};
if(require.main===module)(async()=>{
 const b=await chromium.launch(),want=process.argv.slice(2);
 await Promise.all(Object.entries(P).filter(([k])=>!want.length||want.includes(k)).map(async([k,c])=>{
  const fr=await Promise.all(c.frames.map(async([name,url,w,x,y,W,H,at])=>{
   const p=await b.newPage({viewport:{width:w,height:w<500?844:800},reducedMotion:'reduce'});await p.clock.setFixedTime(new Date('2027-01-05T01:41:00Z'));
   await p.goto('http://localhost:4173/demos/'+url);await p.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important}'});await p.waitForTimeout(900);
   const top=at?await p.evaluate(a=>{const e=document.querySelector(a);if(!e)throw Error('no '+a);return Math.round(e.getBoundingClientRect().top+scrollY)},at):0,d=await p.evaluate(read);await p.close();
   const s=W/w,h=Math.min(H,(d.H-top)*s);if(d.land){const [L,T,A,B]=d.land,n=A<500,r=A*(n?.21:.13),cy=T+B*(n?.6:.66);d.out.unshift(['pic',L,T,A,B]);d.hand=`<text x="${A*.06}" y="${T+B*(n?.24:.36)}" font-size="${A*(n?.165:.15)}" fill="#26282d">DJ Gorse</text>`+[n?.27:.24,n?.73:.76].map((q,i)=>`<g fill="#fff" stroke="#5b5f69" stroke-width="${2/s}"><circle cx="${A*q}" cy="${cy}" r="${r}"/>${i?`<circle cx="${A*q}" cy="${cy}" r="${r*.3}"/>`:`<path fill="#5b5f69" d="M${A*q-r*.3} ${cy-r*.42}v${r*.84}l${r*.75} ${-r*.42}z"/>`}</g>`).join('')}return {name,x,y,W,h,svg:`<svg x="${x}" y="${y}" width="${W}" height="${h}" viewBox="0 ${top} ${w} ${h/s}"><rect y="${top}" width="${w}" height="${h/s}" fill="#fff"/>${draw(d,w,s)}${d.hand||''}</svg>`}}));
  const sel=fr[c.on],hd=(x,y)=>`<rect x="${x-6}" y="${y-6}" width="12" height="12" fill="#fff" stroke="#ff6a3d" stroke-width="3"/>`;
  const p=await b.newPage({viewport:{width:1200,height:800}});
  await p.setContent(`<style>${font}body{margin:0;background:#1f2024}svg{display:block;font-family:K;font-weight:700}</style><svg width="1200" height="800">
   <defs><pattern id="g" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#3a3c43"/></pattern></defs><rect width="1200" height="800" fill="#26272c"/><rect width="1200" height="800" fill="url(#g)"/>
   <g transform="translate(222 62) scale(.82) translate(-222 -62)">${fr.map((f,i)=>`<text x="${f.x}" y="${f.y-13}" font-size="26" fill="${i===c.on?'#ff8a63':'#b9bcc6'}">${f.name}</text>${f.svg}`).join('')}
   <rect x="${sel.x-2}" y="${sel.y-2}" width="${sel.W+4}" height="${sel.h+4}" fill="none" stroke="#ff6a3d" stroke-width="4"/>${hd(sel.x-2,sel.y-2)+hd(sel.x+sel.W+2,sel.y-2)}
   <g transform="translate(${c.pin})"><path d="M0 0V-26a26 26 0 0 1 26-26H${c.note.length*13+36}a26 26 0 0 1 0 52Z" fill="#ffd36b"/><text x="26" y="-17" font-size="29" fill="#33240a">${c.note}</text></g></g>
   <rect width="222" height="800" fill="#18191c"/><rect width="1200" height="62" fill="#18191c"/><path d="M0 62H1200M222 62V800" stroke="#3a3c43" stroke-width="2"/>
   <g fill="none" stroke="#c9ccd4" stroke-width="3.4" stroke-linejoin="round"><rect x="250" y="12" width="42" height="38" rx="8" fill="#e0522b" stroke="none"/><path d="M264 20v21l6-6 4 8 4-2-4-8h8z" fill="#fff" stroke="none"/><path d="M322 22h28M322 40h28M328 16v30M344 16v30"/><rect x="384" y="18" width="28" height="26"/><circle cx="460" cy="31" r="14"/><path d="M500 20h26M513 20v25"/><path d="M560 18h32v20h-18l-8 8v-8h-6z"/></g>
   <text x="1172" y="40" font-size="24" fill="#c9ccd4" text-anchor="end">28%</text><text x="24" y="40" font-size="24" fill="#f1f1f3">Wireframes</text>
   <g font-size="22" fill="#c9ccd4"><text x="24" y="104" fill="#80848f" font-size="19">Pages</text>${c.pages.map((t,i)=>`${i?'':'<rect x="12" y="118" width="198" height="38" rx="7" fill="#383a41"/>'}<text x="26" y="${145+i*42}">${t}</text>`).join('')}
   <text x="24" y="248" fill="#80848f" font-size="19">Layers</text>${c.layers.map((t,i)=>`<path d="M26 ${274+i*44}h14v14h-14z" fill="none" stroke="#80848f" stroke-width="2.4"/><text x="52" y="${289+i*44}">${t}</text>`).join('')}</g></svg>`);
  await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`/tmp/hw/f-${k}2-c.png`});await p.close()}));
 await b.close()})();
