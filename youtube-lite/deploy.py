#!/usr/bin/env python3
"""Build and deploy YouTube Lite IPK to a rooted LG webOS TV over Telnet."""

import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "system-scripts")))
from tv_shell import deploy_ipk  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description="Build and deploy YouTube Lite IPK to LG webOS TV.")
    parser.add_argument("--host", default=os.environ.get("TV_HOST", ""), help="TV IP address (or set TV_HOST env var)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("TV_PORT", "23")), help="Telnet port (default: 23)")
    parser.add_argument("--no-launch", action="store_true", help="Do not launch app after install")
    args = parser.parse_args()

    if not args.host:
        print("Error: --host <TV_IP> or TV_HOST environment variable is required.", file=sys.stderr)
        sys.exit(2)

    deploy_ipk(HERE, "org.local.ytlite", "org.local.ytlite.service", "2.0.0", args.host, args.port, launch=not args.no_launch)


if __name__ == "__main__":
    main()
