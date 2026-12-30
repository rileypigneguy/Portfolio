import bpy, sys, math, random
from mathutils import Vector
which, W, H, S, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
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
celadon=mat('celadon','#9fb8a4',.22,bump=(9,.05,.01),coat=.3); white=mat('wh','#efe9dd',.25,coat=.3)
if which=='hero':
    wall=mat('wall','#dba98c',.9,bump=(3,.35,.05)); table=linen('#efe6d6')
    plane(table,(0,0,0),s=30); plane(wall,(0,2.7,0),(math.pi/2,0,0),30)
    cup(-.15,.0,celadon,rot=-.35); glass(1.25,.75); eggcup(-1.45,.35,white); orange(2.25,.35,.42); half(1.55,-.45,.4,(math.radians(28),math.radians(-8),0)); spoon(-.95,-.85,.25,mat('steel','#d9d6d0',.16,1))
    sd=(-5,-3.2,4.2); light('SUN',sd,(0,0,0),7.5,math.radians(.9),'#ffd9ac'); world('#cfdcec',.55)
    b=bars(sd,(.6,1.2,.8)); b(-1.7,0,.28,12); b(1.6,0,.28,12); b(0,1.4,12,.24); b(-5.2,0,3,14); b(0,-4.6,14,3.4)
    cam((.5,-8.4,2.6),(.5,.3,.95),58,3.2,(-.1,-.2,.5))
if which=='top':
    plane(linen('#c9d3c6'),(0,0,0),s=20); cup(0,0,white,rot=-.7,s=1.15); spoon(-1.5,-.55,1.9,mat('steel','#d9d6d0',.16,1)); half(1.45,1.0,.4); 
    sd=(-5,3,4); light('SUN',sd,(0,0,0),7,math.radians(1),'#ffdcb4'); world('#cfdcec',.6)
    b=bars(sd,(0,0,0)); b(-1.6,0,.3,12); b(1.9,0,.3,12)
    cam((.1,-.9,8),(.1,.1,0),62)
if which=='eggs':
    plane(linen('#e8c9a6'),(0,0,0),s=30); plane(mat('wall','#6f8a7a',.9,bump=(3,.3,.05)),(0,3,0),(math.pi/2,0,0),30)
    plate(0,0,white,1.15); eggcup(-.25,.1,celadon); egg(.55,-.1,.03,.26,'#f0dcc4'); bpy.context.view_layer.update()
    e=[o for o in bpy.data.objects if o.name.startswith('egg')][-1]; e.rotation_euler=(math.radians(82),0,.6); e.location=(.5,-.35,.36)
    glass(1.3,1.35)
    sd=(4.6,-3,3.4); light('SUN',sd,(0,0,0),7,math.radians(1),'#ffd9ac'); world('#cfdcec',.5)
    cam((-.1,-7.2,2.6),(.1,.2,.62),70,3,(-.2,-.1,.6))
if which=='pole':
    k=mat('floor','#070707',.28); plane(k,(0,0,0),s=60)
    ch=mat('chrome','#e6e6ea',.07,1)
    st=mat('stripe','#ffffff',.35,coat=1); n,l,b=nodes(st); co=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'],sp.inputs[0]); at=n.new('ShaderNodeMath'); at.operation='ARCTAN2'; l.new(sp.outputs[1],at.inputs[0]); l.new(sp.outputs[0],at.inputs[1])
    d=n.new('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=2*math.pi; l.new(at.outputs[0],d.inputs[0]); mz=n.new('ShaderNodeMath'); mz.operation='MULTIPLY_ADD'; mz.inputs[1].default_value=.62; l.new(sp.outputs[2],mz.inputs[0]); l.new(d.outputs[0],mz.inputs[2]); fr=n.new('ShaderNodeMath'); fr.operation='FRACT'; l.new(mz.outputs[0],fr.inputs[0])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; e=r.color_ramp.elements; e[0].color=lin('#a5121a'); e[1].position=.36; e[1].color=lin('#efe9dc'); q=e.new(.5); q.color=lin('#0d0d10'); q=e.new(.86); q.color=lin('#efe9dc'); l.new(fr.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); l.new(r.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.12
    import os
    if os.environ.get('PAINT'):
        for link in list(b.inputs['Base Color'].links)+list(b.inputs['Emission Color'].links): l.remove(link)
        v=lin({'white':'#efe9dc','black':'#0d0d10','red':'#a5121a'}[os.environ['PAINT']]); b.inputs['Base Color'].default_value=v; b.inputs['Emission Color'].default_value=v
    lathe('st',[(.7,1.0),(.7,4.6)],st)
    capb=[(0,0),(.55,0),(.62,.05),(.62,.14),(.5,.2),(.46,.3),(.6,.42),(.86,.55),(.94,.72),(.94,.84),(.88,.9),(.88,.98),(.8,1.02),(.76,1.08),(0,1.08)]
    lathe('cb',capb,ch); lathe('ct',[(0,4.55),(.76,4.55),(.8,4.6),(.88,4.64),(.88,4.72),(.94,4.78),(.94,4.9),(.84,5.04),(.55,5.14),(.4,5.2),(.36,5.28),(.42,5.34),(.42,5.36)],ch)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.52,location=(0,0,5.82)); bpy.context.object.data.materials.append(ch); bpy.ops.object.shade_smooth()
    light('AREA',(-4.5,-1,4),(0,0,3),420,.7,'#ffffff',6); light('AREA',(4.2,1.8,4),(0,0,3),520,.8,'#ff3b33',6); light('AREA',(-1.6,-7,3.5),(0,0,3),260,1.1,'#ffffff',7)
    light('AREA',(0,-3,12),(0,0,5),240,4); world('#15151a',.6); cam((0,-13.5,2.5),(0,0,3.15),62)
if which=='chairs':
    # units here: 1 = 1 metre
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
    for x,t in ((-1.55,22),(0,5),(1.55,-19)): chair(x,0,t)
    fl=mat('floor','#ffffff',.2,coat=.3); n,l,b=nodes(fl); co=n.new('ShaderNodeTexCoord'); c_=n.new('ShaderNodeTexChecker'); c_.inputs['Scale'].default_value=2.4; c_.inputs['Color1'].default_value=lin('#c9c2b4'); c_.inputs['Color2'].default_value=lin('#0b0b0c')
    mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(45)); l.new(co.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],c_.inputs['Vector']); l.new(c_.outputs[0],b.inputs['Base Color'])
    plane(fl,(0,0,0),s=16)
    plane(mat('wall','#17161a',.55,bump=(7,.15,.01)),(0,1.55,0),(math.pi/2,0,0),16)
    mir=mat('mirror','#dfe3e6',.02,1)
    glow=mat('glow','#fff1dc',.5); glow.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#ffe3bd'); glow.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=4.5
    for x in (-1.55,0,1.55):
        o=lathe('ring',[(.452,0),(.452,.03),(.478,.03),(.478,0)],glow,(x,1.50,1.62),smooth=False); o.rotation_euler=(math.pi/2,0,0)
        o=lathe('m',[(0,.0),(.45,.0)],mir,(x,1.49,1.62),smooth=False); o.rotation_euler=(math.pi/2,0,0)
        box(1.05,.26,.05,.012,mat('shelf','#2a1c14',.35,coat=.4),(x,1.40,.92))
        for k,(dx,h,r,m) in enumerate(((-.34,.17,.03,'#a3131b'),(-.25,.13,.035,'#d8cfbd'),(.3,.2,.028,'#141416'),(.38,.12,.033,'#a3131b'))):
            lathe('bt',curve([(0,0),(r,0),(r,.02),(r,h*.62),(r*.45,h*.78),(r*.42,h*.95),(0,h*.96)],6),mat('bm',m,.2,coat=.6),(x+dx,1.38,.945),48)
    light('AREA',(-3.2,-2.6,3.0),(0,0,.7),95,1.1,'#fff1df'); light('AREA',(3.6,-1.2,2.4),(0,.2,.7),70,.8,'#ff4a3a'); light('AREA',(0,-.4,3.6),(0,0,.4),60,2.6,'#fff3e2',.5)
    world('#121217',.5)
    cam((0,-5.6,1.28),(0,0,.86),44,5.6,(0,-.1,.7))
sc.render.image_settings.file_format='PNG'; sc.render.filepath=out; 
if len(sys.argv)>6:
    a,b_,c_,d_=map(float,sys.argv[6:10]); R=sc.render; R.use_border=True; R.use_crop_to_border=True; R.border_min_x=a/W; R.border_max_x=c_/W; R.border_min_y=1-d_/H; R.border_max_y=1-b_/H
bpy.ops.render.render(write_still=True)
