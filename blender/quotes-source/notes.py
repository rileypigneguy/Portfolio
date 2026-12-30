# The two clients' own scenes with a note standing beside the device (way 6). Same camera as scene.py, so the screen corners in script.js still fit.
import sys,os
W,SPP,out=sys.argv[-3:]; name=sys.argv[-4]; sys.argv=['x',name,W,SPP,out]
s=open('/home/user/Portfolio/blender/scene-source/scene.py').read()
k="# light through a window"; assert k in s
mine='''
def note(x,y,turn,w,h,lean=17):
    p=bpy.data.objects.new('note',None); C.objects.link(p); p.location=(x,y,.0); p.rotation_euler=(math.radians(90-lean),0,math.radians(turn))
    m=mat('note',(1,1,1),.75); n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load('/tmp/qc/s/note-'+name+'.png'); m.node_tree.links.new(n.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    edge=mat('noteb',(.92,.90,.85),.8)
    rr(w,h,.015,.022,edge,p,(0,h/2,-.024),.004)
    me=bpy.data.meshes.new('n'); me.from_pydata([(-w/2+.004,.004,0),(w/2-.004,.004,0),(w/2-.004,h-.004,0),(-w/2+.004,h-.004,0)],[],[(0,1,2,3)]); uv=me.uv_layers.new()
    for l,c in zip(uv.data,((0,0),(1,0),(1,1),(0,1))): l.uv=c
    me.materials.append(m); o=bpy.data.objects.new('n',me); C.objects.link(o); o.parent=p
    # its back leg, folded like a tent card
    q=bpy.data.objects.new('noteq',None); C.objects.link(q); q.location=(x-math.sin(math.radians(turn))*h*math.sin(math.radians(lean))*2,y+math.cos(math.radians(turn))*h*math.sin(math.radians(lean))*2,0); q.rotation_euler=(math.radians(90+lean),0,math.radians(turn)); rr(w,h,.015,.022,edge,q,(0,h/2,0),.004)
note(*{'danielle':(2.05,1.05,3,1.62,1.166),'sound':(3.55,.35,-6,1.62,1.166)}[name])
'''
s=s.replace(k,mine+k,1).replace("aperture_fstop=SC['f']","aperture_fstop=1.3 if name=='danielle' else .6")
exec(compile(s,'notes','exec'))
