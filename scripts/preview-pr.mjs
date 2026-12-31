import {readFile,appendFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {basename} from 'node:path'

// Plain data only. The preview goes into GitHub's job summary, never into a shell command.
const paths=process.argv.length>2 ? process.argv.slice(2) : execFileSync('git',[
  'diff','--name-only','--diff-filter=AM','HEAD^1','HEAD','--','data/reviews','data/requests',
],{encoding:'utf8'}).trim().split('\n')
const escape=text=>String(text??'').replace(/\s+/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/>/g,'&gt;').replace(/([\\*_[\]`#|])/g,'\\$1').replace(/@/g,'@ ')
const repo=process.env.GITHUB_REPOSITORY||'ACENAVY/PaperFleet'
const [owner,name]=repo.split('/')
for (const file of paths.filter(p=>/^data\/(reviews|requests)\/\d{4}-\d\d-\d\d-[a-z0-9-]+\.json$/.test(p))) {
  const item=JSON.parse(await readFile(file,'utf8'))
  const url='https://'+owner.toLowerCase()+'.github.io/'+name+'/#card/'
  const values=file.startsWith('data/reviews/') ? [
    '### '+escape(item.headline),escape(item.paper)+' · '+escape(item.version),
    '**'+escape(item.verdict)+'**　'+escape(item.summary),
    '#### 核查依据',escape(item.evidence),escape(item.strength),
    '#### 其他解释与适用范围',escape(item.alternative),escape(item.limit),
    '#### 来源',...item.sources.map(s=>escape(s.label)+'　<'+encodeURI(s.url).replaceAll('>','%3E')+'>'),
    item.reviewOf && '[查看原卡与分类支持人数]('+url+encodeURIComponent(item.reviewOf)+')',
    '[合并并部署后查看卡片]('+url+basename(file,'.json')+')',
  ] : ['### '+escape(item.kind),escape(item.paper),escape(item.claim),escape(item.note),
      item.platform && escape(item.platform+' · '+item.account+' · '+item.date),
      item.url && '[原帖](<'+encodeURI(item.url)+'>)','[核对依据](<'+encodeURI(item.evidence)+'>)',
      escape(item.result||item.correction), '[关联卡片]('+url+(item.cardId||'request-'+basename(file,'.json'))+')']
  const output=values.filter(Boolean).join('\n\n')+'\n\n'
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,output)
  else process.stdout.write(output)
}
