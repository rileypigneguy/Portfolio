# The bare table the postcards lie on (way 9); the cards and the window's shadow are drawn by the page. Reuses the workshop in ../steps-source/steps.py (materials, props, light, camera).
import sys,os
os.environ['STEP']='1'
W,SPP,out=sys.argv[-3:]
sys.argv=['x','cafe',W,SPP,out]
s=open('/home/user/Portfolio/blender/steps-source/steps.py').read()
s=s.replace("TX='/tmp/hw/s/'","TX='/tmp/qc/s/'").replace("loc=(.0,-2.1,9.6),tg=(0,0,0),lens=62","loc=(.0,-1.7,9.7),tg=(0,-.02,0),lens=42,f=6")
a=s.index("if STEP==1:\n    g=grp"); b=s.index("# light through a window")
cam=s[s.index("if P=='camera':"):]; cam=cam[:cam.index("    # its strap")].replace("if P=='camera':","if 1:").replace("grp(1.62,1.80,-9)","grp(-3.72,1.62,14)")
mine='''
def paper(f,w,h,x,y,a):
    c_=grp(x,y,a,0); rr(w,h,.015,.03,mat('cd'+f,(.9,.88,.84) if f=='one' else (.45,.05,.02),.7),c_,(0,0,0),.004)
    o=sheet(f,w-.012,h-.012,0,0,0,.034,None,.62); o.parent=c_

w2=mat('stick',(.72,.5,.28),.4)
pr=[(0,0),(.045,.01),(.066,.05),(.068,1.75),(.04,2.2),(.036,2.24),(.058,2.29),(.063,2.36),(.04,2.45),(0,2.47)]
for x,y,a_,z in ((4.12,-1.75,97,.07),(4.42,-1.5,112,.09)):
    o=lathe(pr,w2,(0,0,0),32); o.scale=(1.15,1.15,1.15); o.rotation_euler=(0,math.radians(90),math.radians(a_)); o.location=(x,y,z)
'''
s=s.replace('lens=42,f=6,f=1.0','lens=42,f=6'); a=s.index("if STEP==1:\n    g=grp"); b=s.index('# light through a window')
s=s[:a]+cam+mine+s[b:]
s=s.replace("round(W*2/3)","round(W*.44)").replace("(.27,.125,.055,1)","(.50,.33,.19,1)").replace("(.50,.285,.145,1)","(.66,.47,.30,1)")
import re
s=re.sub(r'\nfor x in \(-1\.75.*?\n(?=w=bpy)','\n',s,flags=re.S)
exec(compile(s,'cards','exec'))
