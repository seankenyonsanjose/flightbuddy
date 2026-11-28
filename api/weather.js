// Airport weather: today = latest METAR (AviationWeather.gov), other dates or no METAR = Open-Meteo forecast. No API keys needed.
const AP = {
  MNL: ['RPLL', 14.5086, 121.0198], CEB: ['RPVM', 10.3075, 123.9794], DVO: ['RPMD', 7.1255, 125.6458],
  ILO: ['RPVI', 10.713, 122.5453], PPS: ['RPVP', 9.7421, 118.7585], SIN: ['WSSS', 1.3592, 103.9894],
  HKG: ['VHHH', 22.3089, 113.9146], NRT: ['RJAA', 35.7647, 140.3864], ICN: ['RKSI', 37.4691, 126.4505]
};
const wmo = c => c >= 95 ? ['Thunderstorms', 26] : [65, 67, 82].includes(c) ? ['Heavy rain', 16] :
  (c >= 51 && c <= 64) || c === 80 || c === 81 ? ['Rain', 12] : c === 45 || c === 48 ? ['Fog', 15] :
  c === 2 || c === 3 ? ['Cloudy', 3] : ['Clear', 0];

async function metar(icao) {
  const r = await fetch(`https://aviationweather.gov/api/data/metar?ids=${icao}&format=json`);
  if (!r.ok) return null;
  const j = await r.json();
  const m = Array.isArray(j) && j[0];
  if (!m) return null;
  const wx = String(m.wxString || ''), raw = String(m.rawOb || '');
  let cond = 'Clear', pts = 0;
  if (/TS/.test(wx)) { cond = 'Thunderstorms'; pts = 26; }
  else if (/FG/.test(wx)) { cond = 'Fog'; pts = 15; }
  else if (/\+(RA|SH)/.test(wx)) { cond = 'Heavy rain'; pts = 16; }
  else if (/RA|SH|DZ/.test(wx)) { cond = 'Rain'; pts = 12; }
  else if (/BKN|OVC/.test(raw)) { cond = 'Cloudy'; pts = 3; }
  if (['IFR', 'LIFR'].includes(m.fltCat)) pts = Math.max(pts, 15);
  const wind = Number(m.wspd) || 0;
  if (wind >= 25) pts += 6;
  return { src: 'live airport report', cond, points: Math.min(pts, 30),
    detail: `${cond}, wind ${wind} kt${m.visib != null ? ', visibility ' + m.visib + ' mi' : ''}` };
}

async function forecast(lat, lon, date) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=weather_code,wind_speed_10m&timezone=Asia%2FManila&start_date=${date}&end_date=${date}`);
  if (!r.ok) return null;
  const h = (await r.json()).hourly;
  if (!h || !h.weather_code) return null;
  let best = ['Clear', 0], wind = 0;
  for (let i = 6; i <= 22 && i < h.weather_code.length; i++) {
    const w = wmo(h.weather_code[i]);
    if (w[1] > best[1]) best = w;
    wind = Math.max(wind, h.wind_speed_10m[i] || 0);
  }
  const pts = Math.min(best[1] + (wind >= 46 ? 6 : 0), 30);
  return { src: 'forecast', cond: best[0], points: pts, detail: `${best[0]} expected, wind up to ${Math.round(wind)} km/h` };
}

module.exports = async (req, res) => {
  const ap = String(req.query.airport || '').toUpperCase(), date = String(req.query.date || '');
  if (!AP[ap] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Invalid request' });
  const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
  try {
    let out = null;
    if (date === today) { try { out = await metar(AP[ap][0]); } catch (e) {} }
    if (!out) out = await forecast(AP[ap][1], AP[ap][2], date);
    if (!out) return res.status(404).json({ error: 'No weather data' });
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=900');
    return res.status(200).json(out);
  } catch (e) {
    return res.status(502).json({ error: 'Weather service unavailable' });
  }
};
