"""Photographs as negatives: pale objects over a brown, liquid ground. And the flash photos, graded like a chemist's print."""
import numpy as np
from PIL import Image
from scipy import ndimage as N
rng=np.random.default_rng(3)
def noise(h,w,sy,sx):
    n=N.gaussian_filter(rng.standard_normal((h,w)).astype('f4'),(sy,sx));return n/n.std()
def liquid(h,w):
    k=w/900;yy,xx=np.mgrid[0:h,0:w].astype('f4')
    dx=noise(h,w,40*k,60*k)*30*k+noise(h,w,12*k,16*k)*7*k;dy=noise(h,w,40*k,60*k)*22*k+noise(h,w,9*k,14*k)*5*k
    b=noise(h,w,14*k,60*k)*.62+noise(h,w,44*k,130*k)*.7+noise(h,w,4*k,18*k)*.13
    b=N.map_coordinates(b,[yy+dy,xx+dx],order=1,mode='reflect');f=.5+.5*np.sin(b*1.7-.5)
    lo,mid,hi=np.array([104,88,68.]),np.array([163,146,122.]),np.array([240,235,226.])
    f=f[...,None];return np.where(f<.62,lo+(mid-lo)*f/.62,mid+(hi-mid)*np.clip((f-.62)/.38,0,1)**1.6)
def finish(a,grain=7):
    grain=0  # the grain is laid over in the page (photos/grain.webp): baked in, it was most of every file
    h,w=a.shape[:2];g=noise(h,w,.7,.7)[...,None];return Image.fromarray(np.clip(a+g*grain,0,255).astype('u1'))
def ghost(tone,mask):
    """tone 0..1 (already negative) for the object, mask 0..1"""
    h,w=tone.shape;bg=liquid(h,w);c=np.array([150,146,150.])+(np.array([232,230,233.])-np.array([150,146,150.]))*np.clip(tone,0,1)[...,None]
    halo=np.clip(N.gaussian_filter(mask,w/300)-N.gaussian_filter(mask,w/900),0,1)*0
    e=np.abs(mask-N.gaussian_filter(mask,w/450));m=mask[...,None]*.96;return bg*(1-m)+c*m-e[...,None]*70
if __name__=='__main__':
    for n in ['folding-chair','extension-cord','box-fan','step-ladder','paddling-pool','milk-crate']:
        im=Image.open(f'/tmp/lp/clay/{n}.png');a=np.asarray(im).astype('f4')/255;l=a[...,:3].mean(-1);m=a[...,3]
        b=im.getchannel('A').getbbox();p=30;b=(max(0,b[0]-p),max(0,b[1]-p),min(1100,b[2]+p),min(1100,b[3]+p));s=1100/max(b[2]-b[0],b[3]-b[1])*.98   # fill the frame
        W=1100;t=Image.new('RGBA',(W,W));q=im.crop(b);q=q.resize((int(q.width*s),int(q.height*s)),Image.LANCZOS);t.paste(q,((W-q.width)//2,(W-q.height)//2))
        a=np.asarray(t).astype('f4')/255;l=a[...,:3].mean(-1);m=a[...,3];v=l[m>.9];lo,hi=np.percentile(v,[3,97]);tone=1-np.clip((l-lo)/(hi-lo),0,1)
        finish(ghost(tone*.85+.12,m),6).save(f'png/{n}.png')
    im=Image.open('/home/user/Portfolio/demos/dj/press/lou-pike-cutout.png');a=np.asarray(im).astype('f4')/255;l=a[...,:3].mean(-1);m=a[...,3] if a.shape[2]>3 else 1
    g=finish(ghost((1-l)**.8,m),7);g.save('png/lou.png')
    for f,n,box in(('17641693','street',(0,110,2200,1467)),('17641696','kerb',(60,0,2200,1467)),('15964960','floor',(0,0,2200,1469))):
        im=Image.open(f'/tmp/lp/ph/{f}-big.jpg').convert('RGB').crop(box);a=np.asarray(im).astype('f4')/255
        if n=='lane':a=np.clip(a*1.35,0,1)**.86
        a=a**np.array([.93,1.0,1.1]);a=np.clip((a-.5)*1.1+.5,0,1);a=a*np.array([1,.965,.9])+np.array([.028,.022,.03])*(1-a)      # warm paper, lifted blacks
        if n=='floor':a=a.mean(-1,keepdims=True)*np.array([1,.965,.92])+.02
        blur=N.gaussian_filter(np.clip(a.max(-1)-.75,0,1),18);a=a+blur[...,None]*np.array([.5,.22,.1]) if n!='floor' else a
        im=finish(a*255,8.5)
        im.save(f'png/{n}.png')
