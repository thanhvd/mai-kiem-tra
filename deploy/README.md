# Deploy: https://mai-kiem-tra.thanhvu.work

```
push main --> GitHub Actions (MKT CI and delivery xanh -> .github/workflows/deploy.yml)
                 | ssh thanhvd@15.235.167.42 <sha>   (deploy key = forced command)
                 v
           ~/deploy/mai-kiem-tra/scripts/auto-deploy.sh
           flock -> git fetch + merge --ff-only origin/main -> npm ci (nếu lock đổi)
           -> scripts/deploy.sh (build -> rsync vào deploy/www -> compose up) -> --check HTTPS
                 v
Internet --> nginx-proxy-manager (:80/:443, TLS) --proxy-net--> container `mai-kiem-tra`:80 --> deploy/www/ (read-only)
```

- **Tự động:** push vào `main`; deploy chỉ chạy khi CI xanh. Xem tab **Actions**.
- **Bấm tay:** Actions → workflow deploy → **Run workflow**.
- **Trên server:** `~/deploy/mai-kiem-tra/scripts/auto-deploy.sh` (log: `~/deploy/auto-deploy-mai-kiem-tra.log`).
- **Kiểm tra:** `scripts/deploy.sh --check https://mai-kiem-tra.thanhvu.work`.
- `~/deploy/mai-kiem-tra` là bản clone chỉ để deploy: không sửa file trong đó (có thay đổi cục bộ thì auto-deploy từ chối).
- Build/test lỗi: dừng trước rsync, site giữ nguyên. Rollback: `git -C ~/deploy/mai-kiem-tra reset --hard <sha>` rồi `scripts/deploy.sh` (lần push sau sẽ fast-forward lại nếu main không bị viết lại).

Secret GitHub: `DEPLOY_SSH_KEY` (private key, bản gốc ở `~/.ssh/deploy-keys/mai-kiem-tra` trên server) và `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 15.235.167.42`). Server: dòng `command="/home/thanhvd/deploy/mai-kiem-tra/scripts/auto-deploy.sh",restrict ssh-ed25519 … mai-kiem-tra-deploy` trong `~/.ssh/authorized_keys`.
