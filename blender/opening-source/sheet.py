import sys,glob
from PIL import Image,ImageDraw
w=sys.argv[1];fs=sorted(glob.glob(f'/tmp/cut/t-{w}-*.jpg'));n=int(sys.argv[2]);a=[Image.open(f) for f in fs];W=1900//n;H=int(a[0].height*W/a[0].width)
o=Image.new('RGB',(n*W,-(-len(a)//n)*(H+4)))
for i,x in enumerate(a):
    x=x.resize((W-4,H));ImageDraw.Draw(x).text((4,4),fs[i][-9:-4],fill='#f0f');o.paste(x,(i%n*W,i//n*(H+4)))
o.save(f'/tmp/cut/sheet-{w}.jpg',quality=88)
