#!/usr/bin/env python3
"""Measure actual wall-clock sleep duration (not scheduler jitter of a periodic task).

Standalone laboratory helper — standard library only.
"""

from __future__ import annotations

import argparse
import statistics
import time


def measure_sleep_durations(requested_s: float, samples: int) -> list[float]:
    """Return elapsed seconds for each sleep call (measured after wake-up)."""
    durations: list[float] = []
    for _ in range(samples):
        t0 = time.perf_counter()
        time.sleep(requested_s)
        durations.append(time.perf_counter() - t0)
    return durations


def summarize(values: list[float]) -> tuple[float, float, float, float]:
    return (
        min(values),
        max(values),
        statistics.mean(values),
        statistics.pstdev(values) if len(values) > 1 else 0.0,
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Collect repeated sleep-duration measurements using perf_counter()."
    )
    parser.add_argument(
        "--sleep",
        type=float,
        default=0.01,
        help="Requested sleep duration in seconds (default: 0.01).",
    )
    parser.add_argument(
        "--samples",
        type=int,
        default=50,
        help="Number of measurements (default: 50).",
    )
    args = parser.parse_args()
    if args.samples < 1:
        raise SystemExit("--samples must be >= 1")
    if args.sleep < 0:
        raise SystemExit("--sleep must be non-negative")

    print(f"Requested sleep: {args.sleep:.6f} s  |  samples: {args.samples}")
    print("Quantity reported: actual elapsed time around time.sleep() (not CPU work).")
    print("Collecting…", flush=True)

    values = measure_sleep_durations(args.sleep, args.samples)
    vmin, vmax, mean, stdev = summarize(values)

    print()
    print(f"  minimum : {vmin*1000:.4f} ms")
    print(f"  maximum : {vmax*1000:.4f} ms")
    print(f"  mean    : {mean*1000:.4f} ms")
    print(f"  stdev   : {stdev*1000:.4f} ms")
    print(f"  mean deviation from nominal: {(mean - args.sleep)*1000:+.4f} ms")


if __name__ == "__main__":
    main()