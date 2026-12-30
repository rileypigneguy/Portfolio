// The header of Danielle's site for the laptop picture, with "CV" changed to "CV download" at Riley's
// request. Her own site is not changed. Prints where each link sits, for `menu` in script.js.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:804},deviceScaleFactor:2,reducedMotion:'reduce'});
await p.goto('http://localhost:4180/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
const links=await p.evaluate(()=>{const all=[...document.querySelectorAll('header a')].filter(a=>a.offsetWidth);all.find(a=>a.textContent.trim()==='CV').textContent='CV download';return all.map(a=>{const r=a.getBoundingClientRect();return[a.textContent.trim(),Math.round(r.x),Math.round(r.width)]})});
const h=await p.evaluate(()=>document.querySelector('header').offsetHeight);await p.screenshot({path:'/tmp/sc/long-danielle-head.png',clip:{x:0,y:0,width:1400,height:h}});console.log(h,JSON.stringify(links));await b.close()})()
