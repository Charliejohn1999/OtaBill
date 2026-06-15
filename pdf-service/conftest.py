import sys
from pathlib import Path

# Permet aux tests d'importer render/context/format_fr/app depuis la racine du service.
sys.path.insert(0, str(Path(__file__).parent))
