<p align="center">
  <a href="https://acenavy.github.io/PaperFleet/"><img src=".github/art/banner.webp" width="100%" alt="Paper Fleet · 海军大反攻。舰长企鹅用望远镜核对岸上的图表"></a>
</p>

<p align="center"><strong>做科研要严谨，质疑科研也一样。</strong></p>

<p align="center">
  <a href="https://acenavy.github.io/PaperFleet/"><strong>打开论文复核站</strong></a>
  &nbsp; · &nbsp; <a href="skills/paper-fleet-review/SKILL.md">获取 Skill</a>
  &nbsp; · &nbsp; <a href="#用自己的-agent-复核">复制 Prompt</a>
  &nbsp; · &nbsp; <a href="https://acenavy.github.io/PaperFleet/#clarify">澄清与回应</a>
  &nbsp; · &nbsp; <a href="docs/review-process.md">复核与更正机制</a>
</p>

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <img src=".github/art/search.webp" alt="拿放大镜的侦察员企鹅" width="88"><br>
      <strong>找论文</strong><br><br>
      用题名、DOI、arXiv 或 PIR 编号找到论文和具体质疑。
    </td>
    <td width="34%" align="center" valign="top">
      <img src=".github/art/read.webp" alt="翻阅原文的研究员企鹅" width="88"><br>
      <strong>读原文</strong><br><br>
      核对版本、实验条件和分母，找出最能改变判断的反证。
    </td>
    <td width="33%" align="center" valign="top">
      <img src=".github/art/check.webp" alt="举起复核卡的水手企鹅" width="88"><br>
      <strong>做复核卡</strong><br><br>
      导入 Agent 返回的 JSON，逐项核实后导出图片或文字。
    </td>
  </tr>
</table>

## 置顶复核 · WebShop

[公开脚本中 68 对验证样本全部进入训练集，这能说明什么？](https://acenavy.github.io/PaperFleet/#card/webshop)

独立复算了公开仓库中的两份数据。保留[公开脚本](https://github.com/princeton-nlp/WebShop/blob/64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd/baseline_models/train_search_il.py#L26-L69)的逻辑会得到 1,479 对训练样本。只把训练起点改为 1500 会得到 1,411 对，再用原始键定位就得到 1,421 对，与[论文第 4.2 节](https://proceedings.neurips.cc/paper_files/paper/2022/file/82ad13ec01f9fe44c01cb91814fd7b8c-Paper-Conference.pdf#page=6)一致。这个对照无法确定论文当年实际使用的划分。现有证据不足以据此认定学术不端。

运行 `node scripts/check-webshop.mjs` 可从固定提交读取数据并复算，无需下载模型。也可以查看[公开问题](https://github.com/princeton-nlp/WebShop/issues/63)、[修复提议](https://github.com/princeton-nlp/WebShop/pull/64)和[本站复算卡](data/webshop.json)。

运行 `python3 scripts/check-webshop-audit.py` 可从[第三方对照实验的固定版本](https://github.com/shaoxiangm/webshop-split-audit/tree/7b1514754b397c331bdd650ff9bea4b5f2df0655)读取预测记录，重新计算词级 F1 和汇总差值。脚本不会执行外部笔记本。等量训练下，无重叠组相对保留重叠组的验证 F1 低 6.66 个百分点，测试 F1 低 0.94 个百分点。该对照只测搜索词生成，无法推断原论文最终购物成功率。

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

在[质疑线索库](https://acenavy.github.io/PaperFleet/#records)按题名、编号和类型定位问题。原文更正、回应、各方复核卡和专家意见保留在同一链接。读者可在[公开说法核查](https://acenavy.github.io/PaperFleet/#statements)核对原帖和后续更正。AI 示例、本机草稿和重复记录不计入有效意见。

## 用自己的 Agent 复核

在网站搜索 `PIR-2026-000043`，点「开始复核」，添加原文摘录或从本机 PDF 选取相关段落。点击「复制 Prompt」即可带上题名、版本和争议来源。也可以把以下指令和论文一起发给 Agent。

```text
请按 https://github.com/ACENAVY/PaperFleet/blob/main/skills/paper-fleet-review/SKILL.md
复核我提供的论文和具体质疑。先核对原文版本、页码、数据与计算方法，再找最强反证。
说明实际查到的材料、亲自完成的复算和还缺的证据。只对这条主张下结论。
按 Skill 的字段返回一张可导入的 JSON 复核卡，留给我检查。
若我想投稿，先展示完整卡片、目标仓库、PR 标题和正文。只有我明确同意该版本后才可发起草稿 PR。
```

将结果粘贴到「导入复核卡」，逐条检查后下载 PNG 或 JSON。本机草稿只保存在当前浏览器。
在草稿下方展开「提交公开复核」，可复制 Agent 投稿指令。公开仓库中的草稿 PR 也可被其他人看到。

<details>
<summary><strong>在 Codex 中安装 Skill</strong></summary>

下载并解压网站上的 Skill 包，或复制仓库的 [paper-fleet-review](skills/paper-fleet-review) 文件夹到 `~/.codex/skills/`。确认 `~/.codex/skills/paper-fleet-review/SKILL.md` 存在。在新对话中输入 `请用 $paper-fleet-review 复核这条质疑`，附上资料即可。

</details>

## 投稿与更正

导出的单张复核卡遵循 [Skill 中的 JSON 格式](skills/paper-fleet-review/SKILL.md)。在 `data/reviews/YYYY-MM-DD-short-id.json` 新建文件，一份文件对应一个问题，向 `main` 提交 PR。仅附可公开的材料，标注自动化参与、利益关系、版本和定位。维护者核对原文、最强反证和结论范围后决定是否合并。

「已认定不端」仅供维护者根据有权机构的正式调查决定人工登记。需要核对最新状态，附上机构、日期、认定范围和公开原文，使用额外的 `finding` 对象，包含 `institution`、`date`、`scope`、`url`。自动筛查结果、撤稿、复现失败均不足以独立使用该分类。

更正时说明新依据，保留原卡文件名以维持分享链接。读者也可通过 [Issues](https://github.com/ACENAVY/PaperFleet/issues/new) 附上卡片链接和回应。

## 检索与数据

- 公开线索索引摘自 [Paper Broadside](https://stlin256.github.io/paper-broadside/registry.json)，© 2026 Paper Broadside contributors，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。提取题录、原始主张、状态与日期，按编号排序并补齐 DOI 链接。每条数据保留 PIR 编号，可返回原站核查完整材料和后续更正。原站贡献者的观点不代表本站的复核判断。
- 论文检索还会请求 Crossref 和 DataCite。外部文献和出版物遵循各自许可。PDF 文字提取和制卡均在浏览器完成。
- `npm run refresh` 更新本地索引。提交前请检查改动。本站独立整理的线索位于 `data/topics.json`，示例在 `data/reviews.json`，人工复核后的卡片放在 `data/reviews/`。
- [会审登记](data/rounds.json)与[公开说法核查](data/statements.json)分开维护。邀请、利益回避、更新与申诉流程见[复核与更正机制](docs/review-process.md)。

## 开发和发布

使用 Node.js 22，依次执行 `npm ci`、`npm run dev`。运行 `npm run build` 会校验卡片、索引和提示词，生成 `dist/`。

`main` 保存源码、数据、插画和 Skill，`gh-pages` 仅保存静态产物。在 [Settings → Pages](https://github.com/ACENAVY/PaperFleet/settings/pages) 选择 **Deploy from a branch → gh-pages → / (root) → Save**。网站地址为 [acenavy.github.io/PaperFleet/](https://acenavy.github.io/PaperFleet/)。

合入 `main` 后，工作流同步构建产物到 `gh-pages`，确认发布源为该分支根目录后请求 GitHub Pages 刷新。也可在本机执行 `npm run build` 后运行 `node scripts/publish.mjs`。无需单独租用服务器。
