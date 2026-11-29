# Study Focus Timer — FocusFlow

A responsive full-stack study productivity application built with HTML, CSS, JavaScript, Node.js and Express.

## Features

- Focus, short-break and long-break countdown timers
- Start, pause, resume and reset controls
- Automatic transition between focus and break sessions
- Configurable focus/break durations and long-break interval
- Study task creation, completion and deletion
- Completed focus-session history
- Daily focus time, session totals, average session length and a 7-day chart
- Browser notification sound when a timer finishes
- Persistent data stored by the Node.js backend in `data/store.json`
- Responsive dark dashboard for desktop and mobile

## Requirements

- Node.js 18 or later
- npm (included with Node.js)

## Run locally

1. Extract the ZIP file.
2. Open a terminal in the `study-focus-timer` project folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open **http://localhost:3000** in your browser.

The server creates `data/store.json` automatically the first time it saves data. Keep the server running while using the app.

## Project structure

```text
study-focus-timer/
├── data/
│   └── store.json       # Created automatically; saved tasks, sessions and settings
├── public/
│   ├── index.html       # App structure
│   ├── style.css        # Dark responsive design
│   └── app.js           # Timer and frontend interactions
├── package.json
├── server.js            # Express API and JSON persistence
└── README.md
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/data` | Read tasks, sessions and settings |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/:id` | Update task completion/title |
| DELETE | `/api/tasks/:id` | Delete a task |
| POST | `/api/sessions` | Save a completed focus session |
| PUT | `/api/settings` | Save timer settings |

## Upload to GitHub

1. Create or sign in to your GitHub account.
2. Create a new repository named `study-focus-timer`.
3. In the terminal, from this project folder, run:

   ```bash
   git init
   git add .
   git commit -m "Initial Study Focus Timer project"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/study-focus-timer.git
   git push -u origin main
   ```

4. Replace `YOUR-USERNAME` with your GitHub username.
5. Copy your repository URL and paste it into the college Excel sheet.

### Important

- Do not upload `node_modules`; it is recreated by running `npm install`.
- Do not upload passwords, API keys or other secrets.
- The GitHub repository contains the source code. To let others use the live app online, deploy the Node.js app to a hosting provider that supports persistent storage. The JSON file storage is suitable for a small student project/demo; a database is preferable for a multi-user production app.

## Timer behaviour

A focus session is recorded only when its countdown reaches zero. Pausing or resetting a timer does not create a completed session. Break sessions are not included in focus-time statistics.
