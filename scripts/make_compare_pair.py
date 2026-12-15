#!/usr/bin/env python3
"""Generate a shareable bank-pair page under dashboards/india-payments/compare/.

Why this exists
---------------
vercel.json rewrites /compare/<slug>/ to the compare app, so the pair is read
off the path and no query string is needed. That is enough for a human clicking
a link, but not for a link *preview*. LinkedIn, Slack, WhatsApp and the rest
build their card from og:url, and the compare app's og:url is hardcoded to the
base /compare/ page — so the card pointed readers at the default pair instead of
the one the link named.

A real file at the pretty path takes precedence over the rewrite and carries its
own canonical and og:url, so the card points where the link says. The page body
is a byte-for-byte copy of the compare app, so the pair still resolves from the
path exactly as it does under the rewrite.

Re-run this after editing compare/index.html, or the copies go stale:
    python3 scripts/make_compare_pair.py --all
"""
import argparse, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC  = os.path.join(ROOT, "dashboards", "india-payments", "compare", "index.html")
BASE = "https://vatayanlabs.com/dashboards/india-payments/compare/"

# slug -> (title without site suffix, description)
PAIRS = {
    "hdfc-vs-slice": (
        "HDFC Bank vs Slice Small Finance Bank — India Payments Comparison",
        "India's largest credit card issuer against its fastest-growing one, "
        "side by side on RBI data to October 2026: cards outstanding, cards added, "
        "transactions and spend per card, average ticket and digital mix.",
    ),
}

def patch(html, slug, title, desc):
    url = BASE + slug + "/"
    subs = [
        (r'(<title>)[^<]*(</title>)',
         lambda m: m.group(1) + title + " | Vatayan Labs" + m.group(2)),
        (r'(<meta name="description" content=")[^"]*(">)',
         lambda m: m.group(1) + desc + m.group(2)),
        (r'(<link rel="canonical" href=")[^"]*(">)',
         lambda m: m.group(1) + url + m.group(2)),
        (r'(<meta property="og:url" content=")[^"]*(">)',
         lambda m: m.group(1) + url + m.group(2)),
        (r'(<meta property="og:title" content=")[^"]*(">)',
         lambda m: m.group(1) + title + m.group(2)),
        (r'(<meta property="og:description" content=")[^"]*(">)',
         lambda m: m.group(1) + desc + m.group(2)),
        (r'(<meta name="twitter:title" content=")[^"]*(">)',
         lambda m: m.group(1) + title + m.group(2)),
        (r'(<meta name="twitter:description" content=")[^"]*(">)',
         lambda m: m.group(1) + desc + m.group(2)),
    ]
    for pat, rep in subs:
        html, n = re.subn(pat, rep, html, count=1)
        if n != 1:
            sys.exit("pattern did not match exactly once: " + pat)
    return html

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("slug", nargs="?")
    a = ap.parse_args()
    slugs = list(PAIRS) if a.all else ([a.slug] if a.slug else [])
    if not slugs:
        sys.exit("give a slug or --all; known: " + ", ".join(PAIRS))
    src = open(SRC, encoding="utf-8").read()
    for s in slugs:
        if s not in PAIRS:
            sys.exit("unknown slug " + s)
        out = os.path.join(os.path.dirname(SRC), s)
        os.makedirs(out, exist_ok=True)
        dest = os.path.join(out, "index.html")
        open(dest, "w", encoding="utf-8").write(patch(src, s, *PAIRS[s]))
        print("wrote", os.path.relpath(dest, ROOT))

if __name__ == "__main__":
    main()
