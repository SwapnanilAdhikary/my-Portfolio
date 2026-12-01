"""Plan a sprite set with agent-sprite-forge and override action motions. Usage:
   python art/plan-set.py <name> <actions> [action=motion ...]"""
import json, subprocess, sys
from pathlib import Path
V = Path.home() / ".claude/plugins/cache/agent-sprite-forge/agent-sprite-forge/0.6.0/skills/video2dsprite/scripts"
name, actions, *over = sys.argv[1:]
import os
master = os.environ.get("MASTER", name)   # a second set from the same master (e.g. wraith-atk)
out = Path(f"art/sets/{name}")
if not out.exists():
    subprocess.run([sys.executable, str(V / "sprite_set.py"), "plan", "--master", f"art/master/{master}/master.json", "--actions", actions,
                    "--target-height", "176", "--formats", "png", "--duration", "5", "--max-takes", "2", "--jobs", "3",
                    "--output-dir", str(out)], check=True, capture_output=True)
plan = json.loads((out / "set_plan.json").read_text())
for o in over:
    act, motion = o.split("=", 1)
    for a in plan["actions"]:
        if a["id"] == act:
            a["motion"] = motion
(out / "set_plan.json").write_text(json.dumps(plan, indent=1))
print(name, [(a["id"], a["kind"], a["motion"][:70]) for a in plan["actions"]])
