import bpy, bmesh, os, sys, math, json, numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
name, W, SPP, out = sys.argv[-4], int(sys.argv[-3]), int(sys.argv[-2]), sys.argv[-1]
# Each site gets its own device, room, table, light and camera. `sun` is the light's direction.
SC = {
 'sound':   dict(dev='monitor', rot=-12, wall=(.62,.115,.035), top='white', prop='sticks', sun=(.74,.50,-.45), loc=(1.2,-16.5,3.0), tg=(.2,.35,2.42), lens=64, f=.4, exp=.15),
 'danielle':dict(dev='laptop',  rot=30,  wall=(.93,.90,.84), top='oak', prop='bowl', sun=(-.60,.62,-.42), loc=(-1.85,-11.6,2.8), tg=(-.4,.3,1.2), lens=68, f=.3, exp=.2),
 'cafe':    dict(dev='tablet',  rot=9,   wall=(.85,.62,.47), top='oak', prop='breakfast', sun=(.55,.30,-.78), loc=(.24,-2.6,11.5), tg=(.24,.02,0), lens=57, f=1.2, exp=.2),
 'barber':  dict(dev='phone',   rot=20,  wall=(.84,.78,.68), top='black', prop='barber', sun=(.62,.62,-.42), loc=(.6,-9.4,1.5), tg=(.03,.1,.96), lens=82, f=.35, exp=.2),
 'painter': dict(dev='phones',  rot=0,   wall=(.90,.56,.07), top='white', prop='paint', sun=(-.62,.62,-.46), loc=(-.7,-10.6,3.0), tg=(-.02,.05,.93), lens=73, f=.5, exp=.2),
 'averley': dict(dev='stand',   rot=0,   wall=(.33,.40,.325), top='marble', prop='garden', sun=(.60,.66,-.46), loc=(.9,-11.2,2.9), tg=(.0,.1,1.22), lens=69, f=.45, exp=.2),
 'dj':      dict(dev='laptop',  rot=-24, wall=(0,0,0), top='stone', prop='dj', sun=(.60,.62,-.42), loc=(1.7,-11.8,3.1), tg=(.34,.3,1.12), lens=66, f=.3, exp=.2),
}[name]
# The five demos share one room (one wall, one table, one light), so that side by side on the
# homepage the only strong colours are the websites' own. The two real sites keep their own rooms.
SHARED = name not in ('sound', 'danielle')
if SHARED: SC.update(wall=eval(os.environ.get('WALL','(.80,.725,.63)')), top='stone')
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
def mat(n, col, rough=.5, metal=0, **k):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
def bump(m, scale, strength, dist=.02, detail=6):
    t = m.node_tree; n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    c = t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'], n.inputs['Vector'])
    b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    t.links.new(n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
alu = mat('alu', (.60,.59,.58), .32, 1); dark = mat('dark', (.012,.012,.013), .45); glass = mat('glass', (.004,.004,.005), .08)
key = mat('key', (.018,.018,.02), .5); pad = mat('pad', (.55,.54,.53), .26, 1)
def rr(w, h, r, t, m, parent=None, loc=(0,0,0), bev=.02, name='o'):
    bm = bmesh.new(); vs = []
    for cx, cy, a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(13):
            a = math.radians(a0+i*7.5); vs.append(bm.verts.new((cx+r*math.cos(a), cy+r*math.sin(a), 0)))
    f = bm.faces.new(vs); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0,0,t), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); C.objects.link(o); me.materials.append(m)
    o.location = loc; o.parent = parent
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; b.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=.6)
    return o
def lathe(pts, m, loc, seg=96, parent=None):
    vs=[];fs=[]
    for r,z in pts:
        for i in range(seg): a=2*math.pi*i/seg; vs.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(pts)-1):
        for i in range(seg): k=(i+1)%seg; fs.append((j*seg+i,j*seg+k,(j+1)*seg+k,(j+1)*seg+i))
    me=bpy.data.meshes.new('l'); me.from_pydata(vs,[],fs); me.materials.append(m); o=bpy.data.objects.new('l',me); C.objects.link(o); o.location=loc; o.parent=parent
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=.7)
    return o
root = bpy.data.objects.new('root', None); C.objects.link(root)
root.rotation_euler[2] = math.radians(SC['rot'])
LEAN = 18
lap = SC['dev'] == 'laptop'
screens = []  # (image, parent, centre, width, height, corner radius as a share of the width)
if lap:
    ASP = 1.65; BW, BD = 3.5, 2.42
    rr(BW, BD, .17, .1, alu, root, (0,0,.025), .03)
    for sx in (-1,1):
        for sy in (-1,1): 
            f = rr(.3,.12,.05,.03,dark,root,(sx*1.45,sy*1.0,0),0)
    top = .125
    rr(3.06, 1.12, .05, .004, dark, root, (0,.44,top-.001), 0)
    y0 = .44+.56-.02
    rows = [(.12,[1]*14),(.175,[1]*13+[1.55]),(.175,[1.55]+[1]*13),(.175,[1.85]+[1]*11+[1.85]),(.175,[2.4]+[1]*10+[2.4]),(.175,[1,1,1,1.25,5.4,1.25,1,1,1,1])]
    y = y0-.02
    for h, ks in rows:
        g=.032; tot=3.0; u=(tot-g*(len(ks)-1))/sum(ks); x=-tot/2
        for k in ks:
            rr(k*u, h-.01, .022, .012, key, root, (x+k*u/2, y-h/2, top+.001), .004); x += k*u+g
        y -= h+.012
    rr(1.36, .84, .06, .003, pad, root, (0,-.70,top-.0005), 0)
    rr(.6,.05,.02,.02,dark,root,(0,-BD/2+.005,top-.012),0)
    for i,(yy,l) in enumerate(((.95,.16),(.7,.11),(.52,.11))):
        for sx in (-1,1):
            p = rr(l,.035,.017,.02,dark,root,(sx*(BW/2+.0),yy,.075),0); p.rotation_euler=(math.pi/2,0,sx*math.pi/2); p.location=(sx*(BW/2-.018),yy,.078)
    hinge = bpy.data.objects.new('h',None); C.objects.link(hinge); hinge.parent=root; hinge.location=(0,BD/2-.05,top+.01)
    hinge.rotation_euler[0] = math.radians(90-LEAN)  # past upright, so the screen faces up at the viewer
    # lid local: x right, y up along lid, +z faces the user after rotation
    LH = 2.24
    rr(BW, LH, .15, .05, alu, hinge, (0,LH/2+.02,-.055), .018)
    rr(BW-.05, LH-.05, .13, .004, glass, hinge, (0,LH/2+.02,-.006), 0)
    sw = 3.36; sh = sw/ASP; sc = (0, LH/2+.02+(LH-sh)/2-.09, .0)
    screens.append((name, hinge, sc, sw, sh, .024))  # rounded like the lid around it
elif SC['dev'] == 'monitor':
    ASP = 1.72
    head = bpy.data.objects.new('h',None); C.objects.link(head); head.parent=root; head.location=(0,.1,2.62); head.rotation_euler[0]=math.radians(88)
    MW, MH = 5.5, 3.27
    rr(MW, MH, .11, .13, alu, head, (0,0,-.14), .035)
    rr(MW-.04, MH-.04, .1, .004, glass, head, (0,0,-.011), 0)
    sw = 5.34; sh = sw/ASP
    rr(1.75, 1.5, .1, .06, alu, root, (0,.35,0), .02)
    n = rr(1.35, 2.3, .08, .07, alu, root, (0,.72,.03), .02); n.rotation_euler[0]=math.radians(82); n.location=(0,.92,1.12)
    screens.append((name, head, (0,0,0), sw, sh, 0))
def slab(w, asp, r, t, img, loc, tilt, turn, body, edge):
    """A phone or tablet. tilt 0 lies flat, 90 stands up; loc is the middle of its bottom edge."""
    p = bpy.data.objects.new('p',None); C.objects.link(p); p.parent=root; p.location=loc
    p.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    h = (w-2*edge)/asp+2*edge
    rr(w, h, r, t, body, p, (0,h/2,-t), t*.38)
    rr(w-.02, h-.02, r-.01, .004, glass, p, (0,h/2,-.002), 0)
    screens.append((img, p, (0,h/2,.002), w-2*edge, h-2*edge, (r-edge)/(w-2*edge)))
    return h
if SC['dev'] == 'tablet': slab(2.55, 820/1130, .17, .08, 'cafe', (.3,-1.72,.085), 0, 0, alu, .11)
if SC['dev'] == 'stand':
    oak = mat('oak',(.27,.14,.065),.55); bump(oak,16,.12,.006)
    slab(1.92, 820/1130, .13, .075, 'averley', (0,-.02,.13), 73, -7, mat('sage',(.42,.46,.42),.3,1), .085)
    b_ = rr(1.15,.62,.05,.17,oak,root,(0,.02,0),.02); b_.rotation_euler[2] = math.radians(-7)
    b_ = rr(1.0,.10,.03,1.3,oak,root,(.05,.42,.1),.015); b_.rotation_euler = (math.radians(-17),0,math.radians(-7))
if SC['dev'] == 'phone': slab(.96, 390/848, .165, .1, 'barber', (0,0,.0), 78, 0, mat('ti',(.16,.155,.15),.3,1), .034)
if SC['dev'] == 'phones':
    ti = mat('ti',(.62,.62,.61),.28,1)
    slab(.96, 390/848, .165, .1, 'painter', (-.53,-.25,.0), 76, 12, ti, .034)
    slab(.96, 390/848, .165, .1, 'painter2', (.55,.15,.0), 77, -11, ti, .034)
quads = []
for img, par, sc, sw, sh, rad in screens:
    em = bpy.data.materials.new('scr'); em.use_nodes=True; nt=em.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeEmission'); o_=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o_.inputs[0])
    ti_=nt.nodes.new('ShaderNodeTexImage'); ti_.image=bpy.data.images.load(f'/tmp/sc/{img}-screen.png'); nt.links.new(ti_.outputs[0],e.inputs[0]); e.inputs[1].default_value=.8
    cs=[(sc[0]+a*sw/2, sc[1]+b*sh/2, sc[2]) for a,b in ((-1,1),(1,1),(1,-1),(-1,-1))]
    k=.9 if rad else 1   # the picture is laid on afterwards; this one only lights the room
    me=bpy.data.meshes.new('s'); me.from_pydata([(sc[0]+(x-sc[0])*k, sc[1]+(y-sc[1])*k, z) for x,y,z in cs],[],[(3,2,1,0)]); uv=me.uv_layers.new()
    for l,c in zip(uv.data,((0,0),(1,0),(1,1),(0,1))): l.uv=c
    me.materials.append(em); scr=bpy.data.objects.new('s',me); C.objects.link(scr); scr.parent=par; scr.location=(0,0,.001)
    quads.append((img, scr, cs, rad))
# table
wood = mat('wood',(.4,.22,.11),.42); t=wood.node_tree; b=t.nodes['Principled BSDF']
c=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,5,5); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=9; n.inputs['Distortion'].default_value=.6
r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.27,.125,.055,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(.50,.285,.145,1)
t.links.new(c.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],n.inputs['Vector']); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color'])
bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.01; t.links.new(n.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
if SC['top']=='white': wood=mat('top',(.86,.84,.81),.38); bump(wood,30,.05,.01)
if SC['top']=='black': wood=mat('top',(.022,.021,.021),.22); bump(wood,9,.06,.01)
if SC['top']=='stone': wood=mat('top',eval(os.environ.get('TOP','(.78,.70,.60)')),.34); bump(wood,30,.05,.01)
if SC['top']=='marble':
    wood=mat('top',(.88,.87,.85),.16); t=wood.node_tree; b=t.nodes['Principled BSDF']; c=t.nodes.new('ShaderNodeTexCoord')
    n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.62; n.inputs['Detail'].default_value=10; n.inputs['Roughness'].default_value=.55; n.inputs['Distortion'].default_value=1.4
    r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.40; e[0].color=(.86,.85,.83,1); e[1].position=.60; e[1].color=(.86,.85,.83,1)
    for p,c_ in ((.475,(.80,.80,.78,1)),(.5,(.42,.44,.43,1)),(.512,(.78,.78,.76,1))): x=e.new(p); x.color=c_
    t.links.new(c.outputs['Object'],n.inputs['Vector']); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color'])
R = {'stand':3.0,'monitor':4.6,'laptop':3.6,'tablet':3.0,'phone':2.6,'phones':2.7}[SC['dev']]
tb = lathe([(0,0),(R-.03,0),(R,-.03),(R,-.17),(R-.06,-.22),(0,-.22)], wood, (0,.2 if SC['dev']!='tablet' else 0,0), 256); lathe([(.32,-.2),(.28,-6)], wood, (0,.2,0))
# wall with the site's swell carved into it
nx, nz = 1500, 1000
X=np.linspace(-17,17,nx); Z=np.linspace(-6,11,nz); XX,ZZ=np.meshgrid(X,Z)
near=(11-ZZ)/17
ph=ZZ*1.0
dz=.55*np.sin(XX*.42+ZZ*.30+1.2)+.24*np.sin(XX*.93-ZZ*.22)
freq=(ZZ+dz)*2.1
rel=np.abs(np.sin(freq*math.pi/2))**.6*.24
co=np.stack([XX,5.2-rel+0*XX,ZZ],-1).reshape(-1,3)
i=np.arange(nx*nz).reshape(nz,nx); q=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
me=bpy.data.meshes.new('w'); me.vertices.add(len(co)); me.vertices.foreach_set('co',co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index',q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(0,q.size,4)); me.update(); me.validate()
me.polygons.foreach_set('use_smooth',np.ones(len(q),bool))
wm=mat('wall',SC['wall'],.88); bump(wm,14,.25,.03); me.materials.append(wm); wo=bpy.data.objects.new('w',me); C.objects.link(wo)
if SC['dev']=='tablet': wo.rotation_euler[0]=math.radians(-90); wo.location=(0,-2.5,3.4-.0)
if SC['dev'] in ('phone','phones','stand'): wo.scale=(.62,.8,.62); wo.location=(0,.2,0)

# props
P=SC['prop']; side=1 if SC['rot']>0 else -1
cer=mat('cer',(.80,.74,.66),.35); ember=mat('ember',(.56,.085,.025),.4)
if P=='cup':
    x,yy=2.25,-.95
    lathe([(0,.02),(.42,.02),(.62,.07),(.64,.09),(.6,.09),(.42,.05),(0,.05)],cer,(x,yy,0))
    lathe([(0,.06),(.2,.06),(.33,.2),(.38,.42),(.39,.52),(.365,.52),(.35,.42),(.31,.24),(0,.12)],cer,(x,yy,0))
    lathe([(0,.45),(.355,.45)],mat('cof',(.09,.03,.012),.12),(x,yy,0))
    bpy.ops.mesh.primitive_torus_add(major_radius=.13,minor_radius=.035,location=(x+.45,yy,.32),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(cer); [setattr(p,'use_smooth',True) for p in o.data.polygons]
if P=='bowl':
    lathe([(0,.0),(.3,.0),(.34,.05),(.62,.35),(.74,.7),(.70,.70),(.58,.38),(.3,.12),(0,.1)],cer,(-2.75,1.5,0))
    for k,(x,y,s) in enumerate(((2.35,-.75,.24),(2.7,-.35,.17))):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=s,location=(x,y,s*.5)); o=bpy.context.object; o.scale=(1.25,.95,.55); o.rotation_euler[2]=k*1.1; o.data.materials.append(mat('st',(.34,.30,.27) if k else (.55,.49,.42),.8)); [setattr(p,'use_smooth',True) for p in o.data.polygons]
if P=='sticks':
    w2=mat('stick',(.72,.5,.28),.4)
    for a,(x,y) in ((18,(2.75,-1.0)),(-14,(2.85,-1.15))):
        o=lathe([(0,0),(.05,.01),(.075,.05),(.078,2.0),(.045,2.55),(.04,2.6),(.065,2.66),(.07,2.74),(.045,2.84),(0,2.86)],w2,(0,0,0),32); o.rotation_euler=(0,math.pi/2,math.radians(a)); o.location=(x-1.3*math.cos(math.radians(a)),y-1.3*math.sin(math.radians(a)),.08 if a>0 else .2)
        if a<0: o.rotation_euler=(0,math.pi/2-.03,math.radians(a))
if P=='comb':
    x,y=-2.45,-.85; g=bpy.data.objects.new('g',None); C.objects.link(g); g.location=(x,y,0); g.rotation_euler[2]=math.radians(68)
    rr(1.7,.16,.05,.05,dark,g,(0,.2,.01),.01)
    for i in range(44): rr(.018 if i<22 else .024,.34,.006,.035,dark,g,(-.82+i*.038,-.02,.015),0)
    lathe([(0,0),(.36,0),(.38,.03),(.38,.44),(.36,.47),(.33,.47),(.33,.1),(0,.1)],mat('tin2',(.62,.58,.52),.3,1),(-2.6,1.0,0))
if P=='tin':
    x,y=2.72,1.55
    m2=mat('tinm',(.7,.69,.67),.25,1)
    lathe([(0,0),(.56,0),(.58,.03),(.58,1.1),(.6,1.13),(.58,1.16),(.5,1.16),(.48,1.1),(.48,1.0)],m2,(x,y,0)); lathe([(.583,.14),(.586,.15),(.586,.98),(.583,.99)],ember,(x,y,0)); lathe([(0,1.05),(.49,1.05)],ember if 0 else mat('pt',(.56,.085,.025),.15),(x,y,0))
    g=bpy.data.objects.new('g',None); C.objects.link(g); g.location=(2.45,-1.0,0); g.rotation_euler[2]=math.radians(-28)
    rr(.95,.17,.07,.09,mat('hd',(.62,.40,.2),.4),g,(-.75,0,.03),.03); rr(.3,.42,.03,.12,m2,g,(-.15,0,.015),.015); rr(.5,.4,.03,.1,mat('br',(.12,.075,.045),.9),g,(.22,0,.02),.03)
def cup(x,yy,ang=0,k=1):
    g=bpy.data.objects.new('g',None); C.objects.link(g); g.location=(x,yy,0); g.rotation_euler[2]=ang; g.scale=(k,k,k)
    lathe([(0,.02),(.42,.02),(.62,.07),(.64,.09),(.6,.09),(.42,.05),(0,.05)],cer,(0,0,0),parent=g)
    lathe([(0,.06),(.2,.06),(.33,.2),(.38,.42),(.39,.52),(.365,.52),(.35,.42),(.31,.24),(0,.12)],cer,(0,0,0),parent=g)
    lathe([(0,.45),(.355,.45)],mat('cof',(.13,.045,.016),.12),(0,0,0),parent=g)
    bpy.ops.mesh.primitive_torus_add(major_radius=.13,minor_radius=.035,location=(.45,0,.32),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.parent=g; o.data.materials.append(cer); [setattr(p,'use_smooth',True) for p in o.data.polygons]
def ball(x,y,z,s,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=s,location=(x,y,z)); o=bpy.context.object; o.scale=sc; o.data.materials.append(m); [setattr(p,'use_smooth',True) for p in o.data.polygons]; return o
if P=='breakfast':
    cup(-1.72,-1.0,math.radians(215),1.1)
    lathe([(0,.02),(.55,.02),(.85,.09),(.87,.11),(.83,.11),(.54,.05),(0,.05)],cer,(-2.0,1.1,0))
    org=mat('org',(.62,.36,.17),.6); bump(org,40,.35,.01)
    ball(-2.22,1.2,.38,.34,org,(1,1,.95)); ball(-1.75,.87,.31,.27,org,(1,1,.95))
    cl=mat('cl',(.66,.60,.51),.9); bump(cl,60,.3,.006); g=rr(1.15,1.5,.03,.03,cl,None,(2.45,.35,0),.012); g.rotation_euler[2]=math.radians(-14)
    st=mat('steel',(.66,.65,.63),.22,1); q=bpy.data.objects.new('g',None); C.objects.link(q); q.location=(2.45,.3,.035); q.rotation_euler[2]=math.radians(-14)
    rr(.07,1.0,.03,.022,st,q,(0,-.12,0),.008); lathe([(0,.0),(.10,.012),(.13,.04),(.12,.042),(.09,.022),(0,.01)],st,(0,.45,0),parent=q).scale=(1,1.6,1)
if P=='barber':
    st=mat('steel',(.70,.69,.67),.2,1)
    lathe([(0,0),(.36,0),(.38,.03),(.38,.62),(.40,.65),(.38,.68),(.33,.68),(.33,.1),(0,.1)],st,(-1.12,.5,0))
    lathe([(0,0),(.17,0),(.2,.03),(.2,1.0),(.17,1.08),(.075,1.18),(.075,1.32),(.1,1.33),(.1,1.5),(.085,1.53),(0,1.53)],mat('bot',(.16,.075,.035),.12),(1.18,.6,0))
    ck=lathe([(0,0),(.1,.01),(.13,.12),(.085,.3),(.12,.44),(.12,.5),(0,.5)],mat('hn',(.20,.095,.045),.25),(.98,-.5,.13)); ck.rotation_euler=(0,math.radians(90),math.radians(24))
    br=lathe([(0,.5),(.11,.5),(.17,.72),(.15,.86),(.08,.95),(0,.97)],mat('bris',(.74,.69,.6),.95),(.98,-.5,.13)); br.rotation_euler=ck.rotation_euler
    rr(.5,.45,.05,1.0,dark,root,(0,.62,0),.03)
if P=='paint':
    st=mat('steel',(.72,.71,.69),.22,1); blue=mat('blue',(.62,.50,.38),.35); yel=mat('yel',(.82,.76,.67),.35)
    def tin(x,y,k,lab,paint):
        g=bpy.data.objects.new('g',None); C.objects.link(g); g.location=(x,y,0); g.scale=(k,k,k)
        lathe([(0,0),(.56,0),(.58,.03),(.58,1.1),(.6,1.13),(.58,1.16),(.5,1.16),(.48,1.1),(.48,1.0)],st,(0,0,0),parent=g); lathe([(.583,.14),(.586,.15),(.586,.98),(.583,.99)],lab,(0,0,0),parent=g); lathe([(0,1.05),(.49,1.05)],paint,(0,0,0),parent=g)
    tin(-.75,.95,1.0,blue,mat('pw',(.85,.85,.83),.15)); tin(1.55,1.05,.72,yel,blue)
    g=bpy.data.objects.new('g',None); C.objects.link(g); g.location=(1.55,-.55,0); g.rotation_euler[2]=math.radians(-62)
    rr(.95,.15,.07,.08,mat('hd',(.68,.46,.24),.4),g,(-.72,0,.03),.03); rr(.24,.36,.03,.11,st,g,(-.15,0,.015),.015); rr(.42,.34,.03,.09,mat('br',(.80,.76,.68),.9),g,(.17,0,.02),.03); rr(.12,.345,.03,.096,blue,g,(.34,0,.017),.03)

if P=='dj':
    exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..','dj','props.py')).read())
    record(-2.35,-.55,.0,20,.92); sleeve(-2.6,.75,.0,-11,.80); headphones(2.62,-.55,.03,14,.74,False,-9)
def leaf(L,w,m,parent,loc,rot):
    """One olive leaf: narrow, with a fold down the middle and a slight curl."""
    n=9;v=[];f=[]
    for i in range(n+1):
        u=i/n; hw=w*math.sin(math.pi*min(1,u*.96+.02))**.8; z=-.12*L*u*u
        for s in (-1,-.5,0,.5,1): v.append((s*hw,u*L,z+abs(s)*hw*.35))
    for i in range(n):
        for j in range(4): a=i*5+j; f.append((a,a+1,a+6,a+5))
    me=bpy.data.meshes.new('lf'); me.from_pydata(v,[],f); me.materials.append(m); o=bpy.data.objects.new('lf',me); C.objects.link(o); o.parent=parent; o.matrix_local=Matrix.Translation(loc)@rot
    for p in me.polygons: p.use_smooth=True
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.004
def sprig(P0,P1,P2,seed,parent=None,n=13,L=.42):
    """A twig from P0 to P2, bending past P1, with leaves in pairs."""
    import random; R_=random.Random(seed); P0,P1,P2=map(Vector,(P0,P1,P2))
    at=lambda u:P0*(1-u)**2+P1*2*u*(1-u)+P2*u*u
    cu=bpy.data.curves.new('tw','CURVE'); cu.dimensions='3D'; sp=cu.splines.new('POLY'); sp.points.add(24)
    for i,p in enumerate(sp.points): p.co=(*at(i/24),1); p.radius=1-.6*i/24
    cu.bevel_depth=.017; cu.bevel_resolution=3; cu.materials.append(M_twig); o=bpy.data.objects.new('tw',cu); C.objects.link(o); o.parent=parent
    for i in range(n):
        u=.3+.7*i/(n-1); d=(at(min(1,u+.02))-at(u-.02)).normalized(); side=d.cross(Vector((0,-1,.25))).normalized(); up=side.cross(d)
        for s in (-1,1):
            a=R_.uniform(.65,1.05)*(1-.45*u); dr=(d*math.cos(a)+side*s*math.sin(a)+up*R_.uniform(-.35,.35)).normalized(); x=dr.cross(up).normalized(); z=x.cross(dr)
            leaf(L*R_.uniform(.75,1.05)*(1-.3*u),.052,M_leaf[R_.randrange(3)],parent,at(u),Matrix((x,dr,z)).transposed().to_4x4())
    leaf(L*.7,.045,M_leaf[0],parent,at(1),Matrix((side,d,up)).transposed().to_4x4())
if P in ('garden','lunch'):
    M_twig=mat('twig',(.17,.12,.07),.8); M_leaf=[mat('lf%d'%i,c,.5) for i,c in enumerate(((.13,.21,.10),(.19,.27,.14),(.33,.39,.27)))]
    white=mat('white',(.88,.87,.84),.22)
if P=='garden':
    gl_=mat('vase',(.78,.90,.84),.03,0,Transmission_Weight=1.0,IOR=1.3)
    lathe([(0,0),(.27,0),(.33,.05),(.36,.3),(.33,.62),(.20,.86),(.17,1.0),(.21,1.08),(.195,1.08),(.155,1.0),(.185,.86),(.31,.62),(.34,.3),(.31,.07),(0,.05)],mat('vs',(.80,.74,.66),.35),(-1.42,.75,0),128)
    for a in (((-1.42,.75,.5),(-1.5,.7,1.8),(-2.25,.55,2.75),1),((-1.42,.75,.5),(-1.35,.8,2.0),(-1.05,.9,3.3),2),((-1.42,.75,.5),(-1.45,.7,2.2),(-1.72,.8,3.45),3),((-1.42,.75,.5),(-1.3,.7,1.5),(-1.85,.2,2.05),4)): sprig(*a)
    g=bpy.data.objects.new('g',None); C.objects.link(g); cup(1.42,-.55,math.radians(-28),.82)
# light through a window
sun=bpy.data.lights.new('sun','SUN'); sun.energy=5.2; sun.angle=math.radians(1.3); sun.color=(1,.93,.86) if SHARED or name=='danielle' else (1,.91,.80); so=bpy.data.objects.new('sun',sun); C.objects.link(so)
d=Vector(SC['sun']).normalized(); so.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
g=bpy.data.objects.new('gobo',None); C.objects.link(g); g.location=Vector((.3,0,0) if SC['dev']=='tablet' else (1.2 if d.x>0 else -1.2,2.6,1.7))-d*16; g.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
blk=mat('blk',(.02,.02,.02),1)
GK=1.0 if SC['dev'] in ('monitor','laptop') else .62
def bar(x,y,w,h):
    x*=GK;y*=GK;w*=GK;h*=GK
    o=rr(w,h,.001,.05,blk,g,(x,y,0),0); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
for x in (-1.75,0,1.75): bar(x*2.1,0,.28 if x==0 else .2,14)
for y in (-2.3,.55,3.4): bar(0,y*1.25,14,.22)
bar(-15.3,0,20,40); bar(15.3,0,20,40); bar(0,-14.6,40,20); bar(0,15.6,40,20)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.965,.93,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
def area(loc,tgt,size,en,col):
    l=bpy.data.lights.new('a','AREA'); l.energy=en; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-7,-6,7),(0,0,1),5,260,(1,.96,.92)); area((8,-4,5),(0,0,1),4,90,(1,.85,.75))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co
cam.lens=SC['lens']; loc,tg=Vector(SC['loc']),Vector(SC['tg'])
co.location=loc; co.rotation_euler=(tg-loc).to_track_quat('-Z','Y').to_euler()
cam.dof.use_dof=True
# FACE=0 (or 1, for the second phone) puts the camera square to that screen instead, as far away as
# before. The picture is 2.875 by 1.2 times the screen's height, which script.js counts on (`face`).
face = os.environ.get('FACE')
if face is not None:
    img, scr, cs, rad = quads[int(face)]; M = scr.matrix_world if bpy.context.view_layer.update() is None else 0
    a, b, c_, d_ = [M @ Vector(c) for c in cs]; mid = (a+b+c_+d_)/4
    right, up = (b-a).normalized(), (a-d_).normalized(); out_ = right.cross(up)
    far = (loc-mid).length; co.location = mid+out_*far
    co.rotation_euler = Matrix((right, up, out_)).transposed().to_euler()
    cam.sensor_fit='HORIZONTAL'; cam.lens = cam.sensor_width*far/((a-d_).length*2.875); cam.dof.focus_distance = far
if face is None:
    cam.dof.focus_distance=(loc-Vector((0,-.1,min(1,SC['tg'][2]+.05)))).length; cam.dof.aperture_fstop=SC['f']
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.02
S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=6; S.render.resolution_x=W; S.render.resolution_y=round(W*9/16) if face is None else round(W*1.2/2.875)
S.view_settings.view_transform='Khronos PBR Neutral'
S.view_settings.exposure=SC['exp']
S.render.filepath=out+'.png'
bpy.context.view_layer.update()
json.dump([dict(image=i, radius=r, corners=[[p.x,1-p.y] for p in (world_to_camera_view(S,co,o.matrix_world@Vector(c)) for c in cs)]) for i,o,cs,r in quads],open(out+'.json','w'))
import time; t0=time.time(); bpy.ops.render.render(write_still=True); print('TIME',name,time.time()-t0)
