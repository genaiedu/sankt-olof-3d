"""Model reusable furnishings at their true scale in Blender. Local front is -Y.
Only these newly created meshes are exported. No edits to the master church."""
from math import sin, cos, pi, tau, sqrt
from random import Random
from pathlib import Path
import sys
import bpy
from mathutils import Vector as V
text=getattr(bpy.context.space_data,'text',None)
path=bpy.path.abspath(text.filepath) if text and text.filepath else __file__
out=Path(path).resolve().parent
assert (out.parent/'src/instruments.js').is_file()
sys.path.insert(0,str(out))
try:
    from ornament_mesh import Part,rgb
finally:
    sys.path.pop(0)
X,Y,Z,O=[V(v) for v in [(1,0,0),(0,1,0),(0,0,1),(0,0,0)]]
gold=rgb('d7aa62')
bronze=rgb('946033')
ivory=rgb('d3c6a1')
oak=rgb('915836')
iron=rgb('50473b')
pew=rgb('415d57')
parts=[]
def piece(name,r=.57,m=0):
    p=Part(name,r,m)
    parts.append(p)
    return p
def ring(q,p,r,g,c,n=20,k=5):
    q.tube([p+r*V((cos(tau*i/n),sin(tau*i/n),0)) for i in range(n+1)],g,c,k)
def oval(q,p,w,h,r,c,n=20,k=5):
    q.tube([p+X*(w*cos(tau*i/n))+Z*(h*sin(tau*i/n)) for i in range(n+1)],r,c,k)
def profile(q,p,radial,c,steps=24):
    q.lathe(p,[(r,z,l) for r,z,l in radial],c,steps)

# Softly broken rim, battered shaft, matte cut marks and a darker hollow.
stone=piece('Basin',.89)
cross=[(.002,.006),(.265,.006),(.287,.021),(.296,.043),(.292,.102),(.28,.126),
       (.219,.17),(.19,.207),(.179,.241),(.179,.294),(.19,.312),(.19,.334),
       (.184,.344),(.204,.364),(.235,.48),(.275,.58),(.305,.614),(.326,.62),
       (.339,.651),(.343,.922),(.337,1.006),(.325,1.024),(.288,1.029),(.264,1.024),
       (.253,1.006),(.249,.938),(.236,.866),(.205,.811),(.156,.778),(.086,.764),(.002,.762)]
rng=Random(1193)
grid=[]
for i,((r,h),(rr,hh)) in enumerate(zip(cross,cross[1:])):
    n=max(1,round(((rr-r)**2+(hh-h)**2)**.5/.023))
    for j in range(n):
        grid.append((r+(rr-r)*j/n,h+(hh-h)*j/n,i))
grid.append((*cross[-1],30))
rows=[]
for r,z,idx in grid:
    row=[]
    for i in range(112):
        a=tau*i/112
        grain=rng.uniform(-1,1)
        wear=sin(9*a+.61*z)*.002+cos(27*a-2*z)*.0015+.0011*grain
        f=1+.009*sin(7*a+.5*z)+.005*sin(15*a-3*z)+.006*cos(23*a+5*z)
        d=r*f+min(1,r/.07)*wear
        lip=max(0,1-abs(z-1.024)/.055)
        chip=max(0,cos(13*a+.7)+.77*sin(19*a)-1.22)
        p=V((d*cos(a),d*sin(a),z+wear*min(1,z*4)-chip*.012*lip))
        fleck=sin(7*a+17*z+.9*sin(a*22))*cos(17*a+z*13)
        shade=(1+.09*grain+.105*fleck+.047*cos(51*a-z*4))*(.83 if z<.344 else 1)
        if idx>=24: shade*=.47+.53*min(1,max(0,(z-.76)/.247))
        row.append(stone.point(p,rgb('97908a')*shade))
    rows.append(row)
stone.strip(rows)
stone.f.extend([tuple(rows[0][::-1]),tuple(rows[-1])])

# Painted joinery. The recessed inner lips leave the historic panel visible.
def frame(q,w,h,c,depth):
    rings=[]
    for inset,y,shade in [(0,0,.46),(.002,.004,.72),(.005,.007,1.12),
                           (.012,.008,1),(.016,.006,.74),(.019,.011,1.24),
                           (.022,.008,.91),(.029,.002,.43)]:
        a,b=w/2-inset,h/2-inset
        pts=[]
        for x,z in [(a,b),(-a,b),(-a,-b),(a,-b)]:
            pts.append(q.point(V((x,-y*depth,z)),c*shade))
        rings.append(pts)
    q.strip(rings)
end=piece('PewEnd',.67)
frame(end,.615,.774,ivory,.82)
for s in (-1,1):
    for k in (-1,1):
        p=X*.276*s+Z*.355*k-Y*.007
        end.bead(p,.0088,rgb('a3895c'),7)
    p=X*(s*.301)
    end.tube([p+Z*z-Y*.005 for z in [-.29,-.27,-.245,.245,.27,.29]],[.003,.009,.006,.006,.009,.003],ivory,6)
    for z in [-.28,.28]:
        end.bead(p+Z*z-Y*.008,.009,pew,6)
# Beaded piping around the actual cushion footprint.
seam=piece('Piping',.84)
pts=[]
for i in range(4):
    a=pi*.5*i
    for j in range(5):
        t=a+j*pi/8
        pts.append(V((.182*(1 if i in (0,3) else -1)+.027*cos(t),.922*(1 if i<2 else -1)+.027*sin(t),0)))
seam.tube(pts+[pts[0]],.0036,rgb('c2695e'),5)
rail=piece('RailPanel',.54)
frame(rail,.917,.37,oak,1.5)
for s in (-1,1):
    rail.tube([V((s*.449,-.013,z)) for z in [-.155,.155]],.0048,rgb('c09257'),6)
    for u in (-1,1):
        rail.bead(X*.444*s-Y*.014+Z*.168*u,.008,bronze,7)

# Turned shafts, shoulders, ferrules and reflectors for the lights.
cup=piece('Cup',.29,.74)
profile(cup,O,[(.023,-.067,.48),(.036,-.052,.74),(.032,-.046,.92),(.029,-.039,.64),
              (.056,-.03,.82),(.083,-.022,1),(.098,-.017,.76),(.105,-.006,1.08),
              (.103,.019,1.19),(.097,.024,1.45),(.089,.021,1.13),(.082,.018,.8),
              (.046,.018,.67),(.036,.024,1),(.034,.059,1.23),(.029,.063,1.52),(.023,.061,.9)],gold,22)
boss=piece('Pendant',.28,.68)
profile(boss,O,[(.003,-.196,.66),(.037,-.172,1),(.051,-.144,.88),(.035,-.112,.63),
                (.069,-.101,.77),(.077,-.081,1.28),(.062,-.069,.86),(.087,-.044,.72),
                (.113,-.008,1),(.109,.015,1.21),(.075,.066,.74),(.047,.085,1.2),(.023,.091,.8)],gold,20)
for i in range(8):
    a=tau*i/8
    boss.tube([V((r*cos(a),r*sin(a),z)) for r,z in [(.038,-.112),(.064,-.07),(.108,-.028),(.115,0),(.09,.046),(.047,.084)]],
              [.003,.005,.009,.01,.006,.002],gold*1.17,5)
crown=piece('Chandelier',.31,.71)
for z,r in [(-.835,.161),(-.604,.241),(-.357,.145),(-.214,.095),(.21,.081),(.38,.115),(.519,.068)]:
    ring(crown,Z*z,r,.011,gold,28)
for z in [-.29,.255,.449]:
    profile(crown,Z*z,[(.058,-.064,.4),(.081,-.049,.77),(.109,-.036,1),(.09,-.014,.86),
                       (.12,0,1.24),(.108,.026,.87),(.076,.043,.71),(.058,.068,1.1)],gold,18)
for i in range(8):
    u=X*cos(tau*i/8)+Y*sin(tau*i/8)
    # Pair of swept volutes, all feet set directly on the existing brass arm.
    for sign in [1,-1]:
        path=[]
        for j in range(25):
            t=j/24
            a=1.48+t*5.42
            r=(.187-.136*t)
            path.append(u*(.40+sign*(.01+r*cos(a)))+Z*(-.245-r*sin(a)))
        crown.tube(path,[.015-.007*j/24 for j in range(25)],gold,5)
        crown.bead(path[-1],.017,bronze,6)
    crown.tube([u*r+Z*z for r,z in [(.05,.46),(.12,.52),(.19,.64),(.254,.697),(.301,.65),(.274,.57),(.242,.61)]],.013,gold,5)
chain=piece('Chain',.52,.42)
for j in range(10):
    v=X if j%2 else Y
    chain.tube([v*.030*cos(tau*k/12)+Z*(.063*sin(tau*k/12)+j*.10+.05) for k in range(13)],.007,rgb('5b5142'),5)

# Organ. The ivory knobs retain blank faces because the registration
# cannot be read with confidence in the references.
pipe=piece('PipeCollar',.24,.79)
profile(pipe,O,[(.99,-.22,.58),(1.029,-.19,.96),(1.067,-.12,1.14),
                (1.072,.048,1.16),(1.04,.138,1.29),(.997,.176,.96)],rgb('d8d5c9'),22)
pull=piece('Stop',.35,.38)
profile(pull,O,[(.018,-.015,.47),(.026,-.012,.72),(.028,-.007,1),(.027,.001,1.26),
                (.025,.003,1),(.022,.002,.68),(.019,.003,1.2)],gold,22)
profile(pull,O,[(.019,.001,.89),(.019,.003,1),(.016,.004,1.06),(.001,.004,1.04)],ivory,22)
stop=piece('StopPlate',.42,.59)
frame(stop,.303,.366,rgb('b38246'),.79)
for s in [-1,1]:
    for j in [-1,1]:
        stop.bead(X*.136*s+Z*.168*j-Y*.01,.0054,gold,7)
# Fluted carving and chased leaf ornament for small canopies and capitals.
vine=piece('Spiral',.41,.4)
profile(vine,O,[(.021,-.36,.63),(.028,-.351,1),(.026,-.329,.7),(.019,-.316,.64),
                (.019,.316,.94),(.031,.329,.8),(.035,.347,1.24),(.026,.36,.83)],rgb('c2965a'),12)
for i in range(3):
    vine.tube([V((.018*cos(.5*pi*j/7+tau*i/3),.018*sin(.5*pi*j/7+tau*i/3),-.318+.636*j/56)) for j in range(57)],.0066,gold,5)
leaf=piece('Fleuron',.39,.52)
for sign in [-1,1]:
    for k in range(3):
        rows=[]
        for j in range(9):
            t=j/8
            w=.002+.018*sin(pi*t)**.65
            x=sign*(.008+(.072-.019*k)*sin(1.95*t))
            z=-.047+.021*k+t*(.052+.017*k)+.008*sin(t*pi)
            depth=.005+.02*sin(pi*t)+.004*k
            rows.append([leaf.point(V((x+sign*w*.43*m,-depth-.006*(1-abs(m)),z+w*m)),gold*shade) for m,shade in [(-1,.52),(0,1.26),(1,.81)]])
        leaf.strip(rows if sign>0 else rows[::-1],False)
leaf.bead(-Y*.025,.018,gold*1.1,10)
leaf.tube([-Z*.067,-Z*.04-Y*.012,Z*.014-Y*.028,Z*.069-Y*.01],[.004,.012,.014,.001],gold,7)
# Backed bracket for wall-mounted sculpture. The long flat edge meets
# the wall and the top shoulder lies immediately below the plinth.
brace=piece('Console',.65)
for side in [-1,1]:
    path=[(.003,-.19),(.03,-.179),(.052,-.15),(.057,-.123),(.046,-.104),(.034,-.121),
          (.048,-.13),(.088,-.076),(.129,-.058),(.167,-.053),(.19,-.032),(.191,-.012)]
    brace.tube([V((.014*side,-d,z)) for d,z in path],.015,oak,8)
    brace.tube([V((.027*side,-d,z)) for d,z in path],.0037,bronze,5)
brace.tube([V((0,-d,z)) for d,z in [(.012,-.182),(.016,-.105),(.031,-.052),(.071,-.033),(.165,-.026)]],.023,oak*.63,9)
# Hinged door leaves receive a forged escutcheon concentric with each pull.
plate=piece('Escutcheon',.42,.58)
oval(plate,O,.038,.053,.0056,iron,24,6)
oval(plate,-Y*.003,.026,.029,.0043,bronze,22)
for s in [-1,1]:
    plate.tube([Z*(s*h)-Y*.001 for h in [.036,.048,.057,.068,.078,.091]],[.012,.019,.016,.009,.012,.001],iron,8)
    plate.bead(Z*(s*.057)-Y*.016,.0065,gold,8)
# Recessed book block with fine laid page edges.
book=piece('PageEdges',.82)
for i in range(7):
    h=.0055*i-.0165
    book.tube([V((x,-d,h)) for x,d in [(-.099,-.003),(-.097,0),(-.03,.001),(.05,-.0005),(.097,.001),(.099,-.002)]],.0025,ivory*(.74+.17*(i%3)),4)

# Castor, 2012. A central stem and three paired arms on each of the
# two stone plinths. Cups, knobs and branches form one brass casting.
seven=piece('Seven',.265,.79)
profile(seven,O,[(.003,0,.51),(.078,0,.63),(.087,.009,.97),(.084,.018,1.26),
                 (.068,.023,.82),(.056,.026,1.08),(.041,.045,.76),(.026,.058,.97),
                 (.022,.079,.76),(.033,.092,1.17),(.035,.107,1.08),(.017,.12,.89),
                 (.013,.145,1),(.016,.198,.72),(.025,.216,1.29),(.014,.229,1),
                 (.009,.309,.87),(.022,.318,1.14)],gold,22)
for k in range(-3,4):
    x=.104*k
    n=abs(k)
    height=.32-.027*n
    if n:
        # Successive forks start lower and swing through a wider arc.
        a=V((0,0,.233-.024*n))
        b=V((x*.26,0,.218-.065*n))
        c=V((x,0,.213-.036*n))
        d=V((x,0,height-.014))
        def curve(t):
            return a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3
        seven.tube([curve(j/24) for j in range(25)],[.009-.003*sin(pi*j/24) for j in range(25)],gold,7)
        seven.bead(curve(.71),.012,bronze*1.6,9)
        seven.bead(a,.022,gold,12)
        # Small cast return below each arm.
        p=curve(.77)
        s=1 if k>0 else -1
        seven.tube([p+V((s*dx,0,dz)) for dx,dz in [(0,0),(.011,-.014),(.03,-.019),
                    (.044,-.011),(.045,.002),(.036,.007),(.03,0)]],.0037,gold,5)
    profile(seven,V((x,0,height)),[(.009,-.038,.78),(.014,-.031,1.15),(.011,-.022,.76),
            (.026,-.012,.85),(.038,-.007,1.02),(.042,0,1.34),(.04,.005,1.07),
            (.028,.002,.68),(.019,.007,.81),(.018,.036,.86),(.021,.042,1.32),
            (.02,.047,1.02),(.016,.047,.71)],gold,18)

view=bpy.context.view_layer
saved=list(bpy.context.selected_objects)
active=view.objects.active
created=[]
try:
    for obj in saved: obj.select_set(False)
    for p in parts:
        obj=p.build()
        created.append(obj)
        assert obj.name==p.name, 'Please use a clean scene for the detail export'
        obj.select_set(True)
    view.objects.active=created[0]
    view.update()
    result=bpy.ops.export_scene.gltf(filepath=str(out/'furnishings.raw.glb'), export_format='GLB',
            use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_materials='EXPORT',
            export_animations=False,export_cameras=False,export_lights=False)
    assert 'FINISHED' in result
finally:
    for obj in created:
        mesh=obj.data
        mat=mesh.materials[0]
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(mesh)
        if not mat.users: bpy.data.materials.remove(mat)
    for obj in saved: obj.select_set(True)
    view.objects.active=active
