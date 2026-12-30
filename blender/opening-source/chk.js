const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
for(const [w,h,d,ts] of [[1690,1010,1,[1,4.8,11,16]],[1440,790,1,[1,8,19,27.5]],[1366,650,1,[1,14.5]],[2560,1080,1,[1,16,24]],[1024,768,1,[1,16]],[820,1180,1,[1,11]],[390,664,2,[1,5,8.5,12,16.5,20,24,28.6]],[375,553,1,[1,16]],[430,840,1,[1,27]]]){
const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:d});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text()));
await p.goto('http://localhost:4174/');await p.waitForFunction(()=>document.querySelector('.playing'),null,{timeout:15000}).catch(()=>console.log('noplay'));
console.log(w,h,await p.evaluate(()=>[document.querySelector('video').currentSrc.split('/').pop(),document.documentElement.scrollWidth,JSON.stringify(document.querySelector('.film').getBoundingClientRect()),document.querySelector('.told').offsetHeight].join(' ')));
for(const t of ts){await p.evaluate(async t=>{const v=document.querySelector('.opening video');v.pause();await new Promise(r=>{v.onseeked=r;v.currentTime=t});v.play();await new Promise(r=>setTimeout(r,250));v.pause();await new Promise(r=>setTimeout(r,500))},t);await p.screenshot({path:`/tmp/cut/k-${w}-${t}.png`})}
await p.mouse.click(w/2,200);await p.waitForTimeout(1300);await p.screenshot({path:`/tmp/cut/k-${w}-z.png`});console.log(await p.evaluate(()=>scrollY));await p.close()}
await b.close()})()
