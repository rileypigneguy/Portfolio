// The Sound Sculptor's page with everything that names a person taken out: only the name goes from the
// header and the opening, so the page still starts the way it really does. Returns whether a name is left.
// The name is read from the page itself ("... by First Last"), never written here: this repository is public.
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
// The start of each part of the name, so other spellings are found too. Stops if the opening has changed.
const parts=async p=>{const t=await p.evaluate(()=>document.querySelector('.hero-lede').textContent.replace(/\s+/g,' '));
const m=t.match(/ by (\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)+)/u);if(!m)throw Error('No name found in the opening: check by eye what names a person, then fix sound-clean.js');
return{phrase:m[0],starts:m[1].split(' ').map(w=>plain(w).slice(0,4))}};
const named=async(p,{starts})=>{const t=plain(await p.evaluate(()=>document.body.innerText));return starts.some(s=>t.includes(s))};
module.exports=async p=>{const who=await parts(p);await p.addStyleTag({content:'.brand-type small,.hero-actions .text-link,.about-section,.credentials-section,.site-footer,.skip-link{display:none!important}'});
await p.evaluate(({phrase,starts})=>{const l=document.querySelector('.hero-lede');l.textContent=l.textContent.replace(/\s+/g,' ').replace(phrase,'').trim();document.querySelector('.site-nav a[href="#about"]').textContent='About';
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();for(const e of document.querySelectorAll('[alt],[aria-label],[title]'))for(const a of ['alt','aria-label','title'])if(starts.some(s=>plain(e.getAttribute(a)||'').includes(s)))e.removeAttribute(a)},who);
return named(p,who)};
module.exports.parts=parts;module.exports.named=named;
