#!/usr/bin/env python3
"""Build search-focused data pages under /data/ from the dashboards' own data.

Each page answers one search ("bank-wise ATM data India", ...) with a short
answer up top and a full HTML table Google can read. Re-run after the
payments JSON or the banking scorecard is refreshed:

    python3 scripts/build_data_pages.py
"""
import json, re, os, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://vatayanlabs.com"
PAY = json.load(open(os.path.join(ROOT, "dashboards/india-payments/payments-data.json")))
F = {f: i for i, f in enumerate(PAY["fields"])}
LATEST = PAY["meta"]["latest"]
PREV = PAY["meta"]["prevYear"]
MON = lambda p: datetime.date(int(p[:4]), int(p[5:]), 1).strftime("%B %Y")
LATEST_L, PREV_L = MON(LATEST), MON(PREV)
FLAGS = PAY["meta"]["flags"]
GROUP = {"PSU": "Public sector", "PVT": "Private", "FRN": "Foreign", "PMT": "Payments bank", "SFB": "Small finance bank"}

about = open(os.path.join(ROOT, "about/index.html")).read()
NAV = re.search(r'<nav class="site-nav">.*?</nav>', about, re.S).group(0).replace(' class="active"', "")
FOOTER = re.search(r'<footer class="site-footer">.*?</footer>', about, re.S).group(0)
TRACKING = re.search(r'<!-- Google tag.*?</script>\s*<script type="text/javascript">.*?</script>', about, re.S).group(0)

STYLE = """<style>
.data-page { max-width: 960px; }
.answer { background:#fff; border:1px solid var(--border); border-left:4px solid var(--blue); border-radius:10px; padding:14px 18px; margin:0 0 18px; color:var(--text); }
.tbl-wrap { overflow-x:auto; margin:12px 0 22px; border:1px solid var(--border); border-radius:10px; background:#fff; }
table.data { border-collapse:collapse; width:100%; font-size:13.5px; }
table.data th, table.data td { padding:8px 10px; border-bottom:1px solid var(--border); text-align:right; white-space:nowrap; }
table.data th:nth-child(-n+2), table.data td:nth-child(-n+2) { text-align:left; }
table.data thead th { background:#f8fafc; font-weight:600; position:sticky; top:0; }
.meta-line { font-size:13px; color:var(--text-muted); }
.pos { color:#15803d; } .neg { color:#b91c1c; }
</style>"""


def fmt(n, d=0):
    return "–" if n is None else f"{n:,.{d}f}"


def pct(a, b):
    if a is None or b in (None, 0):
        return None
    return (a - b) / b * 100


def pcell(v):
    if v is None:
        return "<td>–</td>"
    return f'<td class="{"pos" if v >= 0 else "neg"}">{v:+.1f}%</td>'


def val(bank, field, period=LATEST):
    s = bank["s"].get(period)
    if not s:
        return None
    v = s[F[field]]
    return v


def page(slug, title, desc, h1, intro, answer, body, faqs, og, related, dataset_name, variables):
    url = f"{SITE}/data/{slug}/"
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    ds_ld = {"@context": "https://schema.org", "@type": "Dataset", "name": dataset_name, "description": desc, "url": url,
             "creator": {"@type": "Person", "name": "Manu Vatayan Jha", "url": f"{SITE}/about/"},
             "isBasedOn": "Reserve Bank of India", "variableMeasured": variables,
             "dateModified": datetime.date.today().isoformat(), "license": f"{SITE}/about/"}
    bc_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{SITE}/"},
        {"@type": "ListItem", "position": 2, "name": "Data", "item": f"{SITE}/data/"},
        {"@type": "ListItem", "position": 3, "name": h1, "item": url}]}
    e = html.escape
    faq_html = "".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faqs)
    rel = "".join(f'<li><a href="{h}">{e(t)}</a></li>' for t, h in related)
    out = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/assets/og/{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{SITE}/assets/og/{og}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
{TRACKING}
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/logo-badge.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
{STYLE}
<script type="application/ld+json">{json.dumps(ds_ld)}</script>
<script type="application/ld+json">{json.dumps(faq_ld)}</script>
<script type="application/ld+json">{json.dumps(bc_ld)}</script>
</head>
<body>

{NAV}

<main class="page">
  <div class="prose data-page" style="padding-top: 24px;">
    <div class="breadcrumbs"><a href="/">Home</a> › <a href="/data/">Data</a> › {e(h1)}</div>
    <h1>{e(h1)}</h1>
    <p class="meta-line">By <a href="/about/">Manu Vatayan Jha</a> · Source: Reserve Bank of India · Data to {LATEST_L if 'quarterly' not in slug else 'Q2 FY27'} · Updated {datetime.date.today().strftime('%d %B %Y')}</p>
    <div class="answer">{answer}</div>
    {intro}
    {body}
    <h2>Frequently asked questions</h2>
    {faq_html}
    <h2>Related data</h2>
    <ul>{rel}</ul>
    <p class="meta-line">Figures are as reported by banks to the RBI and are provisional. Vatayan Labs is an independent research publication; nothing here is investment advice.</p>
  </div>
</main>

{FOOTER}

</body>
</html>
"""
    d = os.path.join(ROOT, "data", slug)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w").write(out)
    return url, h1, desc


def table(headers, rows):
    th = "".join(f"<th>{h}</th>" for h in headers)
    return f'<div class="tbl-wrap"><table class="data"><thead><tr>{th}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'


def flag_note(field_set):
    notes = [f for f in FLAGS if set(f["fields"]) & field_set]
    return "".join(f'<p class="meta-line"><strong>Data note:</strong> {html.escape(f["note"])}</p>' for f in notes)


BANKS = PAY["banks"]
COMPARE = '<p>Want two banks side by side? Use the <a href="/dashboards/india-payments/compare/">bank vs bank comparison tool</a>, or explore every metric in the <a href="/dashboards/india-payments/">India Payments dashboard</a>.</p>'
pages = []

# ---------- 1. ATMs ----------
rows_data = []
for b in BANKS:
    on, off = val(b, "atm_on"), val(b, "atm_off")
    if on is None:
        continue
    tot = (on or 0) + (off or 0)
    if tot <= 0:
        continue
    p_on, p_off = val(b, "atm_on", PREV), val(b, "atm_off", PREV)
    ptot = None if p_on is None else (p_on or 0) + (p_off or 0)
    rows_data.append((b, on, off, tot, pct(tot, ptot), val(b, "micro_atm")))
rows_data.sort(key=lambda r: -r[3])
grand = sum(r[3] for r in rows_data)
rows = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td><td>{GROUP[b['group']]}</td><td>{fmt(on)}</td><td>{fmt(off)}</td><td>{fmt(t)}</td><td>{t/grand*100:.1f}%</td>{pcell(g)}<td>{fmt(m)}</td></tr>"
        for i, (b, on, off, t, g, m) in enumerate(rows_data, 1)]
rows = [r.replace("<td>", "<td>", 1) for r in rows]
top = rows_data[0]
top5 = ", ".join(f"{r[0]['full']} ({fmt(r[3])})" for r in rows_data[1:5])
pages.append(page(
    "bank-wise-atm-data-india",
    f"Bank-wise ATM Data India — {LATEST_L} | Vatayan Labs",
    f"Number of ATMs by bank in India, {LATEST_L}: on-site and off-site ATMs, market share and year-on-year change for {len(rows_data)} banks, from RBI data.",
    "Bank-wise ATM data in India",
    f"<p>How many ATMs does each bank in India run? This table ranks all {len(rows_data)} banks that report ATMs to the Reserve Bank of India by their total network in {LATEST_L}, split into on-site ATMs (at a branch) and off-site ATMs (away from a branch), with each bank's share of the national total and its change since {PREV_L}.</p>",
    f"<strong>{top[0]['full']} has the most ATMs in India: {fmt(top[3])} in {LATEST_L}</strong>, {top[3]/grand*100:.0f}% of the {fmt(grand)} bank ATMs in the country. It is followed by {top5}.",
    "<h2>Number of ATMs by bank</h2>" + table(["#", "Bank", "Type", "On-site ATMs", "Off-site ATMs", "Total ATMs", "Share", f"YoY change", "Micro ATMs"],
          [r.replace("<tr><td>", "<tr><td>", 1).replace("</td><td>", "</td><td>", 1) for r in
           [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td><td>{GROUP[b['group']]}</td><td>{fmt(on)}</td><td>{fmt(off)}</td><td>{fmt(t)}</td><td>{t/grand*100:.1f}%</td>{pcell(g)}<td>{fmt(m)}</td></tr>" for i, (b, on, off, t, g, m) in enumerate(rows_data, 1)]]) + COMPARE,
    [(f"Which bank has the most ATMs in India?", f"{top[0]['full']}, with {fmt(top[3])} ATMs in {LATEST_L} according to RBI data, about {top[3]/grand*100:.0f}% of all bank ATMs in India."),
     ("How many ATMs are there in India?", f"Banks reported {fmt(grand)} ATMs to the RBI for {LATEST_L} (on-site plus off-site). White-label ATMs run by non-banks are reported separately and are not included."),
     ("What is the difference between on-site and off-site ATMs?", "An on-site ATM is located at a bank branch; an off-site ATM is installed away from a branch, for example at a market, station or mall."),
     ("Where does this data come from?", "The RBI's monthly ATM, Acceptance Infrastructure and Card Statistics, as reported by each bank.")],
    "og-india-payments.png",
    [("Credit card data by bank", "/data/credit-card-data-by-bank-india/"), ("Debit card data by bank", "/data/debit-card-data-by-bank-india/"), ("UPI QR codes and PoS terminals by bank", "/data/upi-qr-codes-by-bank-india/"), ("India Payments dashboard", "/dashboards/india-payments/")],
    f"Bank-wise ATM statistics, India, {LATEST_L}", ["On-site ATMs", "Off-site ATMs", "Micro ATMs"]))


# ---------- 2 & 3. Cards ----------
def card_page(kind):
    cc = kind == "cc"
    name = "credit card" if cc else "debit card"
    data = []
    for b in BANKS:
        n = val(b, kind)
        if not n:
            continue
        spend_f = [f"{kind}_pos_r", f"{kind}_onl_r", f"{kind}_oth_r"]
        sp = sum((val(b, f) or 0) for f in spend_f) / 1e4  # Rs '000 -> crore
        pos = (val(b, f"{kind}_pos_r") or 0) / 1e4
        onl = (val(b, f"{kind}_onl_r") or 0) / 1e4
        atm = (val(b, f"{kind}_atm_r") or 0) / 1e4
        data.append((b, n, pct(n, val(b, kind, PREV)), sp, pos, onl, atm))
    data.sort(key=lambda r: -r[1])
    tn = sum(r[1] for r in data)
    ts = sum(r[3] for r in data)
    rows = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td><td>{fmt(n/1e5, 1)}</td><td>{n/tn*100:.1f}%</td>{pcell(g)}<td>{fmt(sp)}</td><td>{(sp/ts*100 if ts else 0):.1f}%</td><td>{fmt(pos)}</td><td>{fmt(onl)}</td><td>{fmt(atm)}</td></tr>"
            for i, (b, n, g, sp, pos, onl, atm) in enumerate(data, 1)]
    top = data[0]
    bysp = max(data, key=lambda r: r[3])
    cnt = (lambda n: f"{n/1e5:.1f} lakh") if cc else (lambda n: f"{n/1e7:.2f} crore")
    nxt = ", ".join(f"{r[0]['full']} ({cnt(r[1])})" for r in data[1:5])
    slug = "credit-card-data-by-bank-india" if cc else "debit-card-data-by-bank-india"
    spend_ans = "" if bysp is top else f" By spending, {bysp[0]['full']} leads with ₹{fmt(bysp[3])} crore in {LATEST_L}."
    other = ("Debit card data by bank", "/data/debit-card-data-by-bank-india/") if cc else ("Credit card data by bank", "/data/credit-card-data-by-bank-india/")
    faqs = [(f"Which bank has the most {name}s in India?", f"{top[0]['full']}, with {cnt(top[1])} {name}s outstanding in {LATEST_L} ({top[1]/tn*100:.0f}% of the market), according to RBI data."),
            (f"How many {name}s are there in India?", f"Banks reported {fmt(tn/1e7,2)} crore {name}s outstanding in {LATEST_L}."),
            (f"How much is spent on {name}s in India every month?", f"₹{fmt(ts)} crore in {LATEST_L} across point-of-sale, online (e-commerce) and other transactions" + (", excluding cash withdrawals at ATMs." if True else ".")),
            ("Where does this data come from?", "The RBI's monthly ATM, Acceptance Infrastructure and Card Statistics, as reported by each bank.")]
    return page(
        slug,
        f"{name.title()} Data by Bank India — {LATEST_L} | Vatayan Labs",
        f"{name.title()}s by bank in India, {LATEST_L}: cards outstanding, market share, YoY growth and monthly spends (PoS, online, ATM) for {len(data)} banks. RBI data.",
        f"{name.capitalize()} data by bank in India",
        f"<p>How many {name}s has each Indian bank issued, and how much do its customers spend on them? This table ranks all {len(data)} banks reporting {name}s to the RBI by cards outstanding in {LATEST_L}, with market share, growth since {PREV_L} and the value of transactions at shops (PoS), online and at ATMs.</p>",
        f"<strong>{top[0]['full']} has the most {name}s in India: {cnt(top[1])} in {LATEST_L}</strong>, a {top[1]/tn*100:.0f}% market share, followed by {nxt}.{spend_ans}",
        f"<h2>{name.capitalize()}s and spends by bank</h2>" + table(["#", "Bank", "Cards (lakh)", "Share", "YoY change", "Spends ₹ cr", "Spend share", "PoS ₹ cr", "Online ₹ cr", "ATM cash ₹ cr"], rows)
        + "<p class=\"meta-line\">Spends = PoS + online + other transactions in the month; ATM cash withdrawals are shown separately.</p>" + COMPARE,
        faqs, "og-india-payments.png",
        [other, ("Bank-wise ATM data", "/data/bank-wise-atm-data-india/"), ("UPI QR codes and PoS terminals by bank", "/data/upi-qr-codes-by-bank-india/"), ("India Payments dashboard", "/dashboards/india-payments/")],
        f"{name.title()} statistics by bank, India, {LATEST_L}", ["Cards outstanding", "PoS spends", "Online spends", "ATM withdrawals"])


pages.append(card_page("cc"))
pages.append(card_page("dc"))

# ---------- 4. UPI QR / PoS ----------
data = []
for b in BANKS:
    q, p, bq = val(b, "upi_qr"), val(b, "pos"), val(b, "bharat_qr")
    if not (q or p):
        continue
    data.append((b, q or 0, pct(q, val(b, "upi_qr", PREV)), p or 0, pct(p, val(b, "pos", PREV)), bq or 0))
data.sort(key=lambda r: -r[1])
tq = sum(r[1] for r in data)
tp = sum(r[3] for r in data)
rows = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td><td>{fmt(q/1e5,1)}</td><td>{q/tq*100:.1f}%</td>{pcell(gq)}<td>{fmt(p)}</td>{pcell(gp)}<td>{fmt(bq)}</td></tr>"
        for i, (b, q, gq, p, gp, bq) in enumerate(data, 1)]
top = data[0]
topp = max(data, key=lambda r: r[3])
nxt = ", ".join(f"{r[0]['full']} ({fmt(r[1]/1e7,1)} crore)" for r in data[1:4])
pages.append(page(
    "upi-qr-codes-by-bank-india",
    f"UPI QR Codes by Bank India — {LATEST_L} | Vatayan Labs",
    f"UPI QR codes and PoS terminals by bank in India, {LATEST_L}: counts, market share and YoY growth for {len(data)} sponsor banks, from RBI data.",
    "UPI QR codes and PoS terminals by bank in India",
    f"<p>Which banks sponsor the most UPI QR codes at merchants, and which run the most card machines? This table ranks {len(data)} banks by UPI QR codes reported to the RBI in {LATEST_L}, alongside point-of-sale (PoS) terminals and Bharat QR codes, with growth since {PREV_L}.</p>",
    f"<strong>{top[0]['full']} sponsors the most UPI QR codes in India: {fmt(top[1]/1e7,1)} crore in {LATEST_L}</strong>, followed by {nxt}. India has {fmt(tq/1e7,1)} crore UPI QR codes in all; Axis Bank's figure jumped in September–October 2026 (see the data note below). {topp[0]['full']} has the most PoS terminals ({fmt(topp[3]/1e5,1)} lakh).",
    "<h2>UPI QR codes and PoS terminals by bank</h2>" + table(["#", "Bank", "UPI QR (lakh)", "QR share", "QR YoY", "PoS terminals", "PoS YoY", "Bharat QR"], rows)
    + flag_note({"upi_qr", "pos", "bharat_qr"}) + COMPARE,
    [("Which bank has the most UPI QR codes in India?", f"{top[0]['full']}, with {fmt(top[1]/1e7,1)} crore UPI QR codes in {LATEST_L}, according to RBI data."),
     ("How many UPI QR codes are there in India?", f"Banks reported {fmt(tq/1e7,1)} crore UPI QR codes deployed at merchants in {LATEST_L}."),
     ("How many PoS terminals are there in India?", f"{fmt(tp/1e5,1)} lakh PoS (card machine) terminals in {LATEST_L}; {topp[0]['full']} runs the most."),
     ("Why are QR codes counted by bank?", "Each merchant QR code is sponsored by a bank (the acquirer), even when a fintech app such as PhonePe, Paytm or Google Pay issues it. The RBI counts it against that sponsor bank.")],
    "og-india-payments.png",
    [("Bank-wise ATM data", "/data/bank-wise-atm-data-india/"), ("Credit card data by bank", "/data/credit-card-data-by-bank-india/"), ("Debit card data by bank", "/data/debit-card-data-by-bank-india/"), ("India Payments dashboard", "/dashboards/india-payments/")],
    f"UPI QR and PoS statistics by bank, India, {LATEST_L}", ["UPI QR codes", "PoS terminals", "Bharat QR codes"]))

# ---------- 5. Quarterly bank comparison ----------
src = open(os.path.join(ROOT, "dashboards/indian-banks/index.html")).read()


def js_obj(name):
    m = re.search(r"const " + name + r" = (\{.*?\n    \});|const " + name + r" = (\[.*?\n    \]);", src, re.S)
    t = m.group(1) or m.group(2)
    t = re.sub(r"//[^\n]*", "", t)
    t = re.sub(r"([{,]\s*)([A-Za-z_]\w*)\s*:", r'\1"\2":', t)
    t = t.replace("N,", "null,").replace("N]", "null]").replace("[N", "[null")
    t = re.sub(r",\s*([}\]])", r"\1", t)
    return json.loads(t)


QB = js_obj("BANKS")
FIX = {"Punjab Natl Bank": "Punjab National Bank", "Kotak Mah. Bank": "Kotak Mahindra Bank"}
for _b in QB:
    _b["full"] = FIX.get(_b["full"], _b["full"])
QS = js_obj("SEED")
QSNAP = js_obj("SNAP")
QN = re.search(r"const QUARTERS = (\[.*?\]);", src).group(1)
QUARTERS = json.loads(QN)
banks_only = [b for b in QB if b["cat"] != "NBFC"]
last = len(QUARTERS) - 1
rows = []
for b in QB:
    s = QS.get(b["name"], {})
    pat = s.get("pat", [None] * 9)
    g = s.get("gnpa", [None] * 9)
    nn = s.get("nnpa", [None] * 9)
    yoy = pct(pat[last], pat[last - 4]) if pat[last - 4] and pat[last - 4] > 0 else None
    sn = QSNAP.get(b["name"], {})
    rows.append((b, pat[last], yoy, g[last], g[last - 4], nn[last], sn.get("roa"), sn.get("pbv")))
rows.sort(key=lambda r: -(r[1] or -1e9))
trs = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td><td>{b['cat']}</td><td>{fmt(p)}</td>{pcell(y)}<td>{fmt(g,2)}</td><td>{fmt(g0,2)}</td><td>{fmt(n,2)}</td><td>{fmt(roa,2)}</td><td>{fmt(pbv,2)}</td></tr>"
       for i, (b, p, y, g, g0, n, roa, pbv) in enumerate(rows, 1)]
# quarter-by-quarter PAT
qth = ["#", "Bank"] + QUARTERS
qtrs = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td>" + "".join(f"<td>{fmt(v)}</td>" for v in QS.get(b['name'], {}).get('pat', [None]*9)) + "</tr>" for i, (b, *_r) in enumerate(rows, 1)]
gtrs = [f"<tr><td>{i}</td><td>{html.escape(b['full'])}</td>" + "".join(f"<td>{fmt(v,2)}</td>" for v in QS.get(b['name'], {}).get('gnpa', [None]*9)) + "</tr>" for i, (b, *_r) in enumerate(rows, 1)]
bank_rows = [r for r in rows if r[0]["cat"] != "NBFC" and r[1] is not None]
lowg = min((r for r in bank_rows if r[3] is not None), key=lambda r: r[3])
QL = QUARTERS[last]
pages.append(page(
    "indian-banks-quarterly-comparison",
    f"Compare Indian Banks — Quarterly Results {QL} | Vatayan Labs",
    f"Compare {len(QB)} Indian banks and NBFCs quarter by quarter: net profit (PAT), Gross and Net NPA, RoA and P/B, {QUARTERS[0]} to {QL}, from company filings.",
    "Compare Indian banks: quarterly results",
    f"<p>How do India's largest banks and NBFCs compare on profit and asset quality? These tables put {len(QB)} lenders side by side on reported net profit (PAT), Gross NPA and Net NPA for every quarter from {QUARTERS[0]} to {QL}, with return on assets and price-to-book. For charts and filters, use the <a href=\"/dashboards/indian-banks/\">India Banking Scorecard</a>.</p>",
    f"<strong>In {QL}, {rows[0][0]['full']} reported the highest quarterly profit: ₹{fmt(rows[0][1])} crore</strong>, followed by {', '.join(r[0]['full'] + ' (₹' + fmt(r[1]) + ' cr)' for r in rows[1:4])}. {lowg[0]['full']} had the lowest Gross NPA among the banks covered, at {lowg[3]:.2f}%.",
    f"<h2>{QL} snapshot: profit and asset quality</h2>" + table(["#", "Lender", "Category", f"PAT ₹ cr", "PAT YoY", "Gross NPA %", f"GNPA {QUARTERS[last-4]}", "Net NPA %", "RoA % (TTM)", "P/B"], trs)
    + "<p class=\"meta-line\">RoA and P/B are latest point-in-time values. PAT is standalone as reported.</p>"
    + "<h2>Net profit (PAT) by quarter, ₹ crore</h2>" + table(qth, qtrs)
    + "<h2>Gross NPA % by quarter</h2>" + table(qth, gtrs),
    [(f"Which Indian bank made the most profit in {QL}?", f"{rows[0][0]['full']}, with a reported net profit of ₹{fmt(rows[0][1])} crore."),
     (f"Which bank has the lowest NPA in India?", f"Among the banks covered here, {lowg[0]['full']} had the lowest Gross NPA in {QL}, at {lowg[3]:.2f}%."),
     ("What is the difference between Gross NPA and Net NPA?", "Gross NPA is the share of loans that have stopped paying for 90+ days. Net NPA subtracts the provisions the bank has already set aside against them."),
     ("Where does this data come from?", "Quarterly results filed by each bank and NBFC with the stock exchanges.")],
    "og-dashboards.png",
    [("India Banking Scorecard (interactive)", "/dashboards/indian-banks/"), ("Bank-wise ATM data", "/data/bank-wise-atm-data-india/"), ("Credit card data by bank", "/data/credit-card-data-by-bank-india/"), ("UPI QR codes by bank", "/data/upi-qr-codes-by-bank-india/")],
    f"Indian banks quarterly results comparison, {QUARTERS[0]} to {QL}", ["Net profit (PAT)", "Gross NPA", "Net NPA", "Return on assets", "Price to book"]))

# ---------- /data/ hub ----------
items = "".join(f'<li><a href="{u.replace(SITE, "")}"><strong>{html.escape(h)}</strong></a> — {html.escape(d)}</li>' for u, h, d in pages)
hub = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Indian Banking &amp; Payments Data Tables | Vatayan Labs</title>
<meta name="description" content="Bank-wise data tables for India from RBI releases and filings: ATMs, credit and debit cards, UPI QR codes, PoS terminals and quarterly bank results.">
<link rel="canonical" href="{SITE}/data/">
<meta property="og:title" content="Indian Banking &amp; Payments Data Tables | Vatayan Labs">
<meta property="og:description" content="Bank-wise data tables for India from RBI releases and filings: ATMs, credit and debit cards, UPI QR codes, PoS terminals and quarterly bank results.">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}/data/">
<meta property="og:image" content="{SITE}/assets/og/og-dashboards.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{SITE}/assets/og/og-dashboards.png">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
{TRACKING}
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/logo-badge.png" type="image/png">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>

{NAV}

<main class="page">
  <div class="prose" style="padding-top: 24px;">
    <h1>Indian banking &amp; payments data</h1>
    <p>Bank-wise tables built from RBI releases and company filings, updated when new data comes out. For charts and filters, see the <a href="/dashboards/">dashboards</a>.</p>
    <ul>{items}</ul>
  </div>
</main>

{FOOTER}

</body>
</html>
"""
os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
open(os.path.join(ROOT, "data/index.html"), "w").write(hub)
for u, h, d in pages:
    print(u, "|", h)
