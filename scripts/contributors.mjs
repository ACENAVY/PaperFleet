import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

// Only use GitHub account data. A contributor is credited once, regardless of
// their number of PRs, and an account rename keeps its numeric ID.
export function contributors(repo, get) {
  const users = new Map()
  function add(user) {
    if (user?.type !== 'User') return
    if (!Number.isSafeInteger(user.id) || user.id < 1 || typeof user.login !== 'string' || !/^[A-Za-z0-9-]+$/.test(user.login)) {
      throw Error('Invalid GitHub contributor')
    }
    users.set(user.id, user)
  }
  add(get('repos/' + repo).owner)
  for (let page = 1; ; page++) {
    const pulls = get('repos/' + repo + '/pulls?state=closed&base=main&per_page=100&page=' + page)
    for (const pr of pulls) if (pr.merged_at) add(pr.user)
    if (pulls.length < 100) break
  }
  return [...users.values()].sort((a,b) => a.login.localeCompare(b.login,'en',{sensitivity:'base'}))
}

export function renderWall(readme, users) {
  const block = /<!-- contributors:start -->[\s\S]*?<!-- contributors:end -->/g
  if (readme.match(block)?.length !== 1 || !users.length) throw Error('Cannot safely refresh contributor list')
  const avatars = users.map(({id,login}) =>
    `  <a href="https://github.com/${login}"><img src="https://avatars.githubusercontent.com/u/${id}?s=144" width="72" height="72" alt="@${login}" title="@${login}" /></a>`)
  return readme.replace(block, [
    '<!-- contributors:start -->', '<p align="center">', ...avatars, '</p>', '<!-- contributors:end -->',
  ].join('\n'))
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const get = path => JSON.parse(execFileSync('gh', ['api',path], {encoding:'utf8',maxBuffer:32*1024*1024}))
  const users = contributors(process.env.GITHUB_REPOSITORY, get)
  const before = await readFile('README.md','utf8')
  const after = renderWall(before,users)
  if (before !== after) await writeFile('README.md',after)
  console.log('Contributors:',users.length)
}
