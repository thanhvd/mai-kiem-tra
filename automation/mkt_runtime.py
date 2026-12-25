"""Small, private Claude stream adapter. Tool arguments and transcript never enter the activity log."""

import datetime as dt
import json
import os
import queue
import re
import signal
import subprocess
import threading
import time

NETWORK = re.compile(
    r"ECONN(?:REFUSED|RESET|ABORTED)|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH|"
    r"(?:could not|failed to) (?:resolve|connect)|connection (?:reset|refused|timed out)|"
    r"temporary failure in name resolution|network is unreachable|TLS handshake timeout|"
    r"i/o timeout|fetch failed|socket hang up|overloaded|temporarily unavailable|"
    r"(?:HTTP[/\d.]*|status code|API Error:?)\s*(?:408|429|50[0234]|529)\b",
    re.I,
)
QUOTA = re.compile(
    r"(?:usage|session|weekly|daily|claude|spending|rate)[ _-]?limit(?:ed|_error| reached| exceeded)?|"
    r"quota exceeded|you.ve hit your limit|hit your .{0,20}limit|out of extra usage",
    re.I,
)
HARD = re.compile(
    r"credit balance|payment required|insufficient_quota|invalid api key|not logged in|"
    r"authentication_error|account (?:disabled|suspended)|invalid bearer token|"
    r"billing_error|permission denied \(publickey\)|\b401\b",
    re.I,
)


def reset_time(value):
    try:
        stamp = float(value)
        if stamp > 1e12:
            stamp /= 1000
    except (TypeError, ValueError):
        try:
            stamp = dt.datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()
        except (TypeError, ValueError, OverflowError):
            return 0
    return int(stamp) if time.time() < stamp < time.time() + 32 * 86400 else 0


def classify(text, rejected=False):
    if HARD.search(text):
        return "blocked"
    if rejected or QUOTA.search(text):
        return "quota"
    if NETWORK.search(text):
        return "network"
    return "blocked"


class Events:
    def __init__(self, log):
        self.log = log
        self.result = {}
        self.reset = 0
        self.rejected = False
        self.failed_tools = set()
        self.net_error = False
        self.events = 0
        self.err = ""

    def consume(self, event):
        if isinstance(event, list):
            for e in event:
                self.consume(e)
            return
        if not isinstance(event, dict):
            return
        kind = event.get("type")
        self.events += 1
        if kind == "result":
            self.result = event
            self.reset = reset_time(event.get("resetsAt")) or self.reset
        elif kind == "rate_limit_event":
            info = event.get("rate_limit_info") or event.get("rateLimitInfo") or {}
            if info.get("status") == "rejected":
                self.rejected = True
                self.reset = reset_time(info.get("resetsAt", info.get("resets_at")))
        elif kind == "system" and event.get("subtype") == "init":
            self.log("Claude · phiên đã kết nối")
        elif kind in ("assistant", "user"):
            parts = (event.get("message") or {}).get("content", [])
            if not isinstance(parts, list):
                return
            for item in parts:
                if not isinstance(item, dict):
                    continue
                if item.get("type") == "tool_use":
                    name = item.get("name", "")
                    if name not in (
                        "Agent",
                        "Bash",
                        "Read",
                        "Glob",
                        "Grep",
                        "Write",
                        "Edit",
                        "Task",
                        "Skill",
                    ):
                        name = "tool"
                    arg = item.get("input") or {}
                    label = ""
                    if isinstance(arg, dict):
                        if name == "Bash":
                            label = next(
                                (
                                    x
                                    for x in [
                                        "npm ci",
                                        "npm run",
                                        "npm install",
                                        "npm view",
                                        "npm test",
                                        "openspec",
                                        "node",
                                        "git",
                                        "python3",
                                    ]
                                    if str(arg.get("command", "")).strip().startswith(x + " ")
                                    or arg.get("command") == x
                                ),
                                "",
                            )
                        elif name in ("Task", "Agent") and re.fullmatch(
                            r"mkt-[a-z-]+", str(arg.get("subagent_type", ""))
                        ):
                            label = arg["subagent_type"]
                    self.log("Claude · " + name + (" · " + label if label else ""))
                elif item.get("type") == "tool_result" and item.get("is_error"):
                    self.net_error = bool(NETWORK.search(str(item.get("content", ""))))
                    self.log(
                        "Claude · lỗi kết nối công cụ" if self.net_error else "Claude · công cụ trả lỗi"
                    )


def pump(stream, target, channel):
    try:
        for line in stream:
            target.put((channel, line))
    finally:
        stream.close()
        target.put((channel, None))


def stream_call(cmd, prompt, env, log, timeout=10800, idle=2700):
    events = Events(log)
    managed = env.get("MKT_MANAGED") == "1"
    child = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=env,
        start_new_session=not managed,
    )
    messages = queue.Queue(maxsize=256)
    for channel, pipe in (("stdout", child.stdout), ("stderr", child.stderr)):
        threading.Thread(target=pump, args=(pipe, messages, channel), daemon=True).start()
    begin = last = time.monotonic()
    ended = 0
    try:
        try:
            with child.stdin:
                child.stdin.write(prompt)
        except BrokenPipeError:
            pass
        while ended != 2 or child.poll() is None:
            now = time.monotonic()
            if now - begin > timeout or now - last > idle:
                raise TimeoutError("Claude không phát sự kiện trong 45 phút hoặc phiên vượt 3 giờ.")
            try:
                channel, line = messages.get(timeout=1)
            except queue.Empty:
                continue
            if line is None:
                ended += 1
                continue
            if channel == "stderr":
                events.err = (events.err + line)[-3000:]
                continue
            try:
                event = json.loads(line)
            except ValueError:
                events.err = (events.err + line)[-3000:]
                continue
            events.consume(event)
            last = time.monotonic()
        return child.returncode, events
    finally:
        if child.poll() is None:
            if managed:
                child.terminate()
            else:
                os.killpg(child.pid, signal.SIGTERM)
            try:
                child.wait(timeout=8)
            except subprocess.TimeoutExpired:
                if managed:
                    child.kill()
                else:
                    os.killpg(child.pid, signal.SIGKILL)
                child.wait()
