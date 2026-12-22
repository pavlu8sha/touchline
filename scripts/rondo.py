"""Build the clothed Touchline athlete. Run from repo root with Python 3 and numpy.
MakeHuman base.obj (CC0, September 2020), Data Collection AB, Joel Palmius,
Jonas Hauquier. Only the head, arms and leg surfaces are retained.
"""
import hashlib, json, struct, urllib.request
from pathlib import Path
import numpy as np

url='https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj'
raw=urllib.request.urlopen(url,timeout=30).read()
assert hashlib.sha256(raw).hexdigest()=='8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c'
verts,faces=[],[]
for l in raw.decode().splitlines():
    if l.startswith('v '): verts.append(list(map(float,l.split()[1:])))
    if l.startswith('g '): group=l.split()[1]
    if l.startswith('f ') and group=='body':
        faces.append([int(i.split('/')[0])-1 for i in l.split()[1:]])

nodes,rest,points,colors,joints,weights,indices=[],[],[],[],[],[],[]
def bone(name,parent,x,y,z=0):
    idx=len(nodes)
    position=np.array([x,y,z],float)
    rest.append(position)
    if parent is not None:
        nodes[parent].setdefault('children',[]).append(idx)
        position=position-rest[parent]
    nodes.append(dict(name=name,translation=position.tolist()))
    return idx

pelvis=bone('Pelvis',None,0,.94)
spine=bone('Spine',pelvis,0,1.08)
chest=bone('Chest',spine,0,1.30)
neck=bone('Neck',chest,0,1.52)
head=bone('Head',neck,0,1.58)
def vertex(x,y,z,color,b,second=None,blend=0):
    points.append([x,y,z])
    colors.append(bytes.fromhex(color))
    t=min(1,max(0,blend))
    joints.append([b,b if second is None else second,0,0])
    weights.append([1-t,t,0,0])
    return len(points)-1

def shell(rows,material):
    # Ordered elliptical cross sections, with smooth joint transitions.
    n=10 if rows[-1][0]-rows[0][0]<.03 else (36 if rows[-1][0]>1.25 else 20)
    for j,(y,x,z,w,d) in enumerate(rows):
        for i in range(n):
            a=i*2*np.pi/n
            radius=1
            if 1.01<y<1.48 and w>.1:
                # Tension at the shoulders, compression creases at the waist.
                radius+=.019*np.sin(9*a+5*y)+.034*np.sin(86*y+3*np.sin(3*a))*np.exp(-((y-1.11)/.12)**2)
            elif .71<y<.94:
                radius+=.038*np.sin(8*a+9*y)
            k=vertex(x+w*radius*np.sin(a),y,z+d*radius*np.cos(a),*material(y,i))
            if j:
                l=k+1 if i<n-1 else k-n+1
                indices.extend([k-n,l-n,k,k,l-n,l])

def section(transform):
    mapping={}
    for i,p in enumerate(verts[:13380]):
        q=transform(*p)
        if q: mapping[i]=vertex(*q)
    for face in faces:
        if all(i in mapping for i in face):
            a,b,c,*d=[mapping[i] for i in face]
            indices.extend([a,b,c])
            if d: indices.extend([a,c,d[0]])

skin='b47654'
kit='15458b'
trim='f2f4ea'
shorts='142039'
hair='231a16'
def hairline(a):
    return 1.639+.072*np.cos(a)+.014*np.cos(2*a)-.009*np.cos(4*a)+.06*np.sin(a)**8

def face(x,y,z):
    if y<5.65 or abs(x)>1.3:return
    h=1.481+(y-5.65)*.102
    u=x*.109
    depth=(z-.28)*.105
    angle=np.arctan2(u,depth-.029)
    color=hair if h>hairline(angle)+.004 else skin
    if depth>.118 and abs(u)<.025 and abs(h-1.579)<.007:
        color='995442' if h>1.579 else 'ab6854'
    return u,h,depth,color,neck,head,(y-6)*2
section(face)

# Hairline sweeps from the forehead around the temples to the nape.
for row in range(18):
    for col in range(80):
        a=2*np.pi*col/80
        edge=hairline(a)
        theta=np.arcsin((edge-1.66)/.12)
        theta+=(np.pi/2-theta)*row/17
        lock=.003*np.sin(27*a+row*.55)+.002*np.cos(15*a-row)
        r=np.cos(theta)
        k=vertex((.09+lock)*r*np.sin(a),1.66+(.125+lock)*np.sin(theta),
                 .029+(.113+lock)*r*np.cos(a),hair,head)
        if row:
            l=k+1 if col<79 else k-79
            indices.extend([k-80,l-80,k,k,l-80,l])

def oval(x,y,z,w,h,d,color,bone):
    shell([(y+h*np.sin(a),x,z,w*np.cos(a),d*np.cos(a))
           for a in np.linspace(-np.pi/2,np.pi/2,7)],lambda y,i:(color,bone))
for side in [-1,1]:
    x=side*.032
    oval(x,1.643,.112,.014,.0059,.008,'c5b3a0',head)
    oval(x,1.645,.119,.005,.0048,.002,'36261b',head)
    oval(x,1.645,.121,.0026,.0029,.0007,'100f0e',head)
    oval(x-.0015,1.647,.1217,.0008,.0008,.0003,'fff7ed',head)
    for i in range(13):
        a=(i-6)/6
        oval(x+side*.017*a,1.659+.002*a-.003*a*a,
             .123-.007*a-.004*a*a,.003,.0023-.001*a,.002,'32221c',head)
    oval(side*.007,1.604,.139,.003,.0017,.002,'552f24',head)
shell([(y,0,z,w,d) for y,w,d,z in [
    (.87,.178,.13,0),(.96,.18,.135,0),(1.01,.174,.12,0),(1.05,.185,.128,0),
    (1.075,.173,.117,0),(1.11,.177,.12,0),
    *[(y,.17,.117,0) for y in np.arange(1.12,1.27,.012)],(1.28,.18,.122,.005),
    (1.38,.209,.136,.009),(1.43,.223,.133,.008),(1.48,.227,.116,0),
    (1.514,.158,.094,0),(1.53,.084,.08,0),(1.544,.074,.069,0),(1.545,0,0,0)]],
    lambda y,i:(shorts if y<1.01 else kit,
        pelvis,spine,(y-.96)*6) if y<1.18 else (trim if y>=1.53 else kit,spine,chest,(y-1.18)*6))
for sign,name in [(1,'L'),(-1,'R')]:
    hip=bone('Hip'+name,pelvis,sign*.104,.94)
    knee=bone('Knee'+name,hip,sign*.104,.497)
    ankle=bone('Ankle'+name,knee,sign*.104,.074)
    shoulder=bone('Shoulder'+name,chest,sign*.216,1.455)
    elbow=bone('Elbow'+name,shoulder,sign*.216,1.142)
    wrist=bone('Wrist'+name,elbow,sign*.216,.891)
    def leg(x,y,z):
        if sign*x<0 or y> -1.35 or y< -7.3 or abs(x)>2.95:return
        h=.497+(y+3.69)*.112
        center=1.58-(y+3.69)*.15
        return (sign*.104+(x-sign*center)*.116*(1+.09*np.exp(-((h-.64)/.09)**2)),h,(z-.32+.08*max(0,-y-3.69))*.113,
                skin if h>.446 else trim,hip,knee,(.56-h)*8)
    section(leg)
    def arm(x,y,z):
        if sign*x<2.15 or y<.8 or y>4.79:return
        a=sign*x-3.13
        b=y-3.49
        t=.66*a-.75*b
        if t< -1.65:return
        h=1.142-.135*t
        radial=(.75*a+.66*b)*.118*(1+.1*np.exp(-((h-1.23)/.07)**2))
        depth=(z-.13-max(0,t)*.79)*.101
        if h<.99:
            amount=min(1,(.99-h)/.09)
            depth*=1-.48*amount
            radial*=1-.32*amount
            h+=.018*amount
        return (sign*(.216+radial),h,depth,skin,
                shoulder,elbow,(1.20-h)*9) if h>1 else (sign*(.216+radial),h,depth,skin,elbow,wrist,(.954-h)*14)
    section(arm)
    def rings(rows,mat):
        shell([(y,sign*x,z,w,d) for y,x,z,w,d in rows],mat)
    rings([(.707,.104,0,.101,.113),(.725,.104,0,.105,.115),(.746,.104,0,.103,.116),(.864,.099,0,.107,.135),(.943,.092,0,.099,.13),(.98,.09,0,.082,.11)],
        lambda y,i:(kit if y<.725 else shorts,hip,pelvis,(y-.84)*7))
    rings([(1.26,.231,0,.074,.081),(1.28,.231,0,.077,.084),(1.42,.215,0,.082,.098),(1.47,.211,0,.077,.088),(1.50,.207,0,.05,.058),(1.51,.204,0,0,0)],
        lambda y,i:(trim if y<1.28 else kit,shoulder,chest,(y-1.42)*5))
    rings([(.052,.104,0,.04,.045),(.15,.104,0,.043,.05),(.31,.104,-.018,.069,.081),(.393,.104,-.01,.067,.072),(.42,.104,0,.065,.072),(.439,.104,0,.065,.071),(.445,.104,0,0,0)],
        lambda y,i:(kit if .41<y<.435 else trim,knee))
    rings([(.01,.104,.058,0,0),(.014,.104,.058,.053,.133),(.028,.104,.058,.057,.136),(.055,.104,.055,.055,.13),(.079,.104,.01,.052,.083),(.103,.104,0,.047,.057),(.11,.104,0,0,0)],
        lambda y,i:('f8af34' if y<.028 else '161c24',ankle))
    for z in [-.034,.086,.146]:
        for side in [-1,1]:
            oval(sign*.104+side*.029,.012,z,.007,.007,.008,'302e29',ankle)
    for i in range(5):
        oval(sign*.104,.087-.005*i,.043+.012*i,.029,.003,.003,'d5d9dc',ankle)

assert len(points)<65536
buf=bytearray()
views,attrs=[],[]
def attr(values,dtype,shape,kind):
    arr=np.asarray(values,dtype=dtype)
    blob=arr.tobytes()
    views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(blob)))
    buf.extend(blob)
    buf.extend(bytes(-len(buf)%4))
    attrs.append(dict(bufferView=len(views)-1,componentType=kind,count=len(arr),type=shape))
    return len(attrs)-1
pos=attr(points,'<f4','VEC3',5126)
attrs[pos].update(min=np.min(points,axis=0).tolist(),max=np.max(points,axis=0).tolist())
colors=np.array([list(c) for c in colors])/255
rgb=attr((colors**2.2),'<f4','VEC3',5126)
j=attr(joints,'u1','VEC4',5121)
w=attr(weights,'<f4','VEC4',5126)
idx=attr(indices,'<u2','SCALAR',5123)
m=np.tile(np.eye(4),(len(rest),1,1))
m[:,3,:3]=-np.array(rest)
ib=attr(m,'<f4','MAT4',5126)
nodes.append(dict(name='Athlete',mesh=0,skin=0))
doc=dict(asset=dict(version='2.0',copyright='Touchline, derived from MakeHuman base.obj (CC0)'),scene=0,scenes=[dict(nodes=[0,len(rest)])],nodes=nodes,skins=[dict(joints=list(range(len(rest))),inverseBindMatrices=ib,skeleton=0)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=pos,COLOR_0=rgb,JOINTS_0=j,WEIGHTS_0=w),indices=idx)])],buffers=[dict(byteLength=len(buf))],bufferViews=views,accessors=attrs)
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
Path('src/athlete.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(buf),len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf)
print(len(points),len(indices)//3,len(buf))
