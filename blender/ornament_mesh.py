"""Blender mesh helpers for the interior, in local metric coordinates."""
from math import sin, cos, tau
import bpy
from mathutils import Vector as V
X=V((1,0,0))
Z=V((0,0,1))
def rgb(s):
    return V(tuple(((int(s[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)))

class Part:
    def __init__(self, name, rough=.72, metal=0):
        self.name, self.rough, self.metal = name, rough, metal
        self.v, self.f, self.c = [], [], []

    def point(self, p, color):
        self.v.append(tuple(p))
        self.c.extend((*color, 1))
        return len(self.v)-1

    def strip(self, rings, closed=True):
        for a,b in zip(rings,rings[1:]):
            for i in range(len(a) if closed else len(a)-1):
                j=(i+1)%len(a)
                self.f.append((a[i],a[j],b[j],b[i]))

    def tube(self, path, radii, color, n=5):
        rings=[]
        side=None
        for i,p in enumerate(path):
            t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            if side is None:
                side=Z if abs(t.z)<.92 else X
            side=(side-side.dot(t)*t).normalized()
            up=t.cross(side)
            r=radii[i] if isinstance(radii,list) else radii
            rings.append([self.point(p+r*(side*cos(tau*j/n)+up*sin(tau*j/n)),color) for j in range(n)])
        self.strip(rings)

    def lathe(self,p,profile,color,n=12):
        rings=[]
        for r,z,shade in profile:
            rings.append([self.point(p+V((r*cos(tau*i/n),r*sin(tau*i/n),z)),color*shade) for i in range(n)])
        self.strip(rings)

    def bead(self,p,r,color,n=8):
        self.lathe(p,[(.001*r,-r,.46),(.8*r,-.6*r,.66),(r,0,1),(.8*r,.6*r,1.08),(.001*r,r,1.2)],color,n)

    def build(self):
        me=bpy.data.meshes.new(self.name)
        me.from_pydata(self.v,[],self.f)
        me.update()
        if me.validate():
            raise ValueError(self.name+" contains invalid geometry")
        attr=me.color_attributes.new(name="Patina", type="FLOAT_COLOR",domain="POINT")
        attr.data.foreach_set("color",self.c)
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
        mat=bpy.data.materials.new(self.name)
        mat.use_nodes=True
        nodes=mat.node_tree.nodes
        paint=nodes.new("ShaderNodeVertexColor")
        paint.layer_name=attr.name
        paint.location=(-530,280)
        shader=nodes.get("Principled BSDF")
        mat.node_tree.links.new(paint.outputs["Color"],shader.inputs["Base Color"])
        shader.inputs["Metallic"].default_value=self.metal
        shader.inputs["Roughness"].default_value=self.rough
        me.materials.append(mat)
        o=bpy.data.objects.new(self.name,me)
        bpy.context.scene.collection.objects.link(o)
        return o

