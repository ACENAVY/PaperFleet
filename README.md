<p align="center">
  <a href="https://acenavy.github.io/PaperFleet/"><img src=".github/art/banner.webp" width="100%" alt="Paper Fleet · 海军大反攻。舰长企鹅用望远镜核对岸上的图表"></a>
</p>

<p align="center"><strong>做科研要严谨，质疑科研也一样。</strong></p>

<p align="center">
  <a href="https://acenavy.github.io/PaperFleet/"><strong>打开论文复核站</strong></a>
  &nbsp; · &nbsp; <a href="https://acenavy.github.io/PaperFleet/#statements">说法核查</a>
  &nbsp; · &nbsp; <a href="https://acenavy.github.io/PaperFleet/#supported">论文澄清馆</a>
  &nbsp; · &nbsp; <a href="#用自己的-agent-复核">复制 Prompt</a>
  &nbsp; · &nbsp; <a href="https://acenavy.github.io/PaperFleet/#clarify">作者回应与更正</a>
  &nbsp; · &nbsp; <a href="docs/review-process.md">复核与更正机制</a>
  &nbsp; · &nbsp; <a href="#贡献者">贡献者</a>
</p>

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <img src=".github/art/search.webp" alt="拿放大镜的侦察员企鹅" width="88"><br>
      <strong>发起复核</strong><br><br>
      输入论文题目，点「发起复核」。把指令交给 Agent 起草一张邀请卡。
    </td>
    <td width="34%" align="center" valign="top">
      <img src=".github/art/read.webp" alt="翻阅原文的研究员企鹅" width="88"><br>
      <strong>核对公开说法</strong><br><br>
      <a href="https://acenavy.github.io/PaperFleet/#registration">给一张截图</a>，Agent 查找公开原帖、核对上下文、关联论文。
    </td>
    <td width="33%" align="center" valign="top">
      <img src=".github/art/check.webp" alt="举起复核卡的水手企鹅" width="88"><br>
      <strong>分享澄清</strong><br><br>
      在<a href="https://acenavy.github.io/PaperFleet/#supported">澄清馆</a>查看依据，分享带二维码的图片，让读者能追到原卡。
    </td>
  </tr>
</table>

**参与已有卡片**　打开卡片，点击「我也来复核 · 复制 Prompt」。Agent 独立核查，给你预览，得到确认后发起 PR。合并后，原卡自动更新四类支持人数与占比。一个 GitHub 账号在同一问题的同一版本上保留最新意见。亲自核对过材料的人数单列。

首页按最近 7 天参与复核的去重账号数排序，同票看最新合并时间，最多轮播 10 张。活跃卡不足 3 张时用精选卡补足。可以从 [WebShop](https://acenavy.github.io/PaperFleet/#card/webshop)、[Agent-Reflex](https://acenavy.github.io/PaperFleet/#card/agent-reflex) 或 [Stream3D-VLM](https://acenavy.github.io/PaperFleet/#card/stream3d-vlm) 开始。

## 复算示例 · WebShop

[公开脚本中 68 对验证样本全部进入训练集，这能说明什么？](https://acenavy.github.io/PaperFleet/#card/webshop)

独立复算了公开仓库中的两份数据。保留[公开脚本](https://github.com/princeton-nlp/WebShop/blob/64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd/baseline_models/train_search_il.py#L26-L69)的逻辑会得到 1,479 对训练样本。只把训练起点改为 1500 会得到 1,411 对，再用原始键定位就得到 1,421 对，与[论文第 4.2 节](https://proceedings.neurips.cc/paper_files/paper/2022/file/82ad13ec01f9fe44c01cb91814fd7b8c-Paper-Conference.pdf#page=6)一致。核对当年的实验划分还需要训练清单和日志。

运行 `node scripts/check-webshop.mjs` 可从固定提交读取数据并复算，无需下载模型。也可以查看[公开问题](https://github.com/princeton-nlp/WebShop/issues/63)、[修复提议](https://github.com/princeton-nlp/WebShop/pull/64)和[本站复算卡](data/webshop.json)。

运行 `python3 scripts/check-webshop-audit.py` 可从[第三方对照实验的固定版本](https://github.com/shaoxiangm/webshop-split-audit/tree/7b1514754b397c331bdd650ff9bea4b5f2df0655)读取预测记录，重新计算词级 F1 和汇总差值。脚本不会执行外部笔记本。等量训练下，无重叠组相对保留重叠组的验证 F1 低 6.66 个百分点，测试 F1 低 0.94 个百分点。这里的 F1 衡量搜索词生成质量。

## 从具体问题出发

| 想核对的问题 | 复核结果 | 依据 |
| --- | --- | --- |
| [StarVLA 的平均值在 v2 更正了吗？](https://acenavy.github.io/PaperFleet/#case/PIR-2026-000137) | 原文支持 | 表 3 新版改为 32.1%，与分项均值相符。 |
| [π₀ 旧版公式的符号能证明模型训练也错了吗？](https://acenavy.github.io/PaperFleet/#case/PIR-2026-000144) | 证据不足 | v4 已修正方向，实际训练仍需核对代码和日志。 |
| [Transformer 的翻译成绩真的多了 2 分以上吗？](https://acenavy.github.io/PaperFleet/#card/transformer-bleu) | 原文支持 | 表 2 同一列的分数相减，28.4 − 26.36 = 2.04。 |
| [ResNet 的 4.49% 和 3.57% 为什么不同？](https://acenavy.github.io/PaperFleet/#card/resnet-top5) | 合理解释 | 两张表的模型配置和评测数据集都不同。 |
| [VSI-Bench 的八项均值是 34.0 吗？](https://acenavy.github.io/PaperFleet/#card/vsi-bench-average) | 质疑成立 | 按表中八项等权平均，结果约为 35.46。 |
| [从 263 篇到 65 篇，能算出机审准确率吗？](https://acenavy.github.io/PaperFleet/#card/eth-audit) | 证据不足 | 报告分别统计投稿篇数和发现项数，人工复核也有筛选条件。 |

每张卡只回答一个问题。[示例卡](data/reviews.json)均由 AI 辅助核对公开材料，保留了原始出处、其他解释和结论范围。请勿将局部差异外推为对作者或整篇论文的评价。

[论文质疑](https://acenavy.github.io/PaperFleet/#records)按问题列出原帖、作者回应和版本更正。想找一条还没人建卡的问题，选「还没有复核卡」。想看查证结果，去[复核卡库](https://acenavy.github.io/PaperFleet/#cards)。[说法核查](https://acenavy.github.io/PaperFleet/#statements)可以查具体账号的原帖和更正记录。

## 用自己的 Agent 复核

在网站输入题名、DOI、arXiv 或 PIR 编号。「复制 Prompt」会带上 BibTeX、原文链接和相关的具体问题，题录也可以单独下载。想邀请别人先查就点「发起复核」。也可以将下面的指令连同标题或截图发给本地 Agent。

```text
请按 https://github.com/ACENAVY/PaperFleet 的 main 分支办理。
论文复核用 skills/paper-fleet-review/SKILL.md，截图登记或更正用 skills/paper-fleet-intake/SKILL.md。
先查重，复核已有问题时带上 reviewOf。查原始材料、核对版本和反证。
把卡片作为 PR 正文给我看一遍，附上要提交的 JSON。最后直接问我「要我帮你提交 PR 吗？」
我可以回复「帮我提交 PR」「先修改」或「暂不提交」。等我明确同意后，再提交公开的草稿 PR 并发回链接。
```

公开仓库的草稿 PR 对所有人可见。截图在浏览器本地打包，Agent 只提交可公开的文字和链接。想先看成图，可以[在本机预览草稿](https://acenavy.github.io/PaperFleet/#preview)。

<details>
<summary><strong>在 Codex 中安装 Skill</strong></summary>

下载[论文复核 Skill](https://acenavy.github.io/PaperFleet/skills/paper-fleet-review.zip) 或[截图登记 Skill](https://acenavy.github.io/PaperFleet/skills/paper-fleet-intake.zip)。解压到 `~/.codex/skills/`。在新对话中用 `$paper-fleet-review` 加题名，或 `$paper-fleet-intake` 加截图。

</details>

## 投稿与更正

- 发起卡和复核意见分别由 Agent 在 `data/reviews/` 新增一份 JSON。卡片链接由文件名决定。每份意见引用原卡的 `reviewOf`，保留同一问题、版本、题名与原文链接。合并后，其他人可以在原卡查看依据和 PR。
- 截图登记、补充依据、原帖复核和更正都由 Agent 在 `data/requests/` 新增一份 JSON。按平台与公开身份查找账号。原帖有明确的事实断言、直接反证、两位独立复核者亲自核对并声明无利益冲突，相关 PR 通过审阅后才计入错误次数。复议暂停计数，更正单列。
- 「已认定不端」依有权机构的正式调查决定收录，列出机构、日期、具体范围和公开出处。社区意见反映参与者的判断，学术不端认定另查机构公告。

## 贡献者

🐧 **欢迎各位海军同胞献力，维护美好家园！**

感谢每一位查原文、做复算、补充作者回应和改进工具的朋友。

<!-- contributors:start -->
<p align="center">
  <a href="https://github.com/ACENAVY"><img src="https://avatars.githubusercontent.com/u/375906202?s=144" width="72" height="72" alt="@ACENAVY" title="@ACENAVY" /></a>
</p>
<!-- contributors:end -->

<p align="center">
  <a href="https://github.com/ACENAVY/PaperFleet/pulls?q=is%3Apr+is%3Amerged">查看已合并的贡献</a> · <a href="CONTRIBUTING.md">加入我们</a>
</p>

## 检索与数据

- 公开线索索引摘自 [Paper Broadside](https://stlin256.github.io/paper-broadside/registry.json)，© 2026 Paper Broadside contributors，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。提取题录、原始主张、状态与日期，按编号排序并补齐 DOI 链接。每条数据保留 PIR 编号，可返回原站核查完整材料和后续更正。原站贡献者的观点不代表本站的复核判断。
- 优先搜索本地题录，再并行查询 Hugging Face、Crossref 和 DataCite。题录、截图包、分享图和二维码均在浏览器生成。
- `npm run refresh` 更新本地索引。提交前请检查改动。本站独立整理的线索位于 `data/topics.json`，示例在 `data/reviews.json`，人工复核后的卡片放在 `data/reviews/`。
- [会审登记](data/rounds.json)与[公开说法核查](data/statements.json)分开维护。邀请、利益回避、更新与申诉流程见[复核与更正机制](docs/review-process.md)。

## 开发和发布

使用 Node.js 22，依次执行 `npm ci`、`npm run dev`。运行 `npm run build` 会校验卡片、索引和提示词，生成 `dist/`。

`main` 保存源码、数据、插画和 Skill，`gh-pages` 仅保存静态产物。在 [Settings → Pages](https://github.com/ACENAVY/PaperFleet/settings/pages) 选择 **Deploy from a branch → gh-pages → / (root) → Save**。网站地址为 [acenavy.github.io/PaperFleet/](https://acenavy.github.io/PaperFleet/)。

合入 `main` 后，工作流同步构建产物到 `gh-pages`，确认发布源为该分支根目录后请求 GitHub Pages 刷新。线上构建从已合并的 PR 读取提交账号的数字 ID 和时间，生成临时索引。新克隆的本地预览默认没有这份索引。无需单独租用服务器。
