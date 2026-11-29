"""Restore two distinct MIT Rocketbox outfits; pinned/verified, no credentials."""
import pathlib, subprocess, json, hashlib
repo = 'repos/microsoft/Microsoft-Rocketbox'
ref = '0943055db6ec570bcef9f2c8b41c9e5467c808f9'
root = pathlib.Path('.cache/residents/rocketbox')
root.mkdir(parents=True, exist_ok=True)
files = []
for model in ['Female_Adult_07', 'Male_Adult_01']:
    for folder in ['Export', 'Textures']:
        path = f'Assets/Avatars/Adults/{model}/{folder}'
        listing = json.loads(subprocess.check_output(['gh', 'api', f'{repo}/contents/{path}?ref={ref}']))
        for item in listing:
            if not item['name'].endswith(('.fbx', '.tga')):
                continue
            dest = root / item['name']
            if not dest.exists():
                dest.write_bytes(subprocess.check_output(['gh', 'api', f'{repo}/contents/{item["path"]}?ref={ref}', '-H', 'Accept: application/vnd.github.raw+json']))
            b = dest.read_bytes()
            blob = hashlib.sha1(b'blob ' + str(len(b)).encode() + b'\0' + b).hexdigest()
            assert blob == item['sha'], item['path']
            files.append({'path': item['path'], 'gitBlob': blob, 'sha256': hashlib.sha256(b).hexdigest()})
            print(dest, flush=True)
pathlib.Path('public/assets/city/resident-outfits-provenance.json').write_text(json.dumps({
    'repo': 'https://github.com/microsoft/Microsoft-Rocketbox', 'commit': ref,
    'license': 'MIT; ../licenses/rocketbox-MIT.txt', 'files': files,
    'changes': 'Metre conversion, PBR/texture packaging, shared in-place motion retargeting, authored constrained bench pose.'
}, indent=2) + '\n')
