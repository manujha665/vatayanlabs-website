#!/usr/bin/env python3
"""Build assets/data/sip-reality-navs.json for /tools/sip-reality-check/.

Pulls each fund's full daily NAV history (AMFI data, republished by api.mfapi.in)
and keeps one NAV per month: the first published NAV on or after the 1st, which is
when a typical SIP instalment buys units. Regular growth plans are used because
Direct plans only exist from January 2013 and the point here is long history.

    python3 scripts/build_sip_navs.py          # refresh everything
"""
import json, os, urllib.request, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'data', 'sip-reality-navs.json')
FUNDS = [  # (scheme code, short name, category)
    (100822, 'UTI Nifty 50 Index', 'Index'),
    (101525, 'HDFC Nifty 50 Index', 'Index'),
    (108466, 'ICICI Pru Large Cap', 'Large Cap'),
    (100471, 'Franklin India Large Cap', 'Large Cap'),
    (107578, 'Mirae Asset Large Cap', 'Large Cap'),
    (103504, 'SBI Large Cap', 'Large Cap'),
    (101762, 'HDFC Flexi Cap', 'Flexi Cap'),
    (100520, 'Franklin India Flexi Cap', 'Flexi Cap'),
    (122640, 'Parag Parikh Flexi Cap', 'Flexi Cap'),
    (105758, 'HDFC Mid Cap', 'Mid Cap'),
    (100377, 'Nippon India Growth Mid Cap', 'Mid Cap'),
    (113177, 'Nippon India Small Cap', 'Small Cap'),
    (125494, 'SBI Small Cap', 'Small Cap'),
    (130502, 'HDFC Small Cap', 'Small Cap'),
    (112323, 'Axis ELSS Tax Saver', 'ELSS'),
    (101979, 'HDFC ELSS Tax Saver', 'ELSS'),
    (105628, 'SBI ELSS Tax Saver', 'ELSS'),
    (100119, 'HDFC Balanced Advantage', 'Hybrid'),
]

def fetch(code):
    with urllib.request.urlopen(f'https://api.mfapi.in/mf/{code}', timeout=60) as r:
        return json.load(r)

def monthly(rows):
    pts = sorted((dt.datetime.strptime(x['date'], '%d-%m-%Y').date(), float(x['nav'])) for x in rows if float(x['nav']) > 0)
    out, seen = [], set()
    for d, v in pts:
        key = (d.year, d.month)
        if key not in seen:
            seen.add(key); out.append((f'{d.year}-{d.month:02d}', d.isoformat(), v))
    return out, pts[-1]

def main():
    funds, asof = [], None
    for code, name, cat in FUNDS:
        j = fetch(code)
        m, last = monthly(j['data'])
        # sanity: flag month-on-month moves beyond +/-45%
        bad = [(a[0], round(b[2] / a[2] - 1, 3)) for a, b in zip(m, m[1:]) if abs(b[2] / a[2] - 1) > .45]
        if bad: print('CHECK', name, bad)
        funds.append({'code': code, 'name': name, 'cat': cat, 'scheme': j['meta']['scheme_name'],
                      'start': m[0][0], 'nav': [round(x[2], 4) for x in m],
                      'last': {'date': last[0].isoformat(), 'nav': last[1]}})
        asof = max(asof or last[0], last[0])
        print(f'{name:30s} {m[0][0]} -> {m[-1][0]}  {len(m)} months  last {last[0]} {last[1]}')
    json.dump({'asof': asof.isoformat(), 'source': 'AMFI NAV history via api.mfapi.in', 'funds': funds},
              open(OUT, 'w'), separators=(',', ':'))
    print('wrote', os.path.relpath(OUT, ROOT), os.path.getsize(OUT) // 1024, 'KB')

if __name__ == '__main__':
    main()
