#!/usr/bin/env python3
"""Summarize k6 samples by elapsed-time window and business transaction."""

import argparse
from collections import defaultdict
import csv
from pathlib import Path
from statistics import quantiles
import sys
from urllib.parse import parse_qs

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("directory", type=Path)
parser.add_argument("--window", type=int, default=900, help="Window length in seconds")
parser.add_argument("--duration", type=int, help="Scheduled duration, in seconds")
args = parser.parse_args()
if args.window <= 0:
    parser.error("--window must be positive")
if args.duration is not None and args.duration <= 0:
    parser.error("--duration must be positive")

first = None
intervals = defaultdict(lambda: defaultdict(list))
metrics = {
    "transaction_duration", "transaction_failed", "http_reqs",
    "http_req_failed", "dropped_iterations", "availability_failed",
}
with (args.directory / "metrics.csv").open(encoding="utf-8", newline="") as samples:
    for row in csv.DictReader(samples):
        metric = row["metric_name"]
        if metric not in metrics:
            continue
        timestamp = int(row["timestamp"])
        if first is None:
            first = timestamp
        elapsed = max(0, timestamp - first)
        if args.duration is not None:
            elapsed = min(elapsed, args.duration - 1)
        if not row.get("scenario"):
            continue  # Exclude the final separate availability probe.
        values = intervals[elapsed // args.window]
        value = float(row["metric_value"])
        name = parse_qs(row["extra_tags"]).get("transaction", [""])[0]
        if metric.startswith("transaction_") and not name.startswith("_UC"):
            continue
        values[metric, name].append(value)

writer = csv.writer(sys.stdout, lineterminator="\n")
writer.writerow([
    "window_start_s", "transaction", "completed", "errors", "error_percent", "p95_ms",
    "http_requests_in_window", "http_errors_in_window", "drops_in_window",
    "availability_samples_in_window", "availability_failures_in_window",
])
for interval, values in sorted(intervals.items()):
    names = sorted(name for metric, name in values if metric == "transaction_duration")
    for name in names or [""]:
        durations = values["transaction_duration", name]
        failed = values["transaction_failed", name]
        p95 = quantiles(durations, n=100, method="inclusive")[94] if len(durations) > 1 else next(iter(durations), None)
        writer.writerow([
            interval * args.window, name, len(durations), int(sum(failed)),
            round(100 * sum(failed) / len(failed), 4) if failed else "",
            round(p95, 3) if p95 is not None else "",
            int(sum(values["http_reqs", ""])), int(sum(values["http_req_failed", ""])),
            int(sum(values["dropped_iterations", ""])), len(values["availability_failed", ""]),
            int(sum(values["availability_failed", ""])),
        ])
