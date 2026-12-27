"""Build the modular Slopbound cast and the orthographic sprite atlas in Blender."""
from math import cos, sin, pi, radians
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
# This file runs in a separate factory-startup Blender session.
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.use_freestyle = True
lines = scene.view_layers[0].freestyle_settings.linesets[0]
lines.linestyle = bpy.data.linestyles.new('Outline')
lines.select_crease = False
lines.select_border = False
lines.linestyle.color = (.023,.009,.026)
lines.linestyle.thickness = 3.8
scene.unit_settings.scale_length = .005
scene.render.resolution_x = 2560
scene.render.resolution_y = 2048
scene.render.resolution_percentage = 100

def linear(value):
    return tuple((int(value[i:i+2], 16)/255)**2.2 for i in (0,2,4)) + (1,)

def paint(name, colors):
    m = bpy.data.materials.new(name)
    colors = colors.split()
    m.diffuse_color = linear(colors[-1])
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    def node(kind,x):
        n = tree.nodes.new(kind)
        n.location = (x,0)
        return n
    geom = node('ShaderNodeNewGeometry',-650)
    dot = node('ShaderNodeVectorMath',-440)
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (-.43,-.54,.72)
    ramp = node('ShaderNodeValToRGB',-210)
    ramp.color_ramp.interpolation = 'CONSTANT'
    stops = ramp.color_ramp.elements
    stops[0].position = 0
    stops[0].color = linear(colors[0])
    stops[1].position = .08
    stops[1].color = linear(colors[1])
    stops.new(.45).color = linear(colors[2])
    stops.new(.91).color = linear(colors[3])
    glow = node('ShaderNodeEmission',100)
    out = node('ShaderNodeOutputMaterial',320)
    tree.links.new(geom.outputs['Normal'],dot.inputs[0])
    tree.links.new(dot.outputs['Value'],ramp.inputs[0])
    tree.links.new(ramp.outputs[0],glow.inputs[0])
    tree.links.new(glow.outputs[0],out.inputs[0])
    return m

yellow = paint('Sunbeam','dd7109 f8a711 ffdb24 fff580')
gold = paint('Brass','8b380d e98418 ffc348 fff397')
cream = paint('Wool','bb794b e7ac70 ffe3a7 fff6d5')
white = paint('Porcelain','8191c0 c2dbf2 fff9e8 ffffff')
red = paint('Vermilion','8e1431 d8262b ff4740 ff9170')
pink = paint('Rose','af2a52 f35078 ff8895 ffc2bf')
coal = paint('Carbon','151629 2a2940 484859 6b6879')
ink = paint('Espresso','150e20 201320 271827 39293a')
silver = paint('Nickel','444263 8787a4 cdd2ee ffffff')
blue = paint('Lens','114072 198bcd 65d5fa e3ffff')
leather = paint('Saddle','461c22 804026 b66532 f5ab51')
hair = paint('Chestnut','261222 4c2023 74372a c16839')
violet = paint('Dusk','352063 5734a2 8855e8 b79bff')
navy = paint('Midnight','1b1639 332670 454693 827cde')
leaf = paint('Canopy','155d34 3d9834 9ad919 e2f458')
lime = paint('Lime','387633 75bb21 bce731 eeff84')
skin = paint('Peach','df7553 ffb779 ffd79d fff0c0')
light = paint('Gleam','ffffff ffffff ffffff ffffff')
slots = []

# All parts share a 512-unit square, with depth measured toward the camera.
def slot(name):
    global group
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[name]
    slots.append(group)

def at(x,y,d):
    return (x-256,-d,256-y)

def finish(mat, name, smooth=False):
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj

def oval(x,y,w,h,mat,d=0,tilt=0,depth=None,name='Round'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=18,location=at(x,y,d))
    ob = finish(mat,name,True)
    ob.scale = w,depth or min(w,h)*.7,h
    ob.rotation_euler.y = radians(tilt)
    return ob

def box(x,y,w,h,mat,d,rounding=6,tilt=0,depth=8,name='Trim'):
    bpy.ops.mesh.primitive_cube_add(location=at(x,y,d))
    ob = finish(mat,name)
    ob.scale = (w/2,depth,h/2)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ob.rotation_euler.y = radians(tilt)
    mod = ob.modifiers.new('Radius','BEVEL')
    mod.segments = 4
    mod.width = rounding
    return ob

def path(points,mat,d,width=4,closed=False,bezier=True,name='Detail'):
    data = bpy.data.curves.new(name,'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = width
    data.bevel_resolution = 3
    data.use_fill_caps = True
    spline = data.splines.new('BEZIER' if bezier else 'POLY')
    chain = spline.bezier_points if bezier else spline.points
    chain.add(len(points)-1)
    for p,(x,y) in zip(chain,points):
        if bezier:
            p.co = at(x,y,d)
            p.handle_left_type = p.handle_right_type = 'AUTO'
        else:
            p.co = (*at(x,y,d),1)
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name,data)
    group.objects.link(obj)
    data.materials.append(mat)
    return obj

def panel(points,mat,d,bevel=3,name='Inset'):
    data = bpy.data.curves.new(name,'CURVE')
    data.dimensions = '2D'
    data.fill_mode = 'BOTH'
    data.extrude = 2
    data.bevel_depth = bevel
    data.bevel_resolution = 3
    spline = data.splines.new('POLY')
    spline.points.add(len(points)-1)
    for p,(x,y) in zip(spline.points,points):
        p.co = (x-256,256-y,0,1)
    spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name,data)
    obj.rotation_euler.x = pi/2
    obj.location.y = -d
    group.objects.link(obj)
    data.materials.append(mat)

def star(x,y,r,mat,d):
    panel([(x+sin(a*pi/5)*r*(.52 if a%2 else 1), y-cos(a*pi/5)*r*(.52 if a%2 else 1)) for a in range(10)],mat,d,2,'Star')

def eye(x,y,r,d):
    oval(x,y,r,r*1.07,ink,d,depth=5,name='Eye')
    oval(x-4,y-6,r*.38,r*.36,light,d+7,depth=2,name='Spark')

for i,(name,coat,trim) in enumerate([('Flight jacket',cream,red),('Star cape',navy,violet),('Raincoat',yellow,lime)]):
    slot(name)
    if i==0:
        path([(227,206),(172,221),(111,196),(66,200)],red,-6,15,name='Scarf')
        panel([(72,184),(38,208),(68,204),(46,228),(110,209)],red,-5)
    elif i==1:
        panel([(229,202),(187,210),(154,229),(105,235),(63,270),(97,267),(126,287),(180,277),(221,258)],violet,0,6,'Cape')
        path([(67,269),(97,267),(126,287),(176,280)],gold,8,4)
        star(136,258,13,yellow,12)
    else:
        oval(176,232,34,44,leather,-10,22,name='Rucksack')
        oval(170,216,27,27,gold,29)
        oval(170,216,15,15,cream,47)
    oval(242,244,60,53,coat,15,8,name='Coat')
    oval(261,204,65,22,trim,57,9,name='Collar')
    oval(294,222,11,11,gold,80)
    oval(224,288,48,22,leather,47,-13,name='Leg')
    box(217,320,48,61,leather,75,13,22,16,'Boot')
    oval(221,342,32,14,coal,83,18,name='Sole')
    box(220,315,43,12,gold,94,5,20)
    for x,y,d in [(329,254,4),(281,258,79)]:
        oval(x-23,y-17,39,25,coat,d,32,name='Sleeve')
        oval(x-6,y-5,12,24,trim,d+16,31,name='Cuff')
        oval(x+7,y+2,17,16,skin,d+31,name='Glove')
    path([(289,263),(311,254),(331,255)],leather,74,6)
    oval(287,266,8,7,gold,127)

for style,name in enumerate(['Pilot cap','Star hat','Frog hood']):
    slot(name)
    oval(252,132,101,84,hair,-15,name='Hair')
    if style==1:
        oval(243,117,177,41,violet,-92,-14,name='Brim underside')
        panel([(119,127),(147,65),(122,59),(91,77),(121,34),(176,22),(244,31),(329,85)],navy,-10,6,'Crown')
        path([(93,74),(86,99)],gold,7,4)
        star(85,112,20,gold,22)
    if style==2:
        oval(230,121,115,96,leaf,-10,depth=70,name='Hood')
    oval(270,145,85,66,skin,63,depth=25,name='Head')
    oval(195,168,22,23,skin,81,name='Ear')
    oval(196,169,11,13,pink,100)
    for x,y,w,t in [(200,120,26,16),(213,141,16,-11),(251,102,30,44),(289,106,25,35),(328,94,22,37),(345,117,12,-17)]:
        oval(x,y,w,42,hair,112,t,depth=11,name='Fringe')
    panel([(275,108),(314,105),(293,146)],hair,121,2,'Lock')
    if style==0:
        oval(231,91,106,67,leather,-26,-19,name='Leather crown')
        path([(152,161),(159,83),(233,45),(313,57)],red,75,25,name='Helmet')
        oval(166,128,38,69,leather,119,17,depth=19,name='Ear flap')
        oval(170,127,29,57,red,137,17,depth=10)
        box(170,146,37,26,gold,151,7,18)
        box(170,146,21,12,leather,160,4,18)
        path([(152,120),(209,73),(274,62),(316,63)],leather,160,13)
        for x,y,w,tilt in [(245,73,52,-22),(330,61,36,23)]:
            for d,f,mat in [(170,1,leather),(182,.91,gold),(194,.72,ink),(206,.64,blue)]:
                oval(x,y,w*f,40*f,mat,d,tilt,depth=8,name='Goggles')
            oval(x-7,y-11,w*.23,5,light,219,-26)
    elif style==1:
        path([(120,127),(211,93),(283,71),(362,65)],gold,150,11)
        path([(75,155),(166,119),(294,77),(393,65)],navy,169,13,name='Brim')
        path([(75,156),(166,120),(294,78),(393,66)],gold,184,4)
        star(209,93,36,gold,195)
        oval(209,93,12,12,pink,201)
        star(264,47,10,yellow,162)
    else:
        path([(170,176),(149,103),(199,67),(311,63),(354,103)],leaf,97,25,name='Hood lip')
        path([(184,166),(182,121),(220,91),(304,74),(347,93)],lime,149,9)
        for x,y in [(185,63),(302,51)]:
            oval(x,y,42,37,leaf,126,name='Frog eye')
            oval(x+6,y-3,29,27,cream,152)
            eye(x+12,y-6,17,177)
        oval(159,122,22,12,pink,150,-33)
    for x,y in [(228,178),(342,174)]:
        oval(x,y,10,5,pink,115,-9,depth=2,name='Blush')
    oval(301,184,16,14,ink,122,4,depth=3,name='Smile')
    oval(300,189,12,8,pink,127,depth=3)
    box(300,176,24,5,light,129,2,5,2)

slot('Celestial')
for x,y,w,t in [(122,157,95,36),(126,183,80,23),(145,207,65,12),(169,225,42,0)]:
    oval(x,y,w,21,white,168+y*.5,t,depth=10,name='Feather')
oval(187,202,43,25,white,308,31,name='Wing cover')
slot('Nightwing')
panel([(201,222),(173,139),(134,113),(141,84),(105,112),(69,112),(25,138),(59,144),(66,180),(94,171),(116,180),(125,209),(151,199),(174,203)],violet,153,4,'Membrane')
for x,y in [(35,137),(65,180),(126,209),(197,222)]:
    path([(122,119),((x+122)/2,y-43),(x,y)],navy,171,6)
panel([(115,120),(139,89),(132,127)],gold,178)
slot('Monarch')
oval(120,147,97,45,pink,115,42,name='Forewing')
oval(110,148,62,28,gold,148,42)
oval(135,217,62,34,pink,162,-21,name='Hindwing')
oval(132,215,38,18,yellow,181,-21)
for x,y in [(62,110),(83,91),(86,154),(93,228),(116,242)]:
    oval(x,y,7,7,white,202)
for wings in slots[6:9]:
    group = wings
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection.children[wings.name]
    oval(195,215,20,20,gold,360,depth=6,name='Pin')
    star(195,215,13,cream,370)

for style in ['Round specs','Shades']:
    slot(style)
    path([(200,150),(230,157)],ink,0,4,name='Temple')
    path([(288,154),(296,151),(304,154)],ink,0,4,name='Bridge')
    for x,w in [(261,30),(329,25)]:
        if style=='Round specs':
            path([(x+w*cos(i*pi/12),158+26*sin(i*pi/12)) for i in range(24)],leather,10,4,True,name='Lens')
        else:
            box(x,158,2*w,43,navy,17,15,0,16,'Lens')
            path([(x-13,160),(x-4,150)],blue,40,4)

slot('Palm')
path([(197,492),(203,379),(244,251),(253,140)],leather,10,22,name='Bark')
for i in range(7):
    box(197+8*i,466-42*i,49,13,gold,31,4,i*3)
for i,(x,y) in enumerate([(26,220),(58,94),(157,284),(220,45),(349,244),(438,91),(475,217)]):
    x0,y0=252,151
    mid=(x+x0)/2
    high=max(23,min(y,y0)-46)
    panel([(x0,y0),(mid+(x0-x)*.18,high+6),(mid,high),(x,y),(mid,high+67)],leaf if i%2 else lime,50+i*10,5,'Palm leaf')
    path([(x0,y0),(mid,high+25),(x,y)],leaf,57+i*10,3)
for x,y in [(226,167),(271,174),(240,196)]:
    oval(x,y,25,24,leather,153,name='Coconut')

slot('Daisy patch')
for i,(x,y) in enumerate([(135,335),(250,246),(339,355)]):
    for t in [-50,-20,35]:
        oval(x+t,419,33,76,leaf,i*30,t,depth=12,name='Leaf')
    path([(x,479),(x+6,y+55),(x,y)],leaf,70,5)
    for j in range(6):
        angle=j*pi/3
        oval(x+cos(angle)*42,y+sin(angle)*42,42,26,white,101+j*3,60*j,name='Petal')
    oval(x,y,29,29,yellow,160)
slot('Spark')
panel([(256,12),(308,196),(463,256),(308,308),(256,500),(204,308),(49,256),(204,196)],light,1)
slot('Meadow')
for i in range(10):
    x=60+i*42
    h=70+41*sin(i*8)
    oval(x,478-h,31,h,lime if i%2 else leaf,i*29,24*sin(i*2),name='Blade')
slot('Shore')
for x,y,r in [(207,385,126),(335,420,96),(105,452,60)]:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=at(x,y,0))
    finish(silver,'Boulder')
slot('Windsock')
path([(108,461),(113,45)],silver,0,13)
for i in range(5):
    bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=99-11*i,radius2=87-11*i,depth=68,location=at(156+i*66,166+13*i,20))
    finish(red if i%2==0 else white,'Silk',True).rotation_euler.y=radians(101)
slot('Eyes')
for x,r in [(261,15),(329,12)]:
    oval(x,157,r,20,ink,119,depth=5,name='Iris')
    oval(x+2,165,r*.71,9,leather,126,depth=3)
    oval(x-4,150,r*.38,6,light,131,depth=3)
    path([(x-r-2,147),(x,138),(x+r,144)],ink,136,3)
slot('Blink')
for x,r in [(261,15),(329,12)]:
    path([(x-r-2,153),(x,160),(x+r,154)],ink,138,4)

bpy.ops.object.camera_add(location=(0,-2600,0),rotation=(pi/2,0,0))
cam = bpy.context.object
scene.collection.objects.link(cam)
group.objects.unlink(cam)
scene.camera=cam
cam.data.type='ORTHO'
cam.data.clip_end=5000
cam.data.ortho_scale=512
bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection
for i,layer in enumerate(slots):
    offset = Vector(((i%5-2)*512,0,(1.5-i//5)*512))
    for ob in layer.objects:
        ob.location += offset
cam.data.ortho_scale=2560
assert len(slots) == 19
scene.render.filepath=str(root/'src'/'assets'/'Cast.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Cast.blend'))
bpy.ops.render.render(write_still=True)
