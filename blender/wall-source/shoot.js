// node shoot.js wide|tall stills 1 2 3   |  node shoot.js wide video from to out.mp4  (times in seconds)
const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const [,,which,mode,...a]=process.argv,tall=which=='tall',FPS=30,D=__dirname+'/',{stops,acts,end}=require('./tour.js')(tall);(async()=>{
const b=await chromium.launch(),p=await b.newPage({viewport:{width:tall?640:1200,height:800},deviceScaleFactor:tall?1.6875:2});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));
await p.clock.setFixedTime(new Date('2027-01-13T01:12:00Z'));
const html=fs.readFileSync(D+'wall.html','utf8').replace('__TALL__',tall).replace('__STOPS__',JSON.stringify(stops)).replace('__ACTS__',JSON.stringify(acts)).replace('__END__',end);
await p.route('**/__film',r=>r.fulfill({contentType:'text/html',body:html}));await p.route('**/__p/*',r=>r.fulfill({path:D+r.request().url().split('/').pop()}));
await p.route(/\/demos\/.*\/$/,async r=>{const x=await r.fetch();r.fulfill({response:x,body:(await x.text()).replace('turning = setTimeout(words, 470)','window.__w = [window.__t, words]').replace('setInterval(drift, 2600)','0')})});
await p.goto('http://localhost:4174/__film',{waitUntil:'networkidle'});
for(const f of p.frames().slice(1)){await f.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important}html{scrollbar-width:none;scroll-behavior:auto!important}*{transition:none!important;outline-color:transparent!important}'});await f.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))})}
await p.waitForTimeout(500);
const go=t=>p.evaluate(async t=>{seek(t);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},t);
const shot=async t=>{await go(t);return p.screenshot({type:'jpeg',quality:mode=='stills'?85:96})};
if(mode=='stills'){let j=0;a.sort((x,y)=>x-y);for(let i=0;j<a.length;i+=3){const t=i/FPS;if(t>=+a[j]){fs.writeFileSync(`${D}s-${which}-${(+a[j]).toFixed(1).padStart(4,0)}.jpg`,await shot(t));j++}else await go(t)}}
else{const from=Math.round(a[0]*FPS),to=Math.round((a[1]=='end'?end:a[1])*FPS);const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',''+FPS,'-i','-','-vf','crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0','-c:v','libx264','-preset','veryfast','-crf','8','-pix_fmt','yuv420p',a[2]],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<to;i++){if(i<from){if(i%3==0)await go(i/FPS);continue}if(!ff.stdin.write(await shot(i/FPS)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
