import { describe, expect, test } from 'vitest'

import { MAX_ATTACHMENT_TEXT_CHARS } from '../../shared/attachments.js'
import { attachmentFilePart } from './attachments.js'

// Stands in for FileReader.readAsDataURL, which Node does not have.
const toDataUrl = async (blob: Blob) =>
  `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`
const decode = (url: string) => Buffer.from(url.split(',')[1], 'base64').toString('utf8')

describe('attachmentFilePart — what a chat message carries for an uploaded file', () => {
  test('an image goes by its hosted url when that is https', async () => {
    const part = await attachmentFilePart(
      new Blob(['png'], { type: 'image/png' }),
      { name: 'a.png', mimeType: 'image/png', url: 'https://cdn.example/a.png' },
      toDataUrl,
    )
    expect(part).toEqual({ type: 'file', filename: 'a.png', mediaType: 'image/png', url: 'https://cdn.example/a.png' })
  })

  test('an image goes inline when its url is not https (local dev)', async () => {
    const part = await attachmentFilePart(
      new Blob(['png'], { type: 'image/png' }),
      { name: 'a.png', mimeType: 'image/png', url: 'http://localhost:3000/api/media/file/a.png' },
      toDataUrl,
    )
    expect(part?.url).toMatch(/^data:image\/png;base64,/)
  })

  test('a PDF is sent like an image', async () => {
    const part = await attachmentFilePart(
      new Blob(['%PDF'], { type: 'application/pdf' }),
      { name: 'brief.pdf', mimeType: 'application/pdf', url: 'https://cdn.example/brief.pdf' },
      toDataUrl,
    )
    expect(part).toEqual({
      type: 'file',
      filename: 'brief.pdf',
      mediaType: 'application/pdf',
      url: 'https://cdn.example/brief.pdf',
    })
  })

  test('a text file always goes inline, even with an https url (the endpoint reads it from there)', async () => {
    const part = await attachmentFilePart(
      new Blob(['Hitachi brief'], { type: 'text/plain' }),
      { name: 'brief.txt', mimeType: 'text/plain', url: 'https://cdn.example/brief.txt' },
      toDataUrl,
    )
    expect(part?.mediaType).toBe('text/plain')
    expect(part?.url).toMatch(/^data:text\/plain;base64,/)
    expect(decode(part!.url)).toBe('Hitachi brief')
  })

  test('a text file the browser gave no type is sent as text/plain', async () => {
    const part = await attachmentFilePart(new Blob(['# Notes']), { name: 'notes.md', mimeType: '' }, toDataUrl)
    expect(part?.mediaType).toBe('text/plain')
    expect(decode(part!.url)).toBe('# Notes')
  })

  test('a long text file is cut before it is sent, keeping the request small', async () => {
    const part = await attachmentFilePart(
      new Blob(['y'.repeat(MAX_ATTACHMENT_TEXT_CHARS * 3)], { type: 'text/plain' }),
      { name: 'big.txt', mimeType: 'text/plain' },
      toDataUrl,
    )
    expect(decode(part!.url).length).toBe(MAX_ATTACHMENT_TEXT_CHARS)
  })

  test('a file the model cannot read gets no part — the [Attached: …] note still mentions it', async () => {
    const part = await attachmentFilePart(
      new Blob(['PK']),
      { name: 'a.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
      toDataUrl,
    )
    expect(part).toBeUndefined()
  })
})
