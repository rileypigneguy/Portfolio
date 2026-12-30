const {chromium}=require('playwright'),clean=require('/home/user/Portfolio/blender/scene-source/sound-clean.js');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1400,height:770},deviceScaleFactor:2,reducedMotion:'reduce'});await p.goto('http://localhost:4181/',{waitUntil:'networkidle'});
await p.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,250))}scrollTo({top:0,behavior:'instant'})});
console.log('names a person:',await clean(p));await p.waitForTimeout(800);
console.log(await p.evaluate(()=>{const h=document.querySelector('.site-header'),s=getComputedStyle(h);return [s.position,s.backgroundColor,s.backdropFilter,h.offsetHeight,document.documentElement.scrollHeight,document.querySelector('#resources').offsetTop,s.borderBottom,s.boxShadow]}));
const shot=await p.screenshot();require('fs').writeFileSync('sound-top.png',shot);
const hh=await p.evaluate(()=>document.querySelector('.site-header').offsetHeight);
// the header as it looks once the page has scrolled, over the page's own paper
await p.screenshot({path:'long-sound-head.png',clip:{x:0,y:0,width:1400,height:hh}});
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('a,button,summary,input,select')].filter(a=>a.offsetWidth&&getComputedStyle(a).visibility!='hidden').map(a=>{const r=a.getBoundingClientRect();return[(a.textContent||a.value).trim().replace(/\s+/g,' ').slice(0,30),a.getAttribute('href'),Math.round(r.x),Math.round(r.y+scrollY),Math.round(r.width),Math.round(r.height)]}))).replace(/\],/g,'],\n'));
await p.evaluate(()=>document.querySelector('.site-header').style.visibility='hidden');
const H=await p.evaluate(()=>document.documentElement.scrollHeight);await p.screenshot({path:'long-sound.png',fullPage:true});console.log(H);
const q=await b.newPage({viewport:{width:1400,height:814},deviceScaleFactor:2});await q.setContent(`<style>body{margin:0;overflow:hidden;font:500 13px "Mona Sans",Liberation Sans,sans-serif;background:#fff}.b{height:44px;background:#ececea;display:flex;align-items:center;gap:8px;padding:0 18px;box-sizing:border-box;position:relative}i{width:12px;height:12px;border-radius:9px;background:#c4c1bc}.u{position:absolute;left:50%;transform:translateX(-50%);background:#fff;border-radius:8px;padding:6px 0;width:420px;text-align:center;color:#4d4947}img{display:block;width:1400px}</style><div class=b><i></i><i></i><i></i><span class=u>thesoundsculptor.com.au</span></div><img src="data:image/png;base64,${shot.toString('base64')}">`);await q.waitForTimeout(500);await q.screenshot({path:'/tmp/sc/sound-screen.png'});
await b.close()})()
