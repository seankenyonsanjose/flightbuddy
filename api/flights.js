// Vercel serverless function: real flights today between two airports (Aviationstack), key stays private.
module.exports = async (req, res) => {
  const from = String(req.query.from || '').toUpperCase(), to = String(req.query.to || '').toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return res.status(400).json({ error: 'Invalid airports' });
  const key = process.env.AVIATIONSTACK_KEY;
  if (!key) return res.status(500).json({ error: 'Missing AVIATIONSTACK_KEY' });
  try {
    const r = await fetch(`http://api.aviationstack.com/v1/flights?access_key=${key}&dep_iata=${from}&arr_iata=${to}&limit=100`);
    const j = await r.json();
    if (j.error) return res.status(502).json({ error: j.error.message || 'Upstream error' });
    const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10); // Manila date
    const seen = new Set(), seenTime = new Set();
    const cargo = /dhl|fedex|ups|cargo|freight/i;
    const data = (j.data || []).filter(d => d.flight && d.flight.iata && !d.flight.codeshared && d.flight_date === today &&
      d.departure && d.departure.scheduled && d.arrival && d.arrival.scheduled && !cargo.test((d.airline && d.airline.name) || '') && !seen.has(d.flight.iata) && seen.add(d.flight.iata) &&
      !seenTime.has(((d.airline && d.airline.name) || '') + d.departure.scheduled + d.arrival.scheduled) && seenTime.add(((d.airline && d.airline.name) || '') + d.departure.scheduled + d.arrival.scheduled))
      .map(d => ({ no: d.flight.iata, airline: d.airline && d.airline.name, status: d.flight_status,
        dep: { scheduled: d.departure.scheduled, delay: d.departure.delay }, arr: { scheduled: d.arrival.scheduled },
        live: d.live ? { is_ground: d.live.is_ground } : null }));
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ data });
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach flight data service' });
  }
};
