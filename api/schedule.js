// Future flight schedules between two airports using AeroDataBox (RapidAPI). Key stays on the server.
// Test first with: /api/schedule?from=MNL&to=CEB&date=2026-12-02&raw=1  (shows a sample of the raw response)
module.exports = async (req, res) => {
  const from = String(req.query.from || '').toUpperCase(), to = String(req.query.to || '').toUpperCase();
  const date = String(req.query.date || '');
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Invalid request' });
  const key = process.env.AERODATABOX_KEY;
  if (!key) return res.status(500).json({ error: 'Missing AERODATABOX_KEY' });
  const get = async (a, b) => {
    const url = `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${from}/${date}T${a}/${date}T${b}` +
      '?direction=Departure&withLeg=true&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false';
    const r = await fetch(url, { headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' } });
    if (!r.ok) throw new Error('Upstream ' + r.status);
    return r.json();
  };
  const t = s => (s ? String(s).slice(0, 16).replace(' ', 'T') + ':00' : null);
  try {
    // The free plan returns at most 12 hours per call, so a day takes two calls.
    const [am, pm] = await Promise.all([get('00:00', '11:59'), get('12:00', '23:59')]);
    const all = [...(am.departures || []), ...(pm.departures || [])];
    if (req.query.raw === '1') return res.status(200).json({ count: all.length, sample: all.slice(0, 2) });
    const seen = new Set();
    const data = all.map(f => {
      const mv = f.movement || {}, dep = f.departure || {}, arr = f.arrival || {};
      const dest = (arr.airport && arr.airport.iata) || (mv.airport && mv.airport.iata);
      const depT = (dep.scheduledTime && dep.scheduledTime.local) || (mv.scheduledTime && mv.scheduledTime.local) || mv.scheduledTimeLocal;
      const arrT = arr.scheduledTime && arr.scheduledTime.local;
      return { dest, no: String(f.number || '').replace(/\s/g, ''), airline: f.airline && f.airline.name,
        status: /cancel/i.test(f.status || '') ? 'cancelled' : 'scheduled', cargo: f.isCargo,
        share: f.codeshareStatus, dep: { scheduled: t(depT) }, arr: { scheduled: t(arrT) } };
    }).filter(f => f.dest === to && f.no && f.dep.scheduled && !f.cargo && f.share !== 'IsCodeshared' && !seen.has(f.no) && seen.add(f.no))
      .map(({ dest, cargo, share, ...rest }) => rest);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');
    return res.status(200).json({ data, source: 'AeroDataBox' });
  } catch (e) {
    return res.status(502).json({ error: 'Schedule service unavailable' });
  }
};
