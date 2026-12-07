/**
 * Six historical eras of motoring (1886–2026) with editorial color palettes.
 */

export const ERAS = [
  {
    id: 'brass',
    yearMin: 1886,
    yearMax: 1919,
    nameZh: '萌芽与黄铜时代',
    nameEn: 'Brass & Pioneer Era',
    palette: {
      skyTop: '#d7c49e',
      skyMid: '#ebdcb9',
      skyBot: '#f5ead0',
      horizon: '#7d6b52',
      accent: '#b6893e',
      road: '#5c5246',
      sun: '#fff2cf',
    },
    sceneType: 'cobble',
  },
  {
    id: 'prewar',
    yearMin: 1920,
    yearMax: 1949,
    nameZh: '战前装饰艺术时代',
    nameEn: 'Pre-War & Art Deco Era',
    palette: {
      skyTop: '#4c5f6b',
      skyMid: '#8b9da4',
      skyBot: '#dfd4be',
      horizon: '#3c4850',
      accent: '#c89b54',
      road: '#3d4145',
      sun: '#f4dfb6',
    },
    sceneType: 'boulevard',
  },
  {
    id: 'golden',
    yearMin: 1950,
    yearMax: 1969,
    nameZh: '镀铬黄金时代',
    nameEn: 'Chrome Golden Era',
    palette: {
      skyTop: '#3e6e8f',
      skyMid: '#8fb4c9',
      skyBot: '#f2d3a8',
      horizon: '#534742',
      accent: '#d65a3f',
      road: '#3c3c42',
      sun: '#ffe3a8',
    },
    sceneType: 'coast',
  },
  {
    id: 'turbo',
    yearMin: 1970,
    yearMax: 1989,
    nameZh: '楔形与涡轮时代',
    nameEn: 'Wedge & Turbo Era',
    palette: {
      skyTop: '#2c3556',
      skyMid: '#7d4e6d',
      skyBot: '#e38d69',
      horizon: '#272638',
      accent: '#e0583c',
      road: '#2d2d36',
      sun: '#ffba7a',
    },
    sceneType: 'highway',
  },
  {
    id: 'modern',
    yearMin: 1990,
    yearMax: 2009,
    nameZh: 'JDM与全球化时代',
    nameEn: 'Modern Classic & JDM Era',
    palette: {
      skyTop: '#1e2c3a',
      skyMid: '#43647d',
      skyBot: '#c7d3db',
      horizon: '#23313d',
      accent: '#3e80c9',
      road: '#333840',
      sun: '#eef4fa',
    },
    sceneType: 'metropolis',
  },
  {
    id: 'electric',
    yearMin: 2010,
    yearMax: 2026,
    nameZh: '智能与电气化时代',
    nameEn: 'Electrification & AI Era',
    palette: {
      skyTop: '#14202b',
      skyMid: '#26495c',
      skyBot: '#9fd0d6',
      horizon: '#172530',
      accent: '#32b8a6',
      road: '#273038',
      sun: '#dffbf7',
    },
    sceneType: 'futurist',
  },
];

export const ERA_MAP = ERAS.reduce((acc, e) => {
  acc[e.id] = e;
  return acc;
}, {});

export function getEraByYear(year) {
  for (const era of ERAS) {
    if (year >= era.yearMin && year <= era.yearMax) return era;
  }
  return year < 1886 ? ERAS[0] : ERAS[ERAS.length - 1];
}
