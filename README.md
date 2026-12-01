# DeepWorld

> 一个用手推上去的地方。

---

## 规则

1. **每十条信息，推一次 GitHub。**
   数的是对话里的来回，不是提交数。满十条就 `git add -A && git commit && git push`，
   不留到"下次一起"。内容少也推，推的是节奏，不是体量。
2. 提交信息写清楚改了什么，不写 "update"、"fix" 这种空壳。
3. 推之前先 `git status`，别把临时文件、密钥、日志一起塞进去。
4. 大文件走 Git LFS，不往历史里塞二进制。
5. 分支名见名知意，`main` 保持随时可拉。

---

## 为什么第一条是这个

同步不是一次性的动作，是频率。攒三天推一次，丢三天。
每十条推一次，是把这个动作压进肌肉里——推到它变成呼吸。

---

## 结构

```
DeepWorld/
├── README.md      # 这份
└── ...            # 后面长出来的东西
```

---

## 本机接线备忘

这台机器上 git 有两个沙箱坑，已经封在 `use-github.ps1` 里：

- `GIT_SSH` 指向系统原生 OpenSSH —— git 自带的 MSYS `ssh.exe` 在沙箱里开不了命名管道
- `GIT_CONFIG_GLOBAL` 指向 OpenSSL 版 TLS 配置 —— 默认 schannel 拿不到凭据句柄

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
. .\use-github.ps1
```

deploy key 只对这一个仓库可写，别的仓库走不了 SSH。
