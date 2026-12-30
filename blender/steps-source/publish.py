import re,glob,hashlib,io,os
from PIL import Image
P='Assets/previews/'
for page,k in (('cafes','cafe'),('barbers','barber')):
    f=page+'/index.html';t=open(f).read()
    for s in (1,2,3):
        im=Image.open(f'/tmp/hw/f-{k}{s}-c.png').convert('RGB')
        for w in (640,1200):
            b=io.BytesIO();im.resize((w,round(w*im.height/im.width)),Image.LANCZOS).save(b,'WEBP',quality=82,method=6);d=b.getvalue()
            n=f'step-{k}{s}-{w}'
            new=f'{n}-{hashlib.sha256(d).hexdigest()[:10]}.webp';open(P+new,'wb').write(d)
            t,c=re.subn(n+r'-[0-9a-f]{10}\.webp',new,t);assert c
    for a,b in (('open today, a menu, gluten free','open today, how much, can I order ahead'),('pick the rooms, show a guide price, send the details','try a colour, add up the rooms, show a price')):
        t=t.replace(a,b)
    open(f,'w').write(t)
