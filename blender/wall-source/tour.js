// The camera's tour of the wall: [site, arrives, leaves], in seconds. 'all' is the whole wall.
module.exports=tall=>{const at={},stops=[['all',0,.9]];let t=.9;
for(const n of ['CAFE','BARBER','DAN','PAINTER','SOUND','AVERLEY']){t+=1.25;at[n]=t;stops.push([n,t,t+=2.45])}
stops.push(['all',t+=1.5,t+=.5]);const c=(a,b)=>tall?b:a,sw=n=>`[data-swatches] [data-name="${n}"]`;
return {stops,at,end:Math.round(t*30)/30,acts:[
 ...c([['tap','CAFE',at.CAFE+.55,'.hero [data-add=iced]'],['tap','CAFE',at.CAFE+1.35,'.hero [data-add=pancakes]']],[['scroll','CAFE',at.CAFE+.1,'.plates',{l:.8,off:80}],['tap','CAFE',at.CAFE+1.5,'.hero [data-add=avo]']]),
 ['scroll','BARBER',at.BARBER+.4,'#cuts',{l:1.6,off:c(20,20)}],
 ['scroll','DAN',at.DAN+.2,c(1060,560),{l:2.1}],
 ...c([],[['scroll','PAINTER',at.PAINTER-.3,170,{l:.7}]]),['tap','PAINTER',at.PAINTER+c(.4,.75),sw('Red Dirt')],
 ['scroll','SOUND',at.SOUND+.45,c(1240,1050),{l:1.85}],
 ['scroll','AVERLEY',at.AVERLEY+.7,'.day',{l:1.6,off:c(330,250)}]]}};
if(require.main===module)console.log(module.exports(process.argv[2]=='tall'))
