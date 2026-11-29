"""Restore pinned MIT Rocketbox second adult and compatible motions into excluded cache."""
import subprocess,json,pathlib,hashlib
repo='repos/microsoft/Microsoft-Rocketbox';ref='0943055db6ec570bcef9f2c8b41c9e5467c808f9'
root=pathlib.Path('.cache/g3/rocketbox');root.mkdir(parents=True,exist_ok=True)
paths=['Assets/Avatars/Adults/Female_Adult_02/Export/Female_Adult_02.fbx']
paths+=['Assets/Avatars/Adults/Female_Adult_02/Textures/'+n for n in ['f002_body_color.tga','f002_body_normal.tga','f002_head_color.tga','f002_head_normal.tga','f002_opacity_color.tga']]
paths+=['Assets/Animations/all_animations_max_motextr_static/m_idle_breathe_01.max.fbx','Assets/Animations/all_animations_max_motextr_xy/m_walk_neutral_01.max.fbx','Assets/Animations/all_animations_max_motextr_xy/m_run_neutral_01.max.fbx']
manifest=[]
for p in paths:
 url=repo+'/contents/'+p+'?ref='+ref
 meta=json.loads(subprocess.check_output(['gh','api',url]))
 dest=root/pathlib.Path(p).name
 if not dest.exists():dest.write_bytes(subprocess.check_output(['gh','api',url,'-H','Accept: application/vnd.github.raw+json']))
 b=dest.read_bytes();gitsha=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
 if gitsha!=meta['sha']:raise RuntimeError('Integrity mismatch '+p)
 manifest.append({'path':p,'bytes':len(b),'gitBlob':gitsha,'sha256':hashlib.sha256(b).hexdigest()});print(dest.name,len(b),flush=True)
pathlib.Path('public/assets/city/pedestrian-provenance.json').write_text(json.dumps({'repo':'https://github.com/microsoft/Microsoft-Rocketbox','commit':ref,'license':'MIT; ../licenses/rocketbox-MIT.txt','avatar':'Female Adult 02','motion':'Rocketbox shared adult idle/walk/run (retargeted by bone name)','files':manifest},indent=2)+'\n')
