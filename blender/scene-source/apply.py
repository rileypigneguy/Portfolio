import re,hashlib,io,glob
from PIL import Image
R='/home/user/Portfolio/';P=R+'Assets/previews/'
files=[R+'script.js']+glob.glob(R+'*.html')+glob.glob(R+'*/index.html')+glob.glob(R+'work/*/index.html')
T={f:open(f).read() for f in files}
def put(im,name,q):
    b=io.BytesIO();im.save(b,'WEBP',quality=q,method=6);b=b.getvalue()
    new=f"{name}-{hashlib.sha256(b).hexdigest()[:10]}.webp";open(P+new,'wb').write(b)
    n=0
    for f in T: T[f],k=re.subn(re.escape(name)+r'-[0-9a-f]{10}\.webp',new,T[f]);n+=k
    print(new,len(b)//1024,'KB refs',n);assert n
for n in ('cafe','barber','painter','averley'):
    im=Image.open(f'/tmp/room/G2-{n}.png').convert('RGB')
    for w in (2000,960): put(im.resize((w,round(w*9/16)),Image.LANCZOS),f'scene-{n}-{w}',88)
for n in ('cafe0','barber0','painter0','painter1','averley0'): put(Image.open(f'/tmp/room/N2-{n}.png').convert('RGB'),f'face-{n}-2400',86)
for f,t in T.items():
    if open(f).read()!=t: open(f,'w').write(t)
