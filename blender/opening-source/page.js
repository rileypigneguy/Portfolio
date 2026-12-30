const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
const go=async(name,o,ts)=>{const c=await b.newContext(o);const p=await c.newPage();p.on('pageerror',e=>errs.push(name+e.message));p.on('console',m=>m.type()=='error'&&errs.push(name+m.text()));await p.goto('http://localhost:4174/',{waitUntil:'load'});await p.waitForTimeout(700);
for(const t of ts){if(t!='')await p.evaluate(t=>new Promise(r=>{const v=document.querySelector('.opening video');v.onseeked=()=>setTimeout(r,900);v.currentTime=t}),t);await p.screenshot({path:`/tmp/op/t/p-${name}-${t}.png`})}
console.log(name,await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('.opening').className,document.querySelector('.opening video').paused,document.querySelector('.opening video').currentSrc]));await c.close()};
await Promise.all([go('desk',{viewport:{width:1440,height:800}},[2.2,7.6,10,14.5,18,23,28]),go('phone',{viewport:{width:390,height:780},isMobile:true},[1.3,14.5,28]),go('calm',{viewport:{width:1440,height:800},reducedMotion:'reduce'},['']),go('nojs',{viewport:{width:1280,height:720}},[2])]);
console.log(errs);await b.close()})()
