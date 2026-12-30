#!/usr/bin/env bash
# Deterministic research pipeline: optional merge -> ledger render -> check -> privacy -> sources -> build -> qa.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
KIT="${RESEARCH_KIT:-$HOME/.config/opencode/skills/deep-research/scripts/research_kit.py}"
if [ "$#" -gt 0 ]; then
  python3 "$KIT" merge "$@"
fi
python3 "$KIT" ledger render
python3 "$KIT" check --notes
python3 "$KIT" privacy-check
python3 "$KIT" sources --out SOURCES.md
if [ -f report/build.py ]; then
  python3 report/build.py
fi
if [ -f report/report.pdf ]; then
  python3 "$KIT" qa --report report/report.pdf
fi
