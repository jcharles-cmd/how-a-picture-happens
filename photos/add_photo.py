#!/usr/bin/env python3
"""Lays one of NASA's finished Roman photos over the shots it was made from, and packs it for the page.

  python photos/add_photo.py photo.jpg --from 2026-10-08T07:40 --to 2026-10-08T19:05 --center 83.879 -5.376 --roll 89.99 --view 2.36

Step 1 fits the photo's black edges to the detector outlines in the image archive. Step 2 matches bright stars to a catalog, which
played no part in step 1, and reports the miss. It writes data/<day>.json and prints the PHOTOS line for page/src/facts.ts.
Needs: numpy, scipy, pillow, astroquery.
"""
import argparse, base64, io, json, os, re, warnings
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_closing, binary_opening, gaussian_filter, maximum_filter
from scipy.optimize import minimize

warnings.filterwarnings('ignore')
rad, deg = np.radians, np.degrees


def tangent(center, ra, dec):
    """Degrees east and north of the center, on a flat picture of the sky."""
    a, d = rad(center)
    c = np.array([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)])
    north, east = np.array([-np.sin(d) * np.cos(a), -np.sin(d) * np.sin(a), np.cos(d)]), np.array([-np.sin(a), np.cos(a), 0])
    r, e = rad(ra), rad(dec)
    v = np.stack([np.cos(e) * np.cos(r), np.cos(e) * np.sin(r), np.sin(e)], -1)
    k = v @ c
    return np.stack([deg(v @ east / k), deg(v @ north / k)], -1)


def outlines(center, start, end, filters):
    from astroquery.mast import MastMissions
    t = MastMissions(mission='roman').query_criteria(exposure_start_time=f'{start}..{end}', select_cols=['fileSetName', 's_region', 'optical_element'], limit=20000)
    out = []
    for r in t:
        if not re.search(r'_wfi\d\d_', str(r['fileSetName'])) or (filters and r['optical_element'] not in filters):  # single detectors only, not the combined maps
            continue
        n = [float(x) for x in re.findall(r'-?\d+\.\d+', str(r['s_region']))]
        if len(n) == 8:
            out.append(tangent(center, np.array(n[0::2]), np.array(n[1::2])))
    print(len(out), 'detector outlines')
    return np.array(out)


def place(x, P):
    """Sky offsets to photo pixels. x: turn, pixels per degree, middle."""
    c, k = np.cos(x[0]) * x[1], np.sin(x[0]) * x[1]
    return np.stack([-(P[..., 0] * c - P[..., 1] * k) + x[2], -(P[..., 0] * k + P[..., 1] * c) + x[3]], -1)


def edges(image, Q):
    small = image.resize((image.width * 400 // image.height, 400), Image.LANCZOS)
    K = small.height / image.height
    light = gaussian_filter(np.asarray(small).max(-1).astype(float), 2.5)
    M = binary_opening(binary_closing(light > 9, iterations=3), iterations=3)

    def draw(x, shape):
        m = Image.new('1', shape[::-1]); d = ImageDraw.Draw(m)
        for q in place(x, Q):
            d.polygon([tuple(p) for p in q], fill=1)
        return np.asarray(m)

    def miss(x):
        m = draw(x, M.shape); return 1 - (m & M).sum() / max(1, (m | M).sum())
    span = np.ptp(Q.reshape(-1, 2), axis=0).max(); s = 300 / span; mid = Q.reshape(-1, 2).mean(0)
    s *= np.sqrt(M.sum() / draw([0, s, 600 + mid[0] * s, 600 + mid[1] * s], (1200, 1200)).sum())
    y, x = np.nonzero(M); tries = []
    for a in np.arange(0, 360, 5):
        at = place([rad(a), s, 0, 0], mid); tries.append([rad(a), s, x.mean() - at[0], y.mean() - at[1]])
    best = min(tries, key=miss)
    for step in (1, .3, .1):
        best = minimize(miss, best, method='Nelder-Mead', options=dict(initial_simplex=np.array([best] + [np.array(best) + d for d in np.diag([.05 * step, s * .05 * step, 12 * step, 12 * step])]), maxiter=600)).x
    print('edges overlap %.1f%%' % (100 * (1 - miss(best))))
    return np.array(best) / [1, K, K, K]


def stars(image, center, x):
    from astroquery.mast import Catalogs
    radius = np.hypot(image.width, image.height) / 2 / x[1]
    for faint in (6, 8, 9, 10, 11, 12):
        t = Catalogs.query_criteria(catalog='Tic', coordinates=f'{center[0]} {center[1]}', radius=radius, Jmag=[-5, faint])
        if len(t) > 35:
            break
    P = tangent(center, np.array(t['ra'], float), np.array(t['dec'], float))
    g = np.asarray(image).astype(float).max(-1); s = gaussian_filter(g, 1) - gaussian_filter(g, 8)
    spots = []
    for v, u in zip(*np.nonzero((s == maximum_filter(s, 9)) & (s > 25))):
        if 3 < u < image.width - 4 and 3 < v < image.height - 4:
            a = s[v - 3:v + 4, u - 3:u + 4].clip(0); Y, X = np.mgrid[v - 3:v + 4, u - 3:u + 4]; spots.append([(a * X).sum() / a.sum(), (a * Y).sum() / a.sum(), s[v, u]])
    S = np.array(spots)
    for reach in (14, 8, 5, 3, 3, 3):
        U = place(x, P); pairs = []
        for i in np.flatnonzero((U > 3).all(1) & (U < [image.width - 3, image.height - 3]).all(1)):
            d = np.hypot(*(S[:, :2] - U[i]).T); near = np.flatnonzero(d < reach)
            if len(near): pairs.append((i, near[np.argmax(S[near, 2] - 3 * d[near])]))
        I, J = np.array(pairs).T; r = np.hypot(*(U[I] - S[J, :2]).T)
        if reach < 14: keep = r <= max(1, 3 * np.median(r)); I, J = I[keep], J[keep]
        e, n, o, z = P[I, 0], P[I, 1], np.ones(len(I)), np.zeros(len(I))
        a, b, cx, cy = np.linalg.lstsq(np.r_[np.c_[-e, n, o, z], np.c_[-n, -e, z, o]], np.r_[S[J, 0], S[J, 1]], rcond=None)[0]
        x = np.array([np.arctan2(b, a), np.hypot(a, b), cx, cy])
    r = np.hypot(*(place(x, P[I]) - S[J, :2]).T)
    print(f'{len(I)} stars, middle miss {np.median(r):.2f} pixels = {np.median(r) / x[1] * 3600:.1f} arcseconds')
    assert len(I) > 9 and np.median(r) < 1.5, 'The stars do not match. Do not use this fit.'
    return x


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo'); p.add_argument('--from', dest='start', required=True); p.add_argument('--to', dest='end', required=True)
    p.add_argument('--center', nargs=2, type=float, required=True); p.add_argument('--roll', type=float, required=True); p.add_argument('--view', type=float, required=True); p.add_argument('--filters', nargs='*')
    p.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')); a = p.parse_args()
    image = Image.open(a.photo).convert('RGB'); image.thumbnail((1300, 1300), Image.LANCZOS)
    x = stars(image, a.center, edges(image, outlines(a.center, a.start, a.end, a.filters)))
    W, H = image.size; b = io.BytesIO(); image.save(b, 'WEBP', quality=80, method=6); text = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    os.makedirs(a.out, exist_ok=True); json.dump([dict(name='photo', part=i // 60000, text=text[i:i + 60000]) for i in range(0, len(text), 60000)], open(os.path.join(a.out, a.start[:10] + '.json'), 'w'))
    print(json.dumps(dict(day=a.start[:10], ratio=round(H / W, 5), wide=round(W / x[1] / a.view, 5), turn=round(float((a.roll - deg(x[0]) + 180) % 360 - 180), 2), mid=[round(float(x[2] / W), 5), round(float(x[3] / W), 5)], page='https://science.nasa.gov/asset/roman/...')))
