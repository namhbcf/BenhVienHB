"""Bake selected existing Blender facades into small indexed GLB meshes for Three.js.
Run with Blender 5.3 in background on blender/bv_hoa_binh_thucte.blend.
Does not save changes to the source file.
"""
import bpy
from shutil import copyfile
import json
import struct
from pathlib import Path
from collections import defaultdict
from mathutils import Matrix, Vector


output = Path(__file__).resolve().parents[1] / 'public' / 'models'
output.mkdir(exist_ok=True)
# Bring in the utility models by fitting each assembly to the
# corresponding directory parcel. Blender and the website use opposite X axes.
utility_groups = {
    'Pump': 'TB', 'WaterLeg': 'TB', 'Oxy': 'GAS',
    'Generator': 'TD', 'GenVent': 'TD', 'GenExhaust': 'TD', 'Gen': 'TD',
}
utility_fit = {
    'TB': Matrix.Translation((32, -88, 0)) @ Matrix.Diagonal((0.73,0.84,0.86,1)) @ Matrix.Translation((-22.75,88,0)),
    'GAS': Matrix.Translation((2.5,0,0)),
    'TD': Matrix.Translation((-4,-88,0)) @ Matrix.Diagonal((0.63,1,1,1)) @ Matrix.Translation((27.5,86.5,0)),
}
sign_dir = output/'signs'
sign_dir.mkdir(exist_ok=True)
for sign in ['oxy_tram02','transformer','pharmacy','hienmau','bao_ve','pccc','truyen_nhiem']:
    copyfile(Path(bpy.data.filepath).parent/'textures'/f'sign_{sign}.png', sign_dir/f'{sign}.png')
groups = defaultdict(list)
deps = bpy.context.evaluated_depsgraph_get()
for obj in bpy.context.scene.objects:
    key = obj.name.split('_')[0]
    if obj.name.startswith(('Oxy_Sign', 'Substation_Sign')):
        continue
    if obj.name.startswith('Water_Tank_'):
        key = 'TB'
    if obj.name == 'Substation_Cabinet':
        key = 'TD'
    key = utility_groups.get(key,key)
    if key not in {'GAS','TB','TD','B3','B6','B7','B8','A1','A5','B18','B12','Play'} or obj.type not in {'MESH','FONT','CURVE'}:
        continue
    # Replace the wide loading platform with the narrower B8 stair entrance.
    if obj.name.startswith(('B8_Portico_', 'B8_PCol_', 'B8_Hedge_', 'B8_RedSteps', 'B8_GlassStair_Side')):
        continue
    # Rolling doors and awning are detailed in fieldParking.ts
    if key == 'B18' and obj.name not in {'B18_Main_Body','B18_BlueBand','B18_Sign'}:
        continue
    if obj.hide_render or obj.name.startswith(('B3_Map_Board','B3_LED','B3_N_','B3_Pilaster','B3_Flag_','A1_Sign_CapCuu','A5_Medlatec')):
        continue
    if obj.name.startswith('B7_N_') and abs(obj.location.x-3.2) < 9.5 and obj.location.z < 7.35:
        continue
    groups[key].append(obj)

doc = dict(asset=dict(version='2.0', generator='BVHB exterior bake'), scene=0,
           scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[],
           materials=[dict(doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=0.79))])
binary = bytearray()

def buffer(data, fmt, dtype, shape, count, **params):
    while len(binary) % 4:
        binary.append(0)
    payload = struct.pack('<' + str(len(data)) + fmt, *data)
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(payload)))
    binary.extend(payload)
    doc['accessors'].append(dict(bufferView=len(doc['bufferViews'])-1,componentType=dtype,
                                 type=shape,count=count,**params))
    return len(doc['accessors'])-1

for name, objects in sorted(groups.items()):
    verts, normals, colors, indices, keys = [], [], [], [], {}
    for obj in objects:
        mat = obj.active_material
        bsdf = mat.node_tree.nodes.get('Principled BSDF') if mat and mat.node_tree else None
        rgb = bsdf.inputs['Base Color'].default_value[:3] if bsdf else (.6,.6,.6)
        # Desaturate the turquoise glazing to match overcast field footage.
        if mat and 'Glass' in mat.name and rgb[1] > rgb[0]*1.5:
            rgb = (0.062, 0.086, 0.093)
        if 'RoofCap' in obj.name:
            rgb = (.36, .37, .36)
        color = tuple(round(min(1, max(0,x))*255) for x in rgb)
        ev = obj.evaluated_get(deps)
        mesh = ev.to_mesh()
        mesh.calc_loop_triangles()
        m = ev.matrix_world
        if name in utility_fit:
            m = utility_fit[name] @ m
        if obj.name == 'B3_Sign_Top':
            m = m.copy()
            m.translation = Vector((16.9,54.59,15.68))
            m = m @ Matrix.Diagonal((0.66,0.66,0.66,1))
        if obj.name == 'B8_Sign_N':
            m = m.copy()
            m.translation = Vector((48.4, 15.85, 4.43))
            m = m @ Matrix.Diagonal((0.65,0.65,0.65,1))
        if obj.name == 'B8_Sign_Side':
            m = m.copy()
            m.translation = Vector((73.46, 6.95, 5.35))
        if obj.name.startswith('Play_Post_'):
            # Incline each support from its original foot to the end of the top rail.
            foot = Vector((m.translation.x, m.translation.y, 0))
            span = Vector((foot.x, -11.5, 2.48)) - foot
            rotation = Vector((0, 0, 1)).rotation_difference(span).to_matrix().to_4x4()
            m = Matrix.Translation(foot + span / 2) @ rotation @ Matrix.Diagonal((1,1,span.length/2.5,1))
        nm = m.to_3x3().inverted_safe().transposed()
        for triangle in mesh.loop_triangles:
            n = (nm @ triangle.normal).normalized()
            normal = tuple(round(v,4) for v in (-n.x,n.z,n.y))
            for idx in triangle.vertices:
                p = m @ mesh.vertices[idx].co
                # Keep the internal road and the pedestrian strip clear.
                dx = -2.6 if name == 'Play' and p.x > 3.5 else 0
                dz = 5.4 if name == 'Play' else 0
                point = tuple(round(v,4) for v in (-p.x+dx,p.z,p.y+dz))
                token = (point,normal,color)
                if token not in keys:
                    keys[token] = len(keys)
                    verts.extend(point)
                    normals.extend(normal)
                    colors.extend((*color,255))
                indices.append(keys[token])
        ev.to_mesh_clear()
    lo = [min(verts[j::3]) for j in range(3)]
    hi = [max(verts[j::3]) for j in range(3)]
    print(name,len(objects),len(keys),lo,hi)
    pos = buffer(verts,'f',5126,'VEC3',len(keys),min=lo,max=hi)
    norm = buffer(normals,'f',5126,'VEC3',len(keys))
    col = buffer(colors,'B',5121,'VEC4',len(keys),normalized=True)
    ind = buffer(indices,'H',5123,'SCALAR',len(indices))
    doc['scenes'][0]['nodes'].append(len(doc['nodes']))
    doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
    doc['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=pos,NORMAL=norm,COLOR_0=col),indices=ind,material=0)]))

while len(binary)%4:
    binary.append(0)
doc['buffers']=[dict(byteLength=len(binary))]
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
with (output/'hospital-field.glb').open('wb') as out:
    out.write(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON'))
    out.write(header)
    out.write(struct.pack('<I4s',len(binary),b'BIN\x00'))
    out.write(binary)
