/**
 * Chat attachments: which ones the model can read, and how. Shared by the chat view (which builds the message) and
 * the endpoints (which turn text files into text and return upload URLs).
 */

/** Longest text attachment the model gets, in characters (about 12k tokens); longer text is cut with a note. */
export const MAX_ATTACHMENT_TEXT_CHARS = 50_000

/**
 * - `image`: sent as an image (only the formats model providers accept)
 * - `pdf`: sent as a document
 * - `text`: its contents are given to the model as text
 * - `other`: the model only learns the file exists, from the `[Attached: …]` note
 */
export type AttachmentKind = 'image' | 'other' | 'pdf' | 'text'

const MODEL_IMAGE_TYPES = new Set(['image/gif', 'image/jpeg', 'image/png', 'image/webp'])
const TEXT_TYPES = new Set(['application/json', 'application/x-yaml', 'application/xml', 'application/yaml', 'image/svg+xml'])
const TEXT_EXTENSIONS = new Set(['csv', 'htm', 'html', 'json', 'markdown', 'md', 'svg', 'tsv', 'txt', 'xml', 'yaml', 'yml'])

const extensionOf = (filename: string): string => {
  const dot = filename.lastIndexOf('.')
  return dot > 0 ? filename.slice(dot + 1).toLowerCase() : ''
}

/** Text by its media type alone — browsers give some text files (e.g. `.md`) an empty or generic type. */
export const isTextMediaType = (mediaType: string): boolean =>
  mediaType.startsWith('text/') || TEXT_TYPES.has(mediaType)

export const attachmentKind = (mediaType: string, filename = ''): AttachmentKind => {
  if (MODEL_IMAGE_TYPES.has(mediaType)) {
    return 'image'
  }
  const extension = extensionOf(filename)
  if (mediaType === 'application/pdf' || (!mediaType && extension === 'pdf')) {
    return 'pdf'
  }
  if (isTextMediaType(mediaType) || TEXT_EXTENSIONS.has(extension)) {
    return 'text'
  }
  return 'other'
}

/**
 * Cuts text to {@link MAX_ATTACHMENT_TEXT_CHARS}, note included, so applying it twice changes nothing — the chat view
 * cuts to keep the request small, the endpoint cuts whatever reaches it.
 */
export const truncateAttachmentText = (text: string): string => {
  if (text.length <= MAX_ATTACHMENT_TEXT_CHARS) {
    return text
  }
  const note = `\n\n[Truncated: the document has ${text.length} characters; only the beginning is shown.]`
  return text.slice(0, MAX_ATTACHMENT_TEXT_CHARS - note.length) + note
}

/**
 * An upload's URL as the browser and the model provider need it: absolute. Local storage gives a path, resolved
 * against the request; cloud storage (S3, Supabase…) already gives a full URL, kept as it is.
 */
export const resolveAttachmentUrl = (url: string | undefined, requestUrl: string | undefined): string | undefined => {
  if (!url || !requestUrl) {
    return url
  }
  try {
    return new URL(url, requestUrl).href
  } catch {
    return url
  }
}
