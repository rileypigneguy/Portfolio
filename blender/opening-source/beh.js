const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const open=async(w,h,o={})=>{const p=await b.newPage({viewport:{width:w,height:h},...o});p.on('pageerror',e=>console.log('ERR',e.message));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));await p.goto('http://localhost:4174/');return p};
// captions fit
for(const [w,h] of [[320,568],[360,640],[390,664],[430,840],[768,1024],[1024,768],[1100,700],[1366,650],[1690,1010],[2560,1080]]){const p=await open(w,h);await p.waitForSelector('.playing');console.log(w,h,await p.evaluate(()=>{const g=document.querySelector('.lines').getBoundingClientRect(),told=document.querySelector('.told').getBoundingClientRect(),a=document.querySelector('.told .actions').getBoundingClientRect();return [...document.querySelectorAll('.lines p')].map(p=>{const r=document.createRange();r.selectNodeContents(p);const q=r.getBoundingClientRect();return Math.round((a.top>q.top+20?told.right-12:a.left)-q.right)+(q.height>parseFloat(getComputedStyle(p).fontSize)*1.6?'WRAP':'')}).join(' ')+' | told h '+told.height+' overflow '+(document.documentElement.scrollWidth-innerWidth)}));await p.close()}
let p=await open(1690,1010);await p.waitForSelector('.playing');
// real scrolling, step by step
await p.mouse.move(800,400);let o=[];for(let i=0;i<8;i++){await p.mouse.wheel(0,30);await p.waitForTimeout(120);o.push(await p.evaluate(()=>{const r=document.querySelector('.stage').getBoundingClientRect(),h=document.querySelector('#hello').getBoundingClientRect();return [scrollY,r.top|0,r.width|0,r.bottom|0,h.top|0,document.querySelector('.opening').className].join('/')}));if(i==2)await p.screenshot({path:'/tmp/cut/m-mid.png'})}console.log(o.join('\n'));
await p.mouse.wheel(0,500);await p.waitForTimeout(400);await p.screenshot({path:'/tmp/cut/m-past.png'});
await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(200);
// see-the-rest button, film click back, interrupt
await p.click('.onward');await p.waitForTimeout(1200);console.log('onward',await p.evaluate(()=>scrollY));
await p.mouse.click(800,300);await p.waitForTimeout(1200);console.log('back',await p.evaluate(()=>scrollY));
await p.mouse.click(800,300);await p.waitForTimeout(250);await p.mouse.wheel(0,-400);await p.waitForTimeout(1200);console.log('interrupted',await p.evaluate(()=>scrollY));
await p.click('.film-toggle');console.log('paused',await p.evaluate(()=>document.querySelector('.opening video').paused+document.querySelector('.opening .film-toggle').textContent));
await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.focus('.site-header nav a');await p.waitForTimeout(1200);console.log('focus',await p.evaluate(()=>scrollY));await p.close();
// the end
p=await open(1690,1010);await p.waitForSelector('.playing');await p.evaluate(()=>{document.querySelector('.opening video').currentTime=29.6});await p.waitForTimeout(3200);console.log('end',await p.evaluate(()=>[scrollY,document.querySelector('.opening video').currentTime,document.querySelector('.opening video').paused].join()));await p.screenshot({path:'/tmp/cut/m-end.png'});
await p.close();
p=await open(1690,1010,{reducedMotion:'reduce'});await p.waitForTimeout(800);await p.screenshot({path:'/tmp/cut/m-calm.png'});await p.close();
p=await open(390,664,{reducedMotion:'reduce'});await p.waitForTimeout(800);await p.screenshot({path:'/tmp/cut/m-calmp.png'});await p.close();
p=await open(1440,800,{javaScriptEnabled:false});await p.waitForTimeout(800);await p.screenshot({path:'/tmp/cut/m-nojs.png'});await b.close()})()
