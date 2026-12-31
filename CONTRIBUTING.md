# 🐧 加入 Paper Fleet

从一篇论文或一张公开帖截图开始。选好入口，把指令和材料交给本地 Agent。

| 我想做什么 | 从哪里开始 | 需要准备什么 |
| --- | --- | --- |
| 邀请大家复核 | [首页](https://acenavy.github.io/PaperFleet/) → 发起复核 | 论文题目、DOI 或 arXiv 编号，任选一个 |
| 找一个还没人建卡的问题 | [论文质疑](https://acenavy.github.io/PaperFleet/#records) → 还没有复核卡 → 开始复核 | 已附原帖和题录 |
| 独立核对已有问题 | [复核卡库](https://acenavy.github.io/PaperFleet/#cards) → 打开卡片 → 我也来复核 | 卡片会带上原题、版本和问题 |
| 登记公开说法 | [截图登记](https://acenavy.github.io/PaperFleet/#registration) | 公开原帖链接或遮住私人信息的截图 |
| 补充反证或申请更正 | [说法核查](https://acenavy.github.io/PaperFleet/#statements) → 找到原帖 | 直接证据或公开更正链接 |
| 补充作者说明 | [作者回应与更正](https://acenavy.github.io/PaperFleet/#clarify) → 补充此文回应 | 论文题目、作者回应链接或截图 |

## 第一次提 PR

1. 让 Agent 查找[已有投稿](https://github.com/ACENAVY/PaperFleet/pulls)，核对原文、版本和具体问题，给你看卡片与拟提交的内容。
2. 确认来源和引用位置，说明自己亲自核对了哪些材料、有无利益冲突。草稿 PR 也会公开，请移除私信、联系方式和原始截图。
3. 看到「要我帮你提交 PR 吗？」时，想公开就回「帮我提交 PR」，想改就说要改哪里。回复「暂不提交」可以留作本地草稿。提交后 Agent 会发回 GitHub 链接，合并后就能在网站看到更新。

平时从网页复制 Prompt 即可。各类意见如何计数见[复核与更正机制](docs/review-process.md)。

## 可选工具

- 想先看复核卡的样子，可以打开[本机预览](https://acenavy.github.io/PaperFleet/#preview)，导入 Agent 给你的 JSON。草稿保存在当前浏览器里。
- 经常用 Codex 的读者可以下载[论文复核 Skill](https://acenavy.github.io/PaperFleet/skills/paper-fleet-review.zip) 或[截图登记 Skill](https://acenavy.github.io/PaperFleet/skills/paper-fleet-intake.zip)。解压到 `~/.codex/skills/`，新开对话使用 `$paper-fleet-review` 或 `$paper-fleet-intake`。

## 一起开发

欢迎改进搜索、插画、移动端体验和测试。用 Node.js 22 运行 `npm ci`、`npm run dev`，提交前运行 `npm run build`。代码改动请单独提 PR，方便和论文投稿分别审阅。

合并到 `main` 的 PR 作者会出现在 [README 贡献者区](README.md#贡献者)。同一 GitHub 账号只展示一次，头像可点进个人主页。
