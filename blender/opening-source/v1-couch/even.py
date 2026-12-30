# Worked-out frames come out a touch softer than rendered ones, which would shimmer. Sharpen each to match its neighbours.
import os
from multiprocessing import Pool
from PIL import Image,ImageFilter,ImageStat
sh=lambda a:ImageStat.Stat(a.convert('L').filter(ImageFilter.FIND_EDGES)).mean[0]
def one(p):
    k,i=p; f=lambda n:f'g/{k}{n:04d}.jpg'
    if not os.path.exists(f(i+1)): return
    want=(sh(Image.open(f(i-1)))+sh(Image.open(f(i+1))))/2; a=Image.open(f(i)); a.load(); lo,hi=0,200; b=a
    for _ in range(5):
        m=(lo+hi)//2; b=a.filter(ImageFilter.UnsharpMask(1.6,m,0)); lo,hi=(m,hi) if sh(b)<want else (lo,m)
    b.save(f(i),quality=95)
if __name__=='__main__':
    jobs=[(k,i) for k,n in (('n',390),('s',306)) for i in range(1,n,2) if not os.path.exists(f'f/{k}{i:04d}.jpg')]
    with Pool(4) as p: p.map(one,jobs)
    print(len(jobs))
