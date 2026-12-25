"""Create a compact rendering of the original KCC-1 using its baked occlusion."""
from pathlib import Path
import sys
import numpy as np
from scipy.spatial import cKDTree
import fast_simplification as fs

base = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(base/'src/nanobead'))
from exchange import glb_bytes
with np.load(base/'work/nanobead/web.npz') as d:
    v, f, ao = d['verts'].copy(), d['faces'].copy(), d['ao'].copy()
points, faces = fs.simplify(v*100., f, target_count=76200, agg=6.)
points = (points/100).astype('f')
# Retain the sculpted folds and a soft light gradient in the cavities.
a,b,c = (points[i] for i in faces.T)
norm = np.zeros_like(points)
fn = np.cross(b-a,c-a)
for i in faces.T:
    np.add.at(norm,i,fn)
length=np.linalg.norm(norm,axis=1)
bad=length<1.e-8
# Back-to-back faces left in thin walls can cancel each other's normal.
norm[bad]=points[bad]
norm /= np.maximum(1.e-9,np.linalg.norm(norm,axis=1,keepdims=True))
assert np.all(np.linalg.norm(norm,axis=1)>.999)
dist,ids=cKDTree(v).query(points,k=4)
occ=np.average(ao.ravel()[ids],axis=1,weights=1./(dist+.008))
out=base/'src/wind/assets/bead.glb'
out.parent.mkdir(exist_ok=True)
out.write_bytes(glb_bytes(points,faces,norm,occ))
print(out, len(points), len(faces), out.stat().st_size)
