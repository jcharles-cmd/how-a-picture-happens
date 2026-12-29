import { above, CITIES, constellation, sunOver, outlook } from '../src/where';
const { P } = JSON.parse(require('fs').readFileSync('/tmp/skyin.json', 'utf8'));
console.log(JSON.stringify(P.map(([ra, dec, t, c]: any) => { const city = CITIES[c], a = above(ra, dec, t, city), s = sunOver(t, city); return [a.alt, a.az, s.alt, s.az, constellation(ra, dec, 'en')]; })));
