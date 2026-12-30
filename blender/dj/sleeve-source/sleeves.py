"""Sleeve pictures for DJ Lou Pike's six records: a white thing from the first party, on white, under two coloured lamps.
   python sleeves.py <name> <size> <samples> <out.png>"""
import bpy, bmesh, sys, math
from mathutils import Vector
name, W, SPP, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
hexc = lambda h: tuple((lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2], 16)/255) for i in (1, 3, 5))
PAIR = {'box-fan': ('#ff6a10', '#2b4bff'), 'extension-cord': ('#b8ff1a', '#ff2e88'), 'folding-chair': ('#ff2e88', '#12c8d6'),
        'step-ladder': ('#2b4bff', '#ffc400'), 'paddling-pool': ('#10d0c8', '#ff7a1a'), 'milk-crate': ('#8a35ff', '#b8ff1a')}[name]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
def mat(col, rough):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
white = mat((.86,.86,.86), .42); floor = mat((.84,.84,.84), .8)
def link(o, m=white, smooth=True):
    if o.name not in C.objects: C.objects.link(o)
    o.data.materials.append(m)
    if smooth and hasattr(o.data, 'polygons'): o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    return o
def tube(pts, r=.05, closed=False, smooth=False):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        s.bezier_points.add(len(pts)-1)
        for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    else:
        s.points.add(len(pts)-1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = closed; o = bpy.data.objects.new('t', cu); C.objects.link(o); cu.materials.append(white); return o
def ring(R, r, z, cx=0, cy=0): return tube([(cx+R*math.cos(a*math.pi/48), cy+R*math.sin(a*math.pi/48), z) for a in range(96)], r, True)
def box(sx, sy, sz, loc, rot=(0,0,0), bev=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; o.data.materials.append(white); return o
cam_loc, look, lens = (0, -7.2, 8.2), (0, 0, .5), 60
if name == 'box-fan':
    parts = [tube([(sx*1.25, y, z) for sx, z in ((-1,.15),(1,.15),(1,2.65),(-1,2.65))], .11, True) for y in (-.32, .32)]
    for x, z in ((-1.25,.15),(1.25,.15),(-1.25,2.65),(1.25,2.65)): tube([(x,-.32,z),(x,.32,z)], .11)
    for x in (-.8, .8): box(.5, 1.1, .1, (x, 0, .03))
    for x in (-1.27, 1.27): box(.07, .7, 2.5, (x, 0, 1.4))
    for z in (.15, 2.67): box(2.5, .7, .07, (0, 0, z))
    for y in (-.34, .34):
        for k in range(1, 9): o = ring(k*.143, .012, 0); o.rotation_euler = (math.pi/2, 0, 0); o.location = (0, y, 1.4)
        for k in range(12): a = k*math.pi/6; tube([(0,y,1.4),(1.16*math.cos(a), y, 1.4+1.16*math.sin(a))], .014)
    for k in range(5):
        a = k*2*math.pi/5; me = bpy.data.meshes.new('b'); bm = bmesh.new(); g = []
        for i in range(9):
            r = .2 + i*.105
            g.append([bm.verts.new((r*math.cos(a + (j/6-.5)*(.95-.03*i)+.05*i), (j/6-.5)*.34, r*math.sin(a + (j/6-.5)*(.95-.03*i)+.05*i))) for j in range(7)])
        for i in range(8):
            for j in range(6): bm.faces.new((g[i][j], g[i+1][j], g[i+1][j+1], g[i][j+1]))
        bm.to_mesh(me); o = bpy.data.objects.new('b', me); o.location = (0,0,1.4); link(o); s = o.modifiers.new('s','SOLIDIFY'); s.thickness = .03
    bpy.ops.mesh.primitive_cylinder_add(radius=.24, depth=.5, location=(0,0,1.4), rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(white)
    cam_loc, look, lens = (0, -8.6, 6.6), (0, .15, 1.15), 74
elif name == 'extension-cord':
    pts = []; import random; random.seed(4)
    for k in range(7*16):
        a = k*2*math.pi/16; t = k//16; R = 1.25 + .16*math.sin(k*.37) + .05*(t%3); pts.append((R*math.cos(a)+.06*math.sin(t*2.1), R*math.sin(a)*.95+.05*math.cos(t*1.7), .08+.075*t+.03*math.sin(a*3+t)))
    pts += [(1.5,-.7,.5),(1.9,-1.5,.1),(1.2,-2.2,.08),(.2,-2.1,.08),(-.4,-1.95,.08)]
    tube(pts, .062, smooth=True)
    for k in range(3): a = 2.3; o = tube([(1.0*math.cos(a)+.32*math.cos(b)*math.cos(a), 1.0*math.sin(a)+.32*math.cos(b)*math.sin(a), .36+.36*math.sin(b)+.0) for b in [i*math.pi/12 for i in range(24)]], .05, True); o.location = (.25*math.cos(a)+k*.09, .25*math.sin(a)+k*.09, 0)
    box(.62, .36, .3, (-.75,-1.95,.16), bev=.08)
    for dy in (-.1, 0, .1): box(.24, .03, .1, (-1.16,-1.95+dy,.16), bev=.008)
    cam_loc, look, lens = (0, -4.4, 9.6), (.15, -.45, .1), 74
elif name == 'folding-chair':
    for x in (-.85, .85):
        tube([(x,-1.15,.05),(x,.55,1.75),(x,.95,3.05)], .06); tube([(x*.88,1.1,.05),(x*.88,-.75,1.62)], .06)
    tube([(-.85,-1.15,.05),(.85,-1.15,.05)], .06); tube([(-.75,1.1,.05),(.75,1.1,.05)], .06); tube([(-.85,.95,3.05),(.85,.95,3.05)], .06)
    for i in range(7): box(1.56, .19, .05, (0,-.78+i*.225,1.60+i*.012), (.05,0,0), .02)
    for i in range(4): box(1.62, .05, .19, (0,.66+i*.075,2.12+i*.235), (-.3,0,0), .02)
    cam_loc, look, lens = (2.2, -8.8, 7.4), (0, .1, 1.25), 72
elif name == 'step-ladder':
    for sx in (-1, 1):
        tube([(sx*.95,-1.05,.05),(sx*.55,-.05,3.6)], .075); tube([(sx*.95,1.25,.05),(sx*.55,.12,3.6)], .06)
    for i in range(5): t = (i+.7)/5.6; box(2*(.95-.4*t), .36, .07, (0,-1.05+t+.02,.05+3.55*t), bev=.02)
    for t in (.2,.5): tube([(-(.95-.4*t),1.25-1.13*t,.05+3.55*t),((.95-.4*t),1.25-1.13*t,.05+3.55*t)], .045)
    box(1.35, .62, .1, (0,.03,3.63), bev=.04)
    cam_loc, look, lens = (-2.4, -9.2, 7.2), (0, .3, 1.5), 68
elif name == 'paddling-pool':
    for i in range(3): ring(1.75, .24, .24+i*.42)
    bpy.ops.mesh.primitive_cylinder_add(radius=1.7, depth=.06, location=(0,0,.06), vertices=96); bpy.context.object.data.materials.append(white)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.46, location=(.55,-.35,.55), segments=64, ring_count=32); link(bpy.context.object)
    o = ring(.42, .15, .3, -.65, .4); o.rotation_euler = (.12,-.1,0)
    cam_loc, look, lens = (0, -5.8, 9.2), (0, 0, .4), 74
elif name == 'milk-crate':
    w, h = 1.15, 2.0
    for z in (.08, h): tube([(-w,-w,z),(w,-w,z),(w,w,z),(-w,w,z)], .09, True)
    for sx in (-1,1):
        for sy in (-1,1): box(.24,.24,h, (sx*w*.98,sy*w*.98,h/2+.04), bev=.05)
    n = 6
    for f in range(4):
        def P(u, z): return [(u,-w,z),(w,u,z),(-u,w,z),(-w,-u,z)][f]
        for i in range(-n, n+1):
            u0 = i*2*w/n
            for d in (1,-1):
                a = [(u0 + d*t*(h-.1), .09 + t*(h-.1)) for t in [k/40 for k in range(41)]]; a = [q for q in a if -w <= q[0] <= w]
                if len(a) > 1: tube([P(*a[0]), P(*a[-1])], .035)
    for i in range(1, 6): q = -w + i*2*w/6; tube([(q,-w,.08),(q,w,.08)], .04); tube([(-w,q,.08),(w,q,.08)], .04)
    cam_loc, look, lens = (1.8, -7.0, 7.6), (0, 0, .85), 72
bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(floor)
def lamp(col, az, el, power, size=2.2):
    """A far lamp: even light, a shadow with a slightly soft edge."""
    L = bpy.data.lights.new('l', 'SUN'); L.color = col; L.energy = power; L.angle = math.radians(size); o = bpy.data.objects.new('l', L); C.objects.link(o)
    o.rotation_euler = (-Vector((math.cos(az)*math.cos(el), math.sin(az)*math.cos(el), math.sin(el)))).to_track_quat('-Z','Y').to_euler()
lamp(hexc(PAIR[0]), math.radians(202), math.radians(34), 5.2); lamp(hexc(PAIR[1]), math.radians(-30), math.radians(37), 4.6)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.5,.5,.55,1); S.world.node_tree.nodes['Background'].inputs[1].default_value = .10
cam = bpy.data.cameras.new('c'); cam.lens = lens; o = bpy.data.objects.new('c', cam); C.objects.link(o); o.location = cam_loc; o.rotation_euler = (Vector(look)-o.location).to_track_quat('-Z','Y').to_euler(); S.camera = o
S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.render.resolution_x = S.render.resolution_y = W; S.view_settings.view_transform = 'Standard'; S.render.filepath = out; S.cycles.max_bounces = 5
bpy.ops.render.render(write_still=True)
