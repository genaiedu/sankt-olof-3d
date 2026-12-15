"""Build distance meshes without changing the editable church or the GLB.

node blender/retables.mjs <input.json>
python blender/retables.py <input.json> src/generated/retables-lod.json
Use Blender's bpy module, or blender -b -t 2 -P blender/retables.py -- <input> <output>.
"""
import json
from pathlib import Path
import sys
import bpy

source, target = map(Path, sys.argv[-2:])
panels = json.loads(source.read_text(encoding="utf-8"))
result = {}
before = after = 0


def reduce_panel(name, panel):
    # The simplifier only uses Euclidean distances, so we keep the viewer's
    # Y-up frame. Do not apply a second axis conversion on import.
    data = bpy.data.meshes.new(name)
    p, uv, idx = (panel[k] for k in ("p", "uv", "i"))
    verts = [p[i:i+3] for i in range(0, len(p), 3)]
    tris = [idx[i:i+3] for i in range(0, len(idx), 3)]
    data.from_pydata(verts, [], tris)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new("Distant relief", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = 0.085
    mod.use_collapse_triangulate = True
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = obj.evaluated_get(graph).data
    mesh.calc_loop_triangles()
    # Reproject the reduced vertices onto the original photograph. Blender
    # may move a corner off the old grid when it collapses an edge. UVs must
    # stay locked to the panel, especially on the two angled wings.
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    from mathutils import Vector
    tree = BVHTree.FromPolygons(verts, tris, all_triangles=True)
    pos, tex, faces = [], [], []
    for vert in mesh.vertices:
        point, _, face, _ = tree.find_nearest(vert.co)
        ids = tris[face]
        world = [Vector(verts[k]) for k in ids]
        paint = [Vector((uv[2*k], uv[2*k+1], 0)) for k in ids]
        sample = barycentric_transform(point, *world, *paint)
        pos.extend(round(c, 5) for c in vert.co)
        tex.extend(round(c, 6) for c in sample.xy)
    for tri in mesh.loop_triangles:
        faces.extend(tri.vertices)
    assert 0 < len(faces) < len(idx) * .15 and max(faces) < len(pos)//3
    assert all(0 <= t <= 1 for t in tex)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(data)
    return dict(p=pos, uv=tex, i=faces)


for name, panel in panels.items():
    result[name] = reduce_panel(name, panel)
    before += len(panel["i"])//3
    after += len(result[name]["i"])//3
assert len(result) == 24
assert all(f"Hochaltar · Figurengruppe {i}" in result for i in range(1, 17))
target.parent.mkdir(exist_ok=True, parents=True)
target.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False), encoding="utf-8")
print("Blender", bpy.app.version_string, "retables:", before, "->", after,
      "triangles in", len(result), "panels")
