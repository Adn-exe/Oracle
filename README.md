# Oracle · Ascend Society

Oracle manages events from a React and TypeScript dashboard. A single Node process serves the built frontend, stores data in SQLite and runs the Discord delivery queue. Keep that process running for scheduled delivery.

## Local demo

Use Node 24.2+ with npm. Run `npm ci` and then `npm run demo`. Open http://127.0.0.1:4173. After the first build, use `npm start` to restart or `npm run build` to rebuild the frontend.

The default demo binds to loopback, signs in a sample administrator, and simulates Discord posts. Anyone with access to the local demo can edit its sample data. Never expose it through a proxy. Sample registration links are placeholders. Live mode uses a separate, initially empty database.

## Live setup

1. Create or choose the official Oracle bot in the [Discord Developer Portal](https://discord.com/developers/applications). Install it on the Ascend Society server with View Channel, Send Messages, Embed Links and Attach Files for the intended channels. The Discord account determines the visible bot name and avatar. This worker sends outbound REST messages and does not maintain gateway presence.
2. Generate an account record. In zsh, use the following commands so your password stays out of command history.

   ```sh
   read -rs 'PASSWORD?Choose an admin password of at least 12 characters: '
   PASSWORD="$PASSWORD" node account.mjs admin admin
   unset PASSWORD
   ```

   Copy the single-line JSON into ORACLE_USERS. For read-only users, use `node account.mjs username viewer` with PASSWORD set as above and merge the JSON objects under unique usernames.
3. Set the following environment variables on the host or in a private .env file. Keep credentials out of source control and frontend builds.

   ```dotenv
   ORACLE_MODE=live
   ORACLE_USERS='replace with the account JSON'
   DISCORD_BOT_TOKEN=replace_with_bot_token
   DATA_DIR=./data
   HOST=127.0.0.1
   PORT=4173
   ```

4. Run `npm ci`, `npm run build` and `npm start` on a single always-on instance with persistent writable storage at DATA_DIR. Use HTTPS behind a reverse proxy that forwards the original Host header. For local HTTP testing only, set LOCAL_HTTP=1. Use HOST=0.0.0.0 only when needed inside a protected hosting environment. Sessions expire after eight hours or a server restart. Back up the SQLite database with a consistent SQLite backup or stop the process before copying the whole directory.
5. Sign in and enter channel IDs under Discord Configuration. The picker lists only announcements, event-news, after-hours, test, weekly-challenges, event-signups, help-desk and hall-of-fame. Run `node --env-file=.env discover.mjs` to check name matches in the server containing the configured announcements ID. Add `--save` to import unique matches after reviewing them. Use a private test channel to verify permissions before announcing to members. Live publishing contacts Discord immediately when a job becomes due.

## Workflow

- Choose Create Event. Enter schedule times in the selected event zone, which defaults to Asia/Kolkata. Job logs use IST. Google Forms URLs are supplied by an administrator. Oracle validates their format only. It neither reads submissions nor enforces a response limit. Participant counts are manual.
- Select a channel in the preview for every announcement, update or results post. Automatic reminders follow the announcement unless you choose another destination. Discord channel IDs are saved with each job so later configuration changes cannot silently redirect scheduled messages.
- To reroute a pending message, select Change channel in Scheduled Notifications. To move all future reminders, edit the event, choose the Automatic reminders destination and save. For legacy jobs marked No channel selected, choose a destination before delivery. Failed deliveries require a channel selection before retry.
- Save a draft or preview the announcement and choose immediate or scheduled publication. Cancel a pending publication from Event Details. Reminders are created after the announcement succeeds. Only future triggers are queued.
- Edit a published event to announce important changes, schedule an update or save quietly. To postpone, change the dates and include a note. To cancel, set Status to Cancelled. To return to time-based status, select Automatic.
- Publish Results marks the event completed and queues the result. Review failed posts in Announcement History. Click a revision in Recent Activity to inspect stored event information.
- The preview uses the outgoing embed data. Discord controls final rendering, Markdown, timestamps and link styling.

## Reliability and verification

Run `npm test` for isolated SQLite and mocked Discord tests. Queue records, message IDs, revisions and uploaded images persist in the database. The worker respects rate limits, retries temporary failures and uses a stable Discord nonce per job. Discord only deduplicates recent nonces. If delivery is interrupted mid-request, the job is flagged for review. Check the channel before retrying an ambiguous failure. Run one worker per database.

See the [Discord message API](https://docs.discord.com/developers/resources/message) and [rate limits](https://docs.discord.com/developers/topics/rate-limits).

## Discord cards

Oracle uses the same message templates for the worker and dashboard. To refresh the Ascend Society icon after it changes, run `node --env-file=.env discover.mjs --logo`. This looks up the server for the configured announcements channel and stores its icon URL in SQLite.

Enter one HTTP or HTTPS resource URL per line. Oracle turns standalone URLs into link buttons within Discord's five-button row limit. Remaining lines appear as text. Preview a queued message with the eye button in Scheduled Notifications. Previews estimate countdowns at send time. Each Discord client controls line breaks, field wrapping, timestamps and theme.

Banner edits can be announced without a custom note. Date edits retain previous timestamps for comparison. Changes to descriptions alone still need a note to send an update. Previously delivered messages are unchanged.

## Individual and team winners

Select Individual or Team in Basic Information and choose one, two or three awarded places. The announcement shows the format and awarded places. No podium omits those details from the announcement. The results editor starts with the event's settings and can adjust them before posting.

Use Publish Results to search for members by username, server nickname, Discord user ID or a pasted mention. Choose a single person per individual place or enter a team name and select multiple teammates. Name-only entries are supported. Reducing the number of places excludes hidden ranks and their members from the saved results and notification.

Notify selected members is enabled by default. Oracle includes an explicit congratulations line above the embed for those users only. Disable it for in-card mentions without a notification. Discord permissions and user notification settings affect delivery. No member is notified by previewing.
