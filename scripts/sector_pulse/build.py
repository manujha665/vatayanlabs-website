#!/usr/bin/env python3
"""Turn the cached NSE files into dashboards/sector-rotation/data.json.

    python3 scripts/sector_pulse/build.py
"""
import bisect, calendar, csv, datetime as dt, json, pathlib, statistics as st
from sectors import SECTORS

CACHE = pathlib.Path.home() / ".cache" / "vatayan-nse"
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "dashboards" / "sector-rotation"
BENCH = "Nifty 500"
PERIODS = ["1D", "1W", "1M", "3M", "6M", "1Y", "3Y"]


def num(s):
    try:
        return float(s.strip())
    except (ValueError, AttributeError):
        return None


def dated(sub):
    files = [(dt.datetime.strptime(p.stem, "%d%m%Y").date(), p) for p in (CACHE / sub).glob("*.csv")]
    return sorted(files)


def load_indices():
    want = {s["index"].lower(): s["index"] for s in SECTORS}
    want[BENCH.lower()] = BENCH
    want["nifty 50"] = "Nifty 50"
    series = {n: {} for n in want.values()}
    for day, path in dated("idx"):
        for row in csv.DictReader(path.open(encoding="utf-8-sig")):
            if row["Index Date"].strip() != day.strftime("%d-%m-%Y"):
                break  # a holiday file repeating an earlier session
            name = want.get(row["Index Name"].strip().lower())
            close = num(row["Closing Index Value"]) if name else None
            if close:
                series[name][day] = (close, num(row["P/E"]), num(row["P/B"]), num(row["Div Yield"]))
    return series


def months_back(d, m):
    y, mo = divmod(d.year * 12 + d.month - 1 - m, 12)
    return dt.date(y, mo + 1, min(d.day, calendar.monthrange(y, mo + 1)[1]))


def start_of(d, period):
    if period == "1W":
        return d - dt.timedelta(7)
    return months_back(d, {"1M": 1, "3M": 3, "6M": 6, "9M": 9, "1Y": 12, "3Y": 36}[period])


class Series:
    def __init__(self, points):
        self.days = sorted(points)
        self.val = [points[d] for d in self.days]

    def at(self, d, max_gap=10):
        """Index of the last session on or before d, or None."""
        i = bisect.bisect_right(self.days, d) - 1
        if i < 0 or (d - self.days[i]).days > max_gap:
            return None
        return i

    def close(self, d):
        i = self.at(d)
        return None if i is None else self.val[i][0]

    def ret(self, d, period):
        i = self.at(d)
        if i is None:
            return None
        if period == "1D":
            j = i - 1 if i else None
        else:
            j = self.at(start_of(self.days[i], period))
        if j is None:
            return None
        return (self.val[i][0] / self.val[j][0] - 1) * 100


def excess(s, bench, d, period):
    a, b = s.ret(d, period), bench.ret(d, period)
    return None if a is None or b is None else a - b


def group(s, bench, d):
    q, y = excess(s, bench, d, "3M"), excess(s, bench, d, "1Y")
    if q is None or y is None:
        return None
    if q > 0:
        return "Leading" if y > 0 else "Emerging"
    return "Cooling" if y > 0 else "Lagging"


def r2(x, n=2):
    return None if x is None else round(x, n)


def valuation(s, col):
    hist = [v[col] for v in s.val if v[col]]
    if len(hist) < 250 or not s.val[-1][col]:
        return None
    now, o = s.val[-1][col], sorted(hist)
    q = lambda f: o[int(f * (len(o) - 1))]
    jan = s.at(dt.date(s.days[-1].year, 1, 1))
    start = None if jan is None else s.val[jan][col]
    return {"start": start, "startDate": s.days[jan].isoformat() if start else None, "now": now, "median": r2(st.median(o)), "lo": o[0], "hi": o[-1], "p10": q(.1), "p90": q(.9),
            "pct": round(100 * bisect.bisect_right(o, now) / len(o)), "n": len(o),
            "since": s.days[0].isoformat()}


def track_record(series, bench, last):
    """Group at each month-end, then the gap to the benchmark 1 and 3 months later."""
    ends = {}
    for d in bench.days:
        ends[(d.year, d.month)] = d
    ends = [d for d in sorted(ends.values()) if d < last]
    obs = []
    for sid, s in series.items():
        for d in ends:
            g = group(s, bench, d)
            if not g:
                continue
            row = {"g": g, "id": sid, "d": d.isoformat()}
            for label, m in (("f1", 1), ("f3", 3)):
                # month-end to month-end, only once the whole window has happened
                key = divmod(d.year * 12 + d.month - 1 + m, 12)
                end = next((e for e in ends if (e.year, e.month) == (key[0], key[1] + 1)), None)
                if end:
                    a, b = s.close(end), s.close(d)
                    if a and b:
                        row[label] = (a / b - bench.close(end) / bench.close(d)) * 100
            obs.append(row)

    def stats(rows, key):
        v = [r[key] for r in rows if key in r]
        if not v:
            return None
        return {"n": len(v), "avg": r2(st.mean(v)), "median": r2(st.median(v)),
                "hit": round(100 * sum(x > 0 for x in v) / len(v))}

    groups = {g: {k: stats([o for o in obs if o["g"] == g], k) for k in ("f1", "f3")}
              for g in ("Leading", "Emerging", "Cooling", "Lagging")}
    years = {}
    for o in obs:
        years.setdefault(o["d"][:4], []).append(o)
    by_year = {y: {g: stats([o for o in rows if o["g"] == g], "f3") for g in groups} for y, rows in years.items()}
    every = {k: stats(obs, k) for k in ("f1", "f3")}
    return {"all": every, "groups": groups, "byYear": by_year, "first": min(o["d"] for o in obs),
            "last": max(o["d"] for o in obs if "f1" in o)}


# Share count multipliers from common splits and bonus issues.
SPLITS = (1.5, 2, 2.5, 3, 4, 5, 6, 10, 20)


def day_factor(close, last):
    """Return (price factor for the day, whether it was treated as a corporate action).

    NSE's files are not restated for splits, bonuses or demergers. A fall of
    more than a third in one session is read as one of those: the nearest split
    ratio is backed out, and if none fits (a demerger) the day counts as flat.
    Bonuses smaller than 1:2 cannot be told apart from a real fall and are left in.
    """
    raw = close / last
    if .67 <= raw <= 1.5:
        return raw, False
    mult = 1 / raw if raw < 1 else raw
    ratio = min(SPLITS, key=lambda r: abs(mult / r - 1))
    if abs(mult / ratio - 1) <= (.2 if ratio >= 10 else .12):
        return (raw * ratio if raw < 1 else raw / ratio), True
    return 1.0, True


def load_stocks(symbols):
    days, level, raw_last, out, adjusted = [], {}, {}, {s: {} for s in symbols}, {}
    for day, path in dated("bhav"):
        with path.open(encoding="utf-8-sig") as f:
            rows = csv.reader(f, skipinitialspace=True)
            next(rows)
            first = next(rows, None)
            if not first or dt.datetime.strptime(first[2], "%d-%b-%Y").date() != day:
                continue  # a holiday file repeating an earlier session
            days.append(day)
            for r in [first, *rows]:
                if r[0] not in out or r[1] not in ("EQ", "BE", "BZ"):
                    continue
                close, qty = num(r[8]), num(r[10])
                if not close:
                    continue
                if r[0] in level:
                    factor, acted = day_factor(close, raw_last[r[0]])
                    level[r[0]] *= factor
                    if acted:
                        adjusted.setdefault(r[0], []).append(day.isoformat())
                else:
                    level[r[0]] = close
                raw_last[r[0]] = close
                out[r[0]][day] = (level[r[0]], close, qty or 0)
    return days, {s: Series(p) for s, p in out.items() if p}, adjusted


def above(s, d, n):
    i = s.at(d)
    if i is None or i + 1 < n:
        return None
    return s.val[i][0] > sum(v[0] for v in s.val[i + 1 - n:i + 1]) / n


def share(flags):
    flags = [f for f in flags if f is not None]
    return round(100 * sum(flags) / len(flags)) if flags else None


def members(listname):
    path = CACHE / "lists" / f"{listname}.csv"
    if not path.exists():
        return []
    return [(r["Symbol"].strip(), r["Company Name"].strip()) for r in csv.DictReader(path.open(encoding="utf-8-sig"))]


def strength(s, d):
    """Weighted price return, the latest quarter counting double."""
    r = [s.ret(d, p) for p in ("3M", "6M", "9M", "1Y")]
    return None if None in r else .4 * r[0] + .2 * sum(r[1:])


def ratings(stocks, universe, d):
    """RS rating 1-99: where a stock's weighted return ranks in the universe."""
    score = {m: strength(stocks[m], d) for m in universe if m in stocks and stocks[m].days[-1] == d}
    order = sorted(v for v in score.values() if v is not None)
    return {m: max(1, min(99, round(100 * bisect.bisect_right(order, v) / len(order))))
            for m, v in score.items() if v is not None}, len(order)


def relative_volume(s, d, n=10):
    """Latest session's shares traded over the average of the n sessions before it."""
    i = s.at(d)
    if i is None or i < n or s.days[i] != d:
        return None
    # restate share counts so a split inside the window does not look like a surge
    vol = [qty * close / level for level, close, qty in s.val[i - n:i + 1]]
    base = sum(vol[:-1]) / n
    return vol[-1] / base if base else None


def from_high(s, d):
    i = s.at(d)
    year = [v[0] for day_, v in zip(s.days, s.val) if d - dt.timedelta(365) < day_ <= d]
    return None if i is None or len(year) < 200 else (s.val[i][0] / max(year) - 1) * 100


def screens(rows, bench1m):
    top = lambda pool, key: [r["s"] for r in sorted(pool, key=key, reverse=True)[:3]]
    momentum = [r for r in rows if r["a50"] and r["a200"] and r["r1m"] is not None and r["r1m"] > bench1m
                and r["high"] is not None and r["high"] >= -10]
    return {"momentum": top(momentum, lambda r: r["r1m"]),
            "rs": top([r for r in rows if (r["rs"] or 0) >= 80], lambda r: r["rs"]),
            "volume": top([r for r in rows if (r["rvol"] or 0) >= 1.5], lambda r: r["rvol"])}


def breadth(mem, stocks, bench, d):
    have = [(sym, name, stocks[sym]) for sym, name in mem if sym in stocks]
    rows = []
    for sym, name, s in have:
        rows.append({"s": sym, "n": name, "px": s.val[-1][1],
                     "d1": r2(s.ret(d, "1D"), 1), "rvol": r2(relative_volume(s, d), 1), "high": r2(from_high(s, d), 1),
                     "r1m": r2(s.ret(d, "1M"), 1), "r3m": r2(s.ret(d, "3M"), 1), "r1y": r2(s.ret(d, "1Y"), 1),
                     "a50": above(s, d, 50), "a200": above(s, d, 200)})
    b3 = bench.ret(d, "3M")
    q = [r["r3m"] for r in rows if r["r3m"] is not None]
    return rows, {
        "count": len(mem), "covered": len(rows),
        "a50": share(r["a50"] for r in rows), "a200": share(r["a200"] for r in rows),
        "beat3m": share(x > b3 for x in q) if b3 is not None else None,
        "median3m": r2(st.median(q), 1) if q else None,
    }


def main():
    raw = load_indices()
    bench = Series(raw[BENCH])
    last = bench.days[-1]
    weeks = [last - dt.timedelta(7 * i) for i in range(51, -1, -1)]
    weeks = [bench.days[bench.at(w)] for w in weeks]
    month_ago = bench.days[bench.at(months_back(last, 1))]

    series, sectors = {}, []
    lists = {s["id"]: members(s["list"]) for s in SECTORS}
    universe = {sym for m in lists.values() for sym, _ in m} | {sym for sym, _ in members("ind_nifty500list")}
    days, stocks, adjusted = load_stocks(universe)
    rs, rated = ratings(stocks, universe, last)
    breadth_days = [w for w in weeks[-27:] if w >= days[0] + dt.timedelta(300)]

    for meta in SECTORS:
        pts = raw[meta["index"]]
        s = Series(pts) if pts else None
        if not s or s.days[-1] != last or group(s, bench, last) is None:
            print("skipped (no current 1-year history):", meta["name"])
            continue
        sid = meta["id"]
        series[sid] = s
        rows, br = breadth(lists[sid], stocks, bench, last)
        for row in rows:
            row["rs"] = rs.get(row["s"])
            if row["s"] in adjusted:
                row["adj"] = adjusted[row["s"]]
        hist = []
        for d in breadth_days:
            hist.append([d.isoformat(), share(above(stocks[m], d, 50) for m, _ in lists[sid] if m in stocks)])
        # rotation map: 3M gap to the market (x) and its change over 4 weeks (y)
        trail = []
        for i in range(len(weeks) - 8, len(weeks)):
            x, before = excess(s, bench, weeks[i], "3M"), excess(s, bench, weeks[i - 4], "3M")
            if x is not None and before is not None:
                trail.append([weeks[i].isoformat(), r2(x), r2(x - before)])
        sectors.append({
            "id": sid, "name": meta["name"], "index": meta["index"], "level": s.val[-1][0],
            "ret": {p: r2(s.ret(last, p)) for p in PERIODS},
            "group": group(s, bench, last), "prevGroup": group(s, bench, month_ago),
            "timeline": [group(s, bench, w) for w in weeks],
            "pe": valuation(s, 1), "pb": valuation(s, 2), "yield": s.val[-1][3],
            "weekly": [r2(s.close(w)) for w in weeks],
            "breadth": br, "screens": screens(rows, bench.ret(last, "1M")), "breadthHistory": hist, "stocks": rows, "trail": trail,
        })
        if br["covered"] < br["count"] * .8:
            print("low stock coverage:", meta["name"], br["covered"], "of", br["count"])

    extra = {}
    snap = OUT / "stockscans.json"
    if snap.exists():
        j = json.loads(snap.read_text())
        if abs((last - dt.date.fromisoformat(j["asOf"])).days) <= 10:
            extra = j

    data = {
        "asOf": last.isoformat(), "monthAgo": month_ago.isoformat(),
        "weeks": [w.isoformat() for w in weeks],
        "bench": {"name": BENCH, "level": bench.val[-1][0], "ret": {p: r2(bench.ret(last, p)) for p in PERIODS},
                  "weekly": [bench.close(w) for w in weeks]},
        "bench50": {"name": "Nifty 50", "level": raw["Nifty 50"][last][0],
                    "ret": {p: r2(Series(raw["Nifty 50"]).ret(last, p)) for p in PERIODS}},
        "sectors": sectors, "rsUniverse": rated,
        "record": track_record(series, bench, last),
        "stockscans": extra,
    }
    print("corporate actions backed out:", adjusted)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "data.json").write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))
    print("as of", last, "|", len(sectors), "sectors |", (OUT / "data.json").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
