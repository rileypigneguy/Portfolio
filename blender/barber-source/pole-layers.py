"""The turning pole for the demo: a sheet of flat stripes that slides behind a see-through picture of
the light on the glass. A helix that turns looks exactly like one that slides, so nothing is faked.
Needs Pw.png, Pb.png and Pr.png: scene.py pole 1000 1500 90 with PAINT=white, black and red."""
import numpy as np,hashlib,glob,os
from PIL import Image
L=lambda f:np.asarray(Image.open(f'/tmp/bar/{f}.png').convert('RGB')).astype(float)/255
W,B,R=L('Pw'),L('Pb'),L('Pr')
D=(W-B).mean(-1); glass=np.zeros(D.shape,bool); X0,X1,Y0,Y1=364,636,440,1175; glass[Y0:Y1,X0:X1]=D[Y0:Y1,X0:X1]>.06
# where paint shows, let (white-black) through; everywhere else, keep the picture, see-through where dark
bg=np.array([8,8,14])/255
a=np.clip((np.maximum(B-bg,0)).max(-1)*1.0,0,1); solid=np.zeros(D.shape); 
a=np.where(glass,1-np.clip(D/.90,0,1),a)
white,black=np.array([239,233,220])/255,np.array([13,13,16])/255
col=np.where(glass[...,None],((W-(1-a[...,None])*white)+(B-(1-a[...,None])*black))/2,np.maximum(B-bg,0))
col=np.clip(col,0,a[...,None]); un=np.divide(col,a[...,None],out=np.zeros_like(col),where=a[...,None]>.004)
# the metal and rims must hide the stripes behind them
inside=np.zeros(D.shape,bool); inside[Y0:Y1,X0-2:X1+2]=True; rim=inside&~glass
un[rim]=B[rim]; a[rim]=1
o=(np.dstack([un,a])*255).round().astype('uint8'); Image.fromarray(o).save('light.png')
red=np.array([R[700,x]-B[700,x] for x in range(400,600)]).mean(0)/np.array([W[700,x]-B[700,x] for x in range(400,600)]).mean(0); print('red',(red*255).round())
ys=np.where(glass.any(1))[0]; xs=np.where(glass.any(0))[0]; print('glass',xs.min(),xs.max(),ys.min(),ys.max())
# stripes: one turn of the helix is 1/.62 units; measured from the original render
U=(xs.max()-xs.min()+1)/1.4; P=U/.62; print('period px',P)
w=int(xs.max()-xs.min()+1); per=round(P); h=(ys.max()-ys.min()+1)+per+4; K=4
x=(np.arange(w*K)+.5)/K/w*2-1; th=np.arcsin(np.clip(x,-1,1)) # angle from the front
yy=(np.arange(h*K)+.5)/K
f=((-yy[:,None]/per)+(th[None,:]-np.pi/2)/(2*np.pi))%1
c=np.empty(f.shape+(3,)); c[:]=white; rd=np.array([200,14,12])/255; c[f<.36]=rd; c[(f>=.5)&(f<.86)]=black
im=Image.fromarray((c*255).astype('uint8')).resize((w,h),Image.LANCZOS); im.save('stripes.png'); print(im.size,per)
# check against the full render
base=Image.new('RGB',(1000,1500),(8,8,9)); base.paste(im.crop((0,100,w,100+ys.max()-ys.min()+1)),(int(xs.min()),int(ys.min()))); base=base.convert('RGBA'); base.alpha_composite(Image.open('light.png')); base.convert('RGB').save('check.png')
