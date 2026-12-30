import sys,json,numpy as np
from PIL import Image,ImageDraw
n,src,dst=sys.argv[1:4]
im=Image.open(src+'.png').convert('RGB');W,H=im.size;s=Image.open(f'/tmp/sc/{n}-screen.png').convert('RGB')
P=[(x*W,y*H) for x,y in json.load(open(src+'.json'))]
# shrink the screenshot towards its size on the page first, so the warp samples cleanly
wide=np.hypot(P[1][0]-P[0][0],P[1][1]-P[0][1]);w=int(wide*2.2);s=s.resize((w,round(w*s.height/s.width)),Image.LANCZOS) if w<s.width else s
w,h=s.size;Q=[(0,0),(w,0),(w,h),(0,h)];K=2
A=[];B=[]
for (x,y),(u,v) in zip(P,Q):
    x*=K;y*=K;A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];B+=[u,v]
c=np.linalg.solve(np.array(A,float),np.array(B,float))
xs=[p[0] for p in P];ys=[p[1] for p in P]
warp=s.transform((W*K,H*K),Image.PERSPECTIVE,c,Image.BICUBIC).resize((W,H),Image.LANCZOS)
m=Image.new('L',(W*4,H*4));ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in P],fill=255);m=m.resize((W,H),Image.LANCZOS)
lit=np.asarray(warp).astype(np.float32)*np.array([.985,.965,.94],np.float32)   # a touch of the room's warmth
g=np.linspace(1,.95,H)[:,None,None];lit=Image.fromarray((lit*g).clip(0,255).astype('uint8'))
im.paste(lit,(0,0),m);im.save(dst)
