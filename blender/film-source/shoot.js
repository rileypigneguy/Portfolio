const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const [,,room,mode,...a]=process.argv;(async()=>{
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});await p.clock.setFixedTime(new Date('2027-01-05T01:41:00Z'));
const html=fs.readFileSync('/tmp/film/film.html','utf8').replace('__CORNERS__',fs.readFileSync(room+'.json','utf8'));
await p.route('**/__film',r=>r.fulfill({contentType:'text/html',body:html}));await p.route('**/__room.png',r=>r.fulfill({path:room+'.png'}));
await p.goto('http://localhost:4173/__film',{waitUntil:'networkidle'});
for(const f of p.frames().slice(1)){await f.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important}html{scrollbar-width:none;scroll-behavior:auto!important}*{transition:none!important}'});await f.evaluate(async()=>{for(const i of document.images){i.loading='eager';await i.decode()}await document.fonts.ready})}
await p.evaluate(()=>document.querySelector('img').decode());await p.waitForTimeout(500);
const shot=async t=>{await p.evaluate(t=>new Promise(r=>{seek(t);requestAnimationFrame(()=>requestAnimationFrame(r))}),t);return p.screenshot({type:'jpeg',quality:96})};
if(mode=='stills')for(const t of a)fs.writeFileSync(`/tmp/film/s-${t}.jpg`,await shot(+t));
else{const [from,to,out]=[+a[0],+a[1],a[2]];const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','60','-i','-','-c:v','libx264','-preset','veryfast','-crf','8',out],{stdio:['pipe','inherit','inherit']});
for(let i=from;i<to;i++){if(!ff.stdin.write(await shot(i/60)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
