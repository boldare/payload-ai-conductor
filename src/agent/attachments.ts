import type { UIMessage } from 'ai'

import { attachmentKind, truncateAttachmentText } from '../shared/attachments.js'

type Part = UIMessage['parts'][number]

const decodeDataUrl = (url: string): string | undefined => {
  const comma = url.indexOf(',')
  if (!url.startsWith('data:') || comma < 0) {
    return undefined
  }
  const header = url.slice('data:'.length, comma)
  const body = url.slice(comma + 1)
  try {
    return header.endsWith(';base64') ? Buffer.from(body, 'base64').toString('utf8') : decodeURIComponent(body)
  } catch {
    return undefined
  }
}

const escapeAttribute = (value: string): string => value.replace(/["&<>]/g, (char) => `&#${char.charCodeAt(0)};`)

const toModelPart = (part: Part): Part => {
  if (part.type !== 'file') {
    return part
  }
  const name = part.filename ?? 'attachment'
  const kind = attachmentKind(part.mediaType, name)
  if (kind === 'image' || kind === 'pdf') {
    return part
  }
  if (kind === 'other') {
    return { type: 'text', text: `[Attachment "${name}": this file type cannot be read.]` }
  }
  const content = decodeDataUrl(part.url)
  if (content === undefined) {
    return { type: 'text', text: `[Attachment "${name}": its contents could not be read.]` }
  }
  return {
    type: 'text',
    text: `<attachment name="${escapeAttribute(name)}" media-type="${escapeAttribute(part.mediaType)}">\n${truncateAttachmentText(content)}\n</attachment>`,
  }
}

/**
 * Model providers take images and PDFs as files, but not text documents. The chat view sends a text attachment as a
 * file part (a data URL, so the chat shows a 📎 chip instead of the whole document); here it becomes text for the
 * model. Anything else a provider would reject becomes a short note.
 */
export const inlineTextAttachments = (messages: UIMessage[]): UIMessage[] =>
  messages.map((message) =>
    message.parts.some((part) => part.type === 'file') ? { ...message, parts: message.parts.map(toModelPart) } : message,
  )
