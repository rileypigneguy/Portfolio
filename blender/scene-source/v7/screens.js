const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();
const L=[['sound','thesoundsculptor.com.au','Assets/soundsculptor3.png',1.72],['danielle','daniellethompson.au','Assets/daniellethompson1.png',1.65],['cafe','Early Tern','demo',1.65],['barber','Nightjar','demo',1.65],['painter','Second Coat','demo',1.65]];
for(const [n,label,src,asp] of L){const W=1400,H=Math.round(W/asp);let img;
 const bar=44;
 if(src=='demo'){const m=await b.newPage({viewport:{width:W,height:H-bar},deviceScaleFactor:2,reducedMotion:'reduce'});await m.goto('http://localhost:4173/demos/'+n+'/',{waitUntil:'networkidle'});await m.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important}.hero{height:100svh!important;max-height:none!important}'});await m.waitForTimeout(400);img=(await m.screenshot()).toString('base64');await m.close()}
 else img=fs.readFileSync(src).toString('base64');
 const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});
 const crop=n=='danielle'?'width:1412px':'width:1400px';
 const bh=src=='demo'?bar:H-Math.floor((n=='danielle'?1412:1400)*1648/3024);
 await p.setContent(`<style>body{margin:0;overflow:hidden;font:500 13px "Mona Sans",Liberation Sans,sans-serif;background:#fff}.b{height:${bh}px;background:#ececea;display:flex;align-items:center;gap:8px;padding:0 18px;box-sizing:border-box;position:relative}i{width:12px;height:12px;border-radius:9px;background:#c4c1bc}.u{position:absolute;left:50%;transform:translateX(-50%);background:#fff;border-radius:8px;padding:6px 0;width:420px;text-align:center;color:#4d4947}img{display:block;${crop}}</style><div class=b><i></i><i></i><i></i><span class=u>${label}</span></div><img src="data:image/png;base64,${img}">`);await p.waitForTimeout(500);await p.screenshot({path:`/tmp/sc/${n}-screen.png`});console.log(n,bh);await p.close()}
await b.close()})()
