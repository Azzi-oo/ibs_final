#!/usr/bin/env python3
"""Record per-container resource samples until stopped."""

import argparse
import csv
from datetime import datetime, timezone
import json
import subprocess
import time

CONTAINERS = ("aos-loadtest-main", "aos-loadtest-account", "aos-loadtest-db")
FIELDS = ("utc", "container", "cpu_percent", "memory", "memory_percent", "pids",
          "restart_count", "started_at", "oom_killed")

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output")
parser.add_argument("--interval", type=int, default=15)
args = parser.parse_args()
if args.interval < 2:
    parser.error("--interval must be at least 2 seconds")

with open(args.output, "x", newline="", encoding="utf-8") as output:
    writer = csv.DictWriter(output, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    try:
        while True:
            next_sample = time.monotonic() + args.interval
            stats = subprocess.check_output(
                ["docker", "stats", "--no-stream", "--format", "{{json .}}", *CONTAINERS],
                text=True, timeout=12,
            )
            status = subprocess.check_output(
                ["docker", "inspect", *CONTAINERS], text=True, timeout=5,
            )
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
