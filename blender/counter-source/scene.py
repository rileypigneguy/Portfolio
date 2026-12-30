"""Build the counters and output the corner positions used by demos/pair.css."""

import math
import os
import sys
import random
from pathlib import Path
import bpy as b
from math import sin, cos, pi, atan
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

kind, width, spp, folder = sys.argv[sys.argv.index("--") + 1 :]
if kind not in ("cafe", "barber"):
    raise ValueError("Choose cafe or barber")
output = Path(folder).resolve()
output.mkdir(exist_ok=True, parents=True)
cafe = kind == "cafe"
random.seed(14)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = "CYCLES"
s.render.resolution_x = int(width)
s.render.resolution_y = int(width) // 2
s.render.resolution_percentage = 100
s.cycles.samples = int(spp)
s.cycles.use_denoising = not os.environ.get("EXTERNAL_DENOISE")
s.cycles.max_bounces = 5
s.cycles.sample_clamp_indirect = 4
s.view_settings.look = "AgX - Medium High Contrast"
s.world = b.data.worlds.new("Softbox")
s.world.use_nodes = True
s.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.6, 0.67, 0.8, 1)


def material(name, col, r=0.4, m=0, emit=0):
    a = b.data.materials.new(name)
    a.use_nodes = True
    bs = a.node_tree.nodes["Principled BSDF"].inputs
    bs["Base Color"].default_value = (*col, 1)
    bs["Roughness"].default_value = r
    bs["Metallic"].default_value = m
    if emit:
        bs["Emission Color"].default_value = (*col, 1)
        bs["Emission Strength"].default_value = emit
    return a


def grain(a, col, xyz, strength):
    n = a.node_tree.nodes
    link = a.node_tree.links.new
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1
    noise.inputs["Detail"].default_value = 4
    mult = n.new("ShaderNodeVectorMath")
    mult.operation = "MULTIPLY"
    mult.inputs[1].default_value = xyz
    link(n.new("ShaderNodeTexCoord").outputs["Object"], mult.inputs[0])
    link(mult.outputs[0], noise.inputs[0])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (*col, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = n["Principled BSDF"].inputs[0].default_value
    link(noise.outputs[0], ramp.inputs[0])
    link(ramp.outputs[0], n["Principled BSDF"].inputs[0])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = strength
    link(noise.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], n["Principled BSDF"].inputs["Normal"])
    return a


def finish(obj, mat, bevel=0, smooth=False):
    obj.data.materials.append(mat)
    obj.name = mat.name
    if bevel:
        mod = obj.modifiers.new("Roundover", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.harden_normals = True
    if smooth or bevel:
        for f in obj.data.polygons:
            f.use_smooth = True
    if bevel:
        obj.modifiers.new("Polish", "WEIGHTED_NORMAL")
    return obj


def box(loc, size, mat, bevel=0.015):
    b.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = b.context.object
    obj.dimensions = size
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def mesh(loc, verts, faces, mat, bevel=0):
    data = b.data.meshes.new(mat.name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = b.data.objects.new(mat.name, data)
    s.collection.objects.link(obj)
    obj.location = loc
    return finish(obj, mat, bevel, True)


def cyl(loc, r, h, mat, bevel=0.008):
    b.ops.mesh.primitive_cylinder_add(vertices=80, radius=r, depth=h, location=loc)
    return finish(b.context.object, mat, bevel)


def lathe(loc, profile, mat):
    pts = []
    faces = []
    N = 96
    for k, (r, z) in enumerate(profile):
        for i in range(N):
            t = i * 2 * pi / N
            pts.append((r * cos(t), r * sin(t), z))
            if k:
                j = k * N + i
                next = k * N + (i + 1) % N
                faces.append((j - N, next - N, next, j))
    return mesh(loc, pts, faces, mat)


def tube(pts, r, mat):
    curve = b.data.curves.new(mat.name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = r
    curve.bevel_resolution = 4
    line = curve.splines.new("POLY")
    line.points.add(len(pts) - 1)
    for p, v in zip(line.points, pts):
        p.co = (*v, 1)
    obj = b.data.objects.new(mat.name, curve)
    s.collection.objects.link(obj)
    curve.materials.append(mat)
    return obj


def slab(origin, w, h, d, r, mat, bev, angle):
    pts = []
    for sign in [-1, 1]:
        for i, (x, z) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
            for j in range(17):
                t = (i + j / 16) * pi / 2
                pts.append((x * (w / 2 - r) + r * cos(t), sign * d / 2, z * (h / 2 - r) + r * sin(t)))
    n = len(pts) // 2
    obj = mesh(
        origin,
        pts,
        [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
        + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)],
        mat,
        bev,
    )
    obj.rotation_euler.x = angle
    return obj


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(loc, target, size, power, col=(1, 0.86, 0.66), height=None):
    b.ops.object.light_add(type="AREA", location=loc)
    o = b.context.object
    aim(o, target)
    o.data.size = size
    o.data.energy = power
    o.data.color = col
    if height:
        o.data.shape = "RECTANGLE"
        o.data.size_y = height


b.ops.object.camera_add(location=(0, -12, 3.766))
cam = s.camera = b.context.object
aim(cam, (0, 0, 1.566))
cam.data.lens = math.hypot(12, 2.2) * 36 / 7.2
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 12.12
cam.data.dof.aperture_fstop = 0.48
b.context.view_layer.update()
steel = material("Satin aluminium", (0.5, 0.48, 0.45), 0.26, 0.87)
trim = material("Polished steel", (0.75, 0.77, 0.79), 0.16, 1)
bronze = material("Brass", (0.78, 0.44, 0.18), 0.26, 0.95)
glass = material("Obsidian", (0.005, 0.005, 0.007), 0.18, 0.26)
rubber = material("Rubber", (0.013, 0.012, 0.014), 0.53)
silver = steel if cafe else material("Graphite", (0.14, 0.135, 0.13), 0.27, 0.82)
ivory = material("Porcelain", (0.89, 0.83, 0.72), 0.21)
oak = grain(material("Oak", (0.68, 0.4, 0.19)), (0.31, 0.14, 0.06), (1.1, 34, 32), 0.012)
walnut = grain(material("Walnut", (0.3, 0.125, 0.045), 0.32), (0.063, 0.024, 0.01), (1.35, 36, 38), 0.008)
stone = grain(material("Stone", (0.83, 0.76, 0.63), 0.44), (0.62, 0.54, 0.44), (32, 32, 32), 0.006)
box((0, 0, -0.13), (22, 7, 0.26), stone if cafe else walnut, 0.03)


def device(phone):
    angle = -atan(2.2 / 12)
    rot = Matrix.Rotation(angle, 3, "X")
    w, h, r = (1.4, 2.84, 0.174) if phone else (3.72, 2.50, 0.085)
    origin = Vector((-2.04, -0.21, 1.62) if phone else (1.08, 0.11, 1.78))

    def local(x, y, z):
        return origin + rot @ Vector((x, y, z))

    border = 0.061 if phone else 0.137
    W = w + 2 * border
    H = h + 2 * border
    slab(local(0, 0, 0), W, H, 0.144, r + border, steel if phone else silver, 0.026, angle)
    slab(local(0, -0.067, 0), W - 0.044, H - 0.044, 0.033, r + border - 0.011, glass, 0.012, angle)
    if phone:
        for x, z, length in [(-1, 0.43, 0.24), (-1, 0.1, 0.24), (1, 0.28, 0.4), (-1, 0.82, 0.126)]:
            slab(local(x * W / 2, -0.002, z), 0.038, length, 0.066, 0.015, trim, 0.009, angle)
    else:
        cyl(local(0, -0.087, h / 2 + 0.061), 0.023, 0.004, rubber, 0.001).rotation_euler.x = pi / 2 + angle
        cyl(local(0.005, -0.091, h / 2 + 0.065), 0.009, 0.004, steel, 0.001).rotation_euler.x = pi / 2 + angle

    def proj(x, z):
        p = world_to_camera_view(s, cam, local(x, -0.086, z))
        return p.x * 100, (1 - p.y) * 100

    print("SCREEN", proj(-w / 2, h / 2), proj(w / 2, -h / 2), flush=True)
    x, y, z = origin
    if phone:
        slab((x, y - 0.14, 0.073), 1.17, 0.86, 0.135, 0.13, silver, 0.035, pi / 2)
        slab((x, y - 0.14, 0.018), 1.12, 0.81, 0.036, 0.105, rubber, 0.012, pi / 2)
        box((x, y + 0.09, 0.4), (0.76, 0.12, 0.64), silver, 0.05).rotation_euler.x = angle
        for dx in [-0.41, 0.41]:
            box((x + dx, y - 0.37, 0.163), (0.14, 0.14, 0.12), silver, 0.036).rotation_euler.x = angle
    else:
        slab((x, y + 0.085, 0.035), 1.85, 1.26, 0.068, 0.11, silver, 0.019, pi / 2)
        slab((x, y + 0.085, 0.009), 1.81, 1.23, 0.018, 0.108, rubber, 0.008, pi / 2)
        box((x, y + 0.38, 0.835), (0.95, 0.14, 1.62), silver, 0.06).rotation_euler.x = 0.155


device(True)
device(False)
light((-5, -2, 7), (0, 0.1, 0), 1.05, 1220, (1, 0.81, 0.62))
light((4.6, 0.7, 4), (1, 0, 0.5), 1.6, 275, (1, 0.93, 0.8), 4)
light((-1, 2, 6), (0, 1, 1), 3.5, 240)


# props
def mug(x, y, z, r, glaze, turn=0, coffee=False):
    profile = [
        (0.001, 0),
        (0.5, 0),
        (0.61, 0.02),
        (0.64, 0.07),
        (0.65, 0.12),
        (0.76, 0.18),
        (0.85, 0.28),
        (0.94, 0.5),
        (1, 0.95),
        (1, 1.06),
        (0.99, 1.095),
        (0.96, 1.11),
        (0.93, 1.098),
        (0.92, 1.06),
        (0.9, 0.73),
        (0.82, 0.44),
        (0.74, 0.3),
        (0.61, 0.21),
        (0.001, 0.2),
    ]
    lathe((x, y, z), [(a * r, h * r) for a, h in profile], glaze)
    tube(
        [
            (
                x + r * cos(turn) * (0.92 + 0.45 * cos(i * 0.065)),
                y + r * sin(turn) * (0.92 + 0.45 * cos(i * 0.065)),
                z + (0.62 + 0.335 * sin(i * 0.065)) * r,
            )
            for i in range(-29, 30)
        ],
        0.09 * r,
        glaze,
    )
    if coffee:
        cyl((x, y, z + 0.978 * r), 0.92 * r, 0.05, material("Crema", (0.49, 0.20, 0.065), 0.24))
        cyl(
            (x, y, z + 0.978 * r + 0.025),
            0.79 * r,
            0.002,
            material("Espresso", (0.23, 0.069, 0.021), 0.18),
            0.0007,
        )
        for i in range(4):
            k = (1 - 0.195 * i) * r
            pts = []
            for j in range(101):
                t = j * pi / 50
                a = sin(t) ** 3
                v = (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16
                pts.append((x + 0.55 * k * a, y + 0.45 * k * v + i * 0.07 * r, z + 0.978 * r + 0.027))
            tube(pts, 0.027, ivory)


def plate(x, y, z, r):
    lathe(
        (x, y, z),
        [
            (a * r, h * r)
            for a, h in [
                (0.001, 0.026),
                (0.42, 0.026),
                (0.45, 0),
                (0.49, 0),
                (0.51, 0.03),
                (0.74, 0.07),
                (0.91, 0.125),
                (0.984, 0.154),
                (1, 0.172),
                (0.99, 0.19),
                (0.95, 0.196),
                (0.74, 0.125),
                (0.48, 0.083),
                (0.001, 0.083),
            ]
        ],
        ivory,
    )


def tiles(mat):
    box((0, 4.2, 3), (20, 0.2, 9), stone)
    for i in range(10):
        for j in range(-5, 6):
            box(((j + 0.5 * (i % 2)) * 1.53, 4, 0.65 * i), (1.51, 0.125, 0.638), mat, 0.023)


def plant(x, y, z, r):
    lathe(
        (x, y, z),
        [
            (0.001, 0),
            (0.73 * r, 0),
            (0.81 * r, 0.04),
            (r, 1.66 * r),
            (0.98 * r, 1.71 * r),
            (0.87 * r, 1.71 * r),
            (0.83 * r, 1.43 * r),
            (0.001, 1.42 * r),
        ],
        stone,
    )
    leaves = [
        material("Leaf", c, 0.32) for c in [(0.115, 0.21, 0.043), (0.05, 0.104, 0.027), (0.21, 0.29, 0.062)]
    ]
    for j in range(32):
        start = Vector((x, y, z + 1.49 * r))
        t = random.uniform(0, 6.28)
        h = random.uniform(1, 5) * r
        side = Vector((-sin(t), cos(t), 0))
        v = Vector((cos(t), sin(t), 0)) * random.uniform(0.58, 2.6) * r
        mid = start + 0.57 * v + Vector((0, 0, h * 0.67))
        tube([start, mid], 0.008, leaves[0])
        vert = []
        faces = []
        for i in range(13):
            f = i / 12
            w = sin(f * pi) ** 0.77 * r * 0.48
            p = mid + v * f + Vector((0, 0, h * (0.65 * f - 0.54 * f * f)))
            vert.extend([p - side * w, p + Vector((0, 0, w * 0.4)), p + side * w])
            if i:
                for a in [i * 3, i * 3 + 1]:
                    faces.append((a - 3, a - 2, a + 1, a))
        mesh((0, 0, 0), vert, faces, random.choice(leaves))


if cafe:
    sage = material("Sage", (0.17, 0.32, 0.23), 0.22)
    sun = material("Ochre", (0.75, 0.32, 0.047), 0.24)
    tiles(material("Celadon", (0.57, 0.65, 0.54), 0.25))
    box((0, 3.12, 1.86), (14, 1.58, 0.16), oak, 0.03)
    for x in (-4.3, -1.59, 3.85):
        for i in range(7 if x < 0 else 4):
            plate(x, 2.93, 1.94 + i * 0.084, 0.77)
    for i in [0, 1]:
        for j in range(3):
            mug(3.92 + j * 0.88, 2.95, 2.3 + i * 0.32, 0.375, [sage, ivory, sun][j], -0.63)
    for i in range(2):
        for j in range(4):
            mug(-0.19 + j * 0.9, 2.9, 1.94 + i * 0.34, 0.39, [ivory, sun, ivory, sage][j], -0.7)
    plant(-4.32, 1.87, 0, 0.43)
    plant(4.75, 3, 2.02, 0.32)
    for i in range(4):
        plate(3.92, 0.5, 0.102 * i, 0.84)
    mug(3.87, 0.5, 0.474, 0.51, sage, 2.5)
    for i in range(2):
        plate(-1.23, 1.29, 0.085 * i, 0.75)
    mug(-1.18, 1.26, 0.156, 0.44, sun, -0.1)
    mug(-1.18, 1.26, 0.531, 0.44, sun, -0.1)
    plate(-3.259, -0.43, 0.004, 0.612)
    mug(-3.259, -0.43, 0.057, 0.424, ivory, -2.85, True)
    for i in range(2):
        obj = box((2.46, -0.75, 0.048 + 0.09 * i), (1.55, 0.68, 0.092), ivory, 0.046)
        obj.rotation_euler.z = -0.27
    for i in [0, 0.049]:
        box((1.967 + i, -0.614, 0.186), (0.021, 0.667, 0.003), sage, 0.001).rotation_euler.z = -0.27
    for i in range(2):
        tube(
            [
                (1.81, -0.747 + i * 0.155, 0.215),
                (2.58, -0.95 + i * 0.155, 0.215),
                (2.67, -0.96 + i * 0.155, 0.234),
            ],
            0.026,
            trim,
        )
        b.ops.mesh.primitive_uv_sphere_add(location=(2.79, -1 + i * 0.155, 0.24))
        o = b.context.object
        o.scale = (0.174, 0.079, 0.031)
        o.rotation_euler.z = -0.27
        finish(o, trim, 0, True)
else:
    brandy = material("Amber", (0.19, 0.053, 0.012), 0.13, 0.24)
    cream = material("Label", (0.81, 0.71, 0.56), 0.58)
    red = material("Vermilion", (0.57, 0.015, 0.012), 0.21, 0.12)
    blue = material("Navy enamel", (0.019, 0.094, 0.22), 0.18, 0.12)
    glow = material("Bulb", (1, 0.65, 0.36), 0.23, 0, 6)
    wall = material("Forest", (0.032, 0.07, 0.052), 0.67)
    box((0, 4.4, 3), (20, 0.2, 9), wall)
    box((0, 3, 1.23), (16, 2, 0.18), walnut)
    box((0, 2.05, 1.3), (16, 0.14, 0.035), bronze)
    for x in (-2.9, 2.9):
        slab((x, 3.95, 3.76), 4.9, 4.7, 0.13, 1.6, bronze, 0.03, 0)
        slab(
            (x, 3.87, 3.76), 4.73, 4.57, 0.09, 1.54, material("Mirror", (0.25, 0.31, 0.31), 0.18, 0.45), 0.02, 0
        )
        for k in range(4):
            b.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(x + 1.45, 3.59, 1.87 + k * 0.56))
            finish(b.context.object, glow, 0, True)
    plant(-1.5, 3.24, 1.34, 0.314)
    # Striped enamel over the central rotor
    x, y = -3.88, 1.53
    for i, mat in enumerate([red, ivory, blue, ivory]):
        pts = []
        faces = []
        for j in range(641):
            a = j * 2 * pi / 128
            for m in range(2):
                z = (a / 2 / pi + (i + m) / 4) * 0.68 - 0.52
                pts.append((x + 0.349 * cos(a), y + 0.349 * sin(a), min(2.81, max(0.85, z))))
            if j:
                faces.append((2 * j - 2, 2 * j, 2 * j + 1, 2 * j - 1))
        mesh((0, 0, 0), pts, faces, mat)
    cyl((x, y, 1.79), 0.344, 1.87, ivory)
    for z in [0.845, 2.818]:
        cyl((x, y, z), 0.408, 0.125, trim, 0.042)
        cyl((x, y, z + 0.045), 0.412, 0.022, bronze)
    cyl((x, y, 0.423), 0.2, 0.843, trim)
    cyl((x, y, 0.103), 0.51, 0.206, trim, 0.053)
    lathe((x, y, 2.855), [(0.37 * cos(i * 0.05), 0.34 * sin(i * 0.05)) for i in range(32)], trim)

    def soap(x, y, z, r):
        lathe(
            (x, y, z),
            [
                (0.001, 0),
                (0.91 * r, 0),
                (r, 0.035),
                (r, 3.13 * r),
                (0.98 * r, 3.28 * r),
                (0.87 * r, 3.43 * r),
                (0.41 * r, 3.62 * r),
                (0.38 * r, 3.75 * r),
            ],
            brandy,
        )
        cyl((x, y, z + r * 1.7), r + 0.004, 1.97 * r, cream, 0.003)
        for i in [0.88, 0.96, 2.43, 2.48, 1.51, 1.56, 1.61, 1.67]:
            cyl((x, y, z + r * i), r + 0.006, 0.009, rubber, 0.001)
        cyl((x, y, z + r * 2.06), r + 0.006, 0.067, rubber, 0.001)
        cyl((x, y, z + 3.89 * r), r * 0.456, r * 0.64, rubber)
        cyl((x, y, z + 4.31 * r), r * 0.18, r * 0.34, steel)
        box((x - 0.36 * r, y, z + 4.57 * r), (1.35 * r, r * 0.36, r * 0.19), rubber)

    for x, r in [(3.49, 0.34), (4.17, 0.26), (-0.91, 0.215), (-0.46, 0.185)]:
        soap(x, 2.57, 1.32, r)
    soap(-1.23, 0.919, 0, 0.29)
    soap(3.59, 0.52, 0, 0.39)
    soap(3.38, 1.38, 0, 0.48)

    def brush(x, y):
        lathe(
            (x, y, 0),
            [
                (0.001, 0),
                (0.193, 0),
                (0.217, 0.025),
                (0.219, 0.112),
                (0.19, 0.177),
                (0.149, 0.24),
                (0.14, 0.307),
                (0.164, 0.4),
                (0.185, 0.453),
                (0.186, 0.5),
            ],
            rubber,
        )
        cyl((x, y, 0.49), 0.199, 0.089, bronze)
        cyl((x, y, 0.083), 0.221, 0.02, bronze)
        hairs = [
            material("Bristles", c)
            for c in [(0.29, 0.173, 0.087), (0.73, 0.547, 0.336), (0.55, 0.375, 0.225), (0.86, 0.786, 0.613)]
        ]
        for n in range(340):
            t = n * 2.3999
            r = (n / 340) ** 0.5
            a = cos(t) * r
            v = sin(t) * r
            rad = 0.262 + random.uniform(-0.018, 0.018)
            tube(
                [
                    (x + a * 0.144, y + v * 0.144, 0.497),
                    (x + a * 0.18, y + v * 0.18, 0.753),
                    (x + a * rad, y + v * rad, 1.154 - 0.129 * r * r + random.uniform(-0.036, 0.036)),
                ],
                0.015,
                random.choice(hairs),
            )

    brush(-3.214, -0.49)
    # clippers' comb and shears
    x, y = 2.698, -0.548
    for i in range(52):
        box((x - 0.72 + i * 0.028, y, 0.032), (0.014, 0.308, 0.051), rubber, 0.006)
    box((x, y + 0.163, 0.033), (1.5, 0.092, 0.063), rubber, 0.021)
    for q in [-1, 1]:
        box(
            (1.961, -0.981 + q * 0.045, 0.045 + q * 0.012), (0.936, 0.083, 0.023), trim, 0.01
        ).rotation_euler.z = (-q * 0.102)
        tube([(2.37, -0.981, 0.043 + q * 0.012), (2.73, -0.981 + q * 0.168, 0.043 + q * 0.012)], 0.035, trim)
        tube(
            [
                (
                    2.866 + 0.174 * cos(i * pi / 32),
                    -0.981 + q * 0.169 + 0.128 * sin(i * pi / 32),
                    0.043 + q * 0.012,
                )
                for i in range(65)
            ],
            0.027,
            trim,
        )
    cyl((2.355, -0.981, 0.07), 0.049, 0.032, bronze)

s.render.filepath = str(output / (kind + ".png"))
b.ops.wm.save_as_mainfile(filepath=str(output / (kind + "-counter.blend")))
b.ops.render.render(write_still=True)
