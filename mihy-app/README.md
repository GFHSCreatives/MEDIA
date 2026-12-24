# May I Help You platform

Airport passenger assistance app for phones, tablets and desktops. Plain HTML, CSS and JavaScript, no build step.

    cd mihy-app && python3 -m http.server 8000     # then open http://localhost:8000

| Area | Pages |
|---|---|
| Passenger (English and Hindi) | Home, request help, track helper with PIN, rating, feedback, lost item |
| Staff | Check-in, assigned request with PIN check, start-of-shift checks, call control room, query log |
| Control room | Live terminal plan, request board with ranked helpers, roster with gap filling, team documents, feedback, lost items, contract targets |
| AAI view | Performance against targets, CSV copy, activity record |

`data.js` holds sample records and rules (helper ranking, roster filling); `app.js` holds pages and actions; `sw.js` lets a hosted copy open offline.

## Before real use

- All people, flights, figures and targets are samples.
- Records are kept in one browser. Sharing them between phones needs a server and database.
- There is no sign-in: anyone can switch between the four areas.
- The activity record is not tamper-proof until it is stored on a server.
- Flight times, staff positions and the desk code are not connected to live systems.
