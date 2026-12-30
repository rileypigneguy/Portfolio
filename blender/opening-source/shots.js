// One film in four shapes. w and h: the page's size in the film. safe: the height nothing important goes below,
// because the caption sits there and because shorter windows cut the film's bottom, never its sides.
const CUTS={laptop:{w:1500,h:938,out:2560,safe:750},wide:{w:1700,h:972,out:2560,safe:705},ultra:{w:2000,h:930,out:3200,safe:690},tall:{w:390,h:844,out:1080,safe:530}};
const sw=n=>`[data-swatches] [data-name="${n}"]`;
const film=which=>{
const {w,h,safe}=CUTS[which],tall=which=='tall',c=(a,b)=>tall?b:a;
const mid=(safe+(tall?20:0))/2/h, up=x=>(safe*x)/(1299); // a whole phone, x of the free height
const ps=up(.93),pw=ps*596/w;                               // its scale, and its width as a part of the frame
const card=side=>{const s=w>1900?1:.9,left=side=='right'?Math.round(w*(pw+.085)):Math.round(w*.04),wide=w-Math.round(w*(pw+.125));return [Math.round(wide/s),Math.round(h/s),left,34,s]};
const four=[.14,.38,.62,.86],fs=up(.88);
return {shots:[
 {t:0,sites:['p']},
 {t:9.6,sites:['b']},
 {t:13.2,sites:c(['d','bp'],['bp']),bg:'#c4161c',card:c(card('right')),ph:{bp:[[13.2,c(.04+pw/2,.5),1.5,ps],[14,c(.04+pw/2,.5),mid,ps]]}},
 {t:18,sites:['c']},
 {t:21.6,sites:c(['k','cp'],['cp']),bg:'#ffd45e',card:c(card('left')),ph:{cp:[[21.6,c(.96-pw/2,.5),1.5,ps],[22.4,c(.96-pw/2,.5),mid,ps]]}},
 {t:25.8,sites:c(['p3','c3','b3','a3'],['p3','a3','c3','b3']),swell:1,ph:tall?
  {p3:[[25.8,.27,.5,.2],[26.8,.27,.165,.2]],a3:[[25.8,.73,.6,.2],[26.8,.73,.165,.2]],c3:[[25.8,.27,.9,.2],[26.8,.27,.485,.2]],b3:[[25.8,.73,1,.2],[26.8,.73,.485,.2]]}:
  {p3:[[25.8,four[0],1.1,fs],[26.8,four[0],mid,fs]],b3:[[25.8,four[1],1.25,fs],[26.9,four[1],mid,fs]],c3:[[25.8,four[2],1.4,fs],[27,four[2],mid,fs]],a3:[[25.8,four[3],1.55,fs],[27.1,four[3],mid,fs]]}},
 {t:30,sites:['p2']}],
acts:[
 ['tap','p',.9,sw(c('Red Dirt','Deep Water'))],['tap','p',2.4,sw(c('Deep Water','Red Dirt'))],['tap','p',3.6,'[data-any]'],
 ...c([['tap','p',4.4,'[data-hex]'],['type','p',4.5,'[data-hex]','#d9a441',.5],['tap','p',6.1,'.tray .button',{look:1}]],
      [['tap','p',4.3,'[data-h]',{look:1,x:.05,still:1}],['slide','p',4.4,'[data-h]',{from:16,to:36},.8],['tap','p',5.3,'[data-h]',{look:1,x:.12,still:1}]]),
 ['js','p',6.2,'D.querySelector("[data-done]").click()'],
 ['scroll','p',6.25,'.plan',{l:.8,off:c(100,84)}],
 ['tap','p',7.45,'[data-run]',{look:1,x:.25,still:1}],['slide','p',7.55,'[data-run]',{from:15,to:24},.42],['tap','p',8.05,'[data-run]',{look:1,x:.4,still:1}],
 ['scroll','p',8.1,'.looks',{l:.5,off:c(safe-330,150)}],['tap','p',8.85,'[value=cracks]',{y:.35}],
 ['scroll','b',10.9,'#cuts ul',{l:1,off:c(100,84)}],['tap','b',12.4,'[data-cut="Skin fade"]',{y:.86}],
 ['js','bp',12.8,'D.querySelector(\'input[value="Skin fade"]\').checked=true;D.querySelector("[name=service]:checked").dispatchEvent(new Event("change",{bubbles:true}))'],
 ['scroll','bp',12.9,'[data-slots=Marcus]',{l:.05,off:180}],
 ['tap','bp',14.6,'[data-slots=Jay] button'],['scroll','bp',14.9,'.confirm',{l:.6,off:330}],['type','bp',15.3,'#book-name','Sam Hale',.35],['type','bp',15.6,'#book-mobile','0491 570 156',.4],['tap','bp',16.4,'.confirm .button'],
 ...c([['tap','c',19,'.hero [data-add=iced]'],['tap','c',19.7,'.hero [data-add=pancakes]']],[['scroll','c',18.6,'.plates',{l:.6,off:90}],['tap','c',19.4,'.hero [data-add=avo]']]),['tap','c',20.5,'header [data-open-order]'],
 ['js','cp',21,'D.querySelector("[data-add=iced]").click();D.querySelector("[data-add='+c('pancakes','avo')+']").click();D.querySelector("[data-open-order]").click()'],['type','cp',21.1,'[data-order] [name=name]','Sam',.05],
 ['tap','cp',23,'[data-send]'],...c([['tap','k',24.4,'.mine button']],[]),
 ['scroll','p3',26.8,'#work',{l:2.6,off:60}],['scroll','b3',26.6,'#cuts',{l:2.8,off:60}],['scroll','c3',27,'.top',{l:2.6,off:60}],['scroll','a3',26.9,700,{l:2.6}]],
end:30.5}};
module.exports={CUTS,film};
