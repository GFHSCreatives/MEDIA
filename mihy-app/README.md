# May I Help You platform

Airport Passenger Facilitation Management System for phones, tablets and computers. One app, six kinds of user: passenger, employee, station supervisor, HR, management and airport client.

Plain HTML, CSS and JavaScript with a Node server. There is no build step.

## Start it

Needs Node 22.13 or newer.

    npm install
    npm run sample        # practice copy with sample people and figures
    npm start             # empty copy for real work

Then open http://localhost:3000. The first start prints the login and password once. A real copy makes one login, `admin`, which must choose a new password. Use separate `DATA_DIR` folders for the practice copy and the real one.

## The 12 modules

| Module | Where it is |
|---|---|
| 1. Attendance and roster | Time in (GPS, selfie, uniform photo), Attendance, Roster, Leave, client approval of each day |
| 2. HR, payroll, self-service | People, New joiners (ERF, PF, ESI, UAN), Salaries, My pay, My leave, My file |
| 3. Statutory papers | Statutory papers: client access is none, view only, or view and download. Every view and download is logged |
| 4. Grooming | Photo at each shift start, supervisor approval, daily report |
| 5. VIP | List upload (Excel or CSV), guest profiles, preferences, pop-up with past visits |
| 6. Feedback | Complaints and thanks from passengers and client, time limits, escalation, closure |
| 7. Incidents | Recording, investigation, corrective actions, closure, client view |
| 8. Client portal | Client login that sees only its own airport |
| 9. Dashboards | Live terminal, All airports, Insights, Compliance |
| 10. KYC | Document checks, background check tracking, history |
| 11. Reports | PDF and Excel reports, custom charts |
| 12. Growth | New airports in Setup, roles, alerts, backups, connections to other systems |

## Settings (environment variables)

| Name | Use |
|---|---|
| `PORT`, `DATA_DIR` | Port, and the folder for the database, photos, papers and backups |
| `ADMIN_PASSWORD` | Optional first password for `admin` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Use MySQL. Without these it uses SQLite in `DATA_DIR` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Sends the scheduled reports |
| `APP_URL` | The public address, for phone alerts |
| `TRUST_PROXY=1` | Only when the server sits behind the host's own proxy |

Never put passwords in this repository. Phones give GPS and camera access only over https.

## Backups

Each night after 2:00 (India time) the server copies every record, checks the copy, and keeps the last 14 in `DATA_DIR/backups`. Photos and papers are copied once. Management can also make and download a copy in Setup. Keep one copy on another machine: `GET /api/v1/backup` with a key does this.

    npm run restore                         # lists the copies
    npm run restore -- <file> --yes         # stop the server first

## Connections for other systems

Create a key in Setup, Connections. Send it as `Authorization: Bearer <key>`.

| Call | Gives or takes |
|---|---|
| `GET /api/v1/attendance?month=2026-12&airport=CJB` | Daily attendance |
| `GET /api/v1/payroll?month=2026-11` | Payslip figures |
| `GET`, `POST /api/v1/staff` | Read, add or change employees |
| `POST /api/v1/flights` | Flight times |
| `GET /api/v1/backup`, `GET /api/v1/files` | Copies for another machine |

## How it is built

- `public/core`: rules shared by the browser preview and the server. `actions.js` holds everything a user can do, `access.js` decides who sees what.
- `public/ui`: screens. Without a server they run on sample records kept in the browser.
- `server`: logins, database, files, live updates, email, backups.
- `test`: `npm test`. The MySQL test runs when `TEST_DB_HOST` and the other `TEST_DB_` values are set. It empties that database.

## Before real use

- Replace the sample airports, people, targets and minimum staff with real ones in Setup.
- Have your accountant confirm PF, ESI, professional tax and the form names. All rates can be changed in Setup.
- The selfie is proof for a supervisor to look at. It does not match faces.
- Aadhaar and PAN checks are recorded by HR. They are not checked automatically with the government. Only the last four Aadhaar digits are kept.
- View only stops downloads and adds a watermark. It cannot stop a photo of the screen.
- Have a native speaker read the Tamil and Hindi text.
- The app installs from the browser on Android and iPhone. It is not in the app stores.
- Run one copy of the server at a time.
