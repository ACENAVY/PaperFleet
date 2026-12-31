// Run only from the trusted main branch. Match the exact merged file to its PR.
// Never count a GitHub ID, PR number, or vote total claimed by a JSON submission.
import {readFile, readdir, mkdir, writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const repository=process.env.GITHUB_REPOSITORY
const rows=[]
const json = args=>JSON.parse(execFileSync('gh',['api',...args],{encoding:'utf8',maxBuffer:16*1024*1024}))
for (const directory of ['data/reviews','data/requests']) {
  const names=(await readdir(directory).catch(e=>{if(e.code==='ENOENT')return [];throw e})).filter(n=>n.endsWith('.json'))
  for (const name of names) {
    const path=directory+'/'+name
    const file=await readFile(path)
    JSON.parse(file)
    const blob=execFileSync('git',['hash-object',path],{encoding:'utf8'}).trim()
    const sha=execFileSync('git',['log','-1','--format=%H','--',path],{encoding:'utf8'}).trim()
    if (!sha) continue
    const pulls=json(['repos/'+repository+'/commits/'+sha+'/pulls'])
    const matches=pulls.filter(p=>p.merged_at && p.base?.repo?.full_name===repository && p.base.ref==='main' &&
      p.user?.type==='User' && p.changed_files!==0)
    if(matches.length!==1) continue
    const [pr]=matches
    const files=json(['repos/'+repository+'/pulls/'+pr.number+'/files'])
    if (files.length!==1 || files[0].filename!==path || files[0].sha!==blob || files[0].status!=='added') continue
    const cardId=(directory==='data/requests'?'request-':'')+name.slice(0,-5)
    rows.push({cardId,githubId:pr.user.id,pr:pr.number,mergedAt:pr.merged_at})
  }
}
await mkdir('.fleet',{recursive:true})
await writeFile('.fleet/merged.json',JSON.stringify(rows))
console.log('Matched',rows.length,'published cards to merged GitHub pull requests.')
