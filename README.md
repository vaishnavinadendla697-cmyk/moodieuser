# MoodieFoodie USER app (deploy this as its own project)

The app people use. It owns ALL the data: accounts, logins, devices, payments, Premium.
The separate **MoodieFoodie ADMIN app** (the other zip) reads and controls this data through a private API.

## Deploy (GitHub + Render + free MongoDB Atlas)
1. **MongoDB Atlas**: create a free cluster, a database user, allow access from anywhere (0.0.0.0/0), copy the connection string.
2. Make a long random secret (16+ characters). This is your `ADMIN_API_KEY`; the admin app needs the exact same value.
3. Upload this folder's contents to a PRIVATE GitHub repo (`settings.env` is ignored on purpose).
4. Render: New > Web Service > pick the repo. Build `npm install`, Start `npm start`.
5. Environment variables on Render:
   - `MONGODB_URI` (required online: the app refuses to start without it, otherwise accounts would be lost on restart)
   - `ADMIN_API_KEY` (the secret from step 2)
   - `WEBHOOK_SECRET` (only if you use a payment gateway)
6. Open your Render address (for example `https://moodiefoodie.onrender.com`): that is the app. Give this address to the admin app as `USER_API_URL`.

## Run on your own computer
Run `start.bat` (Windows) or `./start.sh`, then open http://localhost:3000. No settings are needed locally (data is kept in `data.json`).
For the admin app to connect locally, leave `ADMIN_API_KEY` empty in both apps (a built-in test key works on the same computer only).
If you have an old `data.json` from the earlier version, copy it into this folder.

## Existing users
Nobody has to register again: on their first login with this version, their old on-phone account moves to the server automatically.

## Notes
- On a free plan the service sleeps when idle; the first request after a while can take about a minute.
- Free-plan limits and Premium unlocks are checked inside the app (recipes are generated in the browser).
