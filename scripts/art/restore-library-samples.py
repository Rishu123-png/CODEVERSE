"""Restore only the two pinned, attributed tree inspection samples into ignored cache.

Not a runtime importer. Never downloads arbitrary catalogue entries or overwrites
shipped assets. Primary-host access is unavailable here; these are existing
CC-BY redistributions, NOT a proxy for fetching blocked URLs. See inventory for
original sources, mirror provenance and remaining approval requirements.
"""
from pathlib import Path
import base64
import hashlib
import json
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[2]
INVENTORY = ROOT / 'scripts/art/asset-candidates.json'
DESTINATION = ROOT / '.cache/library-audit'
SAMPLE_IDS = ('oak-tree', 'birch-tree')


def verify(data, candidate):
    measured = candidate['measured']
    acquisition = candidate['acquisition']
    assert len(data) == measured['bytes'], 'Unexpected file size'
    assert hashlib.sha256(data).hexdigest() == measured['sha256'], 'SHA-256 mismatch'
    git_blob = hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
    assert git_blob == acquisition['gitBlob'], 'Git blob mismatch'
    assert data[:4] == b'glTF', 'Not a GLB'
    version, length, chunk_length, chunk_type = struct.unpack_from('<4I', data, 4)
    assert version == 2 and length == len(data), 'Invalid GLB v2 header'
    assert chunk_type == 0x4E4F534A and chunk_length <= len(data) - 20, 'Missing JSON'
    document = json.loads(data[20:20 + chunk_length])
    assert document['asset']['copyright'] == acquisition['credit'], 'Credit changed'
    assert document['asset']['extras']['licenseUrl'] == candidate['licence']['url']


def restore():
    inventory = json.loads(INVENTORY.read_text())
    candidates = {c['id']: c for c in inventory['candidates']}
    DESTINATION.mkdir(parents=True, exist_ok=True)
    credits = []
    for sample_id in SAMPLE_IDS:
        c = candidates[sample_id]
        assert c['verification'] == 'file-inspected' and not c['runtimeImported']
        a = c['acquisition']
        destination = DESTINATION / (sample_id + '.glb')
        if destination.exists():
            data = destination.read_bytes()
            verify(data, c)  # A changed cache file is rejected, not silently replaced.
        else:
            endpoint = f'repos/{a["repository"]}/contents/{a["path"]}?ref={a["commit"]}'
            response = json.loads(subprocess.check_output(['gh', 'api', endpoint]))
            assert response['encoding'] == 'base64', 'Unexpected GitHub encoding'
            assert response['sha'] == a['gitBlob'], 'Pinned path changed'
            data = base64.b64decode(response['content'])
            verify(data, c)
            destination.write_bytes(data)
        credits.append('\n'.join([
            a['credit'], c['sourcePage'], c['downloadUrl'], c['licence']['url'],
            f'Mirror: https://github.com/{a["repository"]}/blob/{a["commit"]}/{a["path"]}',
            f'SHA-256: {c["measured"]["sha256"]}',
            'CodeVerse modifications: none. Inspection only, not shipped or approved.',
        ]))
        print(f'Verified inspection sample: {sample_id}, {len(data)} bytes')
    (DESTINATION / 'CREDITS.txt').write_text('\n\n'.join(credits) + '\n')


if __name__ == '__main__':
    restore()
