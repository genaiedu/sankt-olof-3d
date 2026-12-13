"""Model the reusable seasonal details. Run this saved file in Blender.
All parts are exported at a local origin. The scene being edited is preserved.
"""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from random import Random
import sys
import bpy
from mathutils import Vector as V

text = getattr(bpy.context.space_data, 'text', None)
path = bpy.path.abspath(text.filepath) if text and text.filepath else __file__
directory = Path(path).resolve().parent
sys.path.insert(0,str(directory))
try:
    from ornament_mesh import Part, rgb
finally:
    sys.path.pop(0)
assert (directory/'ornament_mesh.py').is_file()
rng=Random(9723)
parts=[]
def piece(name,rough=.62,metal=0):
    obj=Part('Year_'+name,rough,metal)
    parts.append(obj)
    return obj
X,Y,Z,O=[V(v) for v in [(1,0,0),(0,1,0),(0,0,1),(0,0,0)]]
white=rgb('fffdfa')
gold=rgb('dbab55')
bark=rgb('715137')
green=rgb('638344')
def stem(q,a,b,r,c,fac=.61,n=5):
    q.tube([a,b],[r,r*fac],c,n)
def turn(q,p,profile,c,n=18):
    q.lathe(p,profile,c,n)
def radial(a):
    return X*cos(a)+Y*sin(a)
def blade(q,p,d,w,bend,col,n=4,ridge=.2):
    # Curved blade with an axial crease, a folded edge and a raised tip.
    rows=[]
    for i in range(n+1):
        t=i/n
        edge=(.032+.975*sin(pi*t)**.73)*(1+.18*t)
        b=p+d*t+bend*(t*t)
        rows.append([q.point(b+w*s*edge+Z*(ridge*w.length*(1-abs(s))*edge),
                   col*((.52+.46*t)*(.92 if s<0 else 1))) for s in [-1,0,1]])
    q.strip(rows,False)
def petal(q,a,start,length,width,rise,dip,col,steps=4,base=O):
    d=radial(a)
    w=radial(a+pi/2)
    rows=[]
    for i in range(steps+1):
        t=i/steps
        b=base+d*(start+t*length)+Z*(rise*t-dip*t*t)
        extent=width*(.073+.94*sin(pi*t**1.37)**.63)
        rows.append([q.point(b+w*s*extent+Z*(s*s*extent*.34+.029*sin(a*7+t*pi)),
                            col*(.52+.48*t)*(.96+.04*s)) for s in [-1,0,1]])
    q.strip(rows,False)
# Faces point up. The viewer orients them to the individual stems.
for name,count,length,width,rise,dip in [('Lily',6,1,.31,1.3,1.02),('Rose',8,.88,.435,.84,.48),
                                        ('Cornflower',12,.91,.195,.51,.28),('Daisy',13,.95,.132,.52,.57)]:
    q=piece(name)
    for i in range(count):
        a=tau*i/count
        petal(q,a,.048,length*(.93+.07*rng.random()),width,rise,dip,white*(1-.12*(i%2)))
    if name=='Rose':
        for k in range(2):
            for i in range(6-k):
                petal(q,tau*i/(6-k)+k*.74+.31,.02,.56-.255*k,.32-.102*k,1.21,.51-.13*k,white*(.94-k*.11))
    if name=='Lily':
        for i in range(6):
            a=tau*i/6
            b=radial(a)*.262+Z*(.67+.12*sin(2*a))
            stem(q,Z*.025,b,.019,rgb('ffda83'))
            q.bead(b,.056,rgb('d57621'),6)
    q.bead(Z*(.65 if name=='Rose' else .13),.18 if name!='Daisy' else .244,
           white*.72 if name=='Rose' else rgb('ffc253'),9)
q=piece('Leaf')
blade(q,-Z,Z*1.95,X,Y*.58,white,6)
q=piece('Vase',.29,.68)
turn(q,O,[(.001,0,.61),(.113,0,.7),(.119,.01,.97),(.111,.029,1),(.083,.034,.6),
          (.068,.046,.83),(.093,.069,1),(.102,.116,.94),(.09,.153,.87),(.063,.174,.67),
          (.064,.189,.82),(.082,.201,1),(.083,.215,.92),(.068,.218,1.04),(.06,.206,.38),
          (.053,.145,.29),(.001,.144,.16)],gold,32)
for i in range(18):
    u=radial(tau*i/18)
    q.tube([u*.075+Z*.048,u*.101+Z*.094,u*.1+Z*.123,u*.078+Z*.166],.0032,white*.82,5)
# Folded satin loops and swallowtail cuts. -X faces the nave.
q=piece('Ribbon',.46)
for s in [-1,1]:
    rows=[]
    for i in range(15):
        t=i/14
        b=Y*(s*.158*sin(pi*t))+Z*(.035*sin(tau*t)+.034*sin(pi*t))-X*(.023+.042*sin(tau*t))
        rows.append([q.point(b+Z*u*(.016+.022*sin(pi*t))+X*(u*u*.009),
                             white*(.63+.27*cos(u*3+t*4)**2)) for u in [-1,-.5,0,.5,1]])
    q.strip(rows,False)
    rows=[]
    for i in range(13):
        t=i/12
        b=Y*(s*(.023+.115*t+.022*sin(t*5)))-Z*(t*(.398+.036*s))-X*(.014+.034*sin(4*t))
        rows.append([q.point(b+Y*(.038*u)+Z*(.036*(1-abs(u))*t**9)+X*(.009*cos(4*u+6*t)),
                             white*(.72+.24*cos(3*u+4*t))) for u in [-1,-.5,0,.5,1]])
    q.strip(rows,False)
q.bead(-X*.047,.032,white*.9,12)
# Fir boughs, needles and ornaments. Local +X is the branch axis.
q=piece('Fir')
stem(q,O,X,.031,rgb('684932'),.18)
for j in range(9):
    t=.03+.096*j
    for s in [-1,1]:
        a=X*t
        d=X*(.16+.1*(1-t))+Y*(s*(.28-.18*t))+Z*(.054+.024*sin(j))
        stem(q,a,a+d,.017,rgb('24523a'),.31,4)
        for k in range(8):
            b=a+d*(k/8)
            e=V((.098,.041*s,.036)) if k%2 else V((-.019,s*.095,.068))
            c=rgb(['31633d','497e50','23452f','527549'][(j+k)%4])
            l=q.point(b-X*.027,c*.61); r=q.point(b+X*.028,c*.72)
            h=q.point(b+e*(.82+.31*rng.random()),c)
            q.f.append((l,r,h))
q=piece('Bauble',.24,.42)
turn(q,O,[(.01,-1,.37),(.49,-.87,.63),(.87,-.51,.79),(1,0,.85),(.88,.49,.95),
          (.5,.865,.98),(.195,.97,.83),(.015,.99,.73)],white,14)
turn(q,O,[(.24,.86,.75),(.24,1.09,1),(.086,1.1,.89),(.03,1.3,.82)],gold,10)
q=piece('Star',.22,.71)
for s in (-1,1):
    hub=q.point(X*(s*.044),white)
    ids=[q.point((Y*cos(i*pi/8)+Z*sin(i*pi/8))*(.178 if i%2==0 else .058),
                 gold*(.71+.28*(i%2))) for i in range(16)]
    for i in range(16):
        tri=(hub,ids[i],ids[(i+1)%16])
        q.f.append(tri if s>0 else tri[::-1])
q=piece('Ear')
for i in range(12):
    a=i*2.4
    b=Z*(.011*i-.063)
    e=radial(a)*.012+Z*.021
    q.bead(b+e*.49,.0075,white,5)
    stem(q,b+e*.61,b+e*1.6,.0011,white*.94,.08,3)
q=piece('Apple',.37)
turn(q,O,[(.001,-.73,.46),(.48,-.88,.64),(.87,-.52,.8),(1,.09,.92),
          (.931,.57,.99),(.57,.917,1),(.18,.79,.78),(.001,.66,.46)],white,14)
stem(q,Z*.68,Z*1.24+X*.085,.054,bark)
blade(q,Z*1.1,Y*.83,X*.19,-Z*.15,green,3)
q=piece('Lamp',.32,.37)
turn(q,O,[(.001,0,.53),(.061,0,.81),(.061,.012,1),(.05,.022,.78),
          (.054,.091,1),(.062,.098,1),(.062,.108,.82),(.044,.109,.91),(.043,.079,.62),(.001,.079,.38)],rgb('b43125'),18)
for i in range(10):
    a=radial(i*tau/10)*.053
    stem(q,a+Z*.016,a+Z*.101,.0026,gold,1,4)
turn(q,O,[(.061,.101,.83),(.062,.11,1),(.047,.114,.94)],gold)
# Optimised terminal shoots. The silhouette stays fixed across changes of date.
for name,n in [('Ash',7),('Whitebeam',5),('Bud',3)]:
    q=piece(name,.83)
    stem(q,O,X*.24+Z*.09,.004,bark,.41,4)
    for i in range(n):
        t=.19+i*.78/(n-1)
        b=(X*.24+Z*.09)*t
        s=1 if i%2 else -1
        if name=='Bud':
            end=b+Y*s*.048+Z*.058
            stem(q,b,end,.0029,bark,.45,3)
            q.bead(end,.008,rgb('3e2d25'),4)
        else:
            d=X*.065+Y*(s*.109)+Z*(.016+.027*sin(i))
            if i==n-1:d=X*.13+Z*.044
            v=V((-d.y,d.x,0)).normalized()
            blade(q,b,d,v*(.032 if name=='Ash' else .057),-Z*.026,white*(.86+.12*rng.random()),3,.26)
q=piece('Fruit')
for j in range(6):
    a=radial(j*2.4)*(.024+.017*(j%2))-Z*(.045+.018*sin(j))
    stem(q,O,a,.0021,bark,.63,3)
    q.bead(a,.015,rgb('d54c25'),5)
q=piece('Fall')
blade(q,O,X*.116,Y*.046,Z*.006,white,4,.21)
stem(q,-X*.036,O,.002,bark,.87,3)
q=piece('Corymb')
for j in range(5):
    a=radial(tau*j/5)*.043+Z*(.04+.012*cos(j))
    stem(q,O,a,.0027,green,.48,3)
    for k in range(5):
        d=radial(tau*k/5)
        ids=[q.point(a,white*.57),q.point(a+d*.029+Z*.006,white),q.point(a+radial(tau*k/5+.79)*.025+Z*.012,white*.91)]
        q.f.append(tuple(ids))
    q.bead(a+Z*.004,.009,gold,4)
q=piece('Catkin')
for j in range(5):
    a=radial(j*2.4)*.027+Z*(.056+.017*sin(j))
    stem(q,O,a,.002,green,.51,3)
    for k in range(3):q.bead(a-Z*k*.009,.009,rgb('784255'),4)
saved=list(bpy.context.selected_objects)
layer=bpy.context.view_layer
active=layer.objects.active
created=[]
try:
    for obj in saved:obj.select_set(False)
    for p in parts:
        o=p.build()
        created.append(o)
        assert o.name==p.name
        o.select_set(True)
    layer.objects.active=created[0]
    layer.update()
    result=bpy.ops.export_scene.gltf(filepath=str(directory/'seasons.raw.glb'),export_format='GLB',use_selection=True,
            export_yup=True,export_vertex_color='ACTIVE',export_materials='EXPORT',export_animations=False,
            export_cameras=False,export_lights=False)
    assert 'FINISHED' in result
finally:
    for obj in created:
        mesh=obj.data
        mat=mesh.materials[0]
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(mesh)
        if not mat.users:bpy.data.materials.remove(mat)
    for obj in saved:obj.select_set(True)
    layer.objects.active=active
