#!/usr/bin/env python3
"""Adds the newest days of Roman's trip to data/2026-08-30.json. Runs once a day from GitHub Actions.

Everything comes from the public MAST archive at STScI: engineering telemetry, and the orbit written in each image record.
Nothing is guessed. A reading the archive does not have is left out, and the next run looks for it again for three days.
"""
import csv, datetime as D, io, json, math, os, re, sys, time, urllib.parse, urllib.request, warnings
from concurrent.futures import ThreadPoolExecutor

warnings.filterwarnings('ignore')
TELEMETRY = 'https://mast.stsci.edu/edp/api/v0.1/mnemonics/spa/roman/data?'
IMAGES = 'https://mast.stsci.edu/search/roman/api/v0.1/search'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', '2026-08-30.json')
SEPT1 = D.datetime(2026, 9, 1)            # the page counts days and seconds from here
BUILT_IN = D.datetime(2026, 12, 27, 0)    # the page already carries readings up to this time
FIRST_DAY, FIRST_WAY = 117, 117           # first mode day and first direction row the page does not carry
MODES = ['ENG', 'SLEW', 'SETTLE', 'IH', 'UNLD', 'SAFE', 'TSA', 'MAN']
AIM = [f'SCF_AC_SDR_QBJ_{i}' for i in range(1, 5)]
RATE = [f'SCF_AC_SDR_WBJ_{i}' for i in range(1, 4)]
WHEELS = [f'SCF_DI_SDR_RW{i}_RATE' for i in range(1, 7)]
HEALTH = ['CDHA_TCS_OBA_PNL1B_T1', 'CDHA_TCS_OTA_SURVSNS1_T_FINE', 'SDRFA_DR_BIN0_FILENAME', 'SCF_AC_SDR_HGAMODE', 'SCF_AC_SDR_NUMWHLSNEARSAT', 'SCF_AC_SDR_NUMWHLSNEARZERO'] + [f'SCF_DI_SDR_GY{g}_STATUS' for g in 'ABCD']
WAYS = [f'SCF_AC_EPHEM_{b}VECJ_{i}' for b in ('SUN', 'EARTH', 'MOON') for i in (1, 2, 3)]

stamp = lambda t: t.isoformat(timespec='milliseconds')
when = lambda s: D.datetime.fromisoformat(s.rstrip('Z')[:23])


def ask(request, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=240) as r:
                return r.read().decode()
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(3 * (k + 1))


def telemetry(name, start, seconds):
    """Readings of one channel, inside the window only. The archive also returns the neighbors just outside it."""
    end = start + D.timedelta(seconds=seconds)
    text = ask(TELEMETRY + urllib.parse.urlencode(dict(mnemonic=name, s_time=stamp(start), e_time=stamp(end), result_format='csv')))
    rows = [(when(a), b) for a, b in list(csv.reader(io.StringIO(text)))[1:]]
    return [r for r in rows if start <= r[0] <= end]


def images(start, end, columns, limit=5000):
    body = dict(conditions=[dict(exposure_start_time=f'{start:%Y-%m-%dT%H:%M:%S}..{end:%Y-%m-%dT%H:%M:%S}'), dict(detector='WFI01')], select_cols=columns, limit=limit, skip_count=True)
    text = ask(urllib.request.Request(IMAGES, json.dumps(body).encode(), {'Content-Type': 'application/json', 'Accept': 'application/json'}))
    return sorted(json.loads(text)['results'], key=lambda r: r['exposure_start_time'])


def reading(t, pool):
    """One row like src/data/trip-1.ts: aim, wheels, mode, turn rate, frozen flag."""
    aim, rate, wheels, mode = [list(pool.map(lambda c: telemetry(c, t, w), names)) for names, w in ((AIM, 5), (RATE, .9), (WHEELS, .9), (['SCF_AC_SDR_MODE'], .9))]
    if not all(aim + rate + wheels + mode):
        return None
    q = [float(c[0][1]) for c in aim]
    size = math.sqrt(sum(v * v for v in q))
    name = mode[0][0][1]
    assert abs(size - 1) < 1e-3 and name in MODES, (t, q, name)
    frozen = name == 'SAFE' and all(len({b for _, b in c}) == 1 for c in aim)  # in SAFE, the reported aim can stop updating
    return [round((t - SEPT1).total_seconds())] + [round(v / size * 1e5) for v in q] + [round(float(c[0][1]) * 10) for c in wheels] + [MODES.index(name), round(math.degrees(math.sqrt(sum(float(c[0][1]) ** 2 for c in rate))) * 1e5), int(frozen)]


def health(t, pool, last_file):
    got = dict(zip(HEALTH, pool.map(lambda c: telemetry(c, t, 5 if 'FILENAME' in c else 1.2), HEALTH)))
    name = re.search(r'WFISCI_(\d+)', got['SDRFA_DR_BIN0_FILENAME'][0][1]) if got['SDRFA_DR_BIN0_FILENAME'] else None
    rest = [c for c in HEALTH if 'FILENAME' not in c]
    if not all(got[c] for c in rest):
        return None
    v = {c: got[c][0][1] for c in rest}
    return [round((t - SEPT1).total_seconds()), round(float(v[HEALTH[0]]) * 100), 0, round(float(v[HEALTH[1]]) * 100), max(last_file, int(name[1]) if name else 0), ['TRACK', 'SCI', 'STOP'].index(v['SCF_AC_SDR_HGAMODE']), int(float(v['SCF_AC_SDR_NUMWHLSNEARSAT'])), int(float(v['SCF_AC_SDR_NUMWHLSNEARZERO'])), sum(v[c] == 'ACTIVE' for c in HEALTH[6:])]


def modes(day):
    """Minutes in each mode, counted from every reading. None when more than ten minutes are missing."""
    start = SEPT1 + D.timedelta(days=day)
    rows = [r for r in telemetry('SCF_AC_SDR_MODE', start, 86400) if r[0].date() == start.date()]
    count = dict.fromkeys(MODES, 0)
    for _, m in rows:
        count[m] += .25 / 60
    if sum(count.values()) < 1430:
        return None, []
    safes = [stamp(b[0])[:19] + 'Z' for a, b in zip(rows, rows[1:]) if b[1] == 'SAFE' and a[1] != 'SAFE']
    return [day, *[round(x) for x in (count['IH'], count['SLEW'] + count['SETTLE'], count['ENG'], count['SAFE'], count['UNLD'] + count['TSA'] + count['MAN'])]], safes


def path(start, end):
    """Where Roman was, from the orbit in the image records: millions of km with the Sun to the left, like PATH in src/facts.ts."""
    import numpy as np
    from astropy import units as U
    from astropy.coordinates import get_body_barycentric_posvel
    from astropy.time import Time
    out, t = [], start
    while t <= end:
        near = images(t - D.timedelta(hours=6), t + D.timedelta(hours=6), ['exposure_start_time', 'exposure_end_time', 'spatial_x', 'spatial_y', 'spatial_z', 'ephemeris_reference_frame'])
        near = [r for r in near if r['spatial_x'] is not None]
        if near:
            middle = lambda r: when(r['exposure_start_time']) + (when(r['exposure_end_time']) - when(r['exposure_start_time'])) / 2
            r = min(near, key=lambda r: abs(middle(r) - t))
            at = Time(middle(r))
            earth = np.array(get_body_barycentric_posvel('earth', at)[0].xyz.to_value(U.km))
            speed = np.array(get_body_barycentric_posvel('earth', at)[1].xyz.to_value(U.km / U.s))
            sun = np.array(get_body_barycentric_posvel('sun', at)[0].xyz.to_value(U.km))
            off = np.array([r['spatial_x'], r['spatial_y'], r['spatial_z']], float) - earth
            x = earth - sun; x /= np.linalg.norm(x)
            z = np.cross(x, speed); z /= np.linalg.norm(z)
            y = np.cross(z, x)
            out.append([stamp(middle(r))[:19] + 'Z', round(float(off @ x) / 1e6, 4), round(float(off @ y) / 1e6, 4), round(float(np.linalg.norm(off)) / 100) * 100])
        t += D.timedelta(days=1)
    return out


def recent(now):
    """The newest shoots: shots of one program with less than an hour between them."""
    rows = images(now - D.timedelta(days=4), now, ['exposure_start_time', 'exposure_end_time', 'optical_element', 'program', 'program_title', 'target_ra', 'target_dec'])
    groups = []
    for r in rows:
        if r['target_ra'] is None or r['optical_element'] not in ('F062', 'F087', 'F106', 'F129', 'F158', 'F184', 'F213', 'F146'):
            continue
        far = groups and (when(r['exposure_start_time']) - when(groups[-1][-1]['exposure_end_time'])).total_seconds() > 3600
        if not groups or far or groups[-1][-1]['program'] != r['program']:
            groups.append([])
        groups[-1].append(r)
    ms = lambda s: round(when(s).replace(tzinfo=D.timezone.utc).timestamp() * 1000)
    out = []
    for g in [g for g in groups if len(g) > 2][-6:]:
        mid = g[len(g) // 2]
        out.append(dict(start=ms(g[0]['exposure_start_time']), end=ms(g[-1]['exposure_end_time']), shots=len(g), filters=sorted({r['optical_element'] for r in g}), ra=round(mid['target_ra'], 3), dec=round(mid['target_dec'], 3), program=g[0]['program_title']))
    return out[::-1]


def load():
    if not os.path.exists(OUT):
        return dict(made='', readings=[], health=[], modes=[], directions=[], path=[], safes=[], recent=[])
    return json.loads(''.join(p['text'] for p in sorted(json.load(open(OUT)), key=lambda p: p['part'])))


def save(x):
    text = json.dumps(x, separators=(',', ':'), ensure_ascii=False)
    pieces = [dict(name='trip', part=i // 60000, text=text[i:i + 60000]) for i in range(0, len(text), 60000)]
    json.dump(pieces, open(OUT, 'w'), ensure_ascii=False)


def main():
    now = D.datetime.now(D.timezone.utc).replace(tzinfo=None)
    x = load()
    with ThreadPoolExecutor(6) as pool:
        have = {r[0] for r in x['readings']} & {h[0] for h in x['health']}
        t = BUILT_IN + D.timedelta(hours=3)
        while t < now - D.timedelta(hours=1):
            s = round((t - SEPT1).total_seconds())
            if s not in have and (t > now - D.timedelta(days=3) or not x['made']):
                r, h = reading(t, pool), health(t, pool, max([0] + [v[4] for v in x['health'] if v[0] < s]))
                if r and h:
                    x['readings'].append(r); x['health'].append(h)
                print(t, 'added' if r and h else 'not in the archive yet')
            t += D.timedelta(hours=3)
        x['readings'].sort(); x['health'].sort()
        done = {m[0] for m in x['modes']}
        for day in range(FIRST_DAY, (now - SEPT1).days):
            if day not in done and (day > (now - SEPT1).days - 5 or not x['made']):
                row, safes = modes(day)
                if row:
                    x['modes'].append(row); x['safes'] += [s for s in safes if s not in x['safes']]
                print('mode day', day, row)
        x['modes'].sort()
        while True:  # one row a day, no gaps, because the page finds them by counting
            i = FIRST_WAY + len(x['directions'])
            t = SEPT1 + D.timedelta(days=i, hours=12)
            if t > now:
                break
            for late in range(12):  # if noon is missing, use the next hour that is there
                v = list(pool.map(lambda c: telemetry(c, t + D.timedelta(hours=late), 12), WAYS))
                if all(v):
                    break
            else:
                break
            v = [float(c[0][1]) for c in v]
            row = [i]
            for k in (0, 3, 6):
                size = math.sqrt(sum(a * a for a in v[k:k + 3]))
                row += [round(a / size * 1e4) for a in v[k:k + 3]]
            x['directions'].append(row)
        if x['readings']:
            last = SEPT1 + D.timedelta(seconds=x['readings'][-1][0])
            start = when(x['path'][-1][0]) + D.timedelta(days=1) if x['path'] else D.datetime(2026, 12, 28, 0)
            x['path'] += path(start, last)
        x['recent'] = recent(now)
    x['made'] = stamp(now)[:19] + 'Z'
    save(x)
    print({k: len(v) for k, v in x.items() if k != 'made'}, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    sys.exit(main())
