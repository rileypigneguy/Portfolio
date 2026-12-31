// DJ Gorse on its screens, for the scene (laptop) and the film set (tablet, phone). Needs the site on port 4173.
// With reduced motion, so the opening screen is still: the big "press play" before anything has been pressed.
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const [w,h,s,out] of [[1400,848,44,'dj'],[1130,820,28,'dj-tablet'],[390,848,46,'dj-phone']]){const phone=w<500,lap=s==44,k=lap?2:3;
const p=await b.newPage({viewport:{width:w,height:h-s},deviceScaleFactor:k,reducedMotion:'reduce'});await p.clock.setFixedTime(new Date('2027-01-06T01:41:00Z'));
await p.goto('http://localhost:4173/demos/dj/',{waitUntil:'networkidle'});await p.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important;scrollbar-width:none}'});await p.waitForTimeout(1500);
await p.evaluate(()=>{const {stage}=window.deck;Object.defineProperty(window,'devicePixelRatio',{value:4});stage.quality=2;dispatchEvent(new Event('resize'))});await p.waitForTimeout(4000);
const img=(await p.screenshot()).toString('base64');await p.close();
const q=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:k});
const bar=lap?`<div class=s style="background:#e9e7e4;color:#5c5956;justify-content:center;font-size:13px;font-weight:400"><b></b><b style="left:42px"></b><b style="left:62px"></b><span style="background:#fff;border-radius:7px;width:430px;height:26px;line-height:26px;text-align:center">djgorse.example</span></div>`
 :`<div class=s><span>9:41</span>${phone?'<div class=i></div>':''}<div class=b></div></div>`;
await q.setContent(`<style>body{margin:0;background:#262525;color:#eceae6;font:600 ${phone?15:14}px Liberation Sans,sans-serif}.s{height:${s}px;display:flex;align-items:center;justify-content:space-between;padding:0 ${phone?30:22}px;box-sizing:border-box;position:relative}.s>b{position:absolute;left:22px;top:16px;width:12px;height:12px;border-radius:50%;background:#c9c5c0}.i{position:absolute;left:50%;top:11px;width:104px;height:28px;margin-left:-52px;border-radius:20px;background:#000}.b{width:23px;height:11px;border:1.5px solid;border-radius:4px;position:relative}.b:after{content:"";position:absolute;inset:1.5px 5px 1.5px 1.5px;background:currentColor;border-radius:1.5px}img{display:block;width:100%}</style>${bar}<img src="data:image/png;base64,${img}">`);
await q.waitForTimeout(300);await q.screenshot({path:`/tmp/sc/${out}-screen.png`});await q.close()}await b.close()})()
