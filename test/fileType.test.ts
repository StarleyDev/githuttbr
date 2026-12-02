import { describe, it, expect } from 'vitest'
import { getFileType } from '../src/renderer/src/lib/fileType'

describe('getFileType', () => {
  it('colours a file by its extension, whatever the folder or case', () => {
    expect(getFileType('apps/web/src/app.component.ts')).toEqual({ kind: 'code', color: '#3178c6' })
    expect(getFileType('styles/Theme.SCSS').kind).toBe('style')
    expect(getFileType('package.json').kind).toBe('data')
    expect(getFileType('docs/README.md').kind).toBe('doc')
    expect(getFileType('android/app/build.gradle').kind).toBe('config')
    expect(getFileType('gradle.properties').kind).toBe('config')
  })

  it('knows files by name, and falls back to plain for the unknown', () => {
    expect(getFileType('Dockerfile').kind).toBe('config')
    expect(getFileType('.env.local').kind).toBe('config')
    expect(getFileType('.gitignore').kind).toBe('config')
    expect(getFileType('bin/run').kind).toBe('plain')
    expect(getFileType('notes.unknownext').kind).toBe('plain')
  })
})
