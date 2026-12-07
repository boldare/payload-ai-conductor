import type { UIMessage } from 'ai'

import { describe, expect, test } from 'vitest'

import { MAX_ATTACHMENT_TEXT_CHARS } from '../shared/attachments.js'
import { inlineTextAttachments } from './attachments.js'

type Part = UIMessage['parts'][number]

const dataUrl = (text: string, type = 'text/plain') => `data:${type};base64,${Buffer.from(text).toString('base64')}`
const userMessage = (...parts: Part[]): UIMessage => ({ id: 'u', parts, role: 'user' })
const file = (mediaType: string, filename: string, url: string) => ({ type: 'file', filename, mediaType, url }) as Part

describe('inlineTextAttachments', () => {
  test('hands a text file to the model as text, named, with its full contents', () => {
    const [message] = inlineTextAttachments([
      userMessage({ type: 'text', text: 'Write an About page' } as Part, file('text/plain', 'brief.txt', dataUrl('Zażółć — 42'))),
    ])
    expect(message.parts[0]).toEqual({ type: 'text', text: 'Write an About page' })
    expect(message.parts[1]).toEqual({
      type: 'text',
      text: '<attachment name="brief.txt" media-type="text/plain">\nZażółć — 42\n</attachment>',
    })
  })

  test('reads plain (non-base64) data urls too', () => {
    const [message] = inlineTextAttachments([userMessage(file('text/csv', 'a.csv', 'data:text/csv,a%2Cb%0A1%2C2'))])
    expect((message.parts[0] as { text: string }).text).toContain('a,b\n1,2')
  })

  test('cuts a long document to the limit', () => {
    const [message] = inlineTextAttachments([
      userMessage(file('text/plain', 'big.txt', dataUrl('x'.repeat(MAX_ATTACHMENT_TEXT_CHARS * 2)))),
    ])
    expect((message.parts[0] as { text: string }).text).toMatch(/Truncated/)
  })

  test('leaves images and PDFs to the provider', () => {
    const image = file('image/png', 'a.png', 'https://cdn.example/a.png')
    const pdf = file('application/pdf', 'a.pdf', 'https://cdn.example/a.pdf')
    const [message] = inlineTextAttachments([userMessage(image, pdf)])
    expect(message.parts).toEqual([image, pdf])
  })

  test('replaces what it cannot read with a note instead of passing it to a provider that would reject it', () => {
    const [message] = inlineTextAttachments([
      userMessage(
        file('text/plain', 'remote.txt', 'https://cdn.example/remote.txt'),
        file('application/zip', 'site.zip', 'data:application/zip;base64,UEsDBA=='),
      ),
    ])
    expect(message.parts).toEqual([
      { type: 'text', text: '[Attachment "remote.txt": its contents could not be read.]' },
      { type: 'text', text: '[Attachment "site.zip": this file type cannot be read.]' },
    ])
  })

  test('escapes the file name in the attachment tag', () => {
    const [message] = inlineTextAttachments([userMessage(file('text/plain', 'a"><b.txt', dataUrl('hi')))])
    expect((message.parts[0] as { text: string }).text).toMatch(/^<attachment name="a&#34;&#62;&#60;b\.txt"/)
  })
})
