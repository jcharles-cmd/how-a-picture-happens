# The page's sky math against astropy, at 3000 random places, times and directions
import re,json,subprocess,numpy as np,warnings; warnings.filterwarnings('ignore')
from astropy.coordinates import SkyCoord,EarthLocation,AltAz,get_sun,get_constellation; from astropy.time import Time; import astropy.units as u
from astropy.utils import iers; iers.conf.auto_download=False
src=open('src/where.ts').read(); C=[(float(a),float(b)) for a,b in re.findall(r"', (-?[\d.]+), (-?[\d.]+), '",src)]; assert len(C)==30,len(C)
r=np.random.default_rng(3); n=3000; ra=r.uniform(0,360,n); dec=np.degrees(np.arcsin(r.uniform(-1,1,n))); t=1798500000+r.uniform(0,3e7,n); c=r.integers(0,len(C),n)
json.dump(dict(P=[[float(a),float(d),float(x)*1000,int(k)] for a,d,x,k in zip(ra,dec,t,c)]),open('/tmp/skyin.json','w'))
subprocess.run('npx esbuild test/sky.ts --bundle --platform=node --outfile=/tmp/sky.cjs --log-level=error',shell=True,check=True); O=json.loads(subprocess.run(['node','/tmp/sky.cjs'],capture_output=True,text=True).stdout)
s=SkyCoord(ra*u.deg,dec*u.deg); T=Time(t,format='unix'); L=EarthLocation(lat=[C[k][0] for k in c]*u.deg,lon=[C[k][1] for k in c]*u.deg); A=s.transform_to(AltAz(obstime=T,location=L)); S=get_sun(T).transform_to(AltAz(obstime=T,location=L))
f=lambda alt,az:SkyCoord(np.array(az)*u.deg,np.array(alt)*u.deg)
d=f([o[0] for o in O],[o[1] for o in O]).separation(f(A.alt.deg,A.az.deg)).deg; e=f([o[2] for o in O],[o[3] for o in O]).separation(f(S.alt.deg,S.az.deg)).deg
fix={'Ophiucus':'Ophiuchus','Chamaleon':'Chamaeleon','Pisces Austrinus':'Piscis Austrinus','Corona Australis':'Corona Austrina'}; k=[fix.get(str(x),str(x)) for x in get_constellation(s)]; same=np.mean([o[4].split(' (')[0]==x for o,x in zip(O,k)]); print('target worst %.4f deg, median %.4f'%(d.max(),np.median(d)),'| Sun worst %.4f'%e.max(),'| constellation matches %.2f%%'%(100*same),[(o[4],x) for o,x in zip(O,k) if o[4].split(' (')[0]!=x][:4])
