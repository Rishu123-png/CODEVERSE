"""Pinned MIT Rocketbox appearances; cache upstream sources, verify git blobs."""
import pathlib,subprocess,json,hashlib
repo='repos/microsoft/Microsoft-Rocketbox';ref='0943055db6ec570bcef9f2c8b41c9e5467c808f9';root=pathlib.Path('.cache/pr2/rocketbox');root.mkdir(parents=True,exist_ok=True);files=[]
for model in ['Female_Adult_04','Male_Adult_08']:
 for folder in ['Export','Textures']:
  path=f'Assets/Avatars/Adults/{model}/{folder}'
  listing=json.loads(subprocess.check_output(['gh','api',f'{repo}/contents/{path}?ref={ref}']))
  for item in listing:
   if not item['name'].endswith(('.fbx','.tga')):continue
   dest=root/item['name']
   if not dest.exists():dest.write_bytes(subprocess.check_output(['gh','api',f'{repo}/contents/{item["path"]}?ref={ref}','-H','Accept: application/vnd.github.raw+json']))
   b=dest.read_bytes();sha=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest();assert sha==item['sha'];files.append({'path':item['path'],'gitBlob':sha,'sha256':hashlib.sha256(b).hexdigest()});print(dest,flush=True)
pathlib.Path('public/assets/city/adult-additions-provenance.json').write_text(json.dumps({'repo':'https://github.com/microsoft/Microsoft-Rocketbox','commit':ref,'license':'MIT; ../licenses/rocketbox-MIT.txt','files':files},indent=2)+'\n')
