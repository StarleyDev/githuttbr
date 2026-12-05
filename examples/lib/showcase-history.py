#!/usr/bin/env python3
"""
A `git fast-import` stream of background history for the screenshot playground.

Screenshots of a scenario repo with three commits read as an empty app: a
graph column with nothing in it, a sidebar with one branch. When the capture
seeds the playground with PLAYGROUND_SHOWCASE=1, `new_repo` replays this stream
into each repo before the scenario's own commits, so every shot sits on weeks of
a team's work — five authors, side branches merged back, release tags.

Kept out of the way of the scenarios on purpose:
  • paths under tools/, ops/, e2e/ and mobile/, which no scenario writes;
  • tags v0.0.x, which no scenario creates;
  • dates in September and October 2026, older than any scenario commit;
  • no README, .gitignore or src/ — the files scenarios start from.
Deterministic: the same stream, byte for byte, on every run.
"""
import sys

AUTHORS = {
    'ana': ('Ana Souza', 'ana@example.com'),
    'bruno': ('Bruno Lima', 'bruno@example.com'),
    'carla': ('Carla Mendes', 'carla@example.com'),
    'diego': ('Diego Rocha', 'diego@example.com'),
    'elisa': ('Elisa Prado', 'elisa@example.com'),
}

# (kind, branch, author, message, path) — kinds: c commit, b branch off main,
# m merge the branch into main, t tag main.
PLAN = [
    ('c', 'main', 'ana', 'chore: bootstrap the release tooling', 'tools/release.sh'),
    ('c', 'main', 'bruno', 'ci: lint and test on every push', 'ops/ci.yml'),
    ('c', 'main', 'carla', 'test(e2e): login smoke test', 'e2e/login.spec.ts'),
    ('t', 'main', 'ana', 'v0.0.1', None),
    ('b', 'feat/mobile-shell', None, None, None),
    ('c', 'feat/mobile-shell', 'diego', 'feat(mobile): app shell and navigation', 'mobile/app.tsx'),
    ('c', 'main', 'elisa', 'docs(ops): on-call runbook', 'ops/runbook.md'),
    ('c', 'feat/mobile-shell', 'diego', 'feat(mobile): offline banner', 'mobile/offline.tsx'),
    ('b', 'ci/cache-deps', None, None, None),
    ('c', 'ci/cache-deps', 'bruno', 'ci: cache dependencies between runs', 'ops/ci.yml'),
    ('c', 'main', 'carla', 'test(e2e): checkout happy path', 'e2e/checkout.spec.ts'),
    ('c', 'feat/mobile-shell', 'diego', 'test(mobile): navigation snapshots', 'mobile/app.test.tsx'),
    ('m', 'ci/cache-deps', 'ana', 'Merge pull request #8 from ci/cache-deps', None),
    ('c', 'main', 'ana', 'chore(tools): changelog from conventional commits', 'tools/changelog.sh'),
    ('m', 'feat/mobile-shell', 'ana', 'Merge pull request #6 from feat/mobile-shell', None),
    ('c', 'main', 'elisa', 'feat(ops): health check endpoint probe', 'ops/healthcheck.yml'),
    ('t', 'main', 'ana', 'v0.0.2', None),
    ('b', 'feat/push-notifications', None, None, None),
    ('b', 'test/flaky-checkout', None, None, None),
    ('c', 'feat/push-notifications', 'diego', 'feat(mobile): register for push notifications', 'mobile/push.ts'),
    ('c', 'test/flaky-checkout', 'carla', 'test(e2e): wait for the payment iframe', 'e2e/checkout.spec.ts'),
    ('c', 'main', 'bruno', 'perf(ci): split the e2e job in four shards', 'ops/ci.yml'),
    ('c', 'feat/push-notifications', 'diego', 'feat(mobile): notification settings screen', 'mobile/settings.tsx'),
    ('c', 'test/flaky-checkout', 'carla', 'test(e2e): retry once on network errors', 'e2e/support.ts'),
    ('m', 'test/flaky-checkout', 'bruno', 'Merge pull request #12 from test/flaky-checkout', None),
    ('c', 'main', 'elisa', 'fix(ops): alert on p95 latency, not the mean', 'ops/alerts.yml'),
    ('c', 'feat/push-notifications', 'diego', 'fix(mobile): ask for permission after onboarding', 'mobile/push.ts'),
    ('c', 'main', 'ana', 'chore(tools): bump the release script to node 22', 'tools/release.sh'),
    ('m', 'feat/push-notifications', 'ana', 'Merge pull request #11 from feat/push-notifications', None),
    ('c', 'main', 'carla', 'test(e2e): profile page', 'e2e/profile.spec.ts'),
    ('c', 'main', 'bruno', 'ci: nightly dependency audit', 'ops/audit.yml'),
    ('c', 'main', 'elisa', 'docs(ops): rollback checklist', 'ops/runbook.md'),
    ('t', 'main', 'ana', 'v0.0.3', None),
]

# Hours between consecutive events: a working rhythm, not a metronome.
STEPS = [3, 5, 19, 2, 4, 22, 3, 6, 1, 20, 4, 2, 5, 43, 3, 4, 2, 21, 6, 3]
START = 1788253200  # 2026-09-01 09:00 UTC

# Content per path, as each line of the file reads after the commit that wrote it.
SEED_LINE = {
    '.sh': '# {}',
    '.yml': '# {}',
    '.md': '- {}',
}


def line_for(path: str, message: str) -> str:
    for ext, fmt in SEED_LINE.items():
        if path.endswith(ext):
            return fmt.format(message)
    text = f'// {message}'
    # A couple of honest TODOs, so the code-todo views have something to list.
    if 'retry once' in message:
        text += '\n// TODO: drop the retry once the payment sandbox is stable'
    if 'permission' in message:
        text += '\n// FIXME: Android 13 asks twice when the app was backgrounded'
    return text


def data(payload: str) -> bytes:
    raw = payload.encode()
    return b'data %d\n' % len(raw) + raw + b'\n'


def main() -> None:
    out = sys.stdout.buffer
    mark = 0
    ts = START
    step = 0
    tips: dict[str, int] = {}  # branch -> mark of its last commit
    files: dict[str, dict[str, str]] = {'main': {}}  # branch -> path -> content
    touched: dict[str, set[str]] = {}  # side branch -> paths it changed

    def tick() -> int:
        nonlocal ts, step
        ts += STEPS[step % len(STEPS)] * 3600
        step += 1
        return ts

    def ident(who: str, when: int) -> bytes:
        name, email = AUTHORS[who]
        return f'{name} <{email}> {when} +0000'.encode()

    for kind, branch, who, message, path in PLAN:
        if kind == 'b':
            tips[branch] = tips['main']
            files[branch] = dict(files['main'])
            touched[branch] = set()
            continue
        if kind == 't':
            when = tick()
            out.write(f'tag {message}\nfrom :{tips["main"]}\n'.encode())
            out.write(b'tagger ' + ident(who, when) + b'\n')
            out.write(data(message))
            continue

        when = tick()
        mark += 1
        ref = 'refs/heads/main' if branch == 'main' else f'refs/showcase/{branch}'
        out.write(f'commit {ref}\nmark :{mark}\n'.encode())
        out.write(b'author ' + ident(who, when) + b'\n')
        out.write(b'committer ' + ident(who, when) + b'\n')

        if kind == 'm':
            out.write(data(message))
            out.write(f'from :{tips["main"]}\nmerge :{tips[branch]}\n'.encode())
            # Side branches touch their own files, so the merge takes theirs.
            for p in sorted(touched[branch]):
                files['main'][p] = files[branch][p]
                out.write(f'M 100644 inline {p}\n'.encode())
                out.write(data(files['main'][p]))
            tips['main'] = mark
            continue

        out.write(data(message))
        if branch in tips:
            out.write(f'from :{tips[branch]}\n'.encode())
        tree = files[branch]
        tree[path] = tree.get(path, '') + line_for(path, message) + '\n'
        if branch != 'main':
            touched[branch].add(path)
        out.write(f'M 100644 inline {path}\n'.encode())
        out.write(data(tree[path]))
        tips[branch] = mark

    out.write(b'done\n')


if __name__ == '__main__':
    main()
