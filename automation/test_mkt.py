"""Offline regression tests. No real model, GitHub, service install or npm call."""

import contextlib
import fcntl
import importlib.util
import io
import json
import os
import plistlib
import signal
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import mkt
from mkt_runtime import classify, stream_call


def engine():
    spec = importlib.util.spec_from_file_location("autopilot", mkt.ENGINE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class PRRecovery(unittest.TestCase):
    def setUp(self):
        self.bot = engine()
        self.state = dict(repo="a/b", head="new", id="123", remotes={"topic": "new"})
        self.job = dict(pr=2, remote="topic")
        self.old = dict(
            number=2,
            state="open",
            head=dict(ref="topic", sha="old", repo=dict(full_name="a/b")),
            base=dict(ref="main"),
            body="<!-- mkt-auto-123 -->",
        )
        self.new = {**self.old, "head": {**self.old["head"], "sha": "new"}}

    def test_stale_head_refreshes_same_pr(self):
        with (
            patch.object(self.bot, "api", side_effect=[self.old, self.new]) as get,
            patch.object(self.bot, "remote_head", return_value="new"),
            patch.object(time, "sleep"),
        ):
            self.assertEqual(self.bot.ensure_pr(self.state, self.job), self.new)
        self.assertEqual([c.args for c in get.call_args_list], [("a/b", "/pulls/2")] * 2)

    def test_changed_origin_or_wrong_identity_stops(self):
        for sample in [
            self.old,
            {**self.new, "number": 3},
            {**self.new, "state": "closed"},
            {**self.new, "body": ""},
        ]:
            with (
                patch.object(self.bot, "remote_head", return_value="external"),
                patch.object(self.bot, "api", return_value=sample) as get,
                self.assertRaises(SystemExit),
            ):
                self.bot.ensure_pr(self.state, self.job)
            self.assertEqual(get.call_count, 1)


class Runtime(unittest.TestCase):
    def test_stream_quota_no_raw_log(self):
        secret = "do-not-print"
        reset = int(time.time()) + 600
        events = [
            {
                "type": "assistant",
                "message": {
                    "content": [
                        {"type": "tool_use", "name": "Bash", "input": {"command": "npm ci " + secret}}
                    ]
                },
            },
            {
                "type": "rate_limit_event",
                "rate_limit_info": {"status": "rejected", "resetsAt": reset * 1000},
            },
            {"type": "result", "is_error": True, "result": "usage limit"},
        ]
        lines = []
        code = "import sys; sys.stdin.read(); print(" + repr("\n".join(map(json.dumps, events))) + ")"
        rc, result = stream_call([sys.executable, "-c", code], "test", os.environ.copy(), lines.append)
        self.assertEqual(rc, 0)
        self.assertNotIn(secret, str(lines))
        self.assertIn("npm ci", str(lines))
        self.assertTrue(result.rejected)
        self.assertEqual(result.reset, reset)
        self.assertEqual(mkt.delay("quota", 1, reset, reset - 600), 690)

    def test_idle_timeout(self):
        with self.assertRaises(TimeoutError):
            stream_call(
                [sys.executable, "-c", "import time;time.sleep(15)"],
                "check",
                os.environ.copy(),
                print,
                idle=0.15,
            )

    def test_classify(self):
        for value in [
            "ECONNREFUSED 127.0.0.1",
            "connection reset",
            "HTTP 503",
            "Failed to connect to github.com",
        ]:
            self.assertEqual(classify(value), "network")
        for value in ["403 Forbidden", "invalid API key", "billing_error", "not logged in"]:
            self.assertEqual(classify(value), "blocked")
        self.assertEqual(classify("You've hit your limit"), "quota")
        self.assertEqual(mkt.delay("network", 8, 0, 0), 900)

    def test_plist(self):
        with patch.dict(os.environ, {"HTTPS_PROXY": "http://127.0.0.1:1", "GH_TOKEN": "private-key"}):
            with patch("shutil.which", return_value="/usr/bin/tool"):
                data = plistlib.dumps(mkt.agent_config(Path("/tmp/fixture"), {}))
        self.assertNotIn(b"127.0.0.1", data)
        self.assertNotIn(b"private-key", data)
        obj = plistlib.loads(data)
        self.assertEqual(obj["KeepAlive"], {"SuccessfulExit": False})
        self.assertEqual(obj["ProgramArguments"][-1], "_service")

    def test_lock(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "lock"
            with path.open("w") as handle:
                fcntl.flock(handle, fcntl.LOCK_EX)
                self.assertTrue(mkt.busy(path))
            self.assertFalse(mkt.busy(path))

    def test_supervisor_recovers(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / "worker.py"
            worker.write_text("""
import json,os,signal,sys
from pathlib import Path
p=Path(__file__).parent
counter=p/'n'
n=int(counter.read_text()) if counter.exists() else 0
counter.write_text(str(n+1))
if n==0: os.kill(os.getpid(),signal.SIGKILL)
if n in [1,2]:
    (p/'retry.json').write_text(json.dumps(dict(kind='network' if n==1 else 'quota')))
    sys.exit(75)
(p/'github-v3.json').write_text(json.dumps(dict(reviewed=True)))
""")
            with contextlib.ExitStack() as stack:
                for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
                    stack.callback(signal.signal, sig, signal.getsignal(sig))
                stack.enter_context(
                    patch.object(mkt, "engine_args", return_value=[sys.executable, str(worker)])
                )
                stack.enter_context(patch.object(mkt, "delay", return_value=0))
                stack.enter_context(patch.object(mkt.sys, "platform", "fixture"))
                stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
                self.assertEqual(mkt.supervise(folder, {"timeout": 5}), 0)
            self.assertEqual((folder / "n").read_text(), "4")
            self.assertEqual(mkt.read(folder / "heartbeat.json")["mode"], "DONE")
            self.assertFalse((folder / "recovery.json").exists())
            self.assertIn("heartbeat", (folder / "supervisor.log").read_text())


if __name__ == "__main__":
    unittest.main()
