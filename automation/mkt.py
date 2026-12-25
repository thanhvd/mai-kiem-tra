#!/usr/bin/env python3
"""Mai Kiểm Tra! v4 • run ở Terminal, start để chạy nền trên macOS."""

import argparse
import datetime
import fcntl
import hashlib
import json
import os
import plistlib
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
ENGINE = ROOT / "automation/mkt-auto.py"
# Updating the controller must not change the Git tree of a running campaign.
if ROOT.parts[-3:] == (".git", "mkt-auto", "runner"):
    ROOT = ROOT.parents[2]
REPO = "thanhvd/mai-kiem-tra"
BASE = "chore/openspec-autopilot-v3"
LABEL = "com.thanhvd.mkt." + hashlib.sha256(os.fsencode(ROOT)).hexdigest()[:12]
PLIST = Path.home() / "Library/LaunchAgents" / (LABEL + ".plist")
DOMAIN = f"gui/{os.getuid()}"
TARGET = DOMAIN + "/" + LABEL
HEARTBEAT = 60
LIMIT = {"crash": 3, "stall": 2, "network": 8, "quota": 8, "ci": 2}


def read(path):
    return json.loads(path.read_text()) if path.is_file() else {}


def write(path, data):
    tmp = path.with_name(path.name + f".tmp.{os.getpid()}")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    tmp.replace(path)


def stamp(t=None):
    return (
        datetime.datetime.fromtimestamp(t if t else time.time())
        .astimezone()
        .isoformat(timespec="seconds")
    )


def busy(path):
    if not path.exists():
        return False
    with path.open("r") as stream:
        try:
            fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return True
    return False


def cmd(argv, timeout=45):
    proc = subprocess.run(argv, check=False, capture_output=True, text=True, timeout=timeout)
    if proc.returncode:
        raise SystemExit("Kiểm tra lại " + " ".join(argv[:3]) + " · mã " + str(proc.returncode))
    return proc.stdout.strip()


def runtime_path():
    return Path(cmd(["git", "rev-parse", "--absolute-git-dir"])) / "mkt-auto"


def engine_args(config):
    result = [
        sys.executable,
        "-B",
        "-u",
        str(ENGINE),
        "--public-repo",
        REPO,
        "--start-ref",
        config["base"],
        "--max-fixes",
        str(config["fixes"]),
        "--ci-timeout",
        str(config["timeout"]),
    ]
    if config.get("single"):
        result.append("--single-pr")
    if config.get("retry"):
        result.append("--retry-blocked")
    return result


def check(config, folder):
    if sys.version_info < (3, 11):
        raise SystemExit("Cần Python 3.11+.")
    for tool in ("git", "gh", "node", "npm", "claude", "openspec"):
        if not shutil.which(tool):
            raise SystemExit(f"Thiếu {tool} trong PATH.")
    if cmd(["node", "-p", "process.versions.node.split('.')[0]"]) != "24":
        raise SystemExit("Chọn Node 24 của dự án trước khi chạy.")
    if busy(folder / "lock") or busy(folder / "supervisor.lock"):
        raise SystemExit("Có phiên đang hoạt động. Dùng status.")
    if cmd(["git", "remote", "get-url", "origin"]).removesuffix(".git") not in [
        f"https://github.com/{REPO}",
        f"git@github.com:{REPO}",
        f"ssh://git@github.com/{REPO}",
    ]:
        raise SystemExit("Sai origin. Lệnh này dành riêng cho " + REPO)
    if cmd(["git", "status", "--porcelain"]) and not (folder / "github-v3.json").exists():
        raise SystemExit("Bản làm việc chưa sạch, không tự nhập các thay đổi cũ.")
    for key, val in os.environ.items():
        if key.lower() in (
            "http_proxy",
            "https_proxy",
            "all_proxy",
            "npm_config_proxy",
            "npm_config_https_proxy",
        ):
            if urlsplit(val).hostname in ("127.0.0.1", "::1", "localhost"):
                print(
                    "Phát hiện proxy cục bộ. Kiểm tra kết nối trong Terminal. LaunchAgent không lưu proxy từ phiên này."
                )
                break
    cmd(["git", "var", "GIT_AUTHOR_IDENT"])
    cmd(["claude", "auth", "status", "--text"])
    cmd(["gh", "auth", "status", "--active", "--hostname", "github.com"])
    subprocess.run(engine_args(config) + ["--check"], check=True)
    for dep in ("eslint", "@types/react-dom"):
        cmd(
            [
                "npm",
                "view",
                dep,
                "version",
                "--prefer-online",
                "--fetch-retries=1",
                "--fetch-retry-mintimeout=1500",
                "--fetch-timeout=15000",
            ],
            timeout=50,
        )
    print("Kiểm tra ban đầu đạt. Chưa chạy model hay đẩy thay đổi.")


def agent_config(folder, config):
    # Avoid persisting the Terminal environment, OAuth credentials and per-session proxy.
    dirs = [
        str(Path(shutil.which(x)).parent) for x in ("node", "npm", "gh", "openspec", "claude", "git")
    ]
    dirs += [
        str(Path(sys.executable).parent),
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
        "/usr/sbin",
        "/sbin",
    ]
    return dict(
        Label=LABEL,
        WorkingDirectory=str(ROOT),
        ProgramArguments=[sys.executable, "-B", "-u", str(Path(__file__).resolve()), "_service"],
        RunAtLoad=True,
        KeepAlive={"SuccessfulExit": False},
        ThrottleInterval=60,
        ExitTimeOut=40,
        StandardOutPath=str(folder / "service.log"),
        StandardErrorPath=str(folder / "service.log"),
        EnvironmentVariables={"PATH": ":".join(dict.fromkeys(dirs)), "LANG": "en_US.UTF-8"},
    )


def delay(kind, attempt, reset, now):
    if kind == "quota":
        return max(60, reset - now + 90) if now < reset < now + 32 * 86400 else min(3600, 1800 * attempt)
    if kind == "ci":
        return 300
    return min(900, 30 * 2 ** (attempt - 1))


def describe(folder):
    checkpoint = read(folder / "github-v3.json")
    job = checkpoint.get("active") or {}
    return job.get("ticket", "—"), job.get("step", "—"), len(checkpoint.get("history", {})), checkpoint


def state(folder, mode, **extra):
    ticket, step, count, _ = describe(folder)
    data = dict(
        mode=mode, at=time.time(), pid=os.getpid(), ticket=ticket, step=step, records=count, **extra
    )
    write(folder / "heartbeat.json", data)
    return data


def log(folder, line):
    entry = stamp() + "  " + line
    with (folder / "supervisor.log").open("a") as f:
        print(entry, file=f)
    print(entry, flush=True)


def status(folder):
    info = read(folder / "heartbeat.json")
    ticket, step, count, cp = describe(folder)
    worker = busy(folder / "lock")
    supervisor = busy(folder / "supervisor.lock")
    mode = info.get("mode", "READY")
    if not supervisor:
        if worker:
            mode = "WORKER_ONLY"
        elif mode in ("RUNNING", "WAIT", "STARTING"):
            mode = "INTERRUPTED"
    print(
        f"{mode} · {ticket} / {step} · {sum(k.startswith('T') for k in cp.get('history', {}))}/28 ticket đã xử lý"
    )
    print(
        "Supervisor",
        "đang chạy" if supervisor else "không chạy",
        "· Worker",
        "giữ khóa" if worker else "không giữ khóa",
    )
    if info.get("at"):
        print("Heartbeat gần nhất", stamp(info["at"]))
    if info.get("reason"):
        print("Ghi chú", info["reason"])
    if mode == "WAIT" and info.get("until"):
        print("Lần thử tiếp theo", stamp(info["until"]))
    if cp.get("final_url"):
        print("PR cuối", cp["final_url"])
    print("Nhật ký", folder)


def kill_group(proc):
    # Only signal the session that this supervisor launched.
    try:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=15)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        proc.wait()
    except ProcessLookupError:
        pass


def supervise(folder, config, service=False):
    with (folder / "supervisor.lock").open("a") as guard:
        try:
            fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return 0
        return monitor(folder, config, service)


def monitor(folder, config, service):
    if busy(folder / "lock"):
        log(folder, "Một worker khác đang giữ khóa. Không khởi chạy trùng.")
        return 1 if service else 0
    if service and not (folder / "enabled").exists():
        return 0
    stopping = False

    def request_stop(*_):
        nonlocal stopping
        stopping = True

    for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, request_stop)

    def stopped():
        return stopping or (folder / "stop").exists() or (service and not (folder / "enabled").exists())

    def finish(mode, reason):
        if service:
            (folder / "enabled").unlink(missing_ok=True)
        state(folder, mode, reason=reason)
        log(folder, mode + " · " + reason)
        return 0 if mode in ("DONE", "STOPPED") or service else 1

    loop = read(folder / "recovery.json")
    if (
        service
        and config.get("retry")
        and read(folder / "github-v3.json").get("cycle", 0) > config.get("cycle", 0)
    ):
        config["retry"] = False
    env = dict(
        os.environ,
        MKT_MANAGED="1",
        MKT_SUPERVISOR=str(os.getpid()),
        PYTHONDONTWRITEBYTECODE="1",
        OPENSPEC_TELEMETRY="0",
        DO_NOT_TRACK="1",
        npm_config_fetch_retries="3",
        npm_config_fetch_retry_mintimeout="4000",
        npm_config_fetch_retry_maxtimeout="30000",
        npm_config_fetch_timeout="45000",
    )
    caffeinate = None
    if sys.platform == "darwin":
        caffeinate = subprocess.Popen(["/usr/bin/caffeinate", "-i", "-w", str(os.getpid())])
    try:
        while not stopped():
            until = loop.get("until", 0)
            if until > time.time():
                remaining = until - time.time()
                state(folder, "WAIT", reason=loop["kind"], until=until)
                for _ in range(int(min(HEARTBEAT, remaining)) + 1):
                    if stopped() or time.time() >= until:
                        break
                    time.sleep(1)
                continue
            state(folder, "STARTING")
            hint = folder / "retry.json"
            hint.unlink(missing_ok=True)
            log(folder, "Khởi động worker từ checkpoint")
            start = time.time()
            beat = 0
            with (folder / "runner.log").open("a") as fp:
                worker = subprocess.Popen(
                    engine_args(config),
                    stdin=subprocess.DEVNULL,
                    stdout=fp,
                    stderr=subprocess.STDOUT,
                    start_new_session=True,
                    env=env,
                )
                fail = ""
                try:
                    while worker.poll() is None:
                        if stopped():
                            kill_group(worker)
                            break
                        if time.time() - beat >= HEARTBEAT:
                            beat = time.time()
                            info = state(folder, "RUNNING", worker=worker.pid)
                            last = max(start, os.stat(fp.fileno()).st_mtime)
                            log(
                                folder, f"heartbeat · {info['ticket']} {info['step']} · PID {worker.pid}"
                            )
                            # Claude itself has a 45 minute idle timeout. CI prints only changes.
                            if beat - last > max(65, config["timeout"] + 10) * 60:
                                fail = "stall"
                                kill_group(worker)
                                break
                        time.sleep(1)
                finally:
                    if worker.poll() is None or worker.returncode != 0:
                        kill_group(worker)
            if stopped():
                break
            if worker.returncode == 0:
                if not read(folder / "github-v3.json").get("reviewed"):
                    return finish("PAUSED", "Worker thoát nhưng chưa có báo cáo cuối.")
                (folder / "recovery.json").unlink(missing_ok=True)
                return finish("DONE", "Đợt chạy đã kết thúc. Rà báo cáo và kết quả CI trước nghiệm thu.")
            advice = read(hint) if worker.returncode == 75 else {}
            kind = fail or advice.get("kind") or ("crash" if worker.returncode < 0 else "blocked")
            if kind not in LIMIT:
                return finish("PAUSED", "Cần kiểm tra runner.log và last-error.log. Không thử mù.")
            ticket, step, _, cp = describe(folder)
            key = [ticket, step, cp.get("head")]
            counts = loop.get("counts", {}) if loop.get("key") == key else {}
            counts[kind] = attempt = counts.get(kind, 0) + 1
            if attempt > LIMIT[kind]:
                return finish("PAUSED", f"Đã hết lượt tự thử cho {kind}. Kiểm tra logs rồi chạy lại.")
            until = time.time() + delay(kind, attempt, advice.get("reset", 0), time.time())
            loop = dict(key=key, kind=kind, attempt=attempt, until=until, counts=counts)
            write(folder / "recovery.json", loop)
            log(folder, f"{kind} · thử lại {attempt}/{LIMIT[kind]} lúc {stamp(until)}")
        if service and (folder / "enabled").exists() and not (folder / "stop").exists():
            state(folder, "INTERRUPTED", reason="Phiên hệ thống gián đoạn, giữ checkpoint.")
            return 1
        return finish("STOPPED", "Đã dừng có chủ đích, giữ checkpoint.")
    finally:
        if caffeinate is not None:
            caffeinate.terminate()
            caffeinate.wait(timeout=5)


def loaded():
    return (
        subprocess.run(
            ["launchctl", "print", TARGET],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        ).returncode
        == 0
    )


def main():
    os.chdir(ROOT)
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "action", choices=["check", "run", "start", "status", "logs", "stop", "uninstall", "_service"]
    )
    parser.add_argument("--start-ref", default=None)
    parser.add_argument("--single-pr", action="store_true")
    parser.add_argument("--retry-blocked", action="store_true")
    parser.add_argument("--max-fixes", type=int, choices=range(11), default=None)
    parser.add_argument("--ci-timeout", type=int, default=None)
    args = parser.parse_args()
    folder = runtime_path()
    if args.action == "status":
        status(folder)
        return 0
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    if args.action == "logs":
        return subprocess.call(
            ["tail", "-n", "25", "-F", str(folder / "runner.log"), str(folder / "supervisor.log")]
        )
    configfile = folder / "settings-v4.json"
    if args.action == "_service":
        if not (folder / "enabled").exists():
            return 0
        return supervise(folder, read(configfile), True)
    if args.action in ("stop", "uninstall"):
        (folder / "enabled").unlink(missing_ok=True)
        (folder / "stop").touch()
        if sys.platform == "darwin" and PLIST.exists() and loaded():
            subprocess.run(["launchctl", "bootout", TARGET], check=True)
        if args.action == "uninstall" and PLIST.exists():
            PLIST.unlink()
        print("Đã yêu cầu dừng v4. Dùng status để kiểm tra. Giữ nguyên checkpoint.")
        return 0
    old = read(configfile)
    cp = read(folder / "github-v3.json")
    if args.action == "start" and sys.platform != "darwin":
        raise SystemExit("LaunchAgent cần macOS. Dùng run.")
    cfg = dict(
        base=args.start_ref or old.get("base", BASE),
        single=args.single_pr or cp.get("single", old.get("single", False)),
        retry=args.retry_blocked,
        cycle=cp.get("cycle", 0),
        fixes=args.max_fixes if args.max_fixes is not None else old.get("fixes", 3),
        timeout=args.ci_timeout if args.ci_timeout is not None else old.get("timeout", 50),
    )
    if cfg["timeout"] < 1:
        raise SystemExit("--ci-timeout phải dương.")
    if args.action == "check":
        check(cfg, folder)
        return 0
    if busy(folder / "supervisor.lock") or busy(folder / "lock"):
        status(folder)
        raise SystemExit("Không mở phiên thứ hai.")
    if cp.get("reviewed") and not cfg["retry"]:
        status(folder)
        return 0
    if not cp:
        check(cfg, folder)
    elif cmd(["git", "branch", "--show-current"]) != cp["branch"]:
        raise SystemExit("Sai nhánh checkpoint.")
    (folder / "stop").unlink(missing_ok=True)
    if read(folder / "heartbeat.json").get("mode") == "PAUSED":
        (folder / "recovery.json").unlink(missing_ok=True)
    write(configfile, cfg)
    if args.action == "run":
        (folder / "enabled").unlink(missing_ok=True)
        return supervise(folder, cfg)
    PLIST.parent.mkdir(parents=True, exist_ok=True)
    if PLIST.exists() and loaded():
        subprocess.run(["launchctl", "bootout", TARGET], check=True)
    PLIST.write_bytes(plistlib.dumps(agent_config(folder, cfg)))
    PLIST.chmod(0o600)
    (folder / "enabled").touch()
    result = subprocess.run(["launchctl", "bootstrap", DOMAIN, str(PLIST)], check=False)
    if result.returncode:
        (folder / "enabled").unlink(missing_ok=True)
        raise SystemExit("LaunchAgent không nạp được. Kiểm tra quyền macOS hoặc dùng run.")
    print("Đã nạp LaunchAgent. Kiểm tra bằng python3 automation/mkt.py status và logs.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        raise SystemExit("Kiểm tra lệnh " + str(exc.cmd[0]) + " thất bại. Xem quyền hoặc mạng.")
