#!/usr/bin/env python3
"""First-line diagnostics: what is wrong with Bookify on Kubernetes right now?

Reads pods, events, logs, volumes and the ingress; changes nothing. Exits with 1
when it finds a problem, so it also works in scheduled checks.

    scripts/diagnose.py [--context k3d-bookify] [--namespace bookify] [--since 15m]
"""

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone


class Cluster:
    def __init__(self, context: str, namespace: str) -> None:
        self.base = ["kubectl", "--context", context, "--namespace", namespace]

    def run(self, *args: str) -> str:
        result = subprocess.run(
            [*self.base, *args], capture_output=True, text=True, timeout=60, check=False
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr.strip() or f"kubectl {args[0]} failed")
        return result.stdout

    def items(self, *args: str) -> list[dict]:
        return json.loads(self.run("get", *args, "-o", "json"))["items"]


def check_pods(pods: list[dict]) -> list[str]:
    problems = []
    for pod in pods:
        name, status = pod["metadata"]["name"], pod["status"]
        # Pods of finished Jobs are covered by check_jobs.
        if status["phase"] in ("Succeeded", "Failed"):
            continue
        if status["phase"] == "Pending" and not status.get("containerStatuses"):
            reason = next(
                (c.get("message", "") for c in status.get("conditions", []) if c["status"] == "False"),
                "",
            )
            problems.append(f"{name} is not scheduled: {reason}")
        statuses = status.get("initContainerStatuses", []) + status.get("containerStatuses", [])
        for container in statuses:
            label = f"{name}/{container['name']}"
            waiting = container["state"].get("waiting")
            if waiting and waiting.get("reason") not in ("PodInitializing", "ContainerCreating"):
                problems.append(f"{label} is waiting: {waiting.get('reason')}")
            last = container.get("lastState", {}).get("terminated")
            if last and container["restartCount"] > 0:
                problems.append(
                    f"{label} restarted {container['restartCount']} times, last exit: "
                    f"{last.get('reason')} (code {last.get('exitCode')})"
                )
            if container["state"].get("running") and not container["ready"]:
                problems.append(f"{label} is running but not ready")
    return problems


def check_deployments(deployments: list[dict]) -> list[str]:
    return [
        f"{d['metadata']['name']} has {d['status'].get('availableReplicas', 0)} of "
        f"{d['spec']['replicas']} replicas available"
        for d in deployments
        if d["status"].get("availableReplicas", 0) < d["spec"]["replicas"]
    ]


def check_jobs(jobs: list[dict]) -> list[str]:
    return [
        f"Job {job['metadata']['name']} failed: {condition.get('reason')}"
        for job in jobs
        for condition in job["status"].get("conditions", [])
        if condition["type"] == "Failed" and condition["status"] == "True"
    ]


def check_volumes(claims: list[dict]) -> list[str]:
    return [
        f"Volume {c['metadata']['name']} is {c['status']['phase']}"
        for c in claims
        if c["status"]["phase"] != "Bound"
    ]


def check_backup(cronjobs: list[dict], now: datetime) -> list[str]:
    for job in cronjobs:
        if not job["metadata"]["name"].endswith("-backup"):
            continue
        created = job["metadata"]["creationTimestamp"]
        last = datetime.fromisoformat(
            job["status"].get("lastSuccessfulTime", created).replace("Z", "+00:00")
        )
        hours = (now - last).total_seconds() / 3600
        if hours > 26:
            return [f"No successful database backup in the last {hours:.0f} hours"]
    return []


def summarise_logs(text: str) -> Counter:
    """Group JSON log lines at error level (pino level 50 and up) by message."""
    messages: Counter = Counter()
    for line in text.splitlines():
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if isinstance(entry, dict) and entry.get("level", 0) >= 50:
            message = str(entry.get("msg") or (entry.get("err") or {}).get("message", "unknown"))
            # Collapse IDs and numbers so that repeats of one error are counted together.
            messages[re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27}|\d+", "<n>", message.strip())[:160]] += 1
    return messages


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--context", default="k3d-bookify")
    parser.add_argument("--namespace", default="bookify")
    parser.add_argument("--since", default="15m", help="how far back to read logs")
    args = parser.parse_args()
    cluster = Cluster(args.context, args.namespace)

    try:
        pods = cluster.items("pods")
        sections = {
            "Deployments": check_deployments(cluster.items("deployments")),
            "Pods": check_pods(pods),
            "Jobs": check_jobs(cluster.items("jobs")),
            "Volumes": check_volumes(cluster.items("persistentvolumeclaims")),
            "Backups": check_backup(cluster.items("cronjobs"), datetime.now(timezone.utc)),
        }
        events = Counter(
            f"{e['involvedObject']['kind']}/{e['involvedObject']['name']}: "
            f"{e.get('reason')}: {(e.get('message') or '').strip()[:140]}"
            for e in cluster.items("events", "--field-selector", "type=Warning")
        )
        errors: Counter = Counter()
        for pod in pods:
            component = pod["metadata"].get("labels", {}).get("app.kubernetes.io/component")
            if component in ("api", "worker") and pod["status"]["phase"] == "Running":
                log = cluster.run("logs", pod["metadata"]["name"], "-c", component, f"--since={args.since}")
                for message, count in summarise_logs(log).items():
                    errors[f"{component}: {message}"] += count
    except (RuntimeError, subprocess.TimeoutExpired, OSError) as error:
        print(f"Cannot read the cluster: {error}", file=sys.stderr)
        return 2

    sections[f"Errors in logs (last {args.since})"] = [f"{n}x {m}" for m, n in errors.most_common(10)]

    print(f"Bookify diagnostics for {args.context}/{args.namespace}")
    for title, problems in sections.items():
        print(f"\n[{'PROBLEM' if problems else 'OK'}] {title}")
        for problem in problems:
            print(f"  - {problem}")
    # Events can describe problems that are already over, so they do not fail the check.
    print("\n[INFO] Recent warning events" + ("" if events else ": none"))
    for message, _ in events.most_common(10):
        print(f"  - {message}")
    return 1 if any(sections.values()) else 0


if __name__ == "__main__":
    sys.exit(main())
