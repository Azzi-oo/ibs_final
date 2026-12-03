#!/usr/bin/env python3
"""Record per-container resource samples until stopped."""

import argparse
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import sys
import time

CONTAINERS = ("aos-loadtest-main", "aos-loadtest-account", "aos-loadtest-db")
FIELDS = ("utc", "container", "cpu_percent", "memory", "memory_percent", "pids",
          "restart_count", "started_at", "oom_killed")

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--append", action="store_true")
parser.add_argument("--interval", type=int, default=15)
args = parser.parse_args()
if args.interval < 2:
    parser.error("--interval must be at least 2 seconds")

if args.append:
    with args.output.open(encoding="utf-8", newline="") as previous:
        if next(csv.reader(previous), None) != list(FIELDS):
            parser.error("--append requires an existing resource CSV with the expected columns")

with args.output.open("a" if args.append else "x", newline="", encoding="utf-8") as output:
    writer = csv.DictWriter(output, fieldnames=FIELDS, lineterminator="\n")
    if not args.append:
        writer.writeheader()
    try:
        while True:
            next_sample = time.monotonic() + args.interval
            try:
                stats = subprocess.check_output(
                    ["docker", "stats", "--no-stream", "--format", "{{json .}}", *CONTAINERS],
                    text=True, timeout=12,
                )
                status = subprocess.check_output(
                    ["docker", "inspect", *CONTAINERS], text=True, timeout=5,
                )
            except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as exc:
                print(f"{datetime.now(timezone.utc).isoformat()}: {exc}", file=sys.stderr, flush=True)
                time.sleep(max(0, next_sample - time.monotonic()))
                continue
            state = {item["Name"].lstrip("/"): item for item in json.loads(status)}
            timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
            for line in stats.splitlines():
                row = json.loads(line)
                item = state[row["Name"]]
                writer.writerow(dict(
                    utc=timestamp, container=row["Name"], cpu_percent=row["CPUPerc"],
                    memory=row["MemUsage"], memory_percent=row["MemPerc"], pids=row["PIDs"],
                    restart_count=item["RestartCount"], started_at=item["State"]["StartedAt"],
                    oom_killed=item["State"]["OOMKilled"],
                ))
            output.flush()
            time.sleep(max(0, next_sample - time.monotonic()))
    except KeyboardInterrupt:
        pass
