import bpy, bmesh, sys, math, json, numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
name, W, SPP, out = sys.argv[-4], int(sys.argv[-3]), int(sys.argv[-2]), sys.argv[-1]
SC = {
 'sound':   dict(dev='monitor', rot=-20, wall=(.80,.50,.34), prop='sticks'),
 'danielle':dict(dev='laptop',  rot=24,  wall=(.78,.68,.56), prop='bowl'),
 'cafe':    dict(dev='laptop',  rot=-26, wall=(.83,.60,.45), prop='cup'),
 'barber':  dict(dev='laptop',  rot=24,  wall=(.50,.115,.045), prop='comb'),
 'painter': dict(dev='laptop',  rot=-24, wall=(.80,.73,.63), prop='tin'),
}[name]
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
lap = SC['dev'] == 'laptop'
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
    hinge.rotation_euler[0] = math.radians(108-0)
    # lid local: x right, y up along lid, +z faces the user after rotation
    LH = 2.24
    rr(BW, LH, .15, .05, alu, hinge, (0,LH/2+.02,-.055), .018)
    rr(BW-.05, LH-.05, .13, .004, glass, hinge, (0,LH/2+.02,-.006), 0)
    sw = 3.36; sh = sw/ASP; sc = (0, LH/2+.02+(LH-sh)/2-.09, .0)
    par = hinge
else:
    ASP = 1.72
    head = bpy.data.objects.new('h',None); C.objects.link(head); head.parent=root; head.location=(0,.1,2.62); head.rotation_euler[0]=math.radians(86)
    MW, MH = 5.5, 3.27
    rr(MW, MH, .11, .13, alu, head, (0,0,-.14), .035)
    rr(MW-.04, MH-.04, .1, .004, glass, head, (0,0,-.011), 0)
    sw = 5.34; sh = sw/ASP; sc=(0,0,0); par=head
    rr(1.75, 1.5, .1, .06, alu, root, (0,.35,0), .02)
    n = rr(1.35, 2.3, .08, .07, alu, root, (0,.72,.03), .02); n.rotation_euler[0]=math.radians(82); n.location=(0,.92,1.12)
em = bpy.data.materials.new('scr'); em.use_nodes=True; nt=em.node_tree; nt.nodes.clear()
e=nt.nodes.new('ShaderNodeEmission'); o_=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o_.inputs[0])
ti=nt.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(f'/tmp/sc/{name}-screen.png'); nt.links.new(ti.outputs[0],e.inputs[0]); e.inputs[1].default_value=.8
me=bpy.data.meshes.new('s'); cs=[(sc[0]+a*sw/2, sc[1]+b*sh/2, sc[2]) for a,b in ((-1,1),(1,1),(1,-1),(-1,-1))]
me.from_pydata(cs,[],[(3,2,1,0)]); uv=me.uv_layers.new(); 
for l,c in zip(uv.data,((0,0),(1,0),(1,1),(0,1))): l.uv=c
me.materials.append(em); scr=bpy.data.objects.new('s',me); C.objects.link(scr); scr.parent=par; scr.location=(0,0,.001)
# table
wood = mat('wood',(.4,.22,.11),.42); t=wood.node_tree; b=t.nodes['Principled BSDF']
c=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,5,5); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=2.2; n.inputs['Detail'].default_value=9; n.inputs['Distortion'].default_value=.6
r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.27,.125,.055,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(.50,.285,.145,1)
t.links.new(c.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],n.inputs['Vector']); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Base Color'])
bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.01; t.links.new(n.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
R = 3.6 if lap else 4.6
tb = lathe([(0,0),(R-.03,0),(R,-.03),(R,-.17),(R-.06,-.22),(0,-.22)], wood, (0,.2,0), 256); lathe([(.32,-.2),(.28,-6)], wood, (0,.2,0))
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
wm=mat('wall',SC['wall'],.88); bump(wm,14,.25,.03); me.materials.append(wm); C.objects.link(bpy.data.objects.new('w',me))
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
    lathe([(0,.0),(.3,.0),(.34,.05),(.62,.35),(.74,.7),(.70,.70),(.58,.38),(.3,.12),(0,.1)],cer,(-2.85,1.15,0))
    for k,(x,y,s) in enumerate(((-2.2,-.95,.24),(-2.65,-.7,.17))):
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
# light through a window
sun=bpy.data.lights.new('sun','SUN'); sun.energy=5.2; sun.angle=math.radians(1.3); sun.color=(1,.84,.68); so=bpy.data.objects.new('sun',sun); C.objects.link(so)
d=Vector((.74,.50,-.45)).normalized(); so.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
g=bpy.data.objects.new('gobo',None); C.objects.link(g); g.location=Vector((1.2,2.6,1.7))-d*16; g.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
blk=mat('blk',(.02,.02,.02),1)
def bar(x,y,w,h):
    o=rr(w,h,.001,.05,blk,g,(x,y,0),0); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
for x in (-1.75,0,1.75): bar(x*2.1,0,.28 if x==0 else .2,14)
for y in (-2.3,.55,3.4): bar(0,y*1.25,14,.22)
bar(-15.3,0,20,40); bar(15.3,0,20,40); bar(0,-14.6,40,20); bar(0,15.6,40,20)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.90,.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
def area(loc,tgt,size,en,col):
    l=bpy.data.lights.new('a','AREA'); l.energy=en; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-7,-6,7),(0,0,1),5,260,(1,.93,.86)); area((8,-4,5),(0,0,1),4,90,(1,.85,.75))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co
cam.lens=70 if lap else 68
if lap: loc,tg=Vector((0,-12.2,3.9)),Vector((0,.35,1.12))
else: loc,tg=Vector((0,-17.2,4.3)),Vector((0,.35,2.3))
co.location=loc; co.rotation_euler=(tg-loc).to_track_quat('-Z','Y').to_euler()
cam.dof.use_dof=True; cam.dof.focus_distance=(loc-Vector((0,-.1,1))).length; cam.dof.aperture_fstop=.35
S.render.engine='CYCLES'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.02
S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=6; S.render.resolution_x=W; S.render.resolution_y=round(W*9/16)
S.view_settings.view_transform='AgX'
try: S.view_settings.look='AgX - Medium High Contrast'
except Exception as x: print(x)
S.view_settings.exposure=.35
S.render.filepath=out+'.png'
bpy.context.view_layer.update()
pts=[world_to_camera_view(S,co,scr.matrix_world@Vector(c)) for c in cs]; json.dump([[p.x,1-p.y] for p in pts],open(out+'.json','w'))
import time; t0=time.time(); bpy.ops.render.render(write_still=True); print('TIME',name,time.time()-t0)
