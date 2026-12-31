import { execFileSync } from 'node:child_process'
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// A separate Git index lets the static branch share the repository without
// switching the developer's checkout or staging source files in the release.
function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', ...options }).trim()
}
const dist = resolve('dist')
await access(join(dist, 'index.html'))
await writeFile(join(dist, '.nojekyll'), '')
const branch = 'refs/heads/gh-pages'
const gitDir = git(['rev-parse', '--absolute-git-dir'])
const source = git(['rev-parse', '--short', 'HEAD'])
const previous = git(['ls-remote', 'origin', branch]).split(/\s/)[0]
if (previous) git(['fetch', '--no-tags', 'origin', branch])

const temp = await mkdtemp(join(tmpdir(), 'paper-fleet-'))
try {
  const staging = {
    cwd: dist,
    env: { ...process.env, GIT_DIR: gitDir, GIT_WORK_TREE: dist, GIT_INDEX_FILE: join(temp, 'index') },
  }
  git(['read-tree', '--empty'], staging)
  git(['add', '--force', '--all', '.'], staging)
  const tree = git(['write-tree'], staging)
  if (previous && git(['rev-parse', previous + '^{tree}']) === tree) {
    console.log('The gh-pages build is current.')
  } else {
    const parents = previous ? ['-p', previous] : []
    const commit = git(['commit-tree', tree, ...parents, '-m', 'Publish Paper Fleet ' + source])
    git(['push', 'origin', commit + ':' + branch])
    console.log('Updated gh-pages to ' + commit)
  }
} finally {
  await rm(temp, { recursive: true, force: true })
}
