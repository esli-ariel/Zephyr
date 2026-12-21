"""Contrôles statiques de l'interface et de la version, lancés par la CI (sans dépendance externe).

1. Chaque fichier local référencé par frontend/index.html (/ui/...) existe.
2. La version de l'API correspond à la dernière version publiée du CHANGELOG.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors = []

html = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
for reference in sorted(set(re.findall(r'(?:src|href)="(/ui/[^"#?]+)', html))):
    if not (ROOT / "frontend" / reference.removeprefix("/ui/")).is_file():
        errors.append(f"index.html référence un fichier absent : {reference}")

main = (ROOT / "backend" / "app" / "main.py").read_text(encoding="utf-8")
api_version = re.search(r'version="(\d+\.\d+\.\d+)"', main)
released = re.search(r"^## \[(\d+\.\d+\.\d+)\]", (ROOT / "CHANGELOG.md").read_text(encoding="utf-8"), re.M)
if not api_version or not released:
    errors.append("Version introuvable dans main.py ou CHANGELOG.md.")
elif api_version.group(1) != released.group(1):
    errors.append(f"Version de l'API {api_version.group(1)} différente de la dernière entrée du CHANGELOG {released.group(1)}.")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"OK : interface complète, version {api_version.group(1)} cohérente.")
