// Facts about each picture, the filters, the camera and the trip.
export type Lang = 'en' | 'es';
export type Text = Record<Lang, string>;
export type Vec = [number, number, number];
export type PictureFacts = { id: string; name: Text; short: Text; ra: number; dec: number; roll: number; view: number; t0: string; stars: string[]; sun: Vec[]; earth: Vec[]; moon: Vec[]; blue: string[]; green: string[]; red: string[]; detail: string[]; tricky: Text; trickyNote: Text };

// ra, dec, roll: middle of the frame. view: its width in degrees. t0: start of the first shot.
// sun, earth, moon: directions computed on board Roman, at the start and the end of the shoot.
export const PICTURES = [
  {"id": "mw", "name": {"en": "Milky Way core", "es": "Centro de la Vía Láctea"}, "short": {"en": "Milky Way", "es": "Vía Láctea"}, "ra": 266.921, "dec": -29.084, "roll": 270.66, "view": 4.63, "t0": "2026-10-07T19:33:55.707Z", "stars": ["S8DG048095", "S8DJ042168", "S8DJ027992", "S8DJ001302", "PGS0100001", "S8DR035243", "S8DP033806", "S8DP050985", "S8DO001357", "S8DO027351", "S8DH018452", "S8DH037471", "S8DH074719", "S8DZ003069", "S8DZ020138", "S8DY026754", "S8DY001085", "S8DO062434", "S8DN005564", "S8DN020106", "S8DM022419", "S8E6005432", "S8DG048490", "S8DJ044048", "S8DJ364646", "S8DJZ0WDRF", "S8DR071405", "S8DR073963", "S8DH072279", "S8DY029247", "S8DM009446", "S8E6019749", "S8DG048359", "S8DJ026721"], "sun": [[-0.97066, -0.22108, -0.09459], [-0.96937, -0.22579, -0.09665]], "earth": [[-0.96409, 0.17068, 0.20346], [-0.96484, 0.16869, 0.20156]], "moon": [[-0.96057, 0.20484, 0.18803], [-0.96514, 0.19055, 0.17944]], "blue": ["F062"], "green": [], "red": ["F184", "F213"], "detail": [], "tricky": {"en": "Still finding focus", "es": "Aún buscando el enfoque"}, "trickyNote": {"en": "The team repeated this shoot twice more in October at other focus settings.", "es": "El equipo repitió esta sesión dos veces más en octubre con otros ajustes de enfoque."}},
  {"id": "orion", "name": {"en": "Orion Nebula", "es": "Nebulosa de Orión"}, "short": {"en": "Orion Nebula", "es": "Nebulosa de Orión"}, "ra": 83.879, "dec": -5.376, "roll": 89.99, "view": 2.36, "t0": "2026-10-08T07:40:06.891Z", "stars": ["PGS0100001", "S1LG009024", "S1RK004878"], "sun": [[-0.96854, -0.22876, -0.09794], [-0.96649, -0.23598, -0.10108]], "earth": [[-0.96531, 0.16742, 0.20036], [-0.96646, 0.1643, 0.19739]], "moon": [[-0.96787, 0.18149, 0.17406], [-0.97401, 0.15927, 0.16107]], "blue": ["F062"], "green": ["F106"], "red": ["F213"], "detail": ["F146"], "tricky": {"en": "Swaying every 10 seconds", "es": "Se mecía cada 10 segundos"}, "trickyNote": {"en": "Shot before final focus, by a telescope still learning to hold still.", "es": "Se tomó antes del enfoque final, con un telescopio que aún aprendía a quedarse quieto."}},
  {"id": "carina", "name": {"en": "Carina Nebula", "es": "Nebulosa de Carina"}, "short": {"en": "Carina Nebula", "es": "Nebulosa de Carina"}, "ra": 159.532, "dec": -58.528, "roll": 49.96, "view": 1.6, "t0": "2026-10-23T06:07:41.098Z", "stars": ["S4C4176205", "PGS0100001", "S4AY080724"], "sun": [[-0.8732, -0.44739, -0.1933], [-0.86923, -0.45385, -0.19612]], "earth": [[-0.99646, 0.02752, 0.07947], [-0.99697, 0.02158, 0.07475]], "moon": [[-0.99505, -0.01252, 0.09856], [-0.99391, 0.01247, 0.10951]], "blue": ["F062", "F087"], "green": ["F106", "F129"], "red": ["F158", "F184", "F213"], "detail": [], "tricky": {"en": "Swaying every 10 seconds", "es": "Se mecía cada 10 segundos"}, "trickyNote": {"en": "The same gentle rocking seen in the Orion shoot.", "es": "El mismo vaivén suave que se vio en la sesión de Orión."}},
  {"id": "abell", "name": {"en": "Abell 3128 galaxies", "es": "Galaxias Abell 3128"}, "short": {"en": "Abell 3128", "es": "Abell 3128"}, "ra": 52.739, "dec": -52.595, "roll": 164.95, "view": 1.08, "t0": "2026-10-26T21:01:45.493Z", "stars": ["PGS0100001"], "sun": [[-0.84079, -0.49687, -0.21492], [-0.8381, -0.50068, -0.21659]], "earth": [[-0.99892, -0.02099, 0.04144], [-0.99895, -0.02501, 0.03833]], "moon": [[-0.9772, 0.1482, 0.15206], [-0.97621, 0.15447, 0.15218]], "blue": ["F062"], "green": ["F106"], "red": ["F213", "F158"], "detail": ["F146"], "tricky": {"en": "Nothing listed", "es": "Nada anotado"}, "trickyNote": {"en": "One field, stared at for almost seven hours.", "es": "Un solo campo, observado por casi siete horas."}},
  {"id": "ngc", "name": {"en": "NGC 1433 galaxy", "es": "Galaxia NGC 1433"}, "short": {"en": "NGC 1433", "es": "NGC 1433"}, "ra": 55.667, "dec": -47.332, "roll": 154.86, "view": 1.0, "t0": "2026-11-05T15:03:25.131Z", "stars": ["PGS0100001"], "sun": [[-0.73669, -0.62043, -0.26898], [-0.73554, -0.62158, -0.26949]], "earth": [[-0.98173, -0.17475, -0.07527], [-0.98133, -0.17646, -0.07655]], "moon": [[-0.98874, -0.13287, -0.06881], [-0.98777, -0.13833, -0.07199]], "blue": ["F062", "F087"], "green": ["F106", "F129"], "red": ["F158", "F184", "F213"], "detail": [], "tricky": {"en": "Focus drifting", "es": "El enfoque se movía"}, "trickyNote": {"en": "The temperature was still recovering, which shifted the focus.", "es": "La temperatura aún se estabilizaba y eso movía el enfoque."}},
  {"id": "fornax", "name": {"en": "Fornax A galaxy", "es": "Galaxia Fornax A"}, "short": {"en": "Fornax A", "es": "Fornax A"}, "ra": 50.735, "dec": -37.27, "roll": 182.99, "view": 1.08, "t0": "2026-11-10T15:35:20.062Z", "stars": ["PGS0100001"], "sun": [[-0.67414, -0.67756, -0.29401], [-0.66868, -0.68209, -0.296]], "earth": [[-0.95204, -0.2695, -0.14486], [-0.94866, -0.27796, -0.15096]], "moon": [[-0.88553, -0.408, -0.22221], [-0.87289, -0.42852, -0.2333]], "blue": ["F062"], "green": ["F158"], "red": ["F213"], "detail": ["F146"], "tricky": {"en": "Nothing listed", "es": "Nada anotado"}, "trickyNote": {"en": "One field, stared at for about ten hours.", "es": "Un solo campo, observado por unas diez horas."}}
] as unknown as PictureFacts[];

// NASA's finished photos. Each one is laid over the shots with the turn, size and place that make its stars match a star catalog.
// ratio: height over width. wide: its width as a share of the frame. turn: degrees clockwise. mid: the photo point at the middle of the frame. day: its file. page: where NASA published it.
// NGC 1433 is missing because NASA has not released a finished photo of it.
export type PhotoFacts = { day: string; ratio: number; wide: number; turn: number; mid: [number, number]; page: string };
export const PHOTOS: Record<string, PhotoFacts | undefined> = {
  mw: {"day": "2026-10-07", "ratio": 1.10504, "wide": 0.64357, "turn": 150.08, "mid": [0.4495, 0.54849], "page": "https://science.nasa.gov/asset/roman/galactic-center/"},
  orion: {"day": "2026-10-08", "ratio": 1.04503, "wide": 0.7166, "turn": 60.12, "mid": [0.49899, 0.49397], "page": "https://science.nasa.gov/asset/roman/orion-nebula/"},
  carina: {"day": "2026-10-23", "ratio": 0.62224, "wide": 0.87231, "turn": -29.79, "mid": [0.53493, 0.31315], "page": "https://science.nasa.gov/asset/roman/carina-nebula-complex/"},
  abell: {"day": "2026-10-26", "ratio": 0.67725, "wide": 0.86774, "turn": -119.5, "mid": [0.4885, 0.39525], "page": "https://science.nasa.gov/asset/roman/abell-3128/"},
  fornax: {"day": "2026-11-10", "ratio": 0.66025, "wide": 0.85713, "turn": -119.97, "mid": [0.49545, 0.38207], "page": "https://science.nasa.gov/asset/roman/fornax-a/"}
};
export const CREDIT = 'NASA, STScI, Caltech/IPAC';

export type Filter = { id: string; name: Text; color: string; note: Text };
export const FILTERS: Filter[] = [
  {"id": "F062", "name": {"en": "Blue", "es": "Azul"}, "color": "#6ea8ff", "note": {"en": "0.62 microns. Your own eyes could see this light.", "es": "0.62 micras. Tus propios ojos podrían ver esta luz."}},
  {"id": "F087", "name": {"en": "Teal", "es": "Turquesa"}, "color": "#4fd0d6", "note": {"en": "0.87 microns. Just past what your eyes can see.", "es": "0.87 micras. Apenas más allá de lo que ven tus ojos."}},
  {"id": "F106", "name": {"en": "Green", "es": "Verde"}, "color": "#62d08a", "note": {"en": "1.06 microns. Invisible infrared, shown as green.", "es": "1.06 micras. Infrarrojo invisible, mostrado en verde."}},
  {"id": "F129", "name": {"en": "Yellow", "es": "Amarillo"}, "color": "#e6d25a", "note": {"en": "1.29 microns. Invisible infrared, shown as yellow.", "es": "1.29 micras. Infrarrojo invisible, mostrado en amarillo."}},
  {"id": "F158", "name": {"en": "Orange", "es": "Naranja"}, "color": "#ff9f4a", "note": {"en": "1.58 microns. Invisible infrared, shown as orange.", "es": "1.58 micras. Infrarrojo invisible, mostrado en naranja."}},
  {"id": "F184", "name": {"en": "Red", "es": "Rojo"}, "color": "#ff6f5e", "note": {"en": "1.84 microns. Invisible infrared, shown as red.", "es": "1.84 micras. Infrarrojo invisible, mostrado en rojo."}},
  {"id": "F213", "name": {"en": "Deep red", "es": "Rojo profundo"}, "color": "#ff4f6d", "note": {"en": "2.13 microns. The longest light Roman sees.", "es": "2.13 micras. La luz más larga que ve Roman."}},
  {"id": "F146", "name": {"en": "Detail", "es": "Detalle"}, "color": "#f3ead8", "note": {"en": "A wide filter that gathers light fast.", "es": "Un filtro ancho que junta luz rápido."}}
];

// The 18 detectors: corners in degrees from the camera center, sideways and toward the panels. From one image record.
export const DETECTORS: [number, number][][] = [
  [[0.0165,-0.0209],[-0.0898,0.0404],[-0.1528,-0.0681],[-0.0462,-0.1288]],
  [[0.1417,-0.0932],[0.0376,-0.0334],[-0.0248,-0.1412],[0.0796,-0.2002]],
  [[0.2534,-0.158],[0.152,-0.0996],[0.0898,-0.2064],[0.1917,-0.2639]],
  [[-0.0736,-0.1251],[-0.1805,-0.0642],[-0.2437,-0.1719],[-0.1367,-0.2322]],
  [[0.052,-0.1978],[-0.0527,-0.1383],[-0.1159,-0.2451],[-0.011,-0.3038]],
  [[0.1635,-0.2621],[0.0611,-0.2043],[-0.0018,-0.3103],[0.101,-0.3671]],
  [[-0.1972,-0.2101],[-0.3048,-0.1493],[-0.3678,-0.2559],[-0.2603,-0.316]],
  [[-0.0711,-0.2829],[-0.1771,-0.2239],[-0.24,-0.3298],[-0.134,-0.388]],
  [[0.0395,-0.348],[-0.0645,-0.2905],[-0.1275,-0.3954],[-0.0235,-0.452]],
  [[0.0836,0.0966],[-0.0224,0.1583],[-0.0846,0.0494],[0.0218,-0.0118]],
  [[0.2084,0.0242],[0.1049,0.0848],[0.0432,-0.0234],[0.1472,-0.0833]],
  [[0.32,-0.0407],[0.2191,0.0186],[0.1579,-0.0888],[0.2594,-0.1473]],
  [[0.1271,0.2271],[0.0214,0.2896],[-0.0402,0.181],[0.066,0.1189]],
  [[0.252,0.1546],[0.1485,0.216],[0.0879,0.1077],[0.1919,0.047]],
  [[0.3633,0.0897],[0.2626,0.1502],[0.2024,0.0427],[0.3038,-0.017]],
  [[0.137,0.3761],[0.0313,0.4391],[-0.0296,0.3314],[0.0768,0.2685]],
  [[0.2629,0.3036],[0.1592,0.3659],[0.0994,0.2582],[0.2038,0.1963]],
  [[0.3737,0.2399],[0.2727,0.3017],[0.2134,0.1947],[0.3152,0.1334]]
];
// Where the camera looks, measured along the telescope's own axes
export const CAMERA: Vec = [0.9999538, 0.0082744, -0.0048982];

// Roman's path from NASA/JPL: time, place in millions of km (Earth at 0, L2 to the right), distance from Earth in km
export const PATH: [string, number, number, number][] = [
  ["2026-08-30T12:00:00Z", -0.0056, -0.0048, 7400],
  ["2026-08-31T00:00:00Z", 0.1277, -0.0509, 140500],
  ["2026-08-31T12:00:00Z", 0.2088, -0.0618, 222300],
  ["2026-09-01T00:00:00Z", 0.2743, -0.0692, 288700],
  ["2026-09-02T00:00:00Z", 0.3818, -0.0811, 398000],
  ["2026-09-03T00:00:00Z", 0.4703, -0.0921, 488500],
  ["2026-09-04T00:00:00Z", 0.5465, -0.1038, 566700],
  ["2026-09-05T00:00:00Z", 0.6135, -0.1163, 636000],
  ["2026-09-06T00:00:00Z", 0.6735, -0.13, 698400],
  ["2026-09-07T00:00:00Z", 0.7277, -0.1445, 755200],
  ["2026-09-08T12:00:00Z", 0.8003, -0.1683, 832100],
  ["2026-09-10T12:00:00Z", 0.884, -0.2027, 922200],
  ["2026-09-12T12:00:00Z", 0.9557, -0.2394, 1001300],
  ["2026-09-14T12:00:00Z", 1.0176, -0.2776, 1071300],
  ["2026-09-16T12:00:00Z", 1.0711, -0.3164, 1133600],
  ["2026-09-18T12:00:00Z", 1.1172, -0.3552, 1189000],
  ["2026-09-20T12:00:00Z", 1.1566, -0.3936, 1238300],
  ["2026-09-22T12:00:00Z", 1.1898, -0.4312, 1281700],
  ["2026-09-24T12:00:00Z", 1.2171, -0.4677, 1319500],
  ["2026-09-26T12:00:00Z", 1.2388, -0.5031, 1352100],
  ["2026-09-28T12:00:00Z", 1.2553, -0.5373, 1379900],
  ["2026-09-30T12:00:00Z", 1.2673, -0.5704, 1403400],
  ["2026-10-02T12:00:00Z", 1.2752, -0.6026, 1423200],
  ["2026-10-04T12:00:00Z", 1.2799, -0.6337, 1440100],
  ["2026-10-06T12:00:00Z", 1.2819, -0.6636, 1454500],
  ["2026-10-08T12:00:00Z", 1.2822, -0.6919, 1466900],
  ["2026-10-10T12:00:00Z", 1.281, -0.718, 1477500],
  ["2026-10-12T12:00:00Z", 1.2788, -0.7414, 1486200],
  ["2026-10-14T12:00:00Z", 1.2759, -0.7618, 1492900],
  ["2026-10-16T12:00:00Z", 1.2721, -0.7786, 1497400],
  ["2026-10-18T12:00:00Z", 1.2676, -0.7916, 1499400],
  ["2026-10-20T12:00:00Z", 1.2623, -0.8006, 1498800],
  ["2026-10-22T12:00:00Z", 1.2561, -0.8055, 1495400],
  ["2026-10-24T12:00:00Z", 1.2491, -0.8065, 1489200],
  ["2026-10-26T12:00:00Z", 1.2409, -0.8036, 1480100],
  ["2026-10-28T12:00:00Z", 1.2318, -0.7973, 1468400],
  ["2026-10-30T12:00:00Z", 1.2222, -0.788, 1454800],
  ["2026-11-01T12:00:00Z", 1.2123, -0.7757, 1439500],
  ["2026-11-03T12:00:00Z", 1.2027, -0.7609, 1423200],
  ["2026-11-05T12:00:00Z", 1.1939, -0.7432, 1406300],
  ["2026-11-07T12:00:00Z", 1.1864, -0.7226, 1389100],
  ["2026-11-09T12:00:00Z", 1.1802, -0.6986, 1371800],
  ["2026-11-11T12:00:00Z", 1.1756, -0.671, 1354200],
  ["2026-11-13T12:00:00Z", 1.1723, -0.6397, 1336600],
  ["2026-11-15T12:00:00Z", 1.1705, -0.6043, 1319100],
  ["2026-11-17T12:00:00Z", 1.1697, -0.565, 1301600],
  ["2026-11-19T12:00:00Z", 1.1696, -0.5217, 1284100],
  ["2026-11-21T12:00:00Z", 1.17, -0.4746, 1267100],
  ["2026-11-23T12:00:00Z", 1.1702, -0.4242, 1250300],
  ["2026-11-25T12:00:00Z", 1.1701, -0.3708, 1234100],
  ["2026-11-27T12:00:00Z", 1.1695, -0.3152, 1218900],
  ["2026-11-29T12:00:00Z", 1.1685, -0.2582, 1205500],
  ["2026-12-01T12:00:00Z", 1.1674, -0.2004, 1194200],
  ["2026-12-03T12:00:00Z", 1.1667, -0.1422, 1185800],
  ["2026-12-05T12:00:00Z", 1.1664, -0.0837, 1180500],
  ["2026-12-07T12:00:00Z", 1.1667, -0.0252, 1178600],
  ["2026-12-09T12:00:00Z", 1.1678, 0.033, 1180100],
  ["2026-12-11T12:00:00Z", 1.1697, 0.0911, 1185100],
  ["2026-12-13T12:00:00Z", 1.1725, 0.1487, 1193500],
  ["2026-12-15T12:00:00Z", 1.176, 0.2056, 1204900],
  ["2026-12-17T12:00:00Z", 1.1801, 0.2617, 1219300],
  ["2026-12-19T12:00:00Z", 1.1847, 0.3167, 1236000],
  ["2026-12-21T12:00:00Z", 1.1895, 0.3702, 1254600],
  ["2026-12-23T12:00:00Z", 1.1944, 0.4218, 1274500],
  ["2026-12-25T12:00:00Z", 1.1991, 0.4706, 1294900],
  ["2026-12-27T12:00:00Z", 1.2039, 0.5161, 1315600]
];
export const LIFTOFF = '2026-08-30T11:26:00Z';

export const EVENTS: { time: string; note: Text }[] = [
  {"time": "2026-08-30T12:00:00Z", "note": {"en": "Roman has lifted off and is on its way.", "es": "Roman ya despegó y va en camino."}},
  {"time": "2026-08-31T18:03:00Z", "note": {"en": "The big antenna swings out. Roman can now send home lots of data.", "es": "Se abre la antena grande. Roman ya puede enviar muchos datos a casa."}},
  {"time": "2026-09-01T10:05:00Z", "note": {"en": "The cover over the telescope springs open like a visor.", "es": "La tapa del telescopio se abre como una visera."}},
  {"time": "2026-09-03T12:00:00Z", "note": {"en": "Coasting. Roman is past the Moon's distance and slowing as it climbs.", "es": "Avanza sin motor. Ya pasó la distancia de la Luna y va frenando al subir."}},
  {"time": "2026-09-09T18:00:00Z", "note": {"en": "The shell around the telescope goes from 47 °F to about −40 °F in half a day.", "es": "La cubierta del telescopio pasa de 8 °C a cerca de −40 °C en medio día."}},
  {"time": "2026-09-15T00:00:00Z", "note": {"en": "The camera is recording science files.", "es": "La cámara ya graba archivos científicos."}},
  {"time": "2026-09-22T15:01:15Z", "note": {"en": "For the first time, Roman holds its picture mode for more than 8 hours.", "es": "Por primera vez, Roman mantiene su modo de fotos por más de 8 horas."}},
  {"time": "2026-12-07T15:00:00Z", "note": {"en": "The world sees the first pictures.", "es": "El mundo ve las primeras fotos."}},
  {"time": "2026-12-08T14:00:00Z", "note": {"en": "A final six-second burn puts Roman in its orbit around L2.", "es": "Un último encendido de seis segundos pone a Roman en órbita alrededor de L2."}},
  {"time": "2026-12-12T12:00:00Z", "note": {"en": "Circling L2 and getting ready for science.", "es": "Da vueltas alrededor de L2 y se prepara para hacer ciencia."}}
];
