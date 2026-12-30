"""Every size of every picture, as AVIF with a WebP to fall back on. Reads png/ (from ghost.py), writes to the demo."""
import sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
OUT=sys.argv[1]
SIZES={**{n:(320,680) for n in ('folding-chair','extension-cord','box-fan','step-ladder','paddling-pool','milk-crate')},'lou':(480,800,1400),'street':(800,1280,2000),'kerb':(480,800,1400),'floor':(800,1280,2000)}
def one(j):
    n,w=j;im=Image.open(f'png/{n}.png').convert('RGB');im=im.resize((w,round(w*im.height/im.width)),Image.LANCZOS)
    im.save(f'{OUT}/{n}-{w}.avif',quality=60,speed=3);im.save(f'{OUT}/{n}-{w}.webp',quality=78,method=6)
if __name__=='__main__':
    with ProcessPoolExecutor() as p:list(p.map(one,[(n,w) for n,s in SIZES.items() for w in s]))
