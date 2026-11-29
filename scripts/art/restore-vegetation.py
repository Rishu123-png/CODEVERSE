"""Optional pinned MIT EZ-Tree authoring sources; never a runtime download."""
from pathlib import Path
import io
import subprocess
import zipfile

commit = 'dcf309bd86bd521083d9c70f01f2de45fdc7c457'
root = Path('.cache/art/ez-tree')
if not (root / 'src/lib/tree.js').exists():
    data = subprocess.check_output(['gh', 'api', f'repos/dgreenheck/ez-tree/zipball/{commit}'])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for member in archive.infolist():
            relative = Path(*Path(member.filename).parts[1:])
            destination = root / relative
            if not destination.resolve().is_relative_to(root.resolve()):
                raise RuntimeError('Unsafe archive path')
            if member.is_dir():
                destination.mkdir(parents=True, exist_ok=True)
            else:
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(archive.read(member))
print('Pinned source ready:', root, commit)
