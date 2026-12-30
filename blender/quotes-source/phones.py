# Two phones with the quotes as messages (way 8). Reuses the workshop in ../steps-source/steps.py (materials, props, light, camera).
import sys,os
os.environ['STEP']='1'
W,SPP,out=sys.argv[-3:]
sys.argv=['x','cafe',W,SPP,out]
s=open('/home/user/Portfolio/blender/steps-source/steps.py').read()
s=s.replace("TX='/tmp/hw/s/'","TX='/tmp/qc/p/'").replace("loc=(.0,-2.1,9.6),tg=(0,0,0),lens=62","loc=(.0,-1.7,9.7),tg=(0,-.02,0),lens=66,f=6")
a=s.index("if STEP==1:\n    g=grp"); b=s.index("# light through a window")
cam=s[s.index("if P=='camera':"):]; cam=cam[:cam.index("    # its strap")].replace("if P=='camera':","if 1:").replace("grp(1.62,1.80,-9)","grp(-2.32,.92,14)")
mine='''
w2=mat('stick',(.72,.5,.28),.4)
pr=[(0,0),(.045,.01),(.066,.05),(.068,1.75),(.04,2.2),(.036,2.24),(.058,2.29),(.063,2.36),(.04,2.45),(0,2.47)]
for x,y,a_,z in ((2.62,-1.3,99,.07),(2.9,-1.15,113,.09)):
    o=lathe(pr,w2,(0,0,0),32); o.scale=(1.15,1.15,1.15); o.rotation_euler=(0,math.radians(90),math.radians(a_)); o.location=(x,y,z)
'''
s=s.replace('lens=66,f=6,f=1.0','lens=66,f=6'); a=s.index("if STEP==1:\n    g=grp"); b=s.index('# light through a window')
s=s[:a]+cam+mine+s[b:]
s=s.replace("if STEP==2: slab","tt=mat('tt',(.62,.62,.61),.28,1); slab(1.3,390/848,.215,.1,'one',(-1.0,-1.75,.1),0,4,tt,.045); slab(1.3,390/848,.215,.1,'two',(1.02,-1.75,.1),0,-4,tt,.045)\nif 0: slab")
s=s.replace("round(W*2/3)","round(W*.5)").replace("(.27,.125,.055,1)","(.50,.33,.19,1)").replace("(.50,.285,.145,1)","(.66,.47,.30,1)")
exec(compile(s,'cards','exec'))
