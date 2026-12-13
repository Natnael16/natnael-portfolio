"""Clay test shot: a boy sits under a tree and looks up as a caterpillar climbs.

Rendered with Blender Cycles (path tracing). Run:
  bl/bin/python bltest/shot.py --still        # one preview frame
  bl/bin/python bltest/shot.py --frames 1 60  # the animation, 12 fps
"""
import bpy, bmesh, math, random, sys
from mathutils import Vector

ARGS = sys.argv
STILL = '--still' in ARGS
QUICK = '--quick' in ARGS
OUT = '/tmp/claude-0/s/210748333537/scratchpad/bltest/out/'
FPS, N = 12, 48  # 5 seconds, animated on twos (12 poses a second)
random.seed(7)
import time as _t; _T0=_t.time()
def tick(m): print(f'[{_t.time()-_T0:6.1f}s] {m}', flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

# ---------------------------------------------------------------- materials
def clay(name, hexcol, rough=0.62, sss=0.12, bump=0.22, scale=1.0, gloss=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N_ = nt.nodes; L = nt.links
    b = N_['Principled BSDF']
    base = lin(hexcol)
    b.inputs['Roughness'].default_value = 0.18 if gloss else rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.25)
    b.inputs['Subsurface Scale'].default_value = 0.012
    tc = N_.new('ShaderNodeTexCoord')
    # uneven hand-mixed tone
    tone = N_.new('ShaderNodeTexNoise'); tone.inputs['Scale'].default_value = 2.5 / scale; tone.inputs['Detail'].default_value = 3
    L.new(tc.outputs['Object'], tone.inputs['Vector'])
    mix = N_.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 0.18
    mix.inputs[6].default_value = (*base, 1)
    L.new(tone.outputs['Color'], mix.inputs[7])
    bright = N_.new('ShaderNodeBrightContrast'); bright.inputs['Bright'].default_value = 0.04
    L.new(mix.outputs[2], bright.inputs['Color'])
    L.new(bright.outputs['Color'], b.inputs['Base Color'])
    # thumbprints and tool marks: soft voronoi dimples + fine grain
    vor = N_.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 9 / scale
    vor.feature = 'SMOOTH_F1'; vor.inputs['Smoothness'].default_value = 1.0
    L.new(tc.outputs['Object'], vor.inputs['Vector'])
    grain = N_.new('ShaderNodeTexNoise'); grain.inputs['Scale'].default_value = 90 / scale; grain.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], grain.inputs['Vector'])
    rings = N_.new('ShaderNodeTexWave'); rings.wave_type = 'RINGS'; rings.inputs['Scale'].default_value = 60 / scale
    rings.inputs['Distortion'].default_value = 4
    L.new(tc.outputs['Object'], rings.inputs['Vector'])
    a1 = N_.new('ShaderNodeMath'); a1.operation = 'MULTIPLY_ADD'; a1.inputs[1].default_value = 0.35
    L.new(grain.outputs['Fac'], a1.inputs[0]); L.new(vor.outputs['Distance'], a1.inputs[2])
    a2 = N_.new('ShaderNodeMath'); a2.operation = 'MULTIPLY_ADD'; a2.inputs[1].default_value = 0.05
    L.new(rings.outputs['Fac'], a2.inputs[0]); L.new(a1.outputs[0], a2.inputs[2])
    bp = N_.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.004
    L.new(a2.outputs[0], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

M = {
    'skin': clay('skin', '#8a4f2e', sss=0.25, rough=0.58),
    'hair': clay('hair', '#1e120b', rough=0.7, bump=0.35, scale=0.4),
    'white': clay('eyewhite', '#f3ede2', rough=0.35, sss=0.05, bump=0.05),
    'pupil': clay('pupil', '#120a06', gloss=True, bump=0.0),
    'brow': clay('brow', '#24150c', bump=0.1),
    'lip': clay('lip', '#5a1f17', bump=0.1),
    'gabi': clay('gabi', '#efe6d2', sss=0.08, bump=0.25),
    'pants': clay('pants', '#ddd0b4', bump=0.25),
    'red': clay('tibeb_red', '#b3261e'), 'gold': clay('tibeb_gold', '#d9a531'), 'green_t': clay('tibeb_green', '#2f7a3b'),
    'sandal': clay('sandal', '#5a3418'),
    'bark': clay('bark', '#6b3f22', bump=0.5, scale=2.0, rough=0.75),
    'grass': clay('grass', '#6f9a3c', bump=0.4, scale=3.0, rough=0.7),
    'grass2': clay('grass2', '#83ad48', bump=0.3, scale=2.0),
    'leaf': clay('leaf', '#4c8236', bump=0.35, scale=2.0), 'leaf2': clay('leaf2', '#5f9a40', bump=0.35, scale=2.0),
    'hill': clay('hill', '#8fb257', bump=0.3, scale=6), 'hill2': clay('hill2', '#a3c06a', bump=0.3, scale=6),
    'cat': clay('cat', '#d2352a', sss=0.15, bump=0.12, scale=0.3), 'catdot': clay('catdot', '#f2c230', bump=0.05),
    'wall': clay('wall', '#d9bb8c', scale=2), 'roof': clay('roof', '#7a4a2a', scale=2), 'crossm': clay('cross', '#e0b03a'),
    'cloud': clay('cloud', '#fff4e6', sss=0.2, bump=0.2, scale=3), 'cloud2': clay('cloud2', '#f7cfb0', sss=0.2, bump=0.2, scale=3),
    'rock': clay('rock', '#9a8a78', scale=1.5),
}

# ---------------------------------------------------------------- helpers
def finish(o, mat, sub=2, lump=0.0, smooth=True):
    o.data.materials.append(M[mat] if isinstance(mat, str) else mat)
    if sub:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    if lump:
        tex = bpy.data.textures.new('lump', 'CLOUDS'); tex.noise_scale = 0.25 + random.random() * 0.1
        d = o.modifiers.new('lump', 'DISPLACE'); d.texture = tex; d.strength = lump; d.texture_coords = 'OBJECT'
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o

def ball(r, loc, scale=(1, 1, 1), mat='skin', sub=2, lump=0.0, seg=24, name='ball', parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object; o.name = name; o.scale = scale
    finish(o, mat, sub, lump)
    if parent: setparent(o, parent)
    return o

def capsule(p0, p1, r, mat, parent=None, name='cap'):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=16, location=(p0 + p1) / 2)
    o = bpy.context.object; o.name = name
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    finish(o, mat, 2)
    for end in (p0, p1): ball(r * 1.0, end, mat=mat, parent=parent, name=name + '_end')
    if parent: setparent(o, parent)
    return o

def empty(name, loc):
    o = bpy.data.objects.new(name, None); o.location = loc; sc.collection.objects.link(o); return o

def setparent(o, p):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy(); o.parent = p; o.matrix_world = mw

def half(o, keep_above=True, axis=2):
    bm = bmesh.new(); bm.from_mesh(o.data)
    kill = [v for v in bm.verts if (v.co[axis] < -1e-4 if keep_above else v.co[axis] > 1e-4)]
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(o.data); bm.free()
    sol = o.modifiers.new('solid', 'SOLIDIFY'); sol.thickness = 0.004
    o.modifiers.move(len(o.modifiers) - 1, 0)

tick('materials done')
# ---------------------------------------------------------------- the boy
root = empty('yared', (0, 0, 0))
HZ = 0.88
body = empty('body', (0, 0, 0.30)); setparent(body, root)
# torso in white gabi, slightly pear-shaped, with a woven tibeb border falling across it
torso = ball(0.2, (0, 0, 0.5), (1.05, 0.82, 1.35), 'gabi', lump=0.01, name='torso', parent=body)
for i, (mat, off) in enumerate([('red', 0), ('gold', 0.022), ('green_t', 0.04)]):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.215 - off * 0.15, minor_radius=0.011, location=(0, 0, 0.58 - off),
                                     rotation=(math.radians(18), math.radians(-28), 0), major_segments=48, minor_segments=8)
    t = bpy.context.object; t.scale = (1.02, 0.86, 1.0); finish(t, mat, 1); setparent(t, body)
# crossed legs, sandals
for s in (-1, 1):
    capsule((s * 0.17, -0.05, 0.22), (-s * 0.06, -0.24, 0.17), 0.075, 'pants', parent=body, name='leg')
    ball(0.055, (-s * 0.1, -0.28, 0.16), (1.0, 1.5, 0.65), 'sandal', parent=body, name='foot')
# arms resting on knees
for s in (-1, 1):
    capsule((s * 0.17, -0.01, 0.64), (s * 0.24, -0.14, 0.42), 0.058, 'gabi', parent=body, name='arm')
    capsule((s * 0.24, -0.14, 0.42), (s * 0.15, -0.28, 0.3), 0.05, 'gabi', parent=body, name='fore')
    ball(0.052, (s * 0.13, -0.31, 0.28), (1, 1.15, 0.8), 'skin', parent=body, name='hand')
neck = capsule((0, 0, 0.72), (0, 0, 0.8), 0.06, 'skin', parent=body, name='neck')

head = empty('head', (0, 0, 0.8)); setparent(head, body)
skull = ball(0.17, (0, 0.0, HZ), (1.0, 0.94, 1.03), 'skin', lump=0.004, name='skull', parent=head)
for s in (-1, 1):
    ball(0.045, (s * 0.165, 0.01, HZ - 0.01), (0.45, 0.8, 1.0), 'skin', parent=head, name='ear')
    ball(0.05, (s * 0.085, -0.115, HZ - 0.06), (1, 0.7, 0.8), 'skin', parent=head, name='cheek')
nose = ball(0.032, (0, -0.172, HZ - 0.02), (1.1, 0.9, 0.85), 'skin', parent=head, name='nose')
# hair: hand-rolled coils over the top and back
pts = 170
for i in range(pts):
    y = 1 - 2 * (i + 0.5) / pts; r = math.sqrt(max(0, 1 - y * y)); a = i * 2.39996
    x, z = math.cos(a) * r, math.sin(a) * r  # z here is depth
    up = y
    if up > 0.42 or (z > 0.15 and up > -0.45):
        R = 0.172
        ball(0.033 + random.random() * 0.008, (x * R * 1.03, z * R * 0.99, HZ + up * R * 1.05 + 0.01),
             mat='hair', sub=1, seg=12, parent=head, name='curl')
# eyes: whites, glossy pupils on a pivot (they look around), clay lids that blink
eyes, lids = [], []
for s in (-1, 1):
    c = (s * 0.062, -0.135, HZ + 0.025)
    ball(0.04, c, (1, 1, 1), 'white', sub=2, parent=head, name='eyewhite')
    piv = empty('eyepiv', c); setparent(piv, head)
    p = ball(0.021, (c[0], c[1] - 0.035, c[2]), (1, 0.5, 1), 'pupil', parent=piv, name='pupil')
    ball(0.005, (c[0] + 0.006, c[1] - 0.044, c[2] + 0.007), mat='white', sub=1, parent=piv, name='glint')
    eyes.append(piv)
    lp = empty('lidpiv', c); setparent(lp, head)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.047, location=c, segments=24, ring_count=12)
    lid = bpy.context.object; lid.name = 'lid'; half(lid); lid.scale = (1.06, 1.06, 1.06); finish(lid, 'skin', 2); setparent(lid, lp)
    lids.append(lp)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.04, minor_radius=0.009, location=(s * 0.066, -0.15, HZ + 0.085),
                                     rotation=(math.radians(90), 0, 0), major_segments=24, minor_segments=8)
    br = bpy.context.object; br.name = 'brow'; half(br, axis=1); br.scale = (1, 0.7, 0.6); finish(br, 'brow', 1); setparent(br, head)
    br.rotation_euler[1] = s * math.radians(-6)
# mouth: a soft clay smile
bpy.ops.mesh.primitive_torus_add(major_radius=0.034, minor_radius=0.0085, location=(0, -0.162, HZ - 0.058),
                                 rotation=(math.radians(90), 0, 0), major_segments=28, minor_segments=8)
mouth = bpy.context.object; mouth.name = 'mouth'; half(mouth, keep_above=False, axis=1); finish(mouth, 'lip', 1); setparent(mouth, head)

root.location = (-0.08, 0.0, 0)
root.rotation_euler[2] = math.radians(22)

tick('boy done')
# ---------------------------------------------------------------- the place
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 4, 0))
g = bpy.context.object; g.name = 'ground'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=60); bpy.ops.object.mode_set(mode='OBJECT')
finish(g, 'grass', 1, lump=0.06); tick('ground')
# grass tufts and pebbles near the boy
for i in range(70):
    a = random.random() * 6.28; d = 0.35 + random.random() * 1.6
    x, y = math.cos(a) * d * 1.3, math.sin(a) * d + 0.4
    if y < -0.9: continue
    for k in range(3):
        bpy.ops.mesh.primitive_cone_add(radius1=0.018, depth=0.09 + random.random() * 0.06,
                                        location=(x + k * 0.02, y + random.random() * 0.02, 0.04),
                                        rotation=(random.uniform(-.35, .35), random.uniform(-.35, .35), 0), vertices=8)
        finish(bpy.context.object, 'grass2' if k % 2 else 'grass', 1)
for i in range(8):
    ball(0.03 + random.random() * 0.03, (random.uniform(-1, 1.5), random.uniform(-0.6, 0.6), 0.01), (1, 1, 0.6), 'rock', sub=1, lump=0.006)

tick('tufts')
# the tree: thick clay trunk with roots and a heavy canopy
TX, TY, TR = 0.62, 0.32, 0.21
bpy.ops.mesh.primitive_cylinder_add(radius=TR, depth=3.2, location=(TX, TY, 1.6), vertices=32)
trunk = bpy.context.object; trunk.name = 'trunk'
bm = bmesh.new(); bm.from_mesh(trunk.data)
vert_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1.0]
bmesh.ops.subdivide_edges(bm, edges=vert_edges, cuts=24, use_grid_fill=False)
bm.to_mesh(trunk.data); bm.free()
for v in trunk.data.vertices:  # taper and vertical grooves pressed with a tool
    z = v.co.z + 1.6; ang = math.atan2(v.co.y, v.co.x)
    k = (1.25 - 0.35 * z / 3.2) * (1 + 0.04 * math.sin(ang * 9 + z * 0.8))
    v.co.x *= k; v.co.y *= k
finish(trunk, 'bark', 2, lump=0.02)
for i in range(5):
    a = i * 1.25 + 0.3
    capsule((TX + math.cos(a) * 0.15, TY + math.sin(a) * 0.15, 0.12), (TX + math.cos(a) * 0.42, TY + math.sin(a) * 0.42, 0.01), 0.06, 'bark', name='root')
for i, (x, y, z, r) in enumerate([(0, 0, 0, 1.0), (-0.8, 0.1, -0.15, 0.75), (0.7, -0.1, -0.1, 0.8), (0.1, 0.4, 0.45, 0.75), (-0.4, -0.5, -0.3, 0.6), (0.5, -0.5, -0.25, 0.55)]):
    ball(r, (TX + x, TY + y, 3.55 + z), (1, 1, 0.85), 'leaf' if i % 2 else 'leaf2', lump=0.08, seg=32)

tick('tree')
# a low branch with leaf clumps reaching into the frame
capsule((TX - 0.05, TY, 1.75), (TX - 0.75, TY - 0.1, 2.15), 0.07, 'bark', name='branch')
for (x, y, z, r) in [(-0.85, -0.1, 2.3, 0.32), (-0.45, -0.25, 2.25, 0.26), (-1.15, 0.1, 2.2, 0.28), (-0.65, 0.15, 2.5, 0.3)]:
    ball(r, (TX + x, TY + y, z), (1, 1, 0.8), 'leaf' if r > 0.28 else 'leaf2', lump=0.04, seg=28)
# hills, a round church, clouds on a painted sky, like a real stop-motion set
for (x, y, r, m) in [(-5, 9, 4.5, 'hill'), (2.5, 12, 6, 'hill2'), (7, 8, 3.5, 'hill'), (-11, 13, 7, 'hill2')]:
    ball(r, (x, y, -r * 0.62), (1.3, 1, 0.75), m, lump=0.25, seg=40)
church = empty('church', (-3.4, 8.2, 1.5))
for o in [ball(0.6, (-3.4, 8.2, 1.62), (1, 1, 0.85), 'wall', sub=1)]: pass
bpy.ops.mesh.primitive_cone_add(radius1=0.78, depth=0.7, location=(-3.4, 8.2, 2.4), vertices=24); finish(bpy.context.object, 'roof', 2)
capsule((-3.4, 8.2, 2.7), (-3.4, 8.2, 3.05), 0.025, 'crossm'); capsule((-3.52, 8.2, 2.95), (-3.28, 8.2, 2.95), 0.022, 'crossm')

bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 16, 4), rotation=(math.radians(90), 0, 0))
sky = bpy.context.object; sky.scale = (40, 18, 1)
sm = bpy.data.materials.new('sky'); sm.use_nodes = True; nt = sm.node_tree
nt.nodes.remove(nt.nodes['Principled BSDF'])
em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 1.0
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position = 0.28; ramp.color_ramp.elements[0].color = (*lin('#ffe1bf'), 1)
ramp.color_ramp.elements[1].position = 0.75; ramp.color_ramp.elements[1].color = (*lin('#8fc3ee'), 1)
nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
sky.data.materials.append(sm)
for (x, z, s) in [(-4.5, 5.6, 1.0), (3.8, 6.4, 1.3), (0.2, 7.4, 0.8), (6.5, 4.6, 0.9)]:
    for k in range(5):
        ball(0.55 * s * (1 - abs(k - 2) * 0.18), (x + (k - 2) * 0.55 * s, 14.5, z + (0.25 * s if k == 2 else 0)), (1, 0.5, 0.8),
             'cloud' if k % 2 else 'cloud2', lump=0.05, seg=24)

tick('place done')
# ---------------------------------------------------------------- the caterpillar
segs = []
for i in range(8):
    o = ball(0.034 if i else 0.04, (TX, TY, 0.5), mat='cat', sub=2, name='seg')
    segs.append(o)
    if i and i % 2 == 0:
        ball(0.009, (TX, TY - 0.03, 0.53), mat='catdot', sub=1, parent=o)
hd = segs[0]
for s in (-1, 1):
    ball(0.012, (TX + s * 0.016, TY - 0.03, 0.515), mat='white', sub=1, parent=hd)
    ball(0.006, (TX + s * 0.017, TY - 0.04, 0.516), mat='pupil', sub=1, parent=hd)
    capsule((TX + s * 0.012, TY - 0.005, 0.535), (TX + s * 0.022, TY - 0.012, 0.575), 0.003, 'pupil', parent=hd, name='antenna')

look = empty('look', (0, 0, 0))
for e in eyes:
    c_ = e.constraints.new('DAMPED_TRACK'); c_.target = look; c_.track_axis = 'TRACK_NEGATIVE_Y'
tick('caterpillar done')
# ---------------------------------------------------------------- light and camera
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (*lin('#ffd9a8'), 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.55
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(4); sun.color = lin('#ffd8a8')
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(52), math.radians(-28), math.radians(-38))
fill = bpy.data.lights.new('fill', 'AREA'); fill.energy = 120; fill.size = 3; fill.color = lin('#cfe0ff')
fo = bpy.data.objects.new('fill', fill); sc.collection.objects.link(fo); fo.location = (2.2, -2.2, 1.6)
fo.rotation_euler = (Vector((0, 0, 0.8)) - fo.location).to_track_quat('-Z', 'Y').to_euler()
rim = bpy.data.lights.new('rim', 'AREA'); rim.energy = 90; rim.size = 1.5; rim.color = lin('#ffc58a')
ro = bpy.data.objects.new('rim', rim); sc.collection.objects.link(ro); ro.location = (-1.2, 1.6, 1.8)
ro.rotation_euler = (Vector((-0.1, 0, 0.9)) - ro.location).to_track_quat('-Z', 'Y').to_euler()

cd = bpy.data.cameras.new('cam'); cd.lens = 30; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.4
focus = empty('focus', (0, 0, 0)); cd.dof.focus_object = focus
target = empty('target', (0, 0, 0))
tr = cam.constraints.new('TRACK_TO'); tr.target = target; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'

tick('lights done')
# ---------------------------------------------------------------- animation (on twos)
ease = lambda x: 0 if x <= 0 else 1 if x >= 1 else x * x * (3 - 2 * x)
def key(o, path, f):
    o.keyframe_insert(data_path=path, frame=f)

sc.render.fps = FPS; sc.frame_start = 1; sc.frame_end = N
for f in range(1, N + 1):
    t = (f - 1) / FPS  # seconds
    k = ease(t / 3.4)
    # the caterpillar inches up the trunk, the boy follows it with his eyes, then smiles
    h = 0.6 + 0.65 * ease(t / 3.8)
    ang = math.radians(-118)
    for i, s in enumerate(segs):
        hh = max(0.06, h - i * 0.058)
        rr = TR * (1.25 - 0.35 * hh / 3.2) + 0.03
        bulge = max(0, math.sin(t * 9 - i * 0.9)) * 0.018
        a = ang + math.sin(i * 0.8 + t * 2) * 0.04
        s.location = (TX + math.cos(a) * (rr + bulge), TY + math.sin(a) * (rr + bulge), hh)
        key(s, 'location', f)
    camp = Vector((-0.5 + 0.06 * k, -2.35 + 0.2 * k, 0.74 + 0.04 * k))
    look.location = Vector(segs[0].location).lerp(camp, 0.5); key(look, 'location', f)
    head.rotation_euler = (math.radians(-4 - 18 * k), math.radians(-6 * k), math.radians(-10 + 14 * k)); key(head, 'rotation_euler', f)
    body.rotation_euler = (0, 0, math.radians(4 * k)); body.location = (0, 0, 0.30 + math.sin(t * 2.4) * 0.004); key(body, 'rotation_euler', f); key(body, 'location', f)
    blink = 1.0 if f == 17 else 0.6 if f in (16, 18) else 0.0
    smile = 0.45 + 0.55 * ease((t - 2.4) / 1.0)
    for lp in lids:
        lp.rotation_euler = (math.radians(-78 + (150 * blink) + 10 * (smile - 0.45)), 0, 0); key(lp, 'rotation_euler', f)
    mouth.scale = (1 + 0.25 * smile, 1, 0.35 + 0.75 * smile); key(mouth, 'scale', f)
    # camera: slow push in, eye-level with a seated child
    cam.location = (-0.5 + 0.06 * k, -2.35 + 0.2 * k, 0.74 + 0.04 * k); key(cam, 'location', f)
    target.location = (0.1, 0.2, 1.05 + 0.04 * k); key(target, 'location', f)
    focus.location = (-0.17, -0.1, 0.92); key(focus, 'location', f)
for o in bpy.data.objects:
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

tick('anim done')
# ---------------------------------------------------------------- render
r = sc.render; r.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 6 if QUICK else 24 if STILL else 16
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03
sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
r.resolution_x, r.resolution_y = 1080, 1920
r.resolution_percentage = 25 if QUICK else 50
r.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
r.use_persistent_data = True

if STILL:
    f = int(ARGS[ARGS.index('--still') + 1]) if len(ARGS) > ARGS.index('--still') + 1 and ARGS[ARGS.index('--still') + 1].isdigit() else 40
    sc.frame_set(f); r.filepath = OUT + f'still_{f}.png'
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT + 'shot.blend')
else:
    a, b = (int(ARGS[ARGS.index('--frames') + 1]), int(ARGS[ARGS.index('--frames') + 2])) if '--frames' in ARGS else (1, N)
    for f in range(a, b + 1):
        sc.frame_set(f); r.filepath = OUT + f'f{f:03d}.png'
        bpy.ops.render.render(write_still=True)
        print('frame', f, flush=True)
