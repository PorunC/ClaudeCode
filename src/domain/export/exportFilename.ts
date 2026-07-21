export type ExportPromptMessage = Readonly<{
  type: string
  message?: Readonly<{ content?: unknown }>
}>

export function formatExportTimestamp(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day}-${hours}${minutes}${seconds}`
}

export function extractFirstPrompt(
  messages: readonly ExportPromptMessage[],
): string {
  const firstUserMessage = messages.find(msg => msg.type === 'user')
  if (!firstUserMessage || firstUserMessage.type !== 'user') return ''

  const content = firstUserMessage.message?.content
  let result = ''
  if (typeof content === 'string') {
    result = content.trim()
  } else if (Array.isArray(content)) {
    const textContent = content.find(item => item.type === 'text')
    if (textContent && 'text' in textContent) {
      result = textContent.text.trim()
    }
  }

  result = result.split('\n')[0] || ''
  if (result.length > 50) {
    result = result.substring(0, 49) + '…'
  }
  return result
}

export function sanitizeExportFilename(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function normalizeExportFilename(filename: string): string {
  return filename.endsWith('.txt')
    ? filename
    : filename.replace(/\.[^.]+$/, '') + '.txt'
}

export function buildDefaultExportFilename(
  firstPrompt: string,
  date: Date,
): string {
  const timestamp = formatExportTimestamp(date)
  if (firstPrompt) {
    const sanitized = sanitizeExportFilename(firstPrompt)
    return sanitized
      ? `${timestamp}-${sanitized}.txt`
      : `conversation-${timestamp}.txt`
  }
  return `conversation-${timestamp}.txt`
}
