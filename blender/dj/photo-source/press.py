from PIL import Image
p=Image.open('/tmp/dj/portrait.png');D='/home/user/Portfolio/demos/dj/press/'
for w in (1400,760): p.resize((w,round(p.height*w/p.width)),Image.LANCZOS).save(D+f'lou-pike-{w}.webp',quality=82,alpha_quality=90)
p.resize((1400,round(p.height*1400/p.width)),Image.LANCZOS).save(D+'lou-pike-cutout.png',optimize=True)
q=Image.new('L',(p.width,p.height),255);q.paste(p.convert('L'),(0,0),p.getchannel('A'));q.save(D+'lou-pike-white.jpg',quality=88)
q.crop((300,500,1300,1450)).save('/tmp/dj/v.jpg')
