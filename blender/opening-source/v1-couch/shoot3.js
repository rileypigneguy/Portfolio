// node shoot3.js night|shop stills 2 5 9     node shoot3.js night video 0 390 out.mp4
const {chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');
const [,,which,mode,...a]=process.argv,D='/tmp/op/',k=which[0];(async()=>{
const n=which=='night'?394:310,cs=[...Array(n)].map((_,i)=>JSON.parse(fs.readFileSync(`${D}f/${k}${String(i).padStart(4,0)}.json`))[0].corners);
const day='2027-01-13',lands=[[4.2,{day,hour:12,barber:'Marco',cut:'Skin fade',price:48,name:'Ruby'}],[5.1,{day,hour:11,barber:'Tess',cut:'Scissor cut',price:45,name:'Luke'}],[6.0,{day,hour:10,barber:'Dev',cut:'Cut and beard',price:65,name:'Sam'}]];
const b=await chromium.launch({args:['--disable-web-security','--disable-site-isolation-trials']});const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.clock.setFixedTime(new Date(which=='night'?'2027-01-12T13:47:00Z':'2027-01-13T00:52:00Z'));
const html=fs.readFileSync(D+'film3.html','utf8').replace('__WHICH__',which).replace('__CORNERS__',JSON.stringify(cs)).replace('__LANDS__',JSON.stringify(process.env.LANDS?JSON.parse(process.env.LANDS):lands));
await p.route('**/__film',r=>r.fulfill({contentType:'text/html',body:html}));
await p.route('**/__bg/*',r=>{const i=+r.request().url().split('/').pop();let f=`${D}g/${k}${String(i).padStart(4,0)}.jpg`;for(let j=i;!fs.existsSync(f)&&j>=0;j--)f=`${D}f/${k}${String(j).padStart(4,0)}.jpg`;return fs.existsSync(f)?r.fulfill({path:f}):r.abort()});
await p.goto('http://localhost:4173/__film',{waitUntil:'networkidle'});
const f=p.frames()[1];await f.addStyleTag({content:'.demo-bar{display:none!important}:root{--demo-height:0px!important}html{scrollbar-width:none;scroll-behavior:auto!important}*{transition:none!important;outline-color:transparent!important;caret-color:transparent!important}'});await f.evaluate(async()=>{for(const i of document.images){i.loading='eager';await i.decode().catch(()=>{})}await document.fonts.ready});await p.waitForTimeout(400);
const shot=async i=>{await p.evaluate(async([i,t])=>{bg.src='/__bg/'+i;await bg.decode().catch(()=>{});seek(t);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},[i,i/24]);return p.screenshot({type:'jpeg',quality:97})};
if(mode=='stills'){for(let i=0,j=0;i<=Math.max(...a)*24;i+=2){if(a.some(t=>Math.round(t*12)*2==i))fs.writeFileSync(`${D}t/${k}-${a[j++]}.jpg`,await shot(i));else if(i%8==0)await p.evaluate(t=>seek(t),i/24)}}
else{const [from,to,out]=[+a[0],+a[1],a[2]];const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','24','-i','-','-c:v','libx264','-preset','veryfast','-crf','8','-pix_fmt','yuv420p',out],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<to;i++){if(i<from){if(i%4==0)await p.evaluate(t=>seek(t),i/24);continue}if(!ff.stdin.write(await shot(i)))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
