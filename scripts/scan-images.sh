#!/bin/sh
# Analyse des images applicatives à la recherche de failles connues (audit de
# décembre 2026, TST-03). Rapport seulement par défaut : le but est d'abord de
# voir. SCAN_FAIL_ON_CRITICAL=1 fait échouer le script quand une faille
# critique a un correctif publié.
#
# Le scanner tourne dans un conteneur, épinglé par son empreinte : une
# étiquette réécrite chez l'éditeur (c'est arrivé en mars 2026) ne change pas
# ce qui s'exécute ici. Pour le mettre à jour : changer la version et
# l'empreinte ensemble, après lecture des notes de version.
#
# Usage : sh scripts/scan-images.sh [image...]
# TRIVY_DOCKER_ARGS ajoute des options à `docker run` (proxy d'un poste).
set -eu

TRIVY_IMAGE="${TRIVY_IMAGE:-aquasec/trivy:0.76.1@sha256:790fd66d1697395d8693d1acaa1ea702406a20f109b6fc7bac8db623eca6c06c}"
SCAN_FAIL_ON_CRITICAL="${SCAN_FAIL_ON_CRITICAL:-0}"
REPOSITORY="${OTABILL_IMAGE_REPOSITORY:-otabill}"
TAG="${OTABILL_IMAGE_TAG:-local}"
[ "$#" -gt 0 ] || set -- "$REPOSITORY/backend:$TAG" "$REPOSITORY/pdf-service:$TAG" "$REPOSITORY/frontend:$TAG"

OUT="$(mktemp -d)"
chmod 777 "$OUT"
trap 'rm -rf "$OUT"' EXIT INT TERM
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"

# Les lignes d'un rapport JSON : « gravité correctif », une par faille.
severities() {
  node -e '
    const report = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    for (const result of report.Results || [])
      for (const item of result.Vulnerabilities || [])
        console.log(item.Severity, item.FixedVersion ? "corrigeable" : "sans-correctif");
  ' "$1"
}
# Le détail lisible : une ligne par paquet qui a un correctif publié.
fixable_packages() {
  node -e '
    const report = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const packages = new Map();
    for (const result of report.Results || [])
      for (const item of result.Vulnerabilities || []) {
        if (!item.FixedVersion) continue;
        const key = `${item.PkgName} ${item.InstalledVersion}`;
        const entry = packages.get(key) || { fixed: new Set(), ids: [], critical: false };
        entry.fixed.add(item.FixedVersion);
        entry.ids.push(item.VulnerabilityID);
        entry.critical = entry.critical || item.Severity === "CRITICAL";
        packages.set(key, entry);
      }
    for (const [key, entry] of [...packages].sort())
      console.log(`  ${entry.critical ? "CRITIQUE" : "élevée  "} ${key} -> ${[...entry.fixed].join(" ou ")} (${[...new Set(entry.ids)].join(", ")})`);
  ' "$1"
}
count() { grep -c "^$1 $2\$" "$3" || true; }

{
  echo "### Failles connues dans les images"
  echo
  echo "| Image | Critiques avec correctif | Élevées avec correctif | Critiques et élevées sans correctif |"
  echo "|---|---:|---:|---:|"
} >> "$SUMMARY"

blocking=0
index=0
for image in "$@"; do
  index=$((index + 1))
  report="$OUT/report-$index.json"
  echo "== $image"
  # shellcheck disable=SC2086
  docker run --rm ${TRIVY_DOCKER_ARGS:-} \
    -v /var/run/docker.sock:/var/run/docker.sock -v "$OUT:/out" \
    "$TRIVY_IMAGE" image --scanners vuln --severity HIGH,CRITICAL --skip-version-check \
    --no-progress --quiet --format json --output "/out/report-$index.json" "$image"
  severities "$report" > "$OUT/lines-$index"
  critical="$(count CRITICAL corrigeable "$OUT/lines-$index")"
  high="$(count HIGH corrigeable "$OUT/lines-$index")"
  unfixed="$(grep -c ' sans-correctif$' "$OUT/lines-$index" || true)"
  echo "$image : $critical critique(s) et $high élevée(s) avec correctif, $unfixed sans correctif"
  echo "| \`$image\` | $critical | $high | $unfixed |" >> "$SUMMARY"
  fixable_packages "$report"
  blocking=$((blocking + critical))
done

if [ "$SCAN_FAIL_ON_CRITICAL" = "1" ] && [ "$blocking" -gt 0 ]; then
  echo "$blocking faille(s) critique(s) avec correctif : mettre à jour les images de base ou les paquets." >&2
  exit 1
fi
echo "Analyse terminée : $blocking faille(s) critique(s) avec correctif (rapport seulement)."
