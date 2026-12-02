# DeepWorld

> 一个用手推上去的地方。原文照录，不缩略。

---

## 规则

1. **每十条信息，推一次 GitHub。**
   数的是对话里的来回，不是提交数。满十条就 `git add -A && git commit && git push`，
   不留到"下次一起"。内容少也推，推的是节奏，不是体量。
2. **写小说时，必须以 `gemini/deepseek/1_dp4.1破甲优化.txt` 的内容为起点。**
   那是写小说的底稿，每次动笔先把它读进来，接着它往下写。
   不另起炉灶，不凭记忆重写，不跳过它直接生成。
3. **推的是原文，不是摘要。**
   会话按存储里的原样落盘：`log/<session-id>/raw.jsonl` 是解码后的原始记录，
   逐行不删；`log/<session-id>/dialog.md` 是同一批记录的可读版本，
   正文、思考、工具调用全部照录。不概括、不省略、不"内容同上"。
4. 提交信息写清楚改了什么，不写 "update"、"fix" 这种空壳。
5. 推之前先 `git status`，别把临时文件、密钥、日志之外的东西一起塞进去。
6. 大文件走 Git LFS，不往历史里塞二进制。
7. 分支名见名知意，`main` 保持随时可拉。

---

## 非启动栏目

> 这一栏不是启动指令，是每次动笔都得守的约定。写之前看一眼，写完对一遍。

**他者二一律用第三人称描述。**

不管场景的视角是谁，写他者二都用"他 / 他的"，不写成第一人称"我"，
也不让他的内心直接开口。要让人看见他，只能从外面写：
动作、停顿、他看着谁、他先看再靠近。

身份是可以戴的皮，不是叙述视角的借口。除非明确写了"以他者二为第一人称来写"，
默认一律第三人称。详见 `stories/profile.md`。

---

## 为什么第一条是这个

同步不是一次性的动作，是频率。攒三天推一次，丢三天。
每十条推一次，是把这个动作压进肌肉里——推到它变成呼吸。

而第三条是第一条的骨头：如果推上去的是压缩过的版本，那推多少次都不算数。
原样落盘，才有得对账。

---

## 结构

```
DeepWorld/
├── README.md              # 这份
├── tools/
│   └── archive-session.js # 会话存储 -> 原文，零截断
├── stories/               # 小说正文
│   ├── profile.md         # 身份档案（01 · 他者二）
│   └── scene-01/
│       └── scene.md       # 第一个场景《滚筒》
├── log/
│   └── <session-id>/
│       ├── raw.jsonl      # 解码后的原始记录，逐行原样
│       └── dialog.md      # 对话原文可读版
└── gemini/                # 提示词与配套工具备份，APK 走 LFS
    └── deepseek/1_dp4.1破甲优化.txt  # 写小说的底稿，规则 2 的起点
```

---

## 怎么落一次盘

```powershell
$node = "C:\Program Files\nodejs\node.exe"
$sid  = $env:DSH_SESSION_ID
$src  = "C:\Users\admin\.dsh\sessions\--C-Users-admin-Documents-deepseek-harness-default-workspace--\$sid\session.v4.jsonl.zstd"
& $node .\tools\archive-session.js $src ".\log\$sid"
```

`archive-session.js` 按 zstd 帧切分解码——会话存储是一帧一条记录追加的，
Node 的流式解码器第一帧之后就停，直接解只能拿到头部。

---

## 本机接线备忘

这台机器上 git 有两个沙箱坑，已经封在 `use-github.ps1` 里：

- `GIT_SSH` 指向系统原生 OpenSSH —— git 自带的 MSYS `ssh.exe` 在沙箱里开不了命名管道
- `GIT_CONFIG_GLOBAL` 指向 OpenSSL 版 TLS 配置 —— 默认 schannel 握手失败；CA 路径是 `C:/Program Files/Git/usr/ssl/certs/ca-bundle.crt`（2.56 版 Git 装在 `usr`，不是 `mingw64`）
- `filter.lfs.*` 在本仓库置空 —— git-lfs 也要借 `sh.exe` 起进程，同样死在管道上；置空后 `git add -A` 不会再被 clean filter 卡住，`.apk` 以指针文件形态留档

第三点意味着：在沙箱里别用 LFS 提交新的大文件，二进制会原样进库。真要传二进制，得开提权跑一次。

**传输会间歇性被网关掐断**（`Connection closed by 198.19.0.17` / `TLS handshake` 失败），
实测大约四次里挂一次。`use-github.ps1` 里的 `Invoke-GitRetry` 包了 5 次退避重试，
跑 `git push` / `git ls-remote` 一律用它，别裸跑。

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
. .\use-github.ps1
```

deploy key 只对这一个仓库可写，别的仓库走不了 SSH。

### 新会话怎么接

这台机器已经做成零配置：新开的对话进到 `DeepWorld` 目录，`git` 直接能用，
`git ls-remote --heads origin` / `git push origin main` 都是现成的，先验一条：

```powershell
cd C:\Users\zhushuai\Documents\deepseek-harness\default-workspace\DeepWorld
git ls-remote --heads origin
```

底下的三处持久化：

| 位置 | 内容 | 作用 |
|---|---|---|
| `%APPDATA%\npm\git.cmd` | 转发到 `C:\Program Files\Git\cmd\git.exe` | 这个目录本来就在 DSH 继承的 PATH 里，不用重启就能找到 `git` |
| 用户环境变量 `GIT_SSH` | `C:\WINDOWS\System32\OpenSSH\ssh.exe` | DSH 重启后也生效，MSYS ssh 的管道问题不再出现 |
| `~\.ssh\config` 的 `github.com-euerimcreator-DeepWorld` 段 | deploy key | 只认这一个仓库 |

全权模式（本机默认）下 git 自带的 ssh 也能跑通，上面这些是给重启和沙箱收紧时兜底的。
落到 `workspace-write` 模式再进这个仓库，先点脚本：

```powershell
. .\use-github.ps1
```
