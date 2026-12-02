#!/usr/bin/env python3
"""Install webOS Legacy Revival system scripts onto a rooted LG webOS TV."""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tv_shell import TVShell  # noqa: E402

INIT_DIR = "/var/lib/webosbrew/init.d"


def main():
    parser = argparse.ArgumentParser(
        description="Upload and activate webOS optimization scripts in /var/lib/webosbrew/init.d/."
    )
    parser.add_argument("--host", default=os.environ.get("TV_HOST", ""), help="TV IP address (or set TV_HOST env var)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("TV_PORT", "23")), help="Telnet port (default: 23)")
    parser.add_argument("--no-debloat", action="store_true", help="Skip 60-system-debloat script")
    parser.add_argument("--no-autostart", action="store_true", help="Skip 70-uydutv-autostart script")
    parser.add_argument("--no-run", action="store_true", help="Upload only; do not apply optimizations immediately")
    args = parser.parse_args()

    if not args.host:
        print("Error: --host <TV_IP> or TV_HOST environment variable is required.", file=sys.stderr)
        sys.exit(2)

    scripts = ["40-uydutv-priority", "50-uydutv-elevate"]
    if not args.no_debloat:
        scripts.append("60-system-debloat")
    if not args.no_autostart:
        scripts.append("70-uydutv-autostart")

    print(f"Connecting to {args.host}:{args.port}...")
    tv = TVShell(args.host, args.port)
    try:
        rc, hb_check = tv.run(f"[ -d '{INIT_DIR}' ] && echo OK || echo MISSING")
        if "OK" not in hb_check:
            print(
                f"Warning: {INIT_DIR} does not exist. Make sure Homebrew Channel root mode is enabled.",
                file=sys.stderr,
            )
            tv.run(f"mkdir -p '{INIT_DIR}'")

        for name in scripts:
            local_path = os.path.join(HERE, name)
            remote_path = f"{INIT_DIR}/{name}"
            with open(local_path, "rb") as f:
                data = f.read()
            print(f"Uploading {name} -> {remote_path}...")
            tv.upload_bytes(remote_path, data, normalize_lf=True)
            rc, err = tv.run(f"chmod 755 '{remote_path}' && sh -n '{remote_path}'")
            if rc != 0:
                raise RuntimeError(f"Syntax check failed for {remote_path}: {err}")
            print(f"  OK ({name})")

        if not args.no_run:
            print("Applying elevation, priority tuning, and debloat now...")
            tv.run(f"{INIT_DIR}/50-uydutv-elevate")
            tv.run(f"{INIT_DIR}/40-uydutv-priority --apply")
            if not args.no_debloat:
                tv.run(f"{INIT_DIR}/60-system-debloat --now")
            tv.run(f"{INIT_DIR}/40-uydutv-priority --watch")
            print("System scripts installed and running.")
        else:
            print("System scripts uploaded (changes will apply on next reboot).")
    finally:
        tv.close()


if __name__ == "__main__":
    main()
