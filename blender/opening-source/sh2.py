from PIL import Image
import sys
T=sys.argv[3:];w=sys.argv[1];n=int(sys.argv[2]);W=1920//n
a=[Image.open(f'/tmp/cut/t-{w}-{t.zfill(5)}.jpg') for t in T];H=a[0].height*W//a[0].width
o=Image.new('RGB',(n*W,-(-len(a)//n)*(H+4)))
for i,x in enumerate(a): o.paste(x.resize((W-4,H)),(i%n*W,i//n*(H+4)))
o.save(f'/tmp/cut/sheet-{w}.jpg',quality=88)
