import { createServer } from 'vite'
import assert from 'node:assert/strict'

// Load the same validators and Markdown as the browser, including cards from PRs.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { cards, parseDraft, verifyReview, buildPrompt, index } = await server.ssrLoadModule('/src/reviews.ts')
  const { matchPapers, materialFor } = await server.ssrLoadModule('/src/papers.ts')
  assert.equal(cards.length, new Set(cards.map(c => c.id)).size, 'Duplicate card ID')
  for (const card of cards) {
    if (card.finding) continue
    assert.deepEqual(parseDraft(JSON.stringify(card)), verifyReview(card))
  }
  const sample = cards.find(c => c.kind === '示例')
  assert.throws(() => parseDraft(JSON.stringify({ ...sample, verdict: '已认定不端' })))
  assert.throws(() => parseDraft(JSON.stringify({ ...sample, paperUrl: 'javascript:void(0)' })))
  for (const row of index.records) {
    const matches = matchPapers(row.id)
    assert.equal(matches.length, 1, 'Ambiguous PIR ' + row.id)
    assert.equal(matches[0].issue.id, row.id)
    const prompt = buildPrompt(materialFor(matches[0], '', ''))
    assert.ok(prompt.includes(row.claim) && prompt.includes(row.url))
  }
  console.log(`Checked ${cards.length} review cards and ${index.records.length} indexed records.`)
} finally {
  await server.close()
}
