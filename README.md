# FlightBuddy

Find flights on Philippine and nearby routes, see an estimated delay risk for each one, track a flight, and keep a list of trips with lower-risk backups.

The delay-risk score is our own estimate, not a prediction by the airlines. How it is calculated is explained inside the site, under **How scores work**.

## Files

| File | What it does |
|---|---|
| `index.html` | The whole website: layout, styling and the scoring logic. No build step. |
| `api/flights.js` | Today's real flights between two airports (Aviationstack). Needs `AVIATIONSTACK_KEY`. |
| `api/status.js` | Live status of one flight (Aviationstack). Needs `AVIATIONSTACK_KEY`. |
| `api/schedule.js` | Scheduled flights for a future date (AeroDataBox through RapidAPI). Needs `AERODATABOX_KEY`. |
| `api/weather.js` | Airport weather: the latest METAR report for today (AviationWeather.gov), otherwise an Open-Meteo forecast. No key needed. |

Keep `index.html` at the top level and the four `.js` files inside a folder named `api`.

## Deploy on Vercel (free)

1. Get a free key at aviationstack.com.
2. Get a free key for AeroDataBox on RapidAPI (rapidapi.com).
3. Put the files in a GitHub repository with the layout above.
4. On vercel.com choose Add New > Project and import the repository.
5. Open Settings > Environment Variables and add:
   - `AVIATIONSTACK_KEY` with your Aviationstack key
   - `AERODATABOX_KEY` with your RapidAPI key
6. Deploy. Open the site, search a route, and check that real flights appear for today.

Never paste a key into `index.html`. The `api` functions keep them on the server.

## What each page of the site does

- **Find flights:** pick two airports and a date.
  - For **today**, the site lists real flights and shows a delay-risk score for each, sorted from lowest to highest risk.
  - For a **future date**, it lists scheduled flights and a weather outlook. There is no score, because the score depends on how flights are running today.
- **Track a flight:** enter a flight number to see its live status, progress and countdown. It refreshes every 30 seconds.
- **My trips:** saved trips are kept in the browser (`localStorage`, key `fb_trips`). A trip can suggest up to three lower-risk flights that leave later.
- **How scores work:** open it from the button in the header or from any flight's "Why risk score" dropdown.

Supported airports: MNL, CEB, DVO, ILO, PPS, SIN, HKG, NRT, ICN. Routes offered: MNL to CEB, DVO, ILO, PPS, SIN, HKG, NRT and ICN, plus CEB to DVO and CEB to SIN (either direction).

## How the delay-risk score works (short version)

```
Score = 100 × (0.87 × lateness × time-of-day multiplier + 0.13 × weather)
```

- **Lateness:** the share of the airline's departed flights on the route that left 15+ minutes late today, blended with today's route average. The route average counts 3 assumed on-time flights, and the airline's own record is blended with it as if it had 2 extra average flights.
- **Time of day:** a multiplier that rises in a straight line from ×0.5 at 06:00 to ×1.0 at 22:00. With no lateness it adds nothing.
- **Weather:** the worse of the two airports, right now, from 0 (clear) to about 0.87 (thunderstorms), and 1 with strong wind. It can add at most 11 points.
- **Labels:** Low below 33, Medium 33 to 66, High 67 or more.

Weights and assumptions are listed, with their sources, in the site's **How scores work** sheet.

## Data sources and fallbacks

- **Flights today:** Aviationstack (free plan: HTTP only, small monthly quota). Results are cached for 5 minutes, flight status for 2 minutes.
- **Future schedules:** AeroDataBox (free plan: 12 hours per call, so a day takes two calls). Cached for 1 hour. To test it, open `/api/schedule?from=MNL&to=CEB&date=2026-12-12&raw=1` to see a sample of the raw response.
- **Weather:** cached for 10 minutes. If weather cannot be loaded for an airport, that airport is left out of the score and the flight card says so. The site never makes up weather.
- **If live flight data fails or a quota runs out:** the site falls back to clearly labelled sample flights, which have no delay-risk score.
- **Time zones:** flight times are in each airport's own local time. The site keeps a UTC offset for each airport (UTC+8 for the Philippines, Singapore and Hong Kong, UTC+9 for Narita and Incheon) and uses Manila time for "today".

## Known limits

- The published figures behind the 0.87 / 0.13 split come from Europe and the US, not the Philippines, and the score hasn't been validated against Philippine delay records.
- Weather is a snapshot of right now and is applied to every flight today, even ones hours away.
- When an airline has no departures yet, its lateness comes from the route as a whole, which is a weaker signal.
- A departed flight with no reported delay is counted as on time.
- Prices are not shown. Each flight links to Google Flights for live prices.
