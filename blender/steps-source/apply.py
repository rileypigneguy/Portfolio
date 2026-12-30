import re,glob,hashlib,io,os
from PIL import Image
P='Assets/previews/'
def put(im,name,q=82):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);d=b.getvalue();f=f'{name}-{hashlib.sha256(d).hexdigest()[:10]}.webp'
    for o in glob.glob(P+name+'-*.webp'): os.remove(o)
    open(P+f,'wb').write(d);return '/'+P+f
ALT={'cafe':['A notebook with notes about a cafe: open today, a menu, gluten free','A pencil sketch of the cafe’s page next to the first version on a phone, with a note asking for bigger photos','The finished cafe website on a phone, next to a coffee and the cafe’s cards'],
'barber':['A notebook with notes about a barber shop: pick a cut, pick your barber, see the free times','A pencil sketch of the barber’s page next to the first version on a phone, with a note asking if the pole can spin','The finished barber website on a phone, next to a comb and the shop’s cards'],
'painter':['A notebook with notes about a painter: pick the rooms, show a guide price, send the details','A pencil sketch of the painter’s page next to the first version on a phone, with a note asking to add a number','The finished painter website on a phone, next to colour cards and the painter’s cards']}
def offer(kind,extras,head,intro,panel):
    rows=[('A new website','From $750',['Up to five pages, designed around your business','Made for phones first, then tablets and computers','A contact form that goes to your email','Set up so Google can find it','On your own web address']),
     (extras[0],'By quote',extras[1]+['You know the price before I start']),
     ('A fix for the site you’ve got','By quote',['Send me the link and I’ll tell you honestly if it needs a tidy or a fresh start','Pages that are slow, or don’t work on a phone','Old wording, photos and prices']),
     ('Managing it for you','$25 a month, optional',['Hosting, and keeping the site online','Up to 30 minutes of small changes a month, like new hours or prices','I quote anything bigger first','Rather do it yourself? You can take the site and host it anywhere'])]
    li=''.join(f'\n              <li><details name="offer"{" open" if i==0 else ""}><summary><h3>{a}</h3><span>{b}</span></summary><ul>{"".join(f"<li>{x}</li>" for x in c)}</ul></details></li>' for i,(a,b,c) in enumerate(rows))
    return f'''      <section class="band offer{panel}" id="price" aria-labelledby="price-title">
        <div class="wrap">
          <div>
            <h2 id="price-title">{head}</h2>
            {intro}
          </div>
          <ol>{li}
          </ol>
        </div>
      </section>
'''
E1={'cafe':('Menus, bookings and shops',['A menu people can filter by what they can eat','Table bookings','An online shop']),
'barber':('Bookings and shops',['People book a cut, a barber and a time themselves','Each barber’s own free times','An online shop']),
'painter':('Quote forms and bookings',['A form that asks the right questions','A guide price people can work out themselves','Bookings for a visit or a call']),
'home':('Bookings, shops and quote forms',['Customers book a time themselves','An online shop','A form that works out a guide price'])}
WHO={'cafe':'the cafe','barber':'the shop','painter':'your work'}
PRICE='<p>A simple site starts at <b>$750</b>, and you know the full cost before I start.</p>'
for page,k in (('cafes','cafe'),('barbers','barber'),('tradies','painter')):
    f=page+'/index.html';t=open(f).read()
    pics=[]
    for s in (1,2,3):
        im=Image.open(f'/tmp/hw/f-{k}{s}-c.png').convert('RGB');pics.append((put(im,f'step-{k}{s}-1200'),put(im.resize((640,round(640*im.height/im.width)),Image.LANCZOS),f'step-{k}{s}-640')))
    steps=[('We <em>talk</em>',f'By phone, video or email. You tell me about {WHO[k]} and what people keep asking you. I write down what I’ll build and what it costs, and you decide.','a chat. You don’t need to know anything technical.'),
     ('I <em>build it</em>','I sketch the pages, then make them. You get a private link early on, so you can open it on your phone and tell me what to change.','photos and dot points, even rough ones, and an honest opinion.'),
     ('It goes <em>live</em>','On your own web address, working on phones, and set up so Google can find it. After that I can manage it for you for $25 a month, or you can run it yourself.','one last look, then you say when.')]
    li=''.join(f'\n            <li><h3>{h}</h3><p>{p}</p><p class="yours"><b>From you:</b> {y}</p><img src="{a}" srcset="{b} 640w, {a} 1200w" sizes="(max-width: 900px) 100vw, 420px" width="1200" height="800" alt="{alt}" decoding="async" loading="lazy" /></li>' for (h,p,y),(a,b),alt in zip(steps,pics,ALT[k]))
    how=f'''      <section class="band how panel" id="how" aria-labelledby="how-title">
        <div class="wrap">
          <h2 id="how-title">How it <em>works</em></h2>
          <ol>{li}
          </ol>
        </div>
      </section>
'''
    t=re.sub(r'      <section class="band offer.*?</section>\n','',t,flags=re.S)
    t,n=re.subn(r'      <section class="band (rows )?how panel".*?</section>\n',lambda m:how+offer(k,E1[k],'What it <em>costs</em>',PRICE+'\n            <a class="button" href="#contact">Get a price</a>',''),t,flags=re.S);assert n==1
    t=re.sub(r'<details><summary>What does it cost\?</summary>.*?</details>','<details><summary>Do I have to pay every month?</summary><p>Not to me. Every website needs hosting and a web address, and those have their own fees. I can manage the site for you, hosting included, for $25 a month, or you can set it up yourself.</p></details><details><summary>Is the site mine?</summary><p>Yes. The web address is bought in your name, and you can take the site somewhere else whenever you like.</p></details>',t)
    open(f,'w').write(t)
t=open('index.html').read()
t=re.sub(r'      <section class="band offer.*?</section>\n\n','',t,flags=re.S)
more='<p>I make websites for small businesses, and do the whole job myself. A simple site starts at <b>$750</b>, and you know the full cost before I start.</p>\n            <p>See how it works for <a href="/cafes/#how">cafes</a>, <a href="/barbers/#how">barbers</a> or <a href="/tradies/#how">tradies</a>.</p>'
a='      <section class="contact" id="contact"';assert t.count(a)==1
t=t.replace(a,offer('home',E1['home'],'Working <em>with me</em>',more,'')+'\n'+a)
t=t.replace('<h2 id="contact-title">Working <em>with me</em></h2>','<h2 id="contact-title">Get <em>in touch</em></h2>')
t=re.sub(r'            <p class="small">I have more detail for.*?</p>\n','',t)
open('index.html','w').write(t)
