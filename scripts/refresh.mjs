import { readFile, writeFile } from 'node:fs/promises'

const source = 'https://stlin256.github.io/paper-broadside/registry.json'
const snapshot = process.argv[2]
async function download() {
  const response = await fetch(source, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw Error('登记库下载失败 ' + response.status)
  return response.json()
}

const registry = snapshot ? JSON.parse(await readFile(snapshot, 'utf8')) : await download()
if (registry.version !== 1 || !registry.cases?.length) throw Error('未知的登记库格式')

const ids = new Set()
const records = registry.cases.map(({ id, title, paperUrl, doi, published, claim, updated, journal, assessment, category }) => {
  const url = paperUrl || 'https://doi.org/' + doi
  if (!/^PIR-\d{4}-\d{6}$/.test(id) || ids.has(id) || !title || !claim ||
      (!paperUrl && !doi) || new URL(url).protocol !== 'https:') {
    throw Error('登记库记录有误 ' + id)
  }
  ids.add(id)
  return { id, title, url, doi, published, journal, claim, updated, assessment, category: category || '其他' }
})
records.sort((a, b) => b.id.localeCompare(a.id))
const index = {
  source,
  date: new Date().toISOString().slice(0, 10),
  attribution: '© 2026 Paper Broadside contributors · CC BY 4.0 · 提取题录、分类、主张及状态，按编号排序。保留原编号，补齐 DOI 链接。',
  license: 'https://creativecommons.org/licenses/by/4.0/',
  records
}
await writeFile(new URL('../data/index.json', import.meta.url), JSON.stringify(index, null, 2) + '\n')
console.log('已更新 ' + records.length + ' 条检索记录')
