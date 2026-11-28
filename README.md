# FlightBuddy (live data version)

Files
- index.html : the website
- api/status.js : small server function that calls Aviationstack and keeps your API key private

Deploy on Vercel (free)
1. Get a free key at aviationstack.com.
2. Put these files in a GitHub repo (index.html at the top level, status.js inside an api folder).
3. On vercel.com choose Add New > Project, import the repo, then open Settings > Environment Variables
   and add AVIATIONSTACK_KEY with your key.
4. Deploy. Open the site, go to Track a flight, and enter a real flight number for today.

Notes
- The free plan has a small monthly request quota. Results are cached for 2 minutes to save it.
- If the live lookup fails or the quota runs out, the site falls back to sample data automatically.
- Never paste the API key into index.html.
