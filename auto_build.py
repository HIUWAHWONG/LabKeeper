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
with open("index.html", encoding="utf-8") as f:
    idx = f.read()

idx = re.sub(r'(\s*<script src="js/tools/[^"]+"></script>)+', "\n" + scripts, idx)
with open("index.html", "w", encoding="utf-8") as f:
    f.write(idx)

for tid, title, desc, slug in tools:
    page = idx.replace(
        "<title>LabKeeper - Free Online Biology &amp; Chemistry Lab Calculators</title>",
        f"<title>{title} Calculator - LabKeeper</title>\n  <script>if(!location.hash)history.replaceState(null,'','#/{tid}');</script>"
    ).replace(
        "<h2>About These Wet-Lab Calculators</h2>",
        f"<h2>{title} Tool</h2><p>{desc}</p><p><strong>All Tools:</strong> {links}</p><h2>About These Wet-Lab Calculators</h2>"
    )
    with open(slug, "w", encoding="utf-8") as f:
        f.write(page)

urls = [f"{SITE}/", f"{SITE}/about.html", f"{SITE}/privacy.html"] + [f"{SITE}/{s}" for _, _, _, s in tools]
xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://sitemaps.org">\n'
xml += "\n".join([f"  <url><loc>{u}</loc></url>" for u in urls]) + "\n</urlset>\n"
with open("sitemap.xml", "w", encoding="utf-8") as f:
    f.write(xml)

