# publish.py: puts new pictures and films in Assets/previews under a hashed name, and updates every page that uses the old one
import sys,re,glob,hashlib,os,subprocess
from PIL import Image
R='/home/user/Portfolio/';P=R+'Assets/previews/'
def put(base,ext,data):
    n=f'{base}-{hashlib.sha256(data).hexdigest()[:10]}.{ext}'
    for old in glob.glob(P+base+'-??????????.'+ext):
        o=os.path.basename(old)
        if o==n: continue
        for f in glob.glob(R+'**/*.html',recursive=True)+[R+'script.js',R+'styles.css']:
            t=open(f).read()
            if o in t: open(f,'w').write(t.replace(o,n))
    for f in glob.glob(R+'**/*.html',recursive=True)+[R+'script.js',R+'styles.css']:   # a page can name a new picture before it exists, with ten zeros
        t=open(f).read();z=f'{base}-0000000000.{ext}'
        if z in t: open(f,'w').write(t.replace(z,n))
    open(P+n,'wb').write(data);print(n,len(data)//1024)
def webp(im,base,q=82):
    im.save('/tmp/op/x.webp',quality=q,method=6);put(base,'webp',open('/tmp/op/x.webp','rb').read())
what=sys.argv[1]
if what=='scenes':
    S='/tmp/sc/'
    for n in ('cafe','barber'):
        a=Image.open(S+f'D-{n}.png').convert('RGB');print(a.size)
        for w in (2000,960): webp(a.resize((w,w*9//16),Image.LANCZOS),f'scene-{n}-{w}')
    for n in ('cafe0','barber0'):
        a=Image.open(S+f'N2-{n}.png').convert('RGB');webp(a,f'face-{n}-2400')
    for n,w,h in (('cafe',2460,84),('barber',1170,138)):
        webp(Image.open(S+f'{n}-screen.png').convert('RGB').crop((0,0,w,h)),f'bar-{n}-{w}',90)
if what=='films':
    for f,n in (('cafe','cafe'),('chairs','barber')):
        put(f'film-{n}-1600','mp4',open(f'/tmp/f3/d-{f}.mp4','rb').read());put(f'film-{n}-960','mp4',open(f'/tmp/f3/m-{f}.mp4','rb').read())
        webp(Image.open(f'/tmp/f3/f-{f}.png').convert('RGB').resize((1600,900),Image.LANCZOS),f'film-{n}-poster')
if what=='opening':
    for w,sizes in dict(laptop=(2560,1600),wide=(2560,1600),ultra=(3200,2000),tall=(1080,720)).items():
        for n in sizes: put(f'opening-{w}-{n}','mp4',open(f'/tmp/cut/{w}-{n}.mp4','rb').read())
        for t,k in ((0,'poster'),(28.5,'still')):
            subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',f'/tmp/cut/{w}-{sizes[0]}.mp4','-frames:v','1','/tmp/cut/x.png'])
            im=Image.open('/tmp/cut/x.png').convert('RGB')
            for n in sizes: webp(im.resize((n,round(n*im.height/im.width)),Image.LANCZOS),f'opening-{w}-{k}-{n}')
if what=='dj':   # DJ Gorse: scene, face, bar, film and the three steps, from /tmp/dj, /tmp/sc and /tmp/f3
    D='/tmp/dj/';part=sys.argv[2:] or ['film','scene','face','steps']
    if 'film' in part:
        put('film-dj-1600','mp4',open('/tmp/f3/d-dj.mp4','rb').read());put('film-dj-960','mp4',open('/tmp/f3/m-dj.mp4','rb').read())
        webp(Image.open('/tmp/f3/f-dj.png').convert('RGB').resize((1600,900),Image.LANCZOS),'film-dj-poster')
    if 'scene' in part:
        a=Image.open(D+'G2-dj.png').convert('RGB')
        for w in (2000,960): webp(a.resize((w,w*9//16),Image.LANCZOS),f'scene-dj-{w}',88)
        webp(Image.open('/tmp/sc/dj-screen.png').convert('RGB').crop((0,0,2800,88)),'bar-dj-2800',90)
    if 'face' in part: webp(Image.open(D+'N2-dj0.png').convert('RGB'),'face-dj0-3000',86)
    if 'steps' in part:
        for i in (1,2,3):
            a=Image.open(D+f'f-dj{i}-c.png').convert('RGB')
            for w in (1200,640): webp(a.resize((w,round(w*a.height/a.width)),Image.LANCZOS),f'step-dj{i}-{w}')
if what=='barber':   # Three Chairs: scene, face, bar, film and steps two and three. tools/images.py then makes the smaller copies.
    S='/tmp/sc/'
    full=lambda src,base,q:webp(Image.open(src).convert('RGB'),base,q)
    webp(Image.open(S+'D-barber.png').convert('RGB').resize((2000,1125),Image.LANCZOS),'scene-barber-2000',88)
    full(S+'N2-barber0.png','face-barber0-2400',86)
    webp(Image.open(S+'barber-screen.png').convert('RGB').crop((0,0,1170,138)),'bar-barber-1170',90)
    for i in (2,3): full(f'/tmp/hw/f-barber{i}-c.png',f'step-barber{i}-1200',88)
    put('film-barber-1600','mp4',open('/tmp/f3/d-chairs.mp4','rb').read());put('film-barber-960','mp4',open('/tmp/f3/m-chairs.mp4','rb').read())
    webp(Image.open('/tmp/f3/f-chairs.png').convert('RGB').resize((1600,900),Image.LANCZOS),'film-barber-poster')
    for page in ('index.html','barbers/index.html'):   # drop the old smaller copies from the tags
        t=open(R+page).read()
        t=re.sub(r'(<img src="/Assets/previews/(?:scene|step)-barber[^"]*") srcset="[^"]*"',r'\1',t);open(R+page,'w').write(t)
