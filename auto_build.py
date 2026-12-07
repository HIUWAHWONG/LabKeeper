import glob, os, re

SITE = "https://pages.dev"
PUB = "ca-pub-4397402201565491"

files = sorted(glob.glob("js/tools/*.js"))
scripts = "\n".join([f'  <script src="{f}"></script>' for f in files])

tools = []
for f in files:
    txt = open(f, encoding="utf-8").read()
    m_id = re.search(r'id:\s*["\']([^"\']+)', txt)
    m_ti = re.search(r'title:\s*["\']([^"\']+)', txt)
    m_su = re.search(r'summary:\s*["\']([^"\']+)', txt)
    if m_id and m_ti:
        tid = m_id.group(1)
        title = m_ti.group(1)
        desc = m_su.group(1) if m_su else title
        slug = f"{tid}-calculator.html"
        tools.append((tid, title, desc, slug))

links = " | ".join([f'<a href="{s}">{t}</a>' for _, t, _, s in tools])
