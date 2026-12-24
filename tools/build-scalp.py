"""Sculpts the NUV mannequin head from smooth signed-distance shapes -> public/models/scalp.glb"""
import sys, numpy as np, trimesh, fast_simplification
from skimage.measure import marching_cubes
def ell(P,c,r,rx=0,rz=0):
    q=P-np.array(c)
    if rx: c_,s_=np.cos(rx),np.sin(rx); q=np.stack([q[...,0],q[...,1]*c_-q[...,2]*s_,q[...,1]*s_+q[...,2]*c_],-1)
    if rz: c_,s_=np.cos(rz),np.sin(rz); q=np.stack([q[...,0]*c_-q[...,1]*s_,q[...,0]*s_+q[...,1]*c_,q[...,2]],-1)
    r=np.array(r); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/r**2,axis=-1)+1e-9
    return k0*(k0-1)/k1
def cap(P,a,b,ra,rb):
    a,b=np.array(a),np.array(b); ba=b-a; h=np.clip(((P-a)@ba)/(ba@ba),0,1)
    return np.linalg.norm(P-a-h[...,None]*ba,axis=-1)-(ra+(rb-ra)*h)
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): h=np.clip(.5-.5*(a+b)/k,0,1); return a+(-b-a)*h+k*h*(1-h)
def sdf(P):
    X=P.copy(); X[...,0]=np.abs(X[...,0])
    d=ell(X,(0,.36,-.14),(.77,.80,.96))
    d=su(d,ell(X,(0,.30,.36),(.60,.62,.50)),.18)          # forehead
    d=su(d,ell(X,(0,-.34,.30),(.55,.74,.56)),.16)         # face
    d=su(d,cap(X,(.47,-.50,.0),(.12,-.90,.58),.12,.12),.26) # jaw
    d=su(d,ell(X,(0,-.92,.68),(.17,.12,.13)),.14)         # chin
    d=su(d,ell(X,(.36,-.20,.60),(.17,.12,.17)),.16)       # cheekbone
    d=su(d,cap(X,(.10,.135,.80),(.36,.12,.66),.065,.05),.09) # brow
    d=ss(d,ell(X,(.235,-.01,.93),(.135,.085,.13)),.10)    # socket
    d=su(d,ell(X,(.235,-.01,.70),(.125,.095,.115)),.03)   # closed lid
    d=su(d,cap(X,(0,.10,.80),(0,-.27,.84),.07,.115),.08); d=su(d,cap(X,(0,.08,.83),(0,-.265,1.00),.045,.062),.07) # nose
    d=su(d,ell(X,(.075,-.31,.93),(.06,.05,.075)),.05)     # nostril wing
    d=su(d,ell(X,(0,-.56,.765),(.17,.12,.08)),.13)         # muzzle
    d=su(d,ell(X,(0,-.520,.865),(.145,.032,.042)),.045)      # upper lip
    d=su(d,ell(X,(0,-.603,.853),(.125,.042,.046)),.045)      # lower lip
    neck=cap(X,(0,-.55,-.22),(0,-2.6,-.50),.43,.46)
    d=su(d,neck,.16)
    ear=ell(X,(.742,-.10,-.10),(.055,.25,.15),rx=.18,rz=.10)
    ear=ss(ear,ell(X,(.800,-.07,-.065),(.05,.15,.075),rx=.18,rz=.10),.03)
    d=su(d,ear,.045)
    return np.maximum(d,-(P[...,1]+2.1))
def build(h,faces,out):
    lo=np.array([-1.1,-2.2,-1.3]); hi=np.array([1.1,1.35,1.25]); n=((hi-lo)/h).astype(int)
    ax=[lo[i]+np.arange(n[i])*h for i in range(3)]
    V=np.empty(n,np.float32); Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i,x in enumerate(ax[0]): V[i]=sdf(np.stack([np.full_like(Y,x),Y,Z],-1))
    v,f,_,_=marching_cubes(V,0,spacing=(h,)*3); v+=lo; f=f[:,::-1]
    v,f=fast_simplification.simplify(v.astype(np.float32),f.astype(np.int32),target_count=faces)
    e=2e-3; N=np.stack([sdf(v+e*np.eye(3)[i])-sdf(v-e*np.eye(3)[i]) for i in range(3)],-1)
    N/=np.linalg.norm(N,axis=1,keepdims=True)
    m=trimesh.Trimesh(v,f,vertex_normals=N,process=False)
    if m.volume<0: m=trimesh.Trimesh(v,f[:,::-1],vertex_normals=N,process=False)
    m.export(out); print(out,len(v),len(f))
if __name__=="__main__":
    build(.022,26000,sys.argv[1]); 
    if len(sys.argv)>2: build(.014,140000,sys.argv[2])
