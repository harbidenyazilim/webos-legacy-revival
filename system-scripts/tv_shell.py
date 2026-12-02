#!/usr/bin/env python3
"""Shared raw-socket Telnet client and IPK deployment helper for LG webOS TVs."""

import base64
import json
import os
import re
import socket
import subprocess
import sys
import time

ELEVATE_BIN = "/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/elevate-service"


class TVShell:
    """Minimal raw-socket Telnet client compatible with Homebrew Channel shell."""

    def __init__(self, host, port=23, timeout=15):
        self.sock = socket.create_connection((host, port), timeout=timeout)
        self.sock.settimeout(timeout)
        self.buf = b""
        self._negotiate_until_prompt()

    def _read_chunk(self):
        data = self.sock.recv(4096)
        if not data:
            return b""
        out = bytearray()
        i = 0
        while i < len(data):
            if data[i] == 255 and i + 2 < len(data):
                cmd, opt = data[i + 1], data[i + 2]
                if cmd == 253:
                    self.sock.sendall(bytes([255, 252, opt]))
                elif cmd == 251:
                    self.sock.sendall(bytes([255, 254, opt]))
                i += 3
            else:
                out.append(data[i])
                i += 1
        return bytes(out)

    def _negotiate_until_prompt(self):
        deadline = time.time() + 10
        while time.time() < deadline:
            try:
                chunk = self._read_chunk()
                if not chunk:
                    break
                self.buf += chunk
                if b"# " in self.buf or b"$ " in self.buf or b"/ # " in self.buf:
                    break
            except socket.timeout:
                break
        self.buf = b""

    def run(self, cmd, timeout=30):
        marker = f"__DONE_{int(time.time() * 1000)}__"
        self.sock.settimeout(timeout)
        full = f"{cmd}\necho {marker}:$?\n"
        self.sock.sendall(full.encode("utf-8"))
        out = b""
        deadline = time.time() + timeout
        while time.time() < deadline:
            try:
                chunk = self._read_chunk()
                if not chunk:
                    break
                out += chunk
                text = out.decode("utf-8", errors="replace")
                m = re.search(rf"{marker}:(\d+)", text)
                if m:
                    rc = int(m.group(1))
                    cleaned = text[:m.start()]
                    lines = cleaned.splitlines()
                    if lines and lines[0].strip() == cmd.splitlines()[0].strip():
                        lines = lines[1:]
                    return rc, "\n".join(lines).strip()
            except socket.timeout:
                break
        return -1, out.decode("utf-8", errors="replace")

    def upload_bytes(self, remote_path, data, normalize_lf=False):
        if normalize_lf:
            data = data.replace(b"\r\n", b"\n")
        b64 = base64.b64encode(data).decode("ascii")
        chunk_size = 16000
        tmp_b64 = remote_path + ".b64"
        self.run(f"rm -f '{tmp_b64}' '{remote_path}'")
        for idx in range(0, len(b64), chunk_size):
            part = b64[idx : idx + chunk_size]
            rc, out = self.run(f"printf '%s' '{part}' >> '{tmp_b64}'")
            if rc != 0:
                raise RuntimeError(f"Upload failed at offset {idx}: {out}")
        rc, out = self.run(f"base64 -d '{tmp_b64}' > '{remote_path}' && rm -f '{tmp_b64}'")
        if rc != 0:
            raise RuntimeError(f"Base64 decode failed: {out}")

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


def deploy_ipk(project_dir, app_id, svc_id, version, host, port=23, launch=True):
    """Build an app IPK locally, upload to TV, install, elevate service, and launch."""
    subprocess.run([sys.executable, os.path.join(project_dir, "build.py")], check=True)
    ipk_name = f"{app_id}_{version}_all.ipk"
    ipk_path = os.path.join(project_dir, ipk_name)
    with open(ipk_path, "rb") as f:
        ipk_data = f.read()

    print(f"Connecting to {host}:{port}...")
    tv = TVShell(host, port)
    try:
        remote_ipk = f"/tmp/{ipk_name}"
        print(f"Uploading {ipk_name} ({len(ipk_data)} bytes)...")
        tv.upload_bytes(remote_ipk, ipk_data)

        print("Installing IPK...")
        payload = json.dumps({"id": app_id, "ipkUrl": remote_ipk, "subscribe": False})
        rc, out = tv.run(f"luna-send -n 1 palm://com.webos.appInstallService/dev/install '{payload}'", timeout=60)
        print(out)

        time.sleep(2)
        if svc_id:
            print(f"Elevating {svc_id} and updating 50-uydutv-elevate...")
            tv.run(f"[ -x '{ELEVATE_BIN}' ] && '{ELEVATE_BIN}' '{svc_id}' || true")
            elevate_local = os.path.join(os.path.dirname(os.path.abspath(__file__)), "50-uydutv-elevate")
            if os.path.exists(elevate_local):
                with open(elevate_local, "rb") as ef:
                    tv.run("mkdir -p /var/lib/webosbrew/init.d")
                    tv.upload_bytes("/var/lib/webosbrew/init.d/50-uydutv-elevate", ef.read(), normalize_lf=True)
                    tv.run("chmod 755 /var/lib/webosbrew/init.d/50-uydutv-elevate")
            tv.run(f"ls-control scan-services && pkill -f '{svc_id}' || true")

        tv.run(f"rm -f '{remote_ipk}'")

        if launch:
            print(f"Launching {app_id}...")
            tv.run(
                f"luna-send -n 1 palm://com.webos.applicationManager/closeByAppId '{{\"id\":\"{app_id}\"}}' >/dev/null 2>&1; "
                f"sleep 1; luna-send -n 1 palm://com.webos.applicationManager/launch '{{\"id\":\"{app_id}\"}}'"
            )
        print(f"{app_id} v{version} deployment complete.")
    finally:
        tv.close()
