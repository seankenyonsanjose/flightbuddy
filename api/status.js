// Vercel serverless function: looks up one flight on Aviationstack and hides the API key.
// Set AVIATIONSTACK_KEY in your Vercel project settings (Environment Variables).
module.exports = async (req, res) => {
  const flight = String(req.query.flight || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{3,7}$/.test(flight)) return res.status(400).json({ error: 'Invalid flight number' });
  const key = process.env.AVIATIONSTACK_KEY;
  if (!key) return res.status(500).json({ error: 'Missing AVIATIONSTACK_KEY' });
  try {
    // The free Aviationstack plan only supports plain HTTP, which is fine from a server.
    const r = await fetch(`http://api.aviationstack.com/v1/flights?access_key=${key}&flight_iata=${flight}&limit=1`);
    const j = await r.json();
    if (j.error) return res.status(502).json({ error: (j.error.message || 'Upstream error') });
    const pick = p => p && { iata: p.iata, airport: p.airport, terminal: p.terminal, gate: p.gate, delay: p.delay, scheduled: p.scheduled, estimated: p.estimated, actual: p.actual };
    const data = (j.data || []).slice(0, 1).map(d => ({
      flight_status: d.flight_status,
      airline: { name: d.airline && d.airline.name },
      departure: pick(d.departure),
      arrival: pick(d.arrival),
      live: d.live ? { is_ground: d.live.is_ground, updated: d.live.updated } : null
    }));
    // Cache for 2 minutes so repeat lookups don't burn the free request quota.
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json({ data });
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach flight data service' });
  }
};
