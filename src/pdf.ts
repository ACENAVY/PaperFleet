import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = worker

export async function readPDF(file: File, progress: (value: string) => void) {
  if (file.size > 50 * 1024 * 1024) throw Error('文件超过 50 MB，请选取相关页或直接粘贴原文。')
  const task = getDocument({ data: await file.arrayBuffer(), isEvalSupported: false })
  try {
    const doc = await task.promise
    const pages = []
    let length = 0
    let truncated = false
    for (let n = 1; n <= doc.numPages; n++) {
      progress('正在读取第 ' + n + ' / ' + doc.numPages + ' 页')
      const page = await doc.getPage(n)
      const contents = await page.getTextContent()
      const text = contents.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim()
      page.cleanup()
      if (text) pages.push('【PDF 第 ' + n + ' 页】\n' + text)
      length += text.length
      if (length > 450000 && n < doc.numPages) { truncated = true; break }
    }
    if (!pages.length) throw Error('没有提取到文字。扫描件可粘贴 OCR 结果或手动摘录。')
    return { text: pages.join('\n\n'), truncated, total: doc.numPages, read: pages.length }
  } finally {
    await task.destroy()
  }
}
