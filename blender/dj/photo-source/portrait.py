"""Cut the DJ and the decks out of Pexels 37359494, plain T-shirt, black and white, so the page's lamps can colour it."""
import cv2,numpy as np
im=cv2.imread('/tmp/dj/ph/big37359494.jpg');m=cv2.imread('/tmp/dj/mask.png',0).astype(np.float32)/255;h,w=m.shape;k=w/600
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
# plain T-shirt: find dark print inside the chest, fill it from around, give it back the knit's grain
z=np.zeros_like(g);z[int(505*k):int(592*k),int(226*k):int(322*k)]=1
z2=np.zeros_like(g);z2[int(505*k):int(592*k),int(322*k):int(345*k)]=1
soft=cv2.GaussianBlur(g,(0,0),40);dark=((g<soft.astype(int)-22)&((z>0)|(z2>0))).astype(np.uint8)*255
cord=np.zeros_like(g);pts=np.array([(314,445),(322,480),(329,515),(334,548),(340,580),(347,615)],float)*k;cv2.polylines(cord,[pts.astype(int)],False,255,int(5*k));dark[cord>0]=0
dark=cv2.dilate(dark,np.ones((17,17),np.uint8));dark[cv2.erode(cord,np.ones((5,5),np.uint8))>0]=0
low=cv2.inpaint(cv2.GaussianBlur(g,(0,0),3),dark,15,cv2.INPAINT_TELEA);low=cv2.GaussianBlur(low,(0,0),9)
src=g[int(600*k):int(600*k)+300,int(200*k):int(200*k)+300].astype(np.float32);grain=src-cv2.GaussianBlur(src,(0,0),6);grain=np.tile(np.block([[grain,grain[:,::-1]],[grain[::-1],grain[::-1,::-1]]]),(6,4))[:h,:w]
f=cv2.GaussianBlur(dark.astype(np.float32)/255,(0,0),3);f=np.minimum(1,f*1.3);out=g*(1-f)+(low+grain*.9)*f
# the headphone cord crossed the print, so lay that stretch of it again
c=np.array([(547,492),(557,540),(566,600),(574,665),(594,738),(607,800)])/.6+[int(50*k),int(225*k)]
r=np.zeros_like(g);cv2.polylines(r,[c[1:-1].astype(int)],False,255,int(12*k));cv2.polylines(r,[c[1:4].astype(int)],False,255,int(44*k));o8=out.clip(0,255).astype(np.uint8);fl=cv2.GaussianBlur(cv2.inpaint(o8,r,9,cv2.INPAINT_TELEA),(0,0),7)+grain*.9;ff=cv2.GaussianBlur(r.astype(np.float32)/255,(0,0),5);out=out*(1-ff)+fl*ff
from scipy.interpolate import make_interp_spline
sp=make_interp_spline(np.arange(len(c)),c,3)(np.linspace(0,len(c)-1,60));l=np.zeros_like(g);cv2.polylines(l,[(sp*16).astype(int)],False,255,int(1.45*k),cv2.LINE_AA,4);l=cv2.GaussianBlur(l.astype(np.float32)/255,(0,0),1.3);out=out*(1-l*.93)
# the maker's name on the headband
lg=np.zeros_like(g);cv2.fillPoly(lg,[(np.array([(309,276),(368,270),(374,284),(330,287),(312,291)])*k).astype(int)],255);br=((g>70)&(lg>0)).astype(np.uint8)*255;br=cv2.dilate(br,np.ones((7,7),np.uint8));out=cv2.inpaint(out.clip(0,255).astype(np.uint8),cv2.bitwise_and(br,lg),7,cv2.INPAINT_TELEA).astype(np.float32)
# the table's edge, by hand
p=np.array([(78,707),(128,697),(131,682),(152,682),(156,690),(200,676),(330,651),(440,630),(520,606),(536,600),(560,596),(601,594),(601,803),(420,850),(238,894),(160,812),(82,745)])*k
t=np.zeros((h,w),np.uint8);cv2.fillPoly(t,[p.astype(int)],255);t=cv2.GaussianBlur(t,(0,0),1.6).astype(np.float32)/255
body=np.clip((m-.35)/.4,0,1)
# the odd corner of a sign behind the hair, and the bag under the arm
kill=np.zeros((h,w),np.uint8);cv2.fillPoly(kill,[(np.array([(367,252),(395,250),(393,276),(376,272)])*k).astype(int)],255);cv2.fillPoly(kill,[(np.array([(112,612),(153,545),(153,640),(112,640)])*k).astype(int)],255);body*=1-cv2.GaussianBlur(kill,(0,0),2)/255.
y=np.arange(h)[:,None]/k;body=np.where(y>700,0,body)
a=np.maximum(body,t)
v=np.clip(out/255,0,1);v=np.where(v>0,v**.86,0);v=np.clip((v-.03)*1.12,0,1)
y0,y1,x0=int(225*k),int(900*k),int(50*k)
rgba=np.dstack([v*255]*3+[a*255])[y0:y1,x0:].clip(0,255).astype(np.uint8);cv2.imwrite('portrait.png',rgba);print(rgba.shape)
bg=np.array([140,235,255.]);A=rgba[:,:,3:]/255.;prev=(rgba[:,:,:3]/255.*bg)*A+bg*(1-A);cv2.imwrite('v.jpg',cv2.resize(prev.astype(np.uint8),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
