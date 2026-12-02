import { describe, it, expect } from 'vitest'
import {
  getConsoleLines,
  getFirstFailure,
  parseActOutput,
  parseWorkflowTriggers,
  stripAnsi
} from '../src/renderer/src/lib/localCiOutput'
import { getActArgs } from '../src/shared/localCi'

// Lines as act prints them on a pipe, colour codes included.
const GREEN = '\x1b[32m'
const RESET = '\x1b[0m'
const RUN = [
  'time="2026-12-01T10:00:00-03:00" level=info msg="Using docker host \'unix:///var/run/docker.sock\'"',
  `${GREEN}[CI/test ]${RESET} 🚀  Start image=catthehacker/ubuntu:act-latest`,
  '[CI/test ]   🐳  docker pull image=catthehacker/ubuntu:act-latest platform= username= forcePull=true',
  '[CI/lint] 🚀  Start image=catthehacker/ubuntu:act-latest',
  '[CI/test ] ⭐ Run Main actions/checkout@v4',
  '[CI/lint] ⭐ Run Main npm run lint',
  '[CI/test ]   ✅  Success - Main actions/checkout@v4 [120.5ms]',
  '[CI/test ] ⭐ Run Main npm test',
  '[CI/test ]   | > app@1.0.0 test',
  '[CI/lint]   | all clean',
  '[CI/test ]   | Error: expected 2, got 3',
  '[CI/lint]   ✅  Success - Main npm run lint [2.31s]',
  '[CI/test ]   ❌  Failure - Main npm test [1m2.5s]',
  "[CI/test ] exitcode '1': failure",
  '[CI/lint] 🏁  Job succeeded',
  '[CI/test ] 🏁  Job failed',
  'Error: Job \'test\' failed'
].join('\n')

describe('parseActOutput', () => {
  const out = parseActOutput(RUN + '\n')

  it('strips colour codes and act\'s job prefix from every line', () => {
    expect(stripAnsi(`${GREEN}ok${RESET}`)).toBe('ok')
    expect(out.lines[1].text).toBe('🚀  Start image=catthehacker/ubuntu:act-latest')
    expect(out.lines.every((l) => !l.text.includes('\x1b'))).toBe(true)
  })

  it('finds each job, in the order it first spoke, even when parallel jobs interleave', () => {
    // act pads the bracket so parallel jobs line up; the padding is not part of the name.
    expect(out.jobs.map((j) => j.key)).toEqual(['CI/test', 'CI/lint'])
    expect(out.jobs.map((j) => j.name)).toEqual(['test', 'lint'])
    expect(out.jobs.map((j) => j.state)).toEqual(['failure', 'success'])
  })

  it('reads the steps with their verdict and act\'s own duration, without the Main stage word', () => {
    const [test, lint] = out.jobs
    expect(test.steps.map((s) => [s.name, s.state, s.duration])).toEqual([
      ['actions/checkout@v4', 'success', '120.5ms'],
      ['npm test', 'failure', '1m2.5s']
    ])
    expect(lint.steps.map((s) => [s.name, s.state, s.duration])).toEqual([['npm run lint', 'success', '2.31s']])
  })

  it('files a step\'s output under the step, and job setup under the job', () => {
    const test = out.jobs[0]
    const npmTest = test.steps[1].lines.map((i) => out.lines[i].text)
    expect(npmTest).toEqual([
      '⭐ Run Main npm test',
      '  | > app@1.0.0 test',
      '  | Error: expected 2, got 3',
      '  ❌  Failure - Main npm test [1m2.5s]'
    ])
    expect(test.lines.map((i) => out.lines[i].text)).toContain('  🐳  docker pull image=catthehacker/ubuntu:act-latest platform= username= forcePull=true')
  })

  it('keeps act\'s own lines outside any job, and marks error lines', () => {
    expect(out.lines[0].job).toBeNull()
    expect(out.lines[out.lines.length - 1]).toMatchObject({ job: null, kind: 'error' })
    expect(out.lines.find((l) => l.text.startsWith('exitcode'))?.kind).toBe('error')
  })

  it('leaves a step without its verdict running — a run still going, or cut short', () => {
    const cut = parseActOutput('[CI/test] ⭐ Run Main npm test\n[CI/test]   | still going')
    expect(cut.jobs[0].state).toBe('running')
    expect(cut.jobs[0].steps[0]).toMatchObject({ state: 'running', duration: null })
    expect(cut.lines).toHaveLength(2)
  })

  it('reads nothing into an empty log', () => {
    expect(parseActOutput('')).toEqual({ lines: [], jobs: [] })
  })
})

describe('getFirstFailure', () => {
  it('names the failing job and its failing step', () => {
    const f = getFirstFailure(parseActOutput(RUN))
    expect(f?.job.name).toBe('test')
    expect(f?.step?.name).toBe('npm test')
  })

  it('names the job alone when it failed outside a step', () => {
    const f = getFirstFailure(parseActOutput('[CI/build] 🚀  Start\n[CI/build] 🏁  Job failed'))
    expect(f?.job.name).toBe('build')
    expect(f?.step).toBeNull()
  })

  it('is null for a green run', () => {
    expect(getFirstFailure(parseActOutput('[CI/a] ⭐ Run Main x\n[CI/a]   ✅  Success - Main x\n[CI/a] 🏁  Job succeeded'))).toBeNull()
  })
})

describe('getConsoleLines', () => {
  const out = parseActOutput(RUN)

  it('shows everything with no focus and no query', () => {
    expect(getConsoleLines(out, null, '')).toHaveLength(out.lines.length)
  })

  it('narrows to one step, then to a search inside it', () => {
    const step = getConsoleLines(out, { job: 'CI/test', step: 1 }, '')
    expect(step).toHaveLength(4)
    const hit = getConsoleLines(out, { job: 'CI/test', step: 1 }, 'EXPECTED')
    expect(hit.map((i) => out.lines[i].text)).toEqual(['  | Error: expected 2, got 3'])
  })

  it('narrows to a whole job, its setup lines included', () => {
    const job = getConsoleLines(out, { job: 'CI/lint', step: null }, '')
    expect(job.every((i) => out.lines[i].job === 'CI/lint')).toBe(true)
    expect(job).toHaveLength(5)
  })
})

describe('parseWorkflowTriggers', () => {
  it('reads the inline forms', () => {
    expect(parseWorkflowTriggers('name: CI\non: push\njobs:\n')).toEqual(['push'])
    expect(parseWorkflowTriggers('name: CI\non: [push, "pull_request"]\n')).toEqual(['push', 'pull_request'])
  })

  it('reads a block of events, ignoring their filters', () => {
    const yaml = [
      'name: CI',
      "'on':",
      '  push:',
      '    branches: [main]',
      '  # nightly',
      '  schedule:',
      "    - cron: '0 3 * * *'",
      '  workflow_dispatch:',
      'jobs:',
      '  test:'
    ].join('\n')
    expect(parseWorkflowTriggers(yaml)).toEqual(['push', 'schedule', 'workflow_dispatch'])
  })

  it('reads a list of events', () => {
    expect(parseWorkflowTriggers('on:\n  - push\n  - pull_request\njobs: {}\n')).toEqual(['push', 'pull_request'])
  })

  it('is empty without an on: key', () => {
    expect(parseWorkflowTriggers('name: CI\njobs:\n  a:\n')).toEqual([])
  })
})

describe('getActArgs', () => {
  it('names the workflow under .github/workflows with forward slashes, and removes containers', () => {
    expect(getActArgs('ci.yml')).toEqual(['--workflows', '.github/workflows/ci.yml', '--rm'])
  })
})

describe('local CI console tail', async () => {
  const { getLogTail } = await import('../src/renderer/src/lib/localCiOutput')
  it('keeps a short log whole and cuts a long one at a line break, keeping the end', () => {
    expect(getLogTail('a\nb\n', 100)).toBe('a\nb\n')
    const log = 'line-1\nline-2\nline-3\n'
    expect(getLogTail(log, 10)).toBe('line-3\n')
  })
})
