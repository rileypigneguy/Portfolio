// node shoot.js wide|tall stills 1 2 3   |  node shoot.js wide video from to out.mp4  (times in seconds)
const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const [,,which,mode,...a]=process.argv,{CUTS}=require('./shots.js'),cut=CUTS[which],tall=which=='tall',FPS=30,D=__dirname+'/';(async()=>{
const {shots,acts,end}=require('./shots.js').film(which),corn={};for(const n of ['left','right','front'])corn[n]=JSON.parse(fs.readFileSync(D+n+'.json'));
const b=await chromium.launch();const p=await b.newPage({viewport:{width:cut.w,height:cut.h},deviceScaleFactor:cut.out/cut.w});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));
await p.clock.setFixedTime(new Date('2027-01-13T01:12:00Z'));
const html=fs.readFileSync(D+'film.html','utf8').replace('__TALL__',tall).replace('__W__',cut.w).replace('__H__',cut.h).replace('__CORN__',JSON.stringify(corn)).replace('__TIMES__','0').replace('__SHOTS__',JSON.stringify(shots)).replace('__ACTS__',JSON.stringify(acts));
await p.route('**/__film',r=>r.fulfill({contentType:'text/html',body:html}));await p.route('**/__p/*',r=>r.fulfill({path:D+r.request().url().split('/').pop()}));
// The pages lay themselves out for the part of the window the caption leaves free, though more of them is seen.
// Phones in the film have their own height, so theirs is left alone.
await p.route(/\/demos\/.*(\/|\.css|\.html)$/,async r=>{const f=r.request().frame(),own=await f.frameElement().then(e=>e.evaluate(e=>!!e.closest('.ph')||e.dataset.card=='1')).catch(()=>false);const x=await r.fetch();let b=await x.text();const S=own?0:cut.safe;if(S)b=b.replace(/([\d.]+)[sd]?vh\b/g,(m,n)=>(n*S/100).toFixed(1)+'px');b=b.replace('turning = setTimeout(words, 470)','window.__w = [window.__t, words]').replace('setInterval(drift, 2600)','0');r.fulfill({response:x,body:b})});
await p.goto('http://localhost:4174/__film',{waitUntil:'networkidle'});
for(const f of p.frames().slice(1)){await f.addStyleTag({content:'header [data-note]{visibility:hidden}.demo-bar{display:none!important}:root{--demo-height:0px!important}html{scrollbar-width:none;scroll-behavior:auto!important}*{transition:none!important;outline-color:transparent!important;caret-color:transparent!important}'+(tall?`.say h1+p{display:none!important}.say h1{font-size:42px!important;margin-top:6px!important}.room{height:${cut.safe-190}px!important}.peek{bottom:${cut.h-cut.safe+8}px!important}`:({ultra:'.say h1+p{display:none}.say h1{font-size:84px!important;margin:16px 0!important}',wide:'.say h1+p span{display:none}.say h1{font-size:92px!important;margin:16px 0!important}'}[which]||'')+(which=='laptop'?'':'@media(min-width:900px){.top{padding-top:300px!important}}')+'.mix .own~small{display:none!important}.mix input[type=range]{height:24px!important}')});await f.evaluate(async()=>{for(const i of document.images){i.loading='eager';await i.decode().catch(()=>{})}await document.fonts.ready})}
await p.waitForTimeout(500);
const go=t=>p.evaluate(async t=>{seek(t);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},t);
const shot=async t=>{await go(t);return p.screenshot({type:'jpeg',quality:mode=='stills'?85:96})};
if(mode=='stills'){let j=0;a.sort((x,y)=>x-y);for(let i=0;j<a.length;i+=3){const t=i/FPS;if(t>=+a[j]){fs.writeFileSync(`${D}t-${which}-${String(a[j]).padStart(5,0)}.jpg`,await shot(t));j++}else await go(t)}}
else{const from=Math.round(a[0]*FPS),to=Math.round((a[1]=='end'?end:a[1])*FPS);const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',''+FPS,'-i','-','-vf','crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0','-c:v','libx264','-preset','veryfast','-crf','8','-pix_fmt','yuv420p',a[2]],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<to;i++){if(i<from){if(i%3==0)await go(i/FPS);continue}if(!ff.stdin.write(await shot(i/FPS)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
