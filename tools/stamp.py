"""Version stamps for the office's script files (js/*.js).

Each file's first line records a hash of the rest of the file:
    'use strict'; (self.OFFICE_PARTS = self.OFFICE_PARTS || {}).core = '1a2b3c4d';
and every page that loads it asks for js/core.js?v=1a2b3c4d. This script brings both up to date.

Why: GitHub Pages' cache ignores ?v=, so for up to 10 min after a push a screen can get an old copy of one file
next to new copies of the others. gm-office.html compares each file's stamp with the ?v= it asked for and, on a
mismatch, reloads a little later (see the loader check there). And since the page's own script tags change with
every update, the TV's update check (the page's ETag) notices any change to any file.

usage: python tools/stamp.py          update the stamps, list the files it changed
       python tools/stamp.py --check  only report (exit 1 if anything is out of date)
       python tools/stamp.py --hook   as a git pre-commit hook: update, and stage the files it changed
"""
import hashlib, io, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = ['gm-office.html', 'gm-user.html']
STAMP = re.compile(r"^'use strict'; \(self\.OFFICE_PARTS = self\.OFFICE_PARTS \|\| \{\}\)\.(\w+) = '([0-9a-fx]{8})';$")


def read(p):
    return io.open(p, encoding='utf-8', newline='').read()


def write(p, s):
    io.open(p, 'w', encoding='utf-8', newline='').write(s)


def main():
    check, hook = '--check' in sys.argv, '--hook' in sys.argv
    changed, hashes = [], {}
    jsdir = os.path.join(ROOT, 'js')
    for name in sorted(os.listdir(jsdir)):
        if not name.endswith('.js'):
            continue
        p = os.path.join(jsdir, name)
        s = read(p)
        first, _, rest = s.partition('\n')
        m = STAMP.match(first.rstrip('\r'))
        part = name[:-3]
        if not m or m.group(1) != part:
            sys.exit('js/%s: the first line must be its stamp (see tools/stamp.py)' % name)
        h = hashlib.sha1(rest.replace('\r\n', '\n').encode('utf-8')).hexdigest()[:8]
        hashes[part] = h
        if m.group(2) != h:
            changed.append('js/' + name)
            if not check:
                write(p, first.replace(m.group(2), h) + '\n' + rest)
    for page in PAGES:
        p = os.path.join(ROOT, page)
        s = read(p)
        t = re.sub(r'js/(\w+)\.js\?v=[0-9a-fx]{8}', lambda m: 'js/%s.js?v=%s' % (m.group(1), hashes.get(m.group(1), m.group(0)[-8:])), s)
        if t != s:
            changed.append(page)
            if not check:
                write(p, t)
    for c in changed:
        print(('out of date: ' if check else 'stamped: ') + c)
    if check and changed:
        sys.exit(1)
    if hook and changed:
        subprocess.check_call(['git', 'add', '--'] + changed, cwd=ROOT)


if __name__ == '__main__':
    main()
