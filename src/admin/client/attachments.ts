import type { FileUIPart } from 'ai'

import { attachmentKind, isTextMediaType, truncateAttachmentText } from '../../shared/attachments.js'

type Uploaded = { mimeType: string; name: string; url?: string }

/**
 * The file part a chat message carries for an uploaded attachment, or none when the model could not read the file (the
 * `[Attached: …]` note still tells it the file exists).
 *
 * Images and PDFs go by their hosted URL when it is HTTPS — most providers only fetch those — and inline otherwise
 * (a local dev server). A text file always goes inline, cut to the size limit; the chat endpoint turns it into text.
 */
export const attachmentFilePart = async (
  file: Blob,
  uploaded: Uploaded,
  toDataUrl: (blob: Blob) => Promise<string>,
): Promise<FileUIPart | undefined> => {
  const kind = attachmentKind(uploaded.mimeType, uploaded.name)
  if (kind === 'other') {
    return undefined
  }
  if (kind === 'text') {
    const mediaType = isTextMediaType(uploaded.mimeType) ? uploaded.mimeType : 'text/plain'
    const text = truncateAttachmentText(await file.text())
    return {
      type: 'file',
      filename: uploaded.name,
      mediaType,
      url: await toDataUrl(new Blob([text], { type: mediaType })),
    }
  }
  return {
    type: 'file',
    filename: uploaded.name,
    mediaType: uploaded.mimeType || 'application/pdf',
    url: uploaded.url?.startsWith('https://') ? uploaded.url : await toDataUrl(file),
  }
}
