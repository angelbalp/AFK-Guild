# GuildHub

GuildHub is a Flask and SQLite web application designed to help manage AFK Journey guild events, members, objectives, and event progress.

Website: https://afk-guild-production.up.railway.app/

## Requirements

Make sure you have the following installed:

- Python 3
- pip
- Git

## How to Run the Application

1. Clone the repository:

```bash
git clone https://github.com/angelbalp/AFK-Guild
```

2. Open the project folder:

```bash
cd AFK-Guild
```

3. Go into the GuildHub 2.0 folder:

```bash
cd "GuildHub"
```

4. Install the required packages:

```bash
pip install -r requirements.txt
```

5. Run the Flask application:

```bash
python app.py
```

6. Open a web browser and go to:

```text
http://127.0.0.1:5000
```

The GuildHub website should now be running locally.

## Database

The application uses SQLite.

The database file is:

```text
guildhub.db
```

The database contains guild members, events, objectives, participation data, and game-mode-specific information for:

- Guild Duel
- Clashfronts
- Battle Drills

## Main Features

- User login and logout
- Role-based permissions
- View guild information and members
- Add, edit, and delete guild members
- Create and edit guild events
- View events through a calendar
- Select specific events for each game mode
- Create, edit, and delete objectives
- Track Clashfronts matchups
- Track Guild Duel progress
- Track Battle Drills progress

## Project Structure

```text
GuildHub /
├── app.py
├── guildhub.db
├── requirements.txt
├── schema.sql
├── static/
│   ├── Events.js
│   ├── ObjectivesEvent.js
│   ├── style.css
│   └── images/
└── templates/
    ├── Login.html
    ├── Guild.html
    ├── Events.html
    ├── Objectives.html
    ├── ObjectivesEvent.html
    └── Members.html
```

## Notes

The application uses Flask for the web server and SQLite for database storage.

SQLite foreign key support is enabled when the application connects to the database.
