"""Builds the OOPS! RUN guide pages and sitemaps into player/public.

Edit the text in content_<lang>.py, then run from the repository root:
    python3 player/site-src/gen.py
It rewrites player/public/{how-to-play,online-racing,worlds,faq}/, the ko/ja/zh/es copies,
and every sitemap*.xml. The shared look is player/public/site/site.css and site.js.
"""
import html, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content_en, content_ko, content_ja, content_zh, content_es

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
SITE = "https://play.lexicascripts.com"
TODAY = "2026-12-15"
LANGS = [content_en, content_ko, content_ja, content_zh, content_es]
ORDER = ["how-to-play", "online-racing", "worlds", "faq"]
IMAGES = {"guide": "guide", "online": "online", "worlds": "worlds", "menu": "menu"}
ASSET_V = "2"

esc = lambda s: html.escape(s, quote=True)


def url_of(lang, page):
    return f"{SITE}{lang.UI['prefix']}/{page}/"


def path_of(lang, page):
    return f"{lang.UI['prefix']}/{page}/"


def strip_tags(s):
    out, inside = [], False
    for ch in s:
        if ch == "<": inside = True
        elif ch == ">": inside = False
        elif not inside: out.append(ch)
    return html.unescape("".join(out))


def render_blocks(lang, blocks):
    p = lang.UI["prefix"]
    fill = lambda s: s.replace("{p}", p)
    parts = []
    for block in blocks:
        kind = block[0]
        if kind == "h2":
            parts.append(f"<h2>{esc(block[1])}</h2>")
        elif kind == "p":
            parts.append(f"<p>{fill(block[1])}</p>")
        elif kind in ("ul", "ol"):
            items = "".join(f"<li>{fill(x)}</li>" for x in block[1])
            parts.append(f"<{kind}>{items}</{kind}>")
        elif kind == "img":
            name, alt = IMAGES[block[1]], block[2]
            parts.append(f'<figure><img src="/site/img/{name}.webp" width="1280" height="720" loading="lazy" decoding="async" alt="{esc(alt)}">'
                         f"<figcaption>{esc(alt)}</figcaption></figure>")
        elif kind == "faq":
            items = "".join(f'<div class="qa"><h2>{esc(q)}</h2><p>{fill(a)}</p></div>' for q, a in block[1])
            parts.append(f'<section class="faq">{items}</section>')
    return "\n".join(parts)


def page_html(lang, page):
    ui, data = lang.UI, lang.PAGES[page]
    url = url_of(lang, page)
    alternates = "\n".join(f'<link rel="alternate" hreflang="{l.UI["hreflang"]}" href="{url_of(l, page)}">' for l in LANGS)
    alternates += f'\n<link rel="alternate" hreflang="x-default" href="{url_of(content_en, page)}">'
    og_alt = "\n".join(f'<meta property="og:locale:alternate" content="{l.UI["og_locale"]}">' for l in LANGS if l is not lang)
    nav = "".join(
        f'<a href="{path_of(lang, key)}"{" aria-current=\"page\"" if key == page else ""}>{esc(ui["nav"][key])}</a>' for key in ORDER)
    langs = "".join(
        f'<li><a href="{path_of(l, page)}" hreflang="{l.UI["hreflang"]}" lang="{l.UI["html_lang"]}"{" aria-current=\"true\"" if l is lang else ""}>{esc(l.UI["name"])}</a></li>'
        for l in LANGS)
    graph = [{
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "OOPS! RUN", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": ui["nav"][page], "item": url},
        ],
    }, {
        "@type": "WebPage", "@id": url, "url": url, "name": data["title"], "description": data["desc"],
        "inLanguage": ui["hreflang"], "isPartOf": {"@type": "WebSite", "name": "OOPS! RUN", "url": SITE + "/"},
        "about": {"@type": "VideoGame", "name": "OOPS! RUN", "url": SITE + "/"},
        "primaryImageOfPage": f"{SITE}/og-image.png",
    }]
    for block in data["blocks"]:
        if block[0] == "faq":
            graph.append({"@type": "FAQPage", "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": strip_tags(a.replace("{p}", ui["prefix"]))}}
                for q, a in block[1]]})
    ld = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=1).replace("</", "<\\/")
    more = "".join(
        f'<li><a href="{path_of(lang, key)}"><b>{esc(ui["nav"][key])}</b><span>{esc(lang.PAGES[key]["desc"])}</span></a></li>'
        for key in ORDER if key != page)
    fb_lang = {"zh-Hans": "zh_CN"}.get(ui["hreflang"], ui["hreflang"])
    # "1 player so far", not "1 players so far": languages with a plural form give total_one.
    one = f' data-label-one="{esc(ui["total_one"])}"' if "total_one" in ui else ""
    stats = (f'<p class="stats" hidden><span class="dot" aria-hidden="true"></span>'
             f'<span data-stat="online" data-label="{esc(ui["online"])}"></span><span class="sep" aria-hidden="true">·</span>'
             f'<span data-stat="total" data-label="{esc(ui["total"])}"{one}></span></p>')
    return f"""<!DOCTYPE html>
<html lang="{ui['html_lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(data['title'])}</title>
<meta name="description" content="{esc(data['desc'])}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{url}">
{alternates}
<link rel="icon" type="image/png" href="/index.icon.png">
<link rel="apple-touch-icon" href="/index.apple-touch-icon.png">
<meta name="theme-color" content="#0a1726">
<meta property="og:type" content="website">
<meta property="og:site_name" content="OOPS! RUN">
<meta property="og:title" content="{esc(data['title'])}">
<meta property="og:description" content="{esc(data['desc'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="{ui['og_locale']}">
{og_alt}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(data['title'])}">
<meta name="twitter:description" content="{esc(data['desc'])}">
<meta name="twitter:image" content="{SITE}/og-image.png">
<link rel="stylesheet" href="/site/site.css?v={ASSET_V}">
<script type="application/ld+json">
{ld}
</script>
</head>
<body>
<a class="skip" href="#main">{esc(ui['skip'])}</a>
<header class="top">
 <a class="brand" href="/"><img src="/index.icon.png" width="36" height="36" alt="">OOPS! RUN</a>
 <nav class="nav" aria-label="OOPS! RUN">{nav}</nav>
 <details class="lang"><summary aria-label="{esc(ui['lang_label'])}">🌐 {esc(ui['name'])}</summary><ul>{langs}</ul></details>
 <a class="play small" href="/">{esc(ui['play_short'])}</a>
</header>
<main id="main">
 <p class="crumbs"><a href="/">OOPS! RUN</a> › <span>{esc(ui['nav'][page])}</span></p>
 <h1>{esc(data['h1'])}</h1>
 <p class="lead">{esc(data['intro'])}</p>
 <div class="cta"><a class="play" href="/">{esc(ui['play'])}</a>{stats}</div>
 <article>
{render_blocks(lang, data['blocks'])}
 </article>
 <div class="cta end"><a class="play" href="/">{esc(ui['play'])}</a></div>
 <section class="more"><h2>{esc(ui['more'])}</h2><ul>{more}</ul></section>
</main>
<footer class="foot">
 <p>{esc(ui['footer'])}</p>
 <p><a href="/">OOPS! RUN</a> · <a href="/feedback?lang={fb_lang}">{esc(ui['feedback'])}</a></p>
 <p class="langs">{" · ".join(f'<a href="{path_of(l, page)}" hreflang="{l.UI["hreflang"]}" lang="{l.UI["html_lang"]}">{esc(l.UI["name"])}</a>' for l in LANGS)}</p>
</footer>
<script src="/site/site.js?v={ASSET_V}" defer></script>
</body>
</html>
"""


def write(rel, text):
    path = os.path.join(OUT, rel.lstrip("/"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def sitemaps():
    files = []
    head = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n')
    for lang in LANGS:
        rows = []
        for page in ORDER:
            alts = "".join(f'\n    <xhtml:link rel="alternate" hreflang="{l.UI["hreflang"]}" href="{url_of(l, page)}"/>' for l in LANGS)
            alts += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{url_of(content_en, page)}"/>'
            rows.append(f"  <url>\n    <loc>{url_of(lang, page)}</loc>\n    <lastmod>{TODAY}</lastmod>{alts}\n  </url>\n")
        name = "sitemap-" + (lang.UI["prefix"].strip("/") or "en") + ".xml"
        write(name, head + "".join(rows) + "</urlset>\n")
        files.append(name)
    main = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"  <url>\n    <loc>{SITE}/</loc>\n    <lastmod>{TODAY}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n"
            "</urlset>\n")  # /feedback is noindex, so it stays out of the sitemap.
    write("sitemap-main.xml", main)
    image_pages = {"/": ["og-image.png", "site/img/menu.webp"]}
    for lang in LANGS:
        for page in ORDER:
            names = [b[1] for b in lang.PAGES[page]["blocks"] if b[0] == "img"]
            if names:
                image_pages[path_of(lang, page)] = [f"site/img/{IMAGES[n]}.webp" for n in names]
    rows = "".join(
        f"  <url>\n    <loc>{SITE}{loc}</loc>\n" + "".join(f"    <image:image><image:loc>{SITE}/{img}</image:loc></image:image>\n" for img in imgs) + "  </url>\n"
        for loc, imgs in image_pages.items())
    write("sitemap-images.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
          'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + rows + "</urlset>\n")
    index = "".join(f"  <sitemap>\n    <loc>{SITE}/{n}</loc>\n    <lastmod>{TODAY}</lastmod>\n  </sitemap>\n"
                    for n in ["sitemap-main.xml"] + files + ["sitemap-images.xml"])
    write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + index + "</sitemapindex>\n")


for lang in LANGS:
    for page in ORDER:
        write(path_of(lang, page) + "index.html", page_html(lang, page))
sitemaps()
print("ok", len(LANGS) * len(ORDER), "pages")
