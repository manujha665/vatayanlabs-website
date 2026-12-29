#!/usr/bin/env python3
"""Fetch the NSE public files behind /dashboards/sector-rotation/ into a local cache.

Incremental: files already in the cache are skipped, so a weekly run only
downloads the new sessions. Cache lives outside the repo (never committed).

    python3 scripts/sector_pulse/fetch.py
"""
import datetime as dt, pathlib, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from sectors import SECTORS

CACHE = pathlib.Path.home() / ".cache" / "vatayan-nse"
BASE = "https://nsearchives.nseindia.com"
INDEX_YEARS, STOCK_DAYS = 5, 550


def get(url, dest):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            body = urllib.request.urlopen(req, timeout=30).read()
            if body.lstrip()[:1] == b"<":
                return "bad"
            dest.write_bytes(body)
            return "ok"
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return "missing"
        except Exception:
            pass
        time.sleep(2 * (attempt + 1))
    return "failed"


def calendar_days(days):
    today = dt.date.today()
    for i in range(days, -1, -1):
        d = today - dt.timedelta(i)
        yield d  # NSE sometimes trades at a weekend (e.g. Budget day)


def main():
    jobs = []
    for sub, path, days in (("idx", "/content/indices/ind_close_all_%s.csv", INDEX_YEARS * 366 + 40),
                            ("bhav", "/products/content/sec_bhavdata_full_%s.csv", STOCK_DAYS)):
        (CACHE / sub).mkdir(parents=True, exist_ok=True)
        for d in calendar_days(days):
            stamp = d.strftime("%d%m%Y")
            dest, gap = CACHE / sub / f"{stamp}.csv", CACHE / sub / f"{stamp}.none"
            # A recent 404 may only mean "not published yet", so retry those.
            if dest.exists() or (gap.exists() and (dt.date.today() - d).days > 7):
                continue
            jobs.append((BASE + path % stamp, dest, gap))

    def run(job):
        url, dest, gap = job
        r = get(url, dest)
        if r == "missing":
            gap.touch()
        return r

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(run, jobs))
    print({k: results.count(k) for k in sorted(set(results))})

    (CACHE / "lists").mkdir(parents=True, exist_ok=True)
    lists = [s["list"] for s in SECTORS] + ["ind_nifty500list"]
    for name in lists:
        r = get(f"{BASE}/content/indices/{name}.csv", CACHE / "lists" / f"{name}.csv")
        if r != "ok":
            print("constituents", name, r)
    failed = results.count("failed")
    if failed:
        raise SystemExit(f"{failed} downloads failed; re-run to retry")


if __name__ == "__main__":
    main()
