/** Recount public WebShop search pairs, without downloading models or running third-party code. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const rev = '64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd'
const root = 'https://raw.githubusercontent.com/princeton-nlp/WebShop/' + rev + '/baseline_models/data/'
async function json(filename) {
  if (process.argv[2]) return JSON.parse(await readFile(process.argv[2] + '/' + filename, 'utf8'))
  const res = await fetch(root + filename, { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw Error(filename + ' HTTP ' + res.status)
  return res.json()
}
const [goals, queries] = await Promise.all(['human_goals.json', 'goal_query_map.json'].map(json))
const first = new Map()
goals.forEach((g,i) => { if (!first.has(g)) first.set(g,i) })

function normalize(key) {
  return key.toLowerCase().replaceAll(/['"]/g, '')
    .replaceAll('amazon shopping game\ninstruction:', '').replaceAll('webshop\ninstruction:', '')
    .replaceAll('\n[button] search [button_]', '').trim().split(', and price lower than')[0]
}

function count(trainingStart, lookupOriginal) {
  const train = new Set(), dev = new Set(), test = new Set(), devGoals = new Set()
  const missing = []
  for (const [key, list] of Object.entries(queries)) {
    const index = first.get(lookupOriginal ? key : normalize(key))
    if (index === undefined) { missing.push(key); continue }
    list.forEach((_, i) => {
      // The identity is an occurrence in the source map, including repeated queries.
      const pair = JSON.stringify([key, i])
      if (index >= trainingStart) train.add(pair)
      if (index >= 500 && index < 1500) { dev.add(pair); devGoals.add(index) }
      if (index < 500) test.add(pair)
    })
  }
  assert.ok(missing.every(k => first.has(k) && k.trimEnd() !== k && normalize(k) === k.trimEnd()))
  const overlap = group => [...group].filter(id => train.has(id)).length
  return { train: train.size, validation: dev.size, test: test.size, trainValidation: overlap(dev),
    trainTest: overlap(test), validationGoals: devGoals.size, missingKeys: missing.length }
}
const results = {
  publishedScript: count(500,false),
  changeStartOnly: count(1500,false),
  changeStartAndLookup: count(1500,true),
}
console.table(results)
assert.deepEqual(Object.values(results).map(r=>[r.train,r.validation,r.test,r.trainValidation,r.trainTest,r.missingKeys]),
  [[1479,68,704,68,0,11],[1411,68,704,0,0,11],[1421,68,708,0,0,0]])
