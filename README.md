# How does a telescope take a famous picture?

A Grafana Page that shows how NASA's Nancy Grace Roman Space Telescope makes one picture: the turns, the waiting, and hundreds of shots through colored filters. Everything it plays is Roman's real telemetry, in English and Spanish.

This is a personal outreach project by Charles. It is not a NASA product.

## What is in here

| Folder | What it does |
|---|---|
| `page/` | The Grafana Page: React and TypeScript. `page/test/sky.py` repeats the sky checks |
| `data/` | What the page reads: NASA's photos, and one file that grows every day |
| `collector/` | The daily job that adds new telemetry |
| `photos/` | A tool that lines up a new NASA photo with its shots |

## How it stays current

- **Go live** reads the newest 20 minutes of telemetry straight from the archive each time someone opens it.
- **The trip, spacecraft health and list of recent shoots** come from `data/2026-08-30.json`. GitHub Actions updates it every day at 09:17 UTC. If the archive is missing a reading, the job leaves it out and tries again for three days.
- **Photos** need a person. When NASA releases a new one, someone has to match it to its shoot. See below.

Each file in `data/` is named for a day, because a Grafana query can put a date in a web address. That lets one query fetch every file. The trip is filed under launch day, each photo under the day its shoot began, and the small photos under the day NASA released them.

## Set up your own copy

1. Fork this repository. On the Actions tab, turn workflows on.
2. In `page/pages.bindings.json`, find the `files` query and put your GitHub name in the address.
3. In Grafana Cloud, install the Infinity data source. If yours is not called `grafanacloud-infinity`, change that name in the same file.
4. Create a Page with the default React template. Copy `page/src` and `page/pages.bindings.json` into it. The template already has the packages the page needs.

Nothing needs a password or key. The archive is public.

## Add a photo

You need the photo, the start and end of its shoot, and the frame from `PICTURES` in `page/src/facts.ts`.

```
pip install numpy scipy pillow astroquery
python photos/add_photo.py orion.jpg --from 2026-10-08T07:40 --to 2026-10-08T19:05 \
  --center 83.879 -5.376 --roll 89.99 --view 2.36 --filters F062 F106 F146 F213
```

The tool first fits the photo's black edges to the detector outlines. Then it matches bright stars to a star catalog and tells you how far off it is. If the stars do not match, it stops. When it works, paste the line it prints into `PHOTOS` in `facts.ts`.

This puts a photo on a shoot the page already plays. The scripts that build a new playable shoot are not in this repository yet.

## Use it for another telescope

Three parts carry over:

- **The clock and the drawing** (`show.ts`, `Stage.tsx`, `Craft.tsx`) play any list of turns and shots. Replace the files in `page/src/data/`. The first line of each one lists its columns and units.
- **The sky card** (`where.ts`, `YourSky.tsx`) needs only a direction and a time.
- **The daily job** (`collector/update.py`) lists its telemetry channels at the top.

The spacecraft model is in `roman.ts`. You would draw your own.

## How we know it is right

| Check | Result |
|---|---|
| Photos against catalog stars, 5 photos | Middle miss of 0.8 to 6.1 arcseconds, under half a pixel on the page |
| Sky positions against astropy, 3,000 random cases | Never more than 0.01 degrees off |
| Constellations against astropy, same cases | 2,999 of 3,000 match. The other one is within 0.01 degrees of a border |
| Trip readings against the archive, 948 readings | All inside Roman's Sun limits |

Heights in the sky card leave out the bending of light by air, which matters only very near the horizon.

## Credits

Photos: NASA, STScI, Caltech/IPAC. Telemetry: MAST archive, STScI. Full credits are in [NOTICE.md](NOTICE.md). The code is under the MIT license.
