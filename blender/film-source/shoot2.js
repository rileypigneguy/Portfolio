const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const [,,room,mode,...a]=process.argv;(async()=>{
const b=await chromium.launch({env:{...process.env,LANGUAGE:'en_AU',LANG:'en_AU.UTF-8'},args:['--lang=en-AU','--disable-web-security','--disable-features=IsolateOrigins,site-per-process','--disable-site-isolation-trials']});const p=await b.newPage({viewport:{width:1920,height:1080},locale:'en-AU'});await p.clock.setFixedTime(new Date('2027-01-06T01:41:00Z'));
const html=fs.readFileSync('/tmp/f3/film2.html','utf8').replace('__FILM__',process.env.FILM).replace('__CORNERS__',fs.readFileSync(room+'.json','utf8'));
await p.route('**/__film',r=>r.fulfill({contentType:'text/html',body:html}));await p.route('**/__room.png',r=>r.fulfill({path:room+'.png'}));
await p.goto('http://localhost:4173/__film',{waitUntil:'networkidle'});
for(const f of p.frames().slice(1)){await f.addStyleTag({content:(await p.evaluate(()=>film.css??''))+'.demo-bar{display:none!important}:root{--demo-height:0px!important}html{scrollbar-width:none;scroll-behavior:auto!important}*{transition:none!important;outline-color:transparent!important;caret-color:transparent!important}'});await f.evaluate(async()=>{for(const i of document.images){i.loading='eager';await i.decode().catch(()=>{})}await document.fonts.ready})}
await p.evaluate(()=>document.querySelector('img').decode());await p.waitForTimeout(500);
const shot=async t=>{await p.evaluate(t=>new Promise(r=>{seek(t);requestAnimationFrame(()=>requestAnimationFrame(r))}),t);return p.screenshot({type:'jpeg',quality:96})};
if(mode=='stills')for(const t of a)fs.writeFileSync(`/tmp/f3/s-${process.env.FILM}-${t}.jpg`,await shot(+t));
else{const [from,to,out]=[+a[0],+a[1],a[2]];const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','60','-i','-','-c:v','libx264','-preset','veryfast','-crf','8',out],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<from;i+=12)await p.evaluate(t=>new Promise(r=>{seek(t);setTimeout(r,20)}),i/60);
for(let i=from;i<to;i++){if(!ff.stdin.write(await shot(i/60)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
