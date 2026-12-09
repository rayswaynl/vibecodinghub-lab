#!/usr/bin/env python3
"""Strict sandbox guard for VibeCodingHub shared Lab branches.

Allows co-building anywhere inside public/ (extending existing games/widgets, shared modules,
or adding new widgets) while blocking all paths outside public/, external scripts, eval, and secrets.
"""
import json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ALLOWED_PREFIX = "public/"
MAX_FILE_BYTES = 122880  # 120 KB per file
FORBIDDEN_PATTERNS = [
    r"eval\s*\(",
    r"new\s+Function\s*\(",
    r"document\.write\s*\(",
    r"<script[^>]+src\s*=\s*[\"']https?://",
    r"process\.env",
    r"DISCORD_TOKEN",
    r"127\.0\.0\.1",
    r"localhost:\d+",
]


def run(cmd):
    env = os.environ.copy()
    env["GIT_CONFIG_COUNT"] = "1"
    env["GIT_CONFIG_KEY_0"] = "safe.directory"
    env["GIT_CONFIG_VALUE_0"] = "*"
    return subprocess.check_output(cmd, cwd=ROOT, env=env, text=True).strip()


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else "main"
    diff_files = [f for f in run(["git", "diff", "--name-only", f"{base}...HEAD"]).splitlines() if f]
    staged = [f for f in run(["git", "diff", "--cached", "--name-only"]).splitlines() if f]
    modified = [f for f in run(["git", "diff", "--name-only"]).splitlines() if f]
    untracked = [f for f in run(["git", "ls-files", "--others", "--exclude-standard"]).splitlines() if f]
    all_files = sorted(set(diff_files + staged + modified + untracked))
    errors = []
    for rel in all_files:
        if ".." in rel or rel.startswith("/"):
            errors.append(f"Path traversal geblokkeerd: {rel}")
            continue
        if not rel.startswith(ALLOWED_PREFIX):
            errors.append(f"Buiten sandbox-allowlist ({ALLOWED_PREFIX}): {rel}")
            continue
        fp = ROOT / rel
        if fp.exists() and fp.is_file():
            raw = fp.read_bytes()
            if len(raw) > MAX_FILE_BYTES:
                errors.append(f"Bestand te groot (>120KB): {rel}")
            txt = raw.decode("utf-8", "replace")
            for pat in FORBIDDEN_PATTERNS:
                if re.search(pat, txt, re.IGNORECASE):
                    errors.append(f"Verboden patroon ({pat}) in {rel}")
    manifest = ROOT / "public" / "widgets" / "manifest.json"
    try:
        data = json.loads(manifest.read_text(encoding="utf-8"))
        assert isinstance(data.get("widgets"), list)
    except Exception as e:
        errors.append(f"Ongeldige manifest.json: {e}")
    if errors:
        print("SANDBOX_FAIL")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print(f"SANDBOX_OK files={len(all_files)} widgets={len(data.get('widgets', []))}")


if __name__ == "__main__":
    main()

