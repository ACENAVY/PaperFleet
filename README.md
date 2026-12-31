# PaperFleet

**海军大反攻** · 做科研要严谨，质疑科研也一样。

[检索论文与复核卡](https://acenavy.github.io/PaperFleet/) · [复核 Skill](skills/paper-fleet-review/SKILL.md) · [提交纠错](https://github.com/ACENAVY/PaperFleet/issues/new)

## 复核一条质疑

1. 搜索论文题名、DOI、arXiv 或 Paper Broadside 的 PIR 编号，核对论文版本。可用 `PIR-2026-000043` 体验完整流程。
2. 点「开始复核」，查看原文或打开 PDF。填入具体疑问和原文摘录，也可从本机 PDF 选择段落。点击「复制 Prompt」，交给有条件核对原始材料的 Agent。
3. 将返回的 JSON 粘贴到「导入复核卡」，对照原文检查证据、反证和范围。卡片能导出 PNG、文字或 JSON。浏览器草稿只保存在本机。

经常使用 Codex 时，可以下载 Skill 并解压到 `~/.codex/skills/paper-fleet-review/`，让该目录直接包含 `SKILL.md`。在新会话中输入 `请用 $paper-fleet-review 复核这条质疑`，附上资料即可。也可直接复制网站提供的通用 Prompt。

## 如何判读

每张卡只回答一个可检验的问题。原文支持、合理解释、质疑成立和证据不足分别表示具体主张得到材料支持、表面差异有依据可解释、局部差异可以确认、现有材料无法下判断。页面上的示例由 AI 辅助核对，供读者自行复查。请勿将单项核对外推为对作者或整篇论文的评价。

「已认定不端」仅供维护者根据有权机构的正式调查决定人工登记。需要核对最新状态，附上机构、日期、认定范围和公开原文，使用额外的 `finding` 对象，包含 `institution`、`date`、`scope`、`url`。自动筛查结果、撤稿、复现失败均不足以独立使用该分类。

## 投稿与更正

导出的单张卡片遵循 [Skill 中的 JSON 格式](skills/paper-fleet-review/SKILL.md)。在 `data/reviews/YYYY-MM-DD-short-id.json` 新建文件，一份文件对应一个问题，向 `main` 提交 PR。仅附可公开的材料，标注自动化参与、利益关系、版本和定位。维护者核对原文、最强反证和结论范围后决定是否合并。更正时说明新依据，保留原卡文件名以维持分享链接。读者也可通过 Issues 附上卡片链接和回应。

## 检索与数据

- 公开线索索引摘自 [Paper Broadside](https://stlin256.github.io/paper-broadside/registry.json)，© 2026 Paper Broadside contributors，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。提取题录、原始主张、状态与日期，按编号排序并补齐 DOI 链接。每条数据保留 PIR 编号，可返回原站核查完整材料和后续更正。原站贡献者的观点不代表本站的复核判断。
- 论文检索还会请求 Crossref 和 DataCite。外部文献和出版物遵循各自许可。PDF 文字提取和制卡均在浏览器完成。
- `npm run refresh` 更新本地索引。提交前请检查改动。示例卡位于 `data/reviews.json`，人工复核后的卡片放在 `data/reviews/`。

## 开发和发布

使用 Node.js 22，依次执行 `npm ci`、`npm run dev`。运行 `npm run build` 会校验卡片、索引和提示词，生成 `dist/`。

`main` 保存源码、数据、插画和 Skill，`gh-pages` 仅保存静态产物。仓库 Settings → Pages 的 Source 选 GitHub Actions。合入主分支后，工作流会更新静态分支，并把同一份构建部署到 Pages。需要手动更新静态分支时，在完成构建后执行 `node scripts/publish.mjs`。
