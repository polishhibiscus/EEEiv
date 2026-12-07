# IV trip rail updates

The website works with no credentials: the rail panel shows the trip timetable. Live status adds an observation line without overwriting planned times or moving the illustrated train. The feed is off until an authorized data provider and storage are configured. Railway Engine prohibits making its stored data public; do not connect it without explicit permission for this exact public display and refresh design. Do not paste keys in chat or commit them.

## Flow
One Cloudflare Cron worker claims each refresh slot in D1. It queries only the four allowlisted trip legs, and only from one hour before boarding through three hours after planned arrival. It keeps the newest valid observation for each run, no history. Visitors poll their own site's same-origin /api/rail-status once per visible minute during those windows. That handler reads snapshots only (Vercel CDN caches the response); visitors never trigger provider calls. Outside those windows the UI uses only the embedded trip itinerary. An observation over 10 minutes old is labelled stale, and one over 45 minutes old is not displayed. This is not an official live location display.

## Activate in a preview first
1. Obtain provider authorization for public display and temporary snapshot storage. Point RAIL_SOURCE_URL to an approved HTTPS endpoint that implements the adapter contract below; keep RAIL_SOURCE_TOKEN as a Worker secret. Do not use a user-supplied URL or key.
2. Create a D1 database and apply schema.sql. Copy wrangler.example.toml to wrangler.toml in this directory and fill in the database ID. Set the public-display flag to true only once authorized. Set RAIL_SOURCE_URL in Worker vars and add separate secrets RAIL_SOURCE_TOKEN and RAIL_READ_TOKEN. Deploy the Worker. Its authenticated read route is /snapshot.
3. In Vercel use preview-scoped environment variables RAIL_SNAPSHOT_URL (the deployed Worker /snapshot URL) and RAIL_READ_TOKEN. Default refresh is five minutes. To switch to one minute set both the Worker cron to `* * * * *` and RAIL_POLL_MINUTES to `1`. With the current non-overlapping trip windows there is at most one upstream call per scheduled minute. On 429 and 503 the worker pauses for at least five minutes and honors longer Retry-After values. A failed call keeps the previous data until it expires from display.
4. Verify the actual train run dates with the provider: boardingDate is the group's local boarding date, not necessarily the departure date at the train's origin. The provider adapter must resolve that difference and report ETA for the group's alighting station. Verify against an official source before relying on a status to board. Remove the collector after the trip if no longer needed.

## Provider adapter contract
One HTTPS GET with train and boardingDate query parameters, plus a secret Bearer header. Return an object:
```json
{
  "trainNumber": "16317",
  "boardingDate": "2027-01-22",
  "observedAt": "2027-01-22T20:03:00+05:30",
  "state": "running",
  "source": "Example-only, not a live observation",
  "currentStation": "Example station",
  "nextStation": null,
  "arrivalEta": null,
  "delayMinutes": null,
  "stale": false
}
```
Allowed state values are running, waiting, arrived, cancelled, diverted and unknown. Use null for unknown values. Return 429 with Retry-After for throttling. The example is fictional and is not deployed as live data.
