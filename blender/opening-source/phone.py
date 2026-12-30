# A phone on its own, on nothing, turned a little: python phone.py name turn tilt
import sys,json,math
name,turn,tilt=sys.argv[1],float(sys.argv[2]),float(sys.argv[3])
sys.argv=['x','none','900','1500','48','/tmp/cut/','0']
src=open('/tmp/op/sets.py').read().split('\n'); g=src.index(next(l for l in src if l.startswith('def rslab'))); e=src.index(next(l for l in src if l.startswith('def wood')))
exec('\n'.join(src[:64]+src[g:e]))
from bpy_extras.object_utils import world_to_camera_view
sc.render.film_transparent=True; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.4
D=device(.0735,390/848,.0125,.0085,.0026,mat('ti','#a9a49c',.24,1),(0,0,-.077),90+tilt,turn,'#050505')
btn=mat('btn','#a9a49c',.3,1)
for s,y,h in ((1,.105,.017),(-1,.118,.011),(-1,.098,.011)):
    rslab(.0016,h,.0007,.0022,btn,D['obj'],(s*.0371,y,-.0052),.0004)
world('#ffffff',.5)
for a in (((-.5,-.15,.25),(0,0,0),6,.25,'#ffffff',.6),((.5,-.1,.1),(0,0,0),7,.18,'#ffffff',.7),((0,-.2,.6),(0,0,0),3,.5)): light('AREA',*a)
cam((0,-.62,0),(0,0,0),50); d=sc.camera.data; d.sensor_fit='VERTICAL'; d.sensor_height=24; d.lens=24/ (.172/.62) ; d.clip_start=.01
bpy.context.view_layer.update()
json.dump([[p.x,1-p.y] for p in (world_to_camera_view(sc,sc.camera,D['obj'].matrix_world@Vector(q)) for q in D['corners'])],open(f'/tmp/cut/{name}.json','w'))
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'/tmp/cut/{name}.png'; bpy.ops.render.render(write_still=True)
