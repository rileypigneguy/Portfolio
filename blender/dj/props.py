"""DJ Gorse's things, shared by the scene, the film set and the step pictures (they exec this file).
Needs rr, lathe, mat, bump, bpy, math and C from the script that loads it. One unit is about 7 to 9 cm."""
def dj_group(x, y, z=0, a=0, k=1):
    g = bpy.data.objects.new('g', None); C.objects.link(g); g.location = (x, y, z); g.rotation_euler[2] = math.radians(a); g.scale = (k, k, k); return g
def dj_tube(pts, r, m, parent, flat=1):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = 16; sp = cu.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u = True; sp.order_u = 4
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 8; cu.materials.append(m); o = bpy.data.objects.new('t', cu); C.objects.link(o); o.parent = parent; return o
def headphones(x, y, z=0, a=0, k=1, flat=True, lean=0):
    """Closed DJ headphones. Flat on a table with the cups turned up, or standing on their cups."""
    g = dj_group(x, y, z, a, k); g.rotation_euler[0] = math.radians(lean)
    shell = mat('hp', (.022, .021, .020), .38); soft = mat('hps', (.035, .032, .030), .75); bump(soft, 60, .3, .004); st = mat('hpm', (.66, .64, .61), .28, 1); bone = mat('hpb', (.80, .75, .67), .5)
    P = (lambda u, v, w: (u, v, w)) if flat else (lambda u, v, w: (u, -w, v))
    arc = lambda R, n, a0, a1: [(R*math.cos(math.radians(a0+(a1-a0)*i/n)), .55+R*1.05*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
    h = .24
    for R, r, m, a0, a1 in ((.93, .085, shell, 12, 168), (.84, .075, soft, 28, 152)):
        for w in (-.10, 0, .10): dj_tube([P(u, v, h+w) for u, v in arc(R, 14, a0, a1)], r, m, g)
    for s in (-1, 1):
        dj_tube([P(s*.93, .72, h), P(s*.95, .5, h), P(s*.95, .2, h)], .045, st, g)
        cup = dj_group(0, 0); cup.parent = g; cup.location = P(s*.95, -.12, h if not flat else .0)
        if not flat: cup.rotation_euler = (0, math.radians(90*s), 0); cup.location = (s*.80, -h, .12)
        lathe([(0, .0), (.40, .0), (.46, .05), (.47, .20), (.44, .24)], shell, (0, 0, .16 if not flat else .20), 96, cup)
        lathe([(0, .24), (.40, .24), (.44, .24)], shell, (0, 0, .16 if not flat else .20), 96, cup)
        lathe([(.30, .245), (.32, .262), (.335, .245)], bone, (0, 0, .16 if not flat else .20), 96, cup)
        lathe([(.20, .06), (.30, .0), (.40, .02), (.455, .09), (.455, .15), (.42, .20)], soft, (0, 0, .0 if flat else -.03), 96, cup)
    return g
def record(x, y, z=0, a=0, k=1, r=1.25, label=(.80, .75, .66)):
    """A seven-inch record: real grooves, so it shines like one."""
    g = dj_group(x, y, z, a, k); v = mat('vinyl', (.012, .012, .012), .26)
    pts = [(.0, 0), (r-.01, 0), (r, .012), (r-.01, .026)]; q = r-.05
    for i in range(int((r-.60)/.012)):
        q -= .012; pts += [(q+.006, .026), (q, .0215 if i % 23 else .0265)]
    lathe(pts+[(.56, .026)], v, (0, 0, 0), 256, g)
    lathe([(.09, .029), (.55, .029), (.56, .026)], mat('lab', label, .7), (0, 0, 0), 128, g); lathe([(.12, .0295), (.125, .0305), (.13, .0295)], v, (0, 0, 0), 96, g)
    ink = mat('labi', (.03, .03, .03), .7)
    for w, yy in ((.52, .28), (.34, .20), (.40, -.27)): rr(w, .035, .01, .001, ink, g, (0, yy, .0295), 0)
    lathe([(0, .0285), (.088, .0285)], mat('hole', (.35, .32, .29), .8), (0, 0, 0), 64, g)
    return g
def sleeve(x, y, z=0, a=0, k=1, w=2.62, art='folding-chair'):
    """The record's cardboard sleeve, printed with the cover from the site."""
    g = dj_group(x, y, z, a, k); side = mat('card', (.62, .57, .49), .85); rr(w, w, .012, .03, side, g, (0, 0, 0), .004)
    m = mat('art', (1, 1, 1), .62); n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'/tmp/sc/dj-{art}.png'); m.node_tree.links.new(n.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    e = w/2-.006; me = bpy.data.meshes.new('art'); me.from_pydata([(-e, -e, .0315), (e, -e, .0315), (e, e, .0315), (-e, e, .0315)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    me.materials.append(m); o = bpy.data.objects.new('art', me); C.objects.link(o); o.parent = g; return g
