"""Optional CPU mesh diagnostic (not a screenshot of WebGPU).
Usage:
  node tools/export_squiky_geometry.mjs /tmp/squiky-geometry
  blender -b --python tools/render_squiky_geometry.py -- /tmp/squiky-geometry/grasp.json /tmp/squiky-geometry/grasp.png
"""
import bpy,json,math,sys,os,base64
from array import array
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def xyz(p):return (p[0],-p[2],p[1])
map_cache={}
for i,d in enumerate(json.load(open(sys.argv[sys.argv.index('--')+1]))):
    vs=[xyz(d['positions'][j:j+3]) for j in range(0,len(d['positions']),3)]
    fs=[d['index'][j:j+3] for j in range(0,len(d['index']),3)]
    mesh=bpy.data.meshes.new(d['name']+str(i));mesh.from_pydata(vs,[],fs);mesh.update()
    ob=bpy.data.objects.new(d['name']+str(i),mesh);bpy.context.collection.objects.link(ob)
    for poly in mesh.polygons:poly.use_smooth=True
    # Matched world-space geometry and approximate solid base materials. No
    # browser textures or lighting are claimed in this diagnostic.
    ns=[xyz(d['normals'][j:j+3]) for j in range(0,len(d['normals']),3)]
    try:mesh.normals_split_custom_set_from_vertices(ns)
    except:pass
    mat=bpy.data.materials.new('preview'+str(i));mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF');base=d['color']
    if base==[1,1,1] and not d.get('emissive',False):base=[.85,.82,.77]
    bs.inputs['Base Color'].default_value=(*base,1)
    bs.inputs['Roughness'].default_value=d['roughness']
    for socket,value in [('Metallic',d.get('metalness',0)),('Coat Weight',d.get('clearcoat',0)),
                         ('Coat Roughness',d.get('clearcoatRoughness',.2)),('Sheen Weight',d.get('sheen',0)),
                         ('Sheen Roughness',d.get('sheenRoughness',.5)),('Sheen Tint',(*d.get('sheenColor',[1,1,1]),1))]:
        if socket in bs.inputs:bs.inputs[socket].default_value=value
    if d.get('emissive',False):
        bs.inputs['Emission Color'].default_value=(*base,1);bs.inputs['Emission Strength'].default_value=.5
    if d['vertexColors']:
        co=mesh.color_attributes.new(name='vColor',type='FLOAT_COLOR',domain='POINT')
        colors=d['vertexColors']
        for k,item in enumerate(co.data):item.color=(*colors[k*3:k*3+3],1)
        vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='vColor'
        mul=mat.node_tree.nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[1].default_value=(*base,1)
        mat.node_tree.links.new(vc.outputs['Color'],mul.inputs[2]);mat.node_tree.links.new(mul.outputs[0],bs.inputs['Base Color'])
    # Optional actual generated material maps. The Cycles lighting and BSDF
    # remain approximate; browser-only canvas textures are not included.
    if d.get('maps'):
        uv=mesh.uv_layers.new(name='VaneUV')
        for loop in mesh.loops:
            j=2*loop.vertex_index;uv.data[loop.index].uv=d['uvs'][j:j+2]
        nodes=mat.node_tree.nodes;links=mat.node_tree.links
        for field,info in d['maps'].items():
            key=info['id']
            if key not in map_cache:
                img=bpy.data.images.new('surface_'+field,width=info['width'],height=info['height'],alpha=True)
                img.colorspace_settings.name='sRGB' if info['srgb'] else 'Non-Color'
                img.pixels.foreach_set(array('f',(x/255 for x in base64.b64decode(info['pixels']))))
                map_cache[key]=img
            tex=nodes.new('ShaderNodeTexImage');tex.image=map_cache[key];tex.extension='EXTEND'
            if field=='map':
                if d.get('vertexColors'):
                    links.new(tex.outputs['Color'],mul.inputs[1])
                else:links.new(tex.outputs['Color'],bs.inputs['Base Color'])
            elif field=='normalMap':
                nm=nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=d.get('normalScale',1)
                links.new(tex.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],bs.inputs['Normal'])
            elif field=='roughnessMap':
                rm=nodes.new('ShaderNodeMath');rm.operation='MULTIPLY';rm.inputs[1].default_value=d['roughness']
                links.new(tex.outputs['Color'],rm.inputs[0]);links.new(rm.outputs[0],bs.inputs['Roughness'])
    mesh.materials.append(mat)
def point(ob,pos):ob.rotation_euler=(Vector(pos)-ob.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=6)
plane=bpy.context.object;plane.location.z=.0015;mat=bpy.data.materials.new('perch');mat.diffuse_color=(.14,.11,.08,1);plane.data.materials.append(mat)
scene=bpy.context.scene
def area(name,pos,energy,color,size):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.color=color;data.shape='DISK';data.size=size
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=pos;point(o,(0,0,.13))
area('Key',(-.55,-.12,.8),42,(1,.89,.73),.52)
area('Fill',(.45,.3,.45),22,(.77,.86,1),.6)
area('Rim',(-.2,.95,.5),38,(1,.84,.66),.4)
portrait='--detail' in sys.argv[sys.argv.index('--')+3:]
bpy.ops.object.camera_add(location=(.58,-.27,.30) if portrait else (.55,.33,.27))
cam=bpy.context.object;point(cam,(.038,-.045,.173) if portrait else (.015,-.015,.13))
cam.data.type='ORTHO';cam.data.ortho_scale=.238 if portrait else .59;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.view_settings.exposure=-.65
scene.world.color=(.11,.11,.11)
scene.render.resolution_x=760 if portrait else 680;scene.render.resolution_y=760 if portrait else 580;scene.render.resolution_percentage=100
scene.render.filepath=sys.argv[sys.argv.index('--')+2]
bpy.ops.render.render(write_still=True)
