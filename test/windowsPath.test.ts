import { describe, it, expect } from 'vitest'
import { expandWinVars, isGitMissingError, knownGitDirs, mergeWinPath, parseRegPath } from '../src/main/windowsPath'

describe('windowsPath', () => {
  it('reads the Path value out of reg query output, either value type', () => {
    const out =
      '\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\bin;C:\\Tools\r\n\r\n'
    expect(parseRegPath(out)).toBe('%USERPROFILE%\\bin;C:\\Tools')
    expect(parseRegPath('    Path    REG_SZ    C:\\Program Files\\Git\\cmd\r\n')).toBe('C:\\Program Files\\Git\\cmd')
    expect(parseRegPath('ERROR: The system was unable to find the specified registry key or value.')).toBe('')
  })

  it('expands %VAR% case-insensitively and leaves an unknown one as written', () => {
    expect(expandWinVars('%userprofile%\\bin;%NOPE%\\x', { USERPROFILE: 'C:\\Users\\a' })).toBe(
      'C:\\Users\\a\\bin;%NOPE%\\x'
    )
  })

  it('appends only new absolute entries, compared the way Windows does', () => {
    const current = 'C:\\Windows\\system32;C:\\Tools\\'
    const merged = mergeWinPath(current, ['c:\\tools', 'C:\\Program Files\\Git\\cmd', '.', 'rel\\dir', '%NOPE%\\x', ''])
    expect(merged).toBe('C:\\Windows\\system32;C:\\Tools\\;C:\\Program Files\\Git\\cmd')
    expect(mergeWinPath(current, ['C:\\TOOLS'])).toBe(current)
  })

  it('lists the folders the Git installers and Scoop use', () => {
    expect(
      knownGitDirs({ ProgramFiles: 'C:\\Program Files', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local', USERPROFILE: 'C:\\Users\\a' })
    ).toEqual([
      'C:\\Program Files\\Git\\cmd',
      'C:\\Users\\a\\AppData\\Local\\Programs\\Git\\cmd',
      'C:\\Users\\a\\scoop\\shims'
    ])
  })

  it('recognises git itself missing, not another tool', () => {
    expect(isGitMissingError(new Error("Error invoking remote method 'git': Error: spawn git ENOENT"))).toBe(true)
    expect(isGitMissingError(new Error('spawn git.exe ENOENT'))).toBe(true)
    expect(isGitMissingError(new Error('spawn gh ENOENT'))).toBe(false)
    expect(isGitMissingError(new Error('fatal: not a git repository'))).toBe(false)
  })
})
