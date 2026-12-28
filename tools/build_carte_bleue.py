"""La Carte Bleue, dessinée par le code : lapis-lazuli, étoiles et plume blanche.
Pas de numéro, pas de planète, pas de titre. Besoin : numpy, opencv-python, cairocffi.
    python3 tools/build_carte_bleue.py [sortie.webp]"""
import math,sys
from pathlib import Path
import cairocffi as cairo,cv2,numpy as np
W,H=580,980
out=sys.argv[1] if len(sys.argv)>1 else str(Path(__file__).parent.parent/'assets/oracle-art/belline_00_albedo.webp')
rng=np.random.default_rng(53)

def noise(sx,sy,octaves=5,gain=.55):
    total=np.zeros((H,W),np.float32);amp=1
    for _ in range(octaves):
        g=rng.random((max(2,int(sy)),max(2,int(sx)))).astype(np.float32)
        total+=amp*cv2.resize(g,(W,H),interpolation=cv2.INTER_CUBIC);amp*=gain;sx*=2;sy*=2
    return cv2.normalize(total,None,0,1,cv2.NORM_MINMAX)

# Pierre : trois bleus, veines plus claires, vignettage.
a,b=noise(3,5),noise(4,7)
veins=np.exp(-np.abs(noise(3,6)-.5)*38)*b
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
glow=np.exp(-(((xx-290)/250)**2+((yy-470)/360)**2))
deep,mid,light=(np.array(c,np.float32) for c in((14,24,66),(30,56,128),(96,128,186)))
t=np.clip(a*.62+glow*.5-.12,0,1)[...,None]
stone=deep*(1-t)+mid*t
stone+=(light-stone)*(veins*.42)[...,None]
# Hachures croisées de gravure, comme sur les autres cartes.
hatch=(np.sin((xx+yy)*1.55)+np.sin((xx-yy)*1.55))*2.6*(1-glow)
stone+=hatch[...,None]+rng.normal(0,3.2,(H,W,1))
paper=np.array((233,216,184),np.float32)+rng.normal(0,2,(H,W,1))
panel=np.zeros((H,W,1),np.float32);panel[27:954,26:555]=1
rgb=np.clip(stone*panel+paper*(1-panel),0,255).astype(np.uint8)

buf=np.dstack([rgb[...,::-1],np.full((H,W),255,np.uint8)]).copy()
s=cairo.ImageSurface.create_for_data(bytearray(buf.tobytes()),cairo.FORMAT_RGB24,W,H)
c=cairo.Context(s);c.set_line_cap(cairo.LINE_CAP_ROUND)
GOLD=(.86,.68,.38);PALE=(.97,.90,.74)
def rr(x,y,x2,y2,r,w,col):
    c.new_sub_path();c.arc(x2-r,y+r,r,-math.pi/2,0);c.arc(x2-r,y2-r,r,0,math.pi/2);c.arc(x+r,y2-r,r,math.pi/2,math.pi);c.arc(x+r,y+r,r,math.pi,1.5*math.pi);c.close_path()
    c.set_source_rgb(*col);c.set_line_width(w);c.stroke()
rr(13,13,566,966,8,2,(.545,.41,.25));rr(18,18,561,961,6,1,(.72,.61,.41))
c.rectangle(25,26,530,928);c.set_source_rgb(.49,.38,.24);c.set_line_width(2);c.stroke()

def star(x,y,r,alpha=1,points=4,thin=.13):
    g=cairo.RadialGradient(x,y,0,x,y,r*1.25)
    g.add_color_stop_rgba(0,1,.86,.55,.42*alpha);g.add_color_stop_rgba(1,1,.86,.55,0)
    c.set_source(g);c.arc(x,y,r*1.25,0,7);c.fill()
    for k in range(points*2):
        an=k*math.pi/points-math.pi/2;L=r*(1 if k%2==0 else .42)
        for side,col in((1,PALE),(-1,GOLD)):
            n=an+side*math.pi/2
            c.move_to(x+L*math.cos(an),y+L*math.sin(an));c.line_to(x,y);c.line_to(x+r*thin*math.cos(n+-side*.8),y+r*thin*math.sin(n+-side*.8));c.close_path()
            c.set_source_rgba(*col,alpha);c.fill()
# Pyrite et étoiles, hors du médaillon.
for _ in range(330):
    x,y=rng.uniform(34,546),rng.uniform(35,945);r=rng.exponential(.55)+.35
    c.arc(x,y,min(r,2),0,7);c.set_source_rgba(*GOLD,rng.uniform(.3,.9));c.fill()
for x,y,r in((92,112,20),(470,92,15),(505,214,11),(74,262,10),(290,86,30),(98,742,13),(486,716,17),(170,872,18),(414,884,24),(290,826,12),(516,842,9),(66,868,8),(188,176,8),(398,168,9)):star(x,y,r)

# Médaillon : rayons gravés derrière la plume.
cx,cy=290,470;R=206
for k in range(144):
    an=k*math.pi/72;major=k%6==0
    r0,r1=(118,R-14) if major else (150+18*(k%2),R-14)
    c.move_to(cx+r0*math.cos(an),cy+r0*math.sin(an));c.line_to(cx+r1*math.cos(an),cy+r1*math.sin(an))
    c.set_source_rgba(*GOLD,.8 if major else .34);c.set_line_width(1.5 if major else .8);c.stroke()
for r,w in((R,2.6),(R-7,1),(R+9,1)):
    c.arc(cx,cy,r,0,7);c.set_source_rgb(*GOLD);c.set_line_width(w);c.stroke()
for k in range(8):star(cx+(R+9)*math.cos(k*math.pi/4),cy+(R+9)*math.sin(k*math.pi/4),13 if k%2==0 else 8)

# La plume : un rachis courbe et des barbes tracées une à une.
def spine(u):  # u : 0 à la base, 1 à la pointe
    x=-.5*(1-u)**2*62+28*math.sin(u*2.4)-8;y=188-u*372
    q=math.radians(24);return cx+x*math.cos(q)-y*math.sin(q),cy+x*math.sin(q)+y*math.cos(q)
def tangent(u):
    x0,y0=spine(u-.004);x1,y1=spine(u+.004);return math.atan2(y1-y0,x1-x0)
def width(u):return 0 if u<.17 else 58*min(1,((u-.17)/.2))**.7*max(0,1-u)**.58
def barb(u,side,L):
    x,y=spine(u);an=tangent(u)+side*(.98-.5*u)
    ex,ey=x+L*math.cos(an),y+L*math.sin(an);k=tangent(u)+side*.35
    return x,y,x+L*.5*math.cos(an+side*.2),y+L*.5*math.sin(an+side*.2),ex-L*.12*math.cos(k)+L*.2*math.cos(tangent(u)),ey-L*.12*math.sin(k)+L*.2*math.sin(tangent(u))
# ombre douce sous la plume
def vane(offset=0):
    for side in(1,-1):
        pts=[barb(u,side,width(u)*(1 if side>0 else .78)*1.12)[-2:] for u in np.linspace(.17,.995,90)]
        c.move_to(*(p+offset for p in spine(.17)))
        for p in pts:c.line_to(p[0]+offset,p[1]+offset)
        for u in np.linspace(.995,.17,40):x,y=spine(u);c.line_to(x+offset,y+offset)
        c.close_path()
for o in(9,7,5,3):vane(o);c.set_source_rgba(.02,.04,.14,.13);c.fill()
vane();c.set_source_rgb(.80,.80,.79);c.fill()
for side in(1,-1):
    for i,u in enumerate(np.linspace(.172,.996,330)):
        gap=math.sin(u*61+side)*.5+math.sin(u*23+side*2)*.5
        L=width(u)*(1 if side>0 else .78)*1.12*(1+.035*gap+rng.uniform(-.02,.03))
        x,y,mx,my,ex,ey=barb(u,side,L)
        shade=.985-.10*(i%3==0)-.16*(side<0)-.10*max(0,gap)+rng.uniform(-.03,.02)
        c.move_to(x,y);c.curve_to(x,y,mx,my,ex,ey)
        c.set_source_rgb(shade,shade*.985,shade*.945);c.set_line_width(1.25);c.stroke()
        if i%4==0:
            c.move_to(x,y);c.curve_to(x,y,mx,my,ex,ey);c.set_source_rgba(.36,.38,.50,.36);c.set_line_width(.6);c.stroke()
# duvet à la base
for _ in range(70):
    u=rng.uniform(.12,.235);x,y=spine(u);an=tangent(u)+rng.choice((-1,1))*rng.uniform(.8,1.9);L=rng.uniform(12,34)
    c.move_to(x,y);c.curve_to(x+L*.4*math.cos(an),y+L*.4*math.sin(an),x+L*.8*math.cos(an+.5),y+L*.8*math.sin(an+.5),x+L*math.cos(an+rng.uniform(-.3,.6)),y+L*math.sin(an+rng.uniform(-.3,.6)))
    c.set_source_rgba(.96,.95,.92,.62);c.set_line_width(.8);c.stroke()
for col,w0,o in(((.45,.36,.26),5.4,.8),((.95,.89,.76),3.6,0)):
    us=np.linspace(0,.985,120)
    for u,v in zip(us,us[1:]):
        x,y=spine(u);x2,y2=spine(v);c.move_to(x+o,y+o);c.line_to(x2+o,y2+o);c.set_line_width(max(.7,w0*(1-u)**.8));c.set_source_rgb(*col);c.stroke()
s.flush()
img=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[...,:3]

# Finition peinte, comme les autres Belline : touches de pinceau (filtre de
# Kuwahara), lavis de tons, relief du papier, bleus rabattus et réchauffés.
def brush(src,r):
    k=(r+1,r+1);best=np.full((H,W),1e9,np.float32);res=src.copy()
    grey=src.mean(2)
    for ax in(0,r):
        for ay in(0,r):
            box=lambda m:cv2.boxFilter(m,-1,k,anchor=(ax,ay),borderType=cv2.BORDER_REFLECT)
            m=box(src);var=box(grey*grey)-box(grey)**2
            pick=var<best;best=np.where(pick,var,best);res[pick]=m[pick]
    return res
f=img.astype(np.float32)
dx,dy=(noise(60,100,2)-.5)*1.6,(noise(60,100,2)-.5)*1.6
f=cv2.remap(f,xx+dx,yy+dy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
# La plume garde ses barbes : elle reçoit peu de matière.
pale=np.clip((cv2.GaussianBlur(f.mean(2),(0,0),3)-105)/60,0,1)[...,None]
painted=f+(brush(f,2)-f)*(.45-.35*pale)
wash=noise(7,11,4)
painted*=(.80+.44*wash)[...,None]*(1-pale)+.95*pale
grain=noise(150,250,2);relief=cv2.GaussianBlur(np.roll(grain,(1,1),(0,1))-np.roll(grain,(-1,-1),(0,1)),(0,0),.7)
painted*=1+.34*relief[...,None]*(1-.75*pale)
grey=painted.mean(2,keepdims=True)
painted=grey+(painted-grey)*.80
painted=painted*np.array((.95,1.0,1.03),np.float32)+np.array((3,7,8),np.float32)
frame=np.zeros((H,W,1),np.float32);frame[28:953,27:554]=1
img=np.clip(painted*frame+img*(1-frame),0,255).astype(np.uint8)
cv2.imwrite(out,img,[cv2.IMWRITE_WEBP_QUALITY,88])
