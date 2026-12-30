import bpy, sys, math, random
from mathutils import Vector
import os, json, bmesh
which, W, H, S, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
FRAMES=[int(x) for x in sys.argv[6].split(',')] if ',' in sys.argv[6] or sys.argv[6].isdigit() else list(range(*map(int,sys.argv[6].split(':'))))  # 0:300 or 0,50,90
FPS=24
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=S; c.use_denoising=True; c.use_adaptive_sampling=True; c.max_bounces=10; c.caustics_refractive=False
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
def lin(h):
    h=h.lstrip('#'); return tuple(((v/12.92) if v<=.04045 else ((v+.055)/1.055)**2.4) for v in [int(h[i:i+2],16)/255 for i in (0,2,4)])+(1,)
def mat(name,col,rough=.5,metal=0,trans=0,ior=1.45,sss=0,bump=None,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n.get('Principled BSDF')
    b.inputs['Base Color'].default_value=lin(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=ior; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.03,.015,.008); b.inputs['Coat Weight'].default_value=coat
    if bump:
        sc_,st,dist=bump; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=sc_; t.inputs['Detail'].default_value=6
        co=n.new('ShaderNodeTexCoord'); l.new(co.outputs['Object'],t.inputs['Vector'])
        bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=st; bp.inputs['Distance'].default_value=dist; l.new(t.outputs['Fac'],bp.inputs['Height']); l.new(bp.outputs['Normal'],b.inputs['Normal'])
    return m
def nodes(m): return m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
def lathe(name,prof,m,loc=(0,0,0),seg=128,scale=1,smooth=True):
    v=[];f=[];k=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in prof: v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg):
        j=(i+1)%seg
        for p in range(k-1): f.append((i*k+p,j*k+p,j*k+p+1,i*k+p+1))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.validate(); me.update()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=loc; o.scale=(scale,)*3
    import bmesh
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=smooth
    me.materials.append(m); return o
def curve(pts,n=14):  # catmull-rom through profile points
    P=[pts[0]]+list(pts)+[pts[-1]];o=[]
    for i in range(1,len(P)-2):
        for t in range(n):
            t/=n;a,b,c_,d=P[i-1],P[i],P[i+1],P[i+2]
            o.append(tuple(.5*((2*b[k])+(-a[k]+c_[k])*t+(2*a[k]-5*b[k]+4*c_[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c_[k]+d[k])*t**3) for k in(0,1)))
    return [(max(0,x),y) for x,y in o]+[pts[-1]]
def tube(pts,r,m,taper=None):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for p,q in zip(s.points,pts): p.co=(*q,1)
    cu.bevel_depth=r; cu.bevel_resolution=8; cu.resolution_u=24; cu.use_fill_caps=True
    o=bpy.data.objects.new('t',cu); sc.collection.objects.link(o); cu.materials.append(m); return o
def plane(m,loc,rot=(0,0,0),s=20,sub=0):
    bpy.ops.mesh.primitive_plane_add(size=s,location=loc,rotation=rot); o=bpy.context.object; o.data.materials.append(m); return o
def cam(loc,tgt,lens,f=None,focus=None):
    d=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',d); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); d.lens=lens; sc.camera=o
    if f: d.dof.use_dof=True; d.dof.aperture_fstop=f; d.dof.focus_distance=(Vector(focus or tgt)-Vector(loc)).length
def light(kind,loc,tgt,e,size=1,col='#ffffff',sy=None):
    d=bpy.data.lights.new('l',kind); d.energy=e; d.color=lin(col)[:3]
    if kind=='SUN': d.angle=size
    else:
        d.size=size
        if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('l',d); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def world(col,s):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=lin(col); b.inputs[1].default_value=s
# units: 1 = 10 cm
def coffee():
    m=mat('coffee','#5a2c12',.18); n,l,b=nodes(m); co=n.new('ShaderNodeTexCoord'); z0=n.new('ShaderNodeVectorMath'); z0.operation='MULTIPLY'; z0.inputs[1].default_value=(1,1,0); l.new(co.outputs['Object'],z0.inputs[0]); g=n.new('ShaderNodeVectorMath'); g.operation='LENGTH'; l.new(z0.outputs[0],g.inputs[0])
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=9; t.inputs['Detail'].default_value=8; t.inputs['Distortion'].default_value=1.4; l.new(co.outputs['Object'],t.inputs['Vector'])
    a=n.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.16; l.new(t.outputs['Fac'],a.inputs[0]); l.new(g.outputs['Value'],a.inputs[2])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.12; e[0].color=lin('#c98a48'); e[1].position=.5; e[1].color=lin('#6a3413'); q=e.new(.36); q.color=lin('#a05a24'); l.new(a.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); return m
def cup(x,y,glaze,rot=0,saucer=True,s=1):
    lift=.1*s if saucer else 0
    if saucer: lathe('saucer',curve([(0,.05),(.3,.05),(.36,.07),(.6,.12),(.78,.2),(.8,.22),(.78,.225),(.58,.155),(.36,.1),(.3,.085),(0,.085)]),glaze,(x,y,0),scale=s)
    lathe('cup',curve([(0,.03),(.2,.03),(.21,0),(.25,0),(.26,.05),(.36,.14),(.44,.3),(.47,.5),(.475,.6),(.462,.61),(.45,.6),(.44,.48),(.41,.3),(.33,.17),(.2,.1),(0,.09)]),glaze,(x,y,lift),scale=s)
    lathe('cof',[(0,.5),(.2,.5),(.4,.5),(.443,.5)],coffee(),(x,y,lift),scale=s)
    h=[(.42,.52),(.55,.56),(.7,.5),(.72,.36),(.62,.24),(.5,.2),(.38,.2)]
    tube([(x+s*r*math.cos(rot),y+s*r*math.sin(rot),lift+s*z) for r,z in h],.042*s,glaze)
def orange(x,y,r=.4):
    m=mat('peel','#ee7a10',.38,sss=.1,bump=(38,.35,.02)); bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=r,location=(x,y,r*.96)); o=bpy.context.object; o.scale=(1,1,.96); o.data.materials.append(m); bpy.ops.object.shade_smooth()
    st=mat('stem','#5f7a34',.7); lathe('st',[(0,.02),(.03,.015),(.035,-.01)],st,(x,y,2*r*.96),12)
def half(x,y,r=.4,tilt=(0,0,0)):
    peel=mat('peel2','#ee7a10',.4,bump=(38,.35,.02)); 
    prof=[(r*math.sin(a),-r*math.cos(a)) for a in [i*math.pi/2/24 for i in range(25)]]
    o=lathe('hp',prof,peel,(x,y,r)); 
    m=mat('flesh','#f59a1c',.22,sss=.25,coat=.5); n,l,b=nodes(m); co=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'],sp.inputs[0])
    at=n.new('ShaderNodeMath'); at.operation='ARCTAN2'; l.new(sp.outputs[1],at.inputs[0]); l.new(sp.outputs[0],at.inputs[1])
    mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=5; l.new(at.outputs[0],mu.inputs[0]); si=n.new('ShaderNodeMath'); si.operation='SINE'; l.new(mu.outputs[0],si.inputs[0]); ab=n.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; l.new(si.outputs[0],ab.inputs[0])
    le=n.new('ShaderNodeVectorMath'); le.operation='LENGTH'; l.new(co.outputs['Object'],le.inputs[0]); m1=n.new('ShaderNodeMath'); m1.operation='MULTIPLY'; l.new(ab.outputs[0],m1.inputs[0]); l.new(le.outputs['Value'],m1.inputs[1])
    r1=n.new('ShaderNodeValToRGB'); r1.color_ramp.elements[0].position=.008; r1.color_ramp.elements[0].color=(1,1,1,1); r1.color_ramp.elements[1].position=.03; r1.color_ramp.elements[1].color=(0,0,0,1); l.new(m1.outputs[0],r1.inputs[0])
    r2=n.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=r*.88; r2.color_ramp.elements[0].color=(0,0,0,1); r2.color_ramp.elements[1].position=r*.92; r2.color_ramp.elements[1].color=(1,1,1,1); l.new(le.outputs['Value'],r2.inputs[0])
    mx=n.new('ShaderNodeMath'); mx.operation='MAXIMUM'; l.new(r1.outputs[0],mx.inputs[0]); l.new(r2.outputs[0],mx.inputs[1])
    vo=n.new('ShaderNodeTexNoise'); vo.inputs['Scale'].default_value=22; l.new(co.outputs['Object'],vo.inputs['Vector']); r3=n.new('ShaderNodeValToRGB'); r3.color_ramp.elements[0].position=.3; r3.color_ramp.elements[0].color=lin('#ee7d0c'); r3.color_ramp.elements[1].position=.75; r3.color_ramp.elements[1].color=lin('#ffb53a'); l.new(vo.outputs['Fac'],r3.inputs[0])
    mi=n.new('ShaderNodeMixRGB'); mi.inputs[2].default_value=lin('#fbe3b0'); l.new(mx.outputs[0],mi.inputs[0]); l.new(r3.outputs[0],mi.inputs[1]); l.new(mi.outputs[0],b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.5; bp.inputs['Distance'].default_value=.02; l.new(vo.outputs['Fac'],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    d=lathe('fl',[(0,0),(r*.5,0),(r*.97,0),(r,-.005)],m,(x,y,r))
    if any(tilt):
        for q in(o,d): q.rotation_euler=tilt
def egg(x,y,z,s=.27,col='#e2b48c'):
    m=mat('egg',col,.45,sss=.15,bump=(60,.08,.01)); pr=[]
    for i in range(33):
        a=math.pi*i/32; zz=-math.cos(a); pr.append((s*math.sin(a)*(1-.13*zz),s*1.32*zz))
    lathe('egg',pr,m,(x,y,z+s*1.32))
def eggcup(x,y,g):
    lathe('ec',curve([(0,.0),(.24,0),(.25,.03),(.1,.08),(.08,.16),(.16,.24),(.27,.36),(.3,.5),(.285,.505),(.26,.38),(.15,.27),(0,.24)]),g,(x,y,0)); egg(x,y,.29)
def glass(x,y):  # milk jug
    g=mat('jug','#f3ede2',.2,coat=.4,bump=(9,.05,.01))
    o=lathe('jug',curve([(0,.03),(.26,.03),(.27,0),(.31,0),(.36,.12),(.44,.34),(.44,.55),(.35,.82),(.3,.98),(.34,1.16),(.33,1.17),(.27,.98),(.32,.8),(.4,.5),(.3,.12),(0,.1)]),g,(x,y,0))
    for v in o.data.vertices:
        r_=math.hypot(v.co.x,v.co.y)
        if v.co.z>.9 and r_>.05:
            w=max(0,-v.co.x/r_)**14*min(1,(v.co.z-.9)/.26)**1.5; v.co.x-=.2*w; v.co.z+=.03*w
    tube([(x+a,y,z) for a,z in [(.3,1.02),(.5,1.08),(.66,.95),(.66,.7),(.55,.48),(.42,.4)]],.045,g)
def plate(x,y,g,s=1): lathe('pl',curve([(0,.04),(.6,.04),(.7,.07),(1.05,.16),(1.08,.18),(1.05,.185),(.7,.1),(.6,.075),(0,.075)]),g,(x,y,0),scale=s)
def linen(col):
    m=mat('linen',col,.95); n,l,b=nodes(m); co=n.new('ShaderNodeTexCoord'); h=[]
    for ax in('X','Y'):
        w=n.new('ShaderNodeTexWave'); w.bands_direction=ax; w.inputs['Scale'].default_value=28; w.inputs['Distortion'].default_value=1.2; w.inputs['Detail'].default_value=3; l.new(co.outputs['Object'],w.inputs['Vector']); h.append(w)
    a=n.new('ShaderNodeMath'); l.new(h[0].outputs['Fac'],a.inputs[0]); l.new(h[1].outputs['Fac'],a.inputs[1]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.01; l.new(a.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def window(col='#cccccc',z=6,off=(0,0)):
    pass
def spoon(x,y,rot,m):
    c_,s_=math.cos(rot),math.sin(rot); P=lambda u,v,z:(x+u*c_-v*s_,y+u*s_+v*c_,z)
    tube([P(0,0,.05),P(.3,0,.09),(P(.8,0,.07)),P(1.2,0,.05)],.022,m)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=.17,location=P(-.16,0,.055)); o=bpy.context.object; o.scale=(1.35,.9,.22); o.rotation_euler=(0,0,rot); o.data.materials.append(m); bpy.ops.object.shade_smooth()
def bars(sun_dir,center,n=3):  # window frame that throws its shadow on the scene
    k=mat('frame','#222222',1); d=Vector(sun_dir).normalized(); q=d.to_track_quat('Z','Y'); base=Vector(center)+d*14
    def bar(u,v,w,h):
        bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=(w,h,.05); o.rotation_euler=q.to_euler(); o.location=base+q@Vector((u,v,0)); o.data.materials.append(k); o.visible_camera=False; o.visible_glossy=False
    return bar
_c=mat('celadon','#9fb8a4',.22,bump=(9,.05,.01),coat=.3); white=mat('wh','#efe9dd',.25,coat=.3)
def box(w,d,h,r,m,loc,rot=(0,0,0),par=None,seg=6):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('b','BEVEL'); b.width=r; b.segments=seg; o.data.materials.append(m); bpy.ops.object.shade_smooth(); o.location=loc; o.rotation_euler=rot; o.parent=par; return o
leather=mat('leather','#a3131b',.34,bump=(55,.12,.004),coat=.25); piping=mat('pip','#0c0b0c',.4); ch=mat('chrome','#e4e4e8',.09,1); blk=mat('black','#0b0b0d',.35)
def pipe(pts,r,m,par):
    o=tube(pts,r,m); o.parent=par; return o
def chair(x,y,turn):
    g=bpy.data.objects.new('g',None); sc.collection.objects.link(g); g.location=(x,y,0); g.rotation_euler[2]=math.radians(turn)
    def L(p,m,z=0): o=lathe('l',p,m,(0,0,z)); o.parent=g; return o
    L([(0,0),(.36,0),(.37,.012),(.36,.03),(.30,.05),(.12,.075),(.085,.1),(.085,.30),(.105,.305),(.105,.36),(.06,.365),(.06,.46),(0,.46)],ch)
    box(.50,.50,.05,.02,ch,(0,0,.46),par=g)
    box(.56,.54,.075,.03,blk,(0,-.01,.505),par=g)
    box(.53,.53,.13,.055,leather,(0,-.02,.585),par=g)                      # seat
    t=math.radians(-13)
    b=bpy.data.objects.new('b',None); sc.collection.objects.link(b); b.parent=g; b.location=(0,.23,.62); b.rotation_euler[0]=t
    box(.55,.05,.62,.024,blk,(0,.055,.33),par=b); box(.52,.11,.60,.05,leather,(0,0,.33),par=b)
    for k in (-1,0,1): pipe([(k*.13,-.0565,.09),(k*.13,-.0585,.33),(k*.13,-.0565,.57)],.004,piping,b)
    for k in (-1,1): pipe([(k*.06,.03,.6),(k*.06,.03,.74)],.009,ch,b)
    box(.30,.09,.15,.042,leather,(0,0,.755),par=b)                          # headrest
    for k in (-1,1):                                                        # arms
        pipe([(k*.31,.20,.50),(k*.325,.20,.62),(k*.325,.19,.80),(k*.325,.10,.825),(k*.325,-.18,.82),(k*.325,-.27,.80),(k*.325,-.275,.66),(k*.31,-.26,.50)],.017,ch,g)
        box(.075,.36,.05,.022,leather,(k*.325,-.05,.85),par=g)
    for k in (-1,1): pipe([(k*.20,-.26,.46),(k*.20,-.34,.42),(k*.20,-.42,.22),(k*.20,-.50,.16)],.015,ch,g)
    box(.48,.17,.022,.009,ch,(0,-.55,.165),(math.radians(14),0,0),g)
    for k in range(-3,4): box(.012,.13,.01,.004,blk,(k*.062,-.553,.18),(math.radians(14),0,0),g)
    pipe([(.09,.1,.33),(.2,.2,.33),(.33,.3,.36)],.011,ch,g)

# One unit is a metre. Everything that moves is set from the time, frame by frame.
E=lambda u:(lambda v:v*v*v*(v*(v*6-15)+10))(min(1,max(0,u)))
def keys(t,ks):
    """Smoothly through (time, values...) keys, without stopping at each one."""
    n=len(ks)
    if t<=ks[0][0]: return ks[0][1:]
    if t>=ks[-1][0]: return ks[-1][1:]
    i=max(k for k in range(n-1) if ks[k][0]<=t); a,b=ks[i],ks[i+1]; h=b[0]-a[0]; u=(t-a[0])/h
    def m(k,c):
        if k==0 or k==n-1: return 0
        return (ks[k+1][c]-ks[k-1][c])/(ks[k+1][0]-ks[k-1][0])
    return [ (2*u**3-3*u*u+1)*a[c]+(u**3-2*u*u+u)*h*m(i,c)+(-2*u**3+3*u*u)*b[c]+(u**3-u*u)*h*m(i+1,c) for c in range(1,len(a))]
def rslab(w,h,r,t,m,par,loc,bev):
    bm=bmesh.new(); vs=[]
    for cx,cy,a0 in ((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(13): a=math.radians(a0+i*7.5); vs.append(bm.verts.new((cx+r*math.cos(a),cy+r*math.sin(a),0)))
    f=bm.faces.new(vs); e=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,0,t),verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('s',me); sc.collection.objects.link(o); me.materials.append(m); o.parent=par; o.location=loc
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; b.limit_method='ANGLE'
    for p in me.polygons: p.use_smooth=True
    me.set_sharp_from_angle(angle=.6); return o
def device(w,asp,r,t,edge,body,loc,tilt,turn,glow):
    """A phone or tablet standing on its bottom edge, leaning back. Returns its screen, for the corners."""
    g=bpy.data.objects.new('dev',None); sc.collection.objects.link(g); g.location=loc; g.rotation_euler=(math.radians(tilt),0,math.radians(turn))
    h=(w-2*edge)/asp+2*edge
    rslab(w,h,r,t,body,g,(0,h/2,-t),t*.35); gl=mat('glass','#040405',.06); rslab(w-.0015,h-.0015,r-.0007,.0004,gl,g,(0,h/2,-.0002),.0001)
    em=bpy.data.materials.new('em'); em.use_nodes=True; nt=em.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); o_=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o_.inputs[0]); e.inputs[0].default_value=lin(glow)
    sw,sh=w-2*edge,h-2*edge; cs=[(a*sw/2,h/2+b*sh/2,.0006) for a,b in ((-1,1),(1,1),(1,-1),(-1,-1))]
    k=.94; me=bpy.data.meshes.new('e'); me.from_pydata([(x*k,h/2+(y-h/2)*k,z) for x,y,z in cs],[],[(3,2,1,0)]); me.materials.append(em); q=bpy.data.objects.new('e',me); sc.collection.objects.link(q); q.parent=g
    return dict(obj=g,corners=cs,em=e,radius=(r-edge)/sw)
def wood(name,a,b_,rough=.35,sx=(.5,9,9),coat=.2):
    m=mat(name,a,rough,coat=coat); n,l,b=nodes(m); co=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sx; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=4; t.inputs['Detail'].default_value=9; t.inputs['Distortion'].default_value=.6; r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=lin(a); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=lin(b_)
    l.new(co.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],t.inputs['Vector']); l.new(t.outputs['Fac'],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); return m
def lamp(*a):
    old=set(bpy.data.objects); light(*a); return next(o for o in bpy.data.objects if o not in old)
def glowmat(col,s):
    m=mat('g',col,.6); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=lin(col); b.inputs['Emission Strength'].default_value=s; return m
camd=bpy.data.cameras.new('c'); camo=bpy.data.objects.new('c',camd); sc.collection.objects.link(camo); sc.camera=camo; camd.dof.use_dof=True; camd.sensor_width=36
def shoot(loc,tgt,lens,f,focus):
    camo.location=loc; camo.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); camd.lens=lens; camd.dof.aperture_fstop=f; camd.dof.focus_distance=(Vector(focus)-Vector(loc)).length; camd.clip_start=.01
if which=='night':
    top=wood('table','#2e170b','#5d3218',.3)
    box(1.5,.8,.045,.012,top,(0,.12,-.0225))
    # sofa behind, and the wall
    sofa=mat('sofa','#3d4a52',.95,bump=(160,.35,.002)); box(2.6,.35,.75,.12,sofa,(.1,1.75,.02)); box(1.2,.7,.24,.09,sofa,(-.52,1.45,-.12)); box(1.2,.7,.24,.09,sofa,(.72,1.45,-.12)); box(.52,.16,.42,.07,mat('cush','#b5481f',.95,bump=(120,.3,.002)),(.78,1.5,.24),(math.radians(-18),math.radians(9),math.radians(-8)))
    plane(mat('wall','#50565c',.9),(0,2.7,0),(math.pi/2,0,0),12); plane(mat('fl','#241812',.6),(0,0,-.42),s=12)
    # the window, with the city out of focus behind it
    fr=mat('fr','#1b1c1f',.5); win=glowmat('#1a2b4d',.6)
    box(1.7,.02,1.35,.002,win,(-1.05,2.69,.95))
    for x in (-1.9,-1.05,-.2): box(.045,.06,1.4,.006,fr,(x,2.66,.95))
    for z in (.26,1.64): box(1.75,.06,.045,.006,fr,(-1.05,2.66,z))
    random.seed(5)
    for i in range(46):
        x=-1.88+random.random()*1.66; z=.3+random.random()**1.8*.75; col=random.choice(['#ffb35c','#ffd9a0','#ff8a4a','#cfe0ff','#ff5a45']); 
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.007+.006*random.random(),location=(x,2.665,z)); bpy.context.object.data.materials.append(glowmat(col,14))
    # a lamp
    base=mat('brass','#b98a45',.25,1); lathe('lb',curve([(0,0),(.09,0),(.09,.012),(.02,.03),(.012,.06),(.012,.5),(0,.5)]),base,(1.12,1.95,.2)); box(.5,.5,.03,.01,top,(1.12,1.95,.185))
    sh=mat('shade','#f3d9ae',.9,sss=.0); sh.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#ffb066'); sh.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=3.2
    lathe('ls',[(.17,.36),(.115,.62)],sh,(1.12,1.95,.2)); L1=lamp('AREA',(1.12,1.7,.75),(0,0,0),26,.3,'#ffa65c'); L2=lamp('AREA',(.75,.75,1.0),(0,0,.05),13,.5,'#ffc08a'); L3=lamp('AREA',(-1.4,1.6,1.2),(-.1,0,.05),30,1.1,'#7fa6ff'); L4=lamp('AREA',(-.5,-1.3,.9),(0,0,.08),3.2,.8,'#a5bdff')
    # books, a mug, a bowl of popcorn, a remote
    for k,(w,d,h,c,a) in enumerate(((.23,.165,.026,'#7e2a1c',4),(.21,.155,.02,'#d9c9a8',-5),(.2,.14,.03,'#25424a',7))):
        z=sum((.026,.02,.03)[:k]); box(w,d,h,.003,mat('bk',c,.7,bump=(300,.15,.0005)),(.02,.115,z+h/2),(0,0,math.radians(a))); box(w-.004,d+.001,h-.007,.001,mat('pg','#e9dfca',.9),(.024,.1135,z+h/2),(0,0,math.radians(a)))
    mug=mat('mug','#c9452a',.3,coat=.4); lathe('mg',curve([(0,.004),(.034,.004),(.036,0),(.04,.003),(.041,.05),(.041,.092),(.039,.094),(.037,.09),(.037,.02),(0,.012)],8),mug,(.2,.06,0)); lathe('tea',[(0,.076),(.037,.076)],mat('tea','#7a3208',.1),(.2,.06,0)); tube([(.238,.06,.076),(.257,.06,.08),(.269,.06,.062),(.265,.06,.035),(.239,.06,.024)],.0055,mug)
    bowl=mat('bw','#d8d0c0',.3,coat=.4); lathe('b',curve([(0,.006),(.05,.006),(.052,0),(.06,.004),(.1,.04),(.118,.085),(.114,.086),(.096,.045),(.05,.014),(0,.012)],8),bowl,(-.27,.2,0))
    pc=mat('pc','#f7e6bd',.8,sss=.1)
    for i in range(130):
        a=random.random()*6.28; r=.1*random.random()**.5; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.0085+.004*random.random(),location=(-.27+r*math.cos(a),.2+r*math.sin(a),.07+.035*(1-(r/.1)**2)+random.random()*.012)); o=bpy.context.object; o.scale=(1,.8+.4*random.random(),.8); o.rotation_euler=(random.random()*3,random.random()*3,0); o.data.materials.append(pc); bpy.ops.object.shade_smooth()
        me=o.data
        for v in me.vertices: v.co*=1+.3*math.sin(v.co.x*900+i)*math.cos(v.co.y*800+i*2)
    rm=mat('rm','#0d0d0f',.4); box(.045,.17,.018,.008,rm,(-.13,-.03,.009),(0,0,math.radians(28)))
    D=device(.0735,390/848,.0125,.0082,.0026,mat('ti','#8f8b86',.28,1),(.03,-.005,.001),66,-6,'#26292f')
    c=(.03,.022,.068)
    CAM=[(0,.02,-1.12,.27,-.13,.25,.215),(2.6,-.0,-.90,.24,-.08,.15,.155),(5.2,-.06,-.45,.17,-.030,.02,.073),(9.5,-.085,-.375,.155,-.027,.02,.0705),(13.5,-.05,-.355,.165,-.0255,.02,.0695),(16.4,-.02,-.362,.165,-.0255,.02,.0695)]
    def at(t):
        v=keys(t,CAM); shoot(v[:3],v[3:],50,2.2+2.6*E((t-2.5)/2.5),(.03,.02,.068)); on=E((t-1.0)/.35); D['em'].inputs[1].default_value=1.6*on
        return [D]
if which=='shop':
    for x,t_ in ((-1.55,22),(0,5),(1.55,-19)): chair(x,3.0,t_)
    fl=mat('floor','#ffffff',.25,coat=.2); n,l,b=nodes(fl); co=n.new('ShaderNodeTexCoord'); c_=n.new('ShaderNodeTexChecker'); c_.inputs['Scale'].default_value=2.4; c_.inputs['Color1'].default_value=lin('#c9c2b4'); c_.inputs['Color2'].default_value=lin('#141315'); mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(45)); l.new(co.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],c_.inputs['Vector']); l.new(c_.outputs[0],b.inputs['Base Color']); plane(fl,(0,0,0),s=24)
    plane(mat('wall','#8d2a22',.7,bump=(7,.15,.01)),(0,4.6,0),(math.pi/2,0,0),24); box(24,.05,1.0,.01,mat('wains','#ded4c0',.5),(0,4.58,.5)); box(24,.08,.05,.01,mat('rail','#e9e0cd',.4),(0,4.56,1.02))
    mir=mat('mirror','#dfe3e6',.02,1); ring=glowmat('#ffe9cc',2.2)
    for x in (-1.55,0,1.55):
        o=lathe('ring',[(.452,0),(.452,.03),(.478,.03),(.478,0)],ring,(x,4.5,1.72),smooth=False); o.rotation_euler=(math.pi/2,0,0); o=lathe('m',[(0,0),(.45,0)],mir,(x,4.49,1.72),smooth=False); o.rotation_euler=(math.pi/2,0,0)
        box(1.05,.26,.05,.012,mat('shelf','#2a1c14',.35,coat=.4),(x,4.42,1.06))
        for dx,h,r,m in ((-.34,.17,.03,'#a3131b'),(-.25,.13,.035,'#d8cfbd'),(.3,.2,.028,'#141416'),(.38,.12,.033,'#a3131b')): lathe('bt',curve([(0,0),(r,0),(r,.02),(r,h*.62),(r*.45,h*.78),(r*.42,h*.95),(0,h*.96)],6),mat('bm',m,.2,coat=.6),(x+dx,4.40,1.085),48)
    # the pole, on the end of the counter
    st=mat('stripe','#ffffff',.35,coat=1); n,l,b=nodes(st); co=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'],sp.inputs[0]); a_=n.new('ShaderNodeMath'); a_.operation='ARCTAN2'; l.new(sp.outputs[1],a_.inputs[0]); l.new(sp.outputs[0],a_.inputs[1])
    d=n.new('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=2*math.pi; l.new(a_.outputs[0],d.inputs[0]); mz=n.new('ShaderNodeMath'); mz.operation='MULTIPLY_ADD'; mz.inputs[1].default_value=.62; l.new(sp.outputs[2],mz.inputs[0]); l.new(d.outputs[0],mz.inputs[2]); ph=n.new('ShaderNodeMath'); ph.operation='ADD'; l.new(mz.outputs[0],ph.inputs[0]); f_=n.new('ShaderNodeMath'); f_.operation='FRACT'; l.new(ph.outputs[0],f_.inputs[0])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; e=r.color_ramp.elements; e[0].color=lin('#b3121a'); e[1].position=.36; e[1].color=lin('#efe9dc'); q=e.new(.5); q.color=lin('#101014'); q=e.new(.86); q.color=lin('#efe9dc'); l.new(f_.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); l.new(r.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.35
    crm=mat('crm','#e6e6ea',.08,1); PX,PY,PZ,PS=-.62,.18,1.0,.075
    lathe('st',[(.7,1.0),(.7,4.6)],st,(PX,PY,PZ),scale=PS)
    lathe('cb',[(0,0),(.55,0),(.62,.05),(.62,.14),(.5,.2),(.46,.3),(.6,.42),(.86,.55),(.94,.72),(.94,.84),(.88,.9),(.88,.98),(.8,1.02),(.76,1.08),(0,1.08)],crm,(PX,PY,PZ),scale=PS); lathe('ct',[(0,4.55),(.76,4.55),(.8,4.6),(.88,4.64),(.88,4.72),(.94,4.78),(.94,4.9),(.84,5.04),(.55,5.14),(.4,5.2),(.36,5.28),(.42,5.34),(.42,5.36)],crm,(PX,PY,PZ),scale=PS)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=.52*PS,location=(PX,PY,PZ+5.82*PS)); bpy.context.object.data.materials.append(crm); bpy.ops.object.shade_smooth()
    # the counter, with the tools on it
    ct=wood('counter','#3b2116','#6b4128',.36,(.6,9,9),.25); box(3.2,.62,.05,.012,ct,(.1,.2,.975)); box(3.1,.5,.95,.01,mat('cf','#17161a',.5),(.1,.24,.475))
    gj=mat('jar','#bfe6ff',.02,trans=1,ior=1.45); liq=mat('liq','#1c7fd6',.02,trans=.85,ior=1.33); liq.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#1569c8'); liq.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.25
    J=(-.33,.24,1.0); lathe('jl',[(0,.012),(.04,.012),(.04,.13),(0,.13)],liq,J,64); lathe('jt',[(.046,.185),(.05,.186),(.05,.2),(.03,.206),(.0,.206)],crm,J,64); lathe('jb',[(0,0),(.05,0),(.052,.008),(.05,.012),(0,.012)],crm,J,64); 
    for x,c__,a in ((-.014,'#111113',5),(.012,'#d8b989',-6)): box(.026,.004,.2,.001,mat('cb',c__,.35),(J[0]+x,J[1],J[2]+.125),(0,math.radians(a),0))
    tw=mat('towel','#efe6d4',.98,bump=(220,.6,.003)); 
    for k in range(3): box(.26-.006*k,.17-.004*k,.028,.012,tw,(.52,.27,1.016+k*.029),(0,0,math.radians(-6+k*2)))
    rd=mat('rs','#b3121a',.95); box(.012,.172,.0295,.012,rd,(.43,.279,1.0745),(0,0,math.radians(-2)))
    hd=mat('hn','#8d1218',.2,coat=.6); br=mat('bris','#d9cdb4',.95); o=lathe('bh',curve([(0,0),(.018,.001),(.022,.02),(.014,.045),(.019,.062),(.019,.07),(0,.07)],8),hd,(.5,.24,1.089)); lathe('bb',curve([(0,.068),(.017,.068),(.026,.1),(.022,.122),(0,.13)],8),br,(.5,.24,1.089))
    stl=mat('stl','#d9d9dc',.18,1)
    cg=bpy.data.objects.new('cg',None); sc.collection.objects.link(cg); cg.location=(-.17,.02,1.022); cg.rotation_euler=(0,0,math.radians(62)); 
    box(.045,.15,.038,.014,mat('cl','#16161a',.35,coat=.4),(0,0,0),par=cg); box(.047,.05,.006,.002,mat('cg','#c99a4a',.25,1),(0,-.03,.02),par=cg); box(.046,.02,.012,.002,stl,(0,.083,.006),par=cg)
    D=device(.262,1130/820,.0125,.0068,.0095,mat('sg','#7d7c7e',.3,1),(.14,.10,1.004),72,-4,'#efe9dc'); box(.12,.09,.008,.004,stl,(.14,.17,1.004)); 
    sd=bpy.data.lights.new('sun','SPOT'); sd.color=lin('#ffc68a')[:3]; sd.shadow_soft_size=.03; sd.spot_size=math.radians(40); sd.spot_blend=.05; sun=bpy.data.objects.new('sun',sd); sc.collection.objects.link(sun); sun.location=(-5.5,-1.5,4.4); sq=(Vector((-.2,4.4,1.1))-sun.location).to_track_quat('-Z','Y'); sun.rotation_euler=sq.to_euler()
    go=bpy.data.objects.new('g',None); sc.collection.objects.link(go); go.location=sun.location; go.rotation_euler=sun.rotation_euler; blk=mat('blk','#000000',1)
    for x,y,w,h in ((-.62,0,.7,2),(.62,0,.7,2),(0,.5,2,.55),(0,-.5,2,.55),(0,0,.022,1),(0,.04,1,.018)): box(w,h,.004,.0005,blk,(x,y,-1.2),par=go)
    A1=lamp('AREA',(-3.0,-2.2,3.0),(0,.4,1),60,1.6,'#dfe8ff'); A2=lamp('AREA',(3.0,1.4,3.2),(.3,3,1),55,1.4,'#fff0dc'); A3=lamp('AREA',(.4,-1.3,2.1),(.1,.1,1.05),7,.7,'#fff3e2')
    world('#aab6cc',.35); 
    CAM=[(0,-.72,-.66,1.31,-.74,.2,1.20),(1.6,-.50,-.62,1.28,-.44,.2,1.165),(3.6,-.03,-.47,1.20,.03,.10,1.115),(7.0,.05,-.40,1.18,.045,.10,1.108),(8.6,.0,-.58,1.24,.03,.2,1.13),(12.6,-.10,-1.25,1.42,-.05,.6,1.13)]
    def at(t):
        v=keys(t,CAM); fz=E((t-1.2)/1.6); fo=[a+(b_-a)*fz for a,b_ in zip((PX,PY-.05,1.2),(.14,.10,1.1))]
        shoot(v[:3],v[3:],38,2.4+2.0*fz+1.5*E((t-7.5)/3),fo); ph.inputs[1].default_value=-t/3.2
        up=E((t+1.0)/8.5); sun.data.energy=6500*up; A1.data.energy=60-25*up; D['em'].inputs[1].default_value=1.0
        return [D]
from bpy_extras.object_utils import world_to_camera_view
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure={'night':.8,'shop':.15}[which]
if which=='night': world('#1a2540',.12)
c=sc.cycles; c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=4; c.adaptive_threshold=.03; c.sample_clamp_indirect=4; c.seed=3; c.denoiser='OPENIMAGEDENOISE'; sc.render.use_persistent_data=True; c.caustics_reflective=False
sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=95
import time
for f in FRAMES:
    if os.path.exists(f'{out}{f:04d}.jpg') and os.path.exists(f'{out}{f:04d}.json') and not os.environ.get('AGAIN'): continue
    t0=time.time(); ds=at(f/FPS); bpy.context.view_layer.update()
    json.dump([dict(radius=d['radius'],corners=[[p.x,1-p.y] for p in (world_to_camera_view(sc,camo,d['obj'].matrix_world@Vector(q)) for q in d['corners'])]) for d in ds],open(f'{out}{f:04d}.json','w'))
    if os.environ.get("PLAN"): continue
    sc.render.filepath=f'{out}{f:04d}.jpg'; bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t0,1),flush=True)
