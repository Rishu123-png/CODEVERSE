"""Summarize the opt-in browser trace without Babylon/runtime dependencies.
Usage: python3 scripts/diagnostics/analyze-resource-trace.py input.jsonl output.json
All IDs are scene-local. 'firstSeen' is an object identity first observed at a
scene registration/constructor call, not a GPU-allocation or VRAM counter.
"""
import collections
import gzip
import json
import sys

first, owners, stacks, disposed = {}, {}, {}, {}
snapshots = []
partial = {}
operations = collections.Counter()
for line in open(sys.argv[1], encoding="utf8"):
    try:
        entry = json.loads(line)
    except json.JSONDecodeError:
        continue  # A running trace may end with an incomplete append.
    for event in entry.get("events", []):
        op, rid = event["op"], event.get("id")
        if op == "stack":
            stacks[rid] = event["stack"]
        elif op == "firstSeen":
            first[rid] = event
        elif op == "owner":
            owners[rid] = event["owner"]
        elif op == "dispose":
            disposed[rid] = event
        operations[(event.get("kind", "diagnostic"), op)] += 1
    if entry.get("snapshotMeta"):
        meta = entry["snapshotMeta"]
        partial[meta["label"]] = meta | {"resources": {}}
    if entry.get("snapshotPart"):
        part = entry["snapshotPart"]
        partial[part["label"]]["resources"].setdefault(part["kind"], []).extend(part["rows"])
    if entry.get("snapshotEnd"):
        snapshot = partial.pop(entry["snapshotEnd"])
        for kind in ["meshes", "textures", "materials", "multiMaterials", "geometries", "transformNodes", "skeletons", "animationGroups", "particleSystems", "lights", "cameras"]:
            snapshot["resources"].setdefault(kind, [])
        snapshots.append(snapshot)
    if entry.get("snapshot"):
        snapshots.append(entry["snapshot"])

def resource(row):
    initial = first.get(row["id"], {})
    return {
        **row,
        "sourceContainer": owners.get(row["id"]),
        "firstSeenStage": initial.get("stage"),
        "firstSeenMs": initial.get("ms"),
        "creationStack": stacks.get(initial.get("stack")),
        "disposedAt": disposed.get(row["id"]),
    }

diffs = []
for before, after in zip(snapshots, snapshots[1:]):
    changed = {}
    for kind, rows in after["resources"].items():
        a = {r["id"]: r for r in before["resources"][kind]}
        b = {r["id"]: r for r in rows}
        added, removed = b.keys() - a.keys(), a.keys() - b.keys()
        changed[kind] = {
            "start": len(a), "end": len(b), "difference": len(b) - len(a),
            "addedRegistered": [resource(b[r]) for r in sorted(added)],
            "removedRegistered": [resource(a[r]) for r in sorted(removed)],
            "nonNpcStart": sum(not r.get("npcDescendant", False) for r in a.values()),
            "nonNpcEnd": sum(not r.get("npcDescendant", False) for r in b.values()),
        }
    diffs.append({"from": before["label"], "to": after["label"], "resources": changed})

# Complete per-ID provenance, including stable survivors that are absent from
# endpoint diffs. Gzip avoids checking in a large, repetitious stack inventory.
inventory_path = sys.argv[2].removesuffix(".json") + ".inventory.jsonl.gz"
with gzip.open(inventory_path, "wt", encoding="utf8") as out:
    for snapshot in snapshots:
        rig_owners = collections.defaultdict(list)
        for relation in snapshot.get("boneTextures", []):
            rig_owners[relation["texture"]].append(relation)
        for kind, rows in snapshot["resources"].items():
            for row in rows:
                out.write(json.dumps({"snapshot": snapshot["label"], "kind": kind,
                                      **resource(row), "rigOwners": rig_owners.get(row["id"], [])}) + "\n")

summary = {
    "inventory": inventory_path,
    "input": sys.argv[1],
    "scope": "Object identities and registration/disposal events, NOT GPU bytes or native-time/FPS acceptance.",
    "operations": {f"{k}:{op}": n for (k, op), n in sorted(operations.items())},
    "snapshots": [{k: v for k, v in s.items() if k != "resources"} | {
        "counts": {k: len(v) for k, v in s["resources"].items()}
    } for s in snapshots],
    "diffs": diffs,
}
with open(sys.argv[2], "w", encoding="utf8") as out:
    json.dump(summary, out, indent=2)
for s in snapshots:
    print(s["label"], {k: len(v) for k, v in s["resources"].items()})
for d in diffs:
    for kind in ["meshes", "textures"]:
        r = d["resources"][kind]
        print(d["from"], "->", d["to"], kind, r["difference"],
              "non-NPC", r["nonNpcEnd"] - r["nonNpcStart"])
        print(collections.Counter((v.get("name"), v.get("sourceContainer")) for v in r["addedRegistered"]).most_common(12))
