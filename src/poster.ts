import { saveFile, type Card } from './reviews'

function linesFor(text: string, ctx: CanvasRenderingContext2D, width: number) {
  const lines: string[] = []
  let line = ''
  // Keep numbers, English words and adjacent punctuation together on Chinese lines.
  const tokens = text.match(/[“‘（《【「]*(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|[a-zA-Z0-9]+(?:[.\-_][a-zA-Z0-9]+)*%?|.)[，。；：？！、）》】」”’]*|\n/gu) ?? []
  for (const token of tokens) {
    if (token === '\n' || (line && ctx.measureText(line + token).width > width)) {
      lines.push(line.trimEnd())
      line = ''
    }
    if (!line && !token.trim()) continue
    if (ctx.measureText(token).width <= width) {
      line += token
      continue
    }
    for (const char of token) {
      if (ctx.measureText(line + char).width > width) {
        lines.push(line)
        line = ''
      }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function poster(card: Card, accent: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  const context = canvas.getContext('2d')!
  const family = '"PingFang SC", "Microsoft YaHei", sans-serif'
  const logo = new Image()
  logo.src = './art/captain.webp'
  await logo.decode()
  const blocks: { text: string; x: number; y: number; font: string; color: string }[] = []
  let top = 186
  function block(value: string, size: number, bold = false, color = '#183358', gap = 16, max = 20) {
    const font = (bold ? 'bold ' : '') + size + 'px ' + family
    context.font = font
    const lines = linesFor(value, context, 918)
    lines.slice(0, max).forEach((line, i) => {
      const text = lines.length > max && i === max - 1 ? line.slice(0, -2) + '…' : line
      blocks.push({ text, x: 81, y: top, font, color })
      top += Math.round(size * 1.52)
    })
    top += gap
  }
  block(card.headline, 51, true)
  block(card.paper.replace(/\s+/g,' '), 29, false, '#576c86', 9, Infinity)
  block(card.version, 25, false, '#576c86', 35, 2)
  block(card.verdict + '  ·  ' + card.kind + (card.kind === '已复核' ? '' : '  ·  待人工复核'), 33, true, accent)
  block(card.summary, 35, true, '#152f52', 34)
  block('待核问题', 30, true, accent)
  block(card.challenge, 29, false, '#274059', 26, 5)
  block('核查依据', 30, true, accent)
  block(card.evidence, 29, false, '#274059', 26, 9)
  if (card.strength) {
    block('值得肯定的做法', 30, true, accent)
    block(card.strength, 29, false, '#274059', 26, 6)
  }
  block('其他解释与反证', 30, true, accent)
  block(card.alternative, 29, false, '#274059', 26, 6)
  block('复核范围', 30, true, accent)
  block(card.limit, 29, false, '#274059', 40, 8)
  if (card.finding) {
    block('正式决定', 30, true, accent)
    block([card.finding.institution, card.finding.date, card.finding.scope, card.finding.url].join(' · '), 26)
  }
  block('核对来源', 26, true, accent)
  for (const s of card.sources) {
    block(s.label, 23, true, '#485c72', 3, 2)
    block(s.url, 22, false, '#526983', 12, 3)
  }
  top += 14
  block('Paper Fleet  ·  ' + card.id, 24, false, '#536b85')
  canvas.height = top + 72
  context.fillStyle = '#e1f1ff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = 'white'
  context.beginPath()
  context.roundRect(32, 32, 1016, canvas.height - 64, 34)
  context.fill()
  context.drawImage(logo, 79, 68, 76, 76)
  context.textBaseline = 'top'
  context.fillStyle = '#16315b'
  context.font = 'bold 43px Georgia, serif'
  context.fillText('Paper Fleet', 172, 84)
  context.font = '26px ' + family
  context.fillText(card.date, 840, 93)
  for (const row of blocks) {
    context.fillStyle = row.color
    context.font = row.font
    context.fillText(row.text, row.x, row.y)
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('图片生成失败')
  saveFile('paper-fleet-' + card.id + '.png', blob, 'image/png')
}
