import { describe, expect, test } from 'vitest'

import {
  attachmentKind,
  MAX_ATTACHMENT_TEXT_CHARS,
  resolveAttachmentUrl,
  truncateAttachmentText,
} from './attachments.js'

describe('attachmentKind — what the model can read', () => {
  test('images providers accept are images', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/gif', 'image/webp']) {
      expect(attachmentKind(type, 'x')).toBe('image')
    }
  })

  test('an SVG is markup, so it is read as text rather than sent as an image providers reject', () => {
    expect(attachmentKind('image/svg+xml', 'logo.svg')).toBe('text')
  })

  test('other image formats are not readable', () => {
    expect(attachmentKind('image/tiff', 'scan.tiff')).toBe('other')
  })

  test('PDFs are documents', () => {
    expect(attachmentKind('application/pdf', 'brief.pdf')).toBe('pdf')
    expect(attachmentKind('', 'brief.pdf')).toBe('pdf')
  })

  test('text by media type', () => {
    for (const type of ['text/plain', 'text/markdown', 'text/csv', 'application/json', 'application/xml']) {
      expect(attachmentKind(type, 'x')).toBe('text')
    }
  })

  test('text by extension when the browser gives no useful type', () => {
    expect(attachmentKind('', 'notes.md')).toBe('text')
    expect(attachmentKind('application/octet-stream', 'data.YAML')).toBe('text')
  })

  test('office documents and unknown files are not readable', () => {
    expect(attachmentKind('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'a.docx')).toBe(
      'other',
    )
    expect(attachmentKind('', 'README')).toBe('other')
  })
})

describe('truncateAttachmentText', () => {
  test('leaves text within the limit untouched', () => {
    expect(truncateAttachmentText('hello')).toBe('hello')
  })

  test('cuts long text to the limit and says so, with the original length', () => {
    const long = 'a'.repeat(MAX_ATTACHMENT_TEXT_CHARS + 1000)
    const cut = truncateAttachmentText(long)
    expect(cut.length).toBe(MAX_ATTACHMENT_TEXT_CHARS)
    expect(cut).toMatch(/Truncated/)
    expect(cut).toContain(String(long.length))
  })

  test('is idempotent, so the chat view and the endpoint can both apply it', () => {
    const once = truncateAttachmentText('b'.repeat(MAX_ATTACHMENT_TEXT_CHARS * 2))
    expect(truncateAttachmentText(once)).toBe(once)
  })
})

describe('resolveAttachmentUrl', () => {
  test('makes a relative upload url absolute against the request', () => {
    expect(resolveAttachmentUrl('/api/media/file/a.png', 'http://localhost:3400/api/plugin/ai-conductor/upload')).toBe(
      'http://localhost:3400/api/media/file/a.png',
    )
  })

  test('keeps an absolute url (cloud storage) as it is — the bug: the origin was prefixed to it', () => {
    const url = 'https://abc.supabase.co/storage/v1/object/public/media/a.png'
    expect(resolveAttachmentUrl(url, 'https://site.netlify.app/api/plugin/ai-conductor/upload')).toBe(url)
  })

  test('no url stays no url', () => {
    expect(resolveAttachmentUrl(undefined, 'https://site.example/api')).toBeUndefined()
  })
})
