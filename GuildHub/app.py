import os
import shutil
import sqlite3
import uuid
import json

from functools import wraps
from flask import Flask, render_template, jsonify, request, session, redirect, url_for
from werkzeug.security import check_password_hash
from werkzeug.utils import secure_filename

app = Flask(__name__)

app.secret_key = os.environ.get(
    "SECRET_KEY",
    "guildhub-development-secret"
)

ALLOWED_IMAGE_TYPES = {
    "png",
    "jpg",
    "jpeg",
    "webp"
}

GUILD_IMAGE_FOLDER = os.path.join(
    app.static_folder,
    "uploads",
    "guild"
)

MEMBER_IMAGE_FOLDER = os.path.join(
    app.static_folder,
    "uploads",
    "members"
)

os.makedirs(GUILD_IMAGE_FOLDER, exist_ok=True)
os.makedirs(MEMBER_IMAGE_FOLDER, exist_ok=True)

def save_guild_image(image_file):
    if not image_file or not image_file.filename:
        return None

    extension = image_file.filename.rsplit(".", 1)[-1].lower()

    if extension not in ALLOWED_IMAGE_TYPES:
        raise ValueError("Invalid image type")

    filename = secure_filename(
        f"{uuid.uuid4().hex}.{extension}"
    )

    file_path = os.path.join(
        GUILD_IMAGE_FOLDER,
        filename
    )

    image_file.save(file_path)

    return f"/static/uploads/guild/{filename}"


def save_member_image(image_file):
    if not image_file or not image_file.filename:
        return None

    extension = image_file.filename.rsplit(".", 1)[-1].lower()

    if extension not in ALLOWED_IMAGE_TYPES:
        raise ValueError("Invalid image type")

    filename = secure_filename(
        f"{uuid.uuid4().hex}.{extension}"
    )

    file_path = os.path.join(
        MEMBER_IMAGE_FOLDER,
        filename
    )

    image_file.save(file_path)

    return f"/static/uploads/members/{filename}"

@app.route("/api/guild/image", methods=["PUT"])
def update_guild_image():
    image_file = request.files.get("image")

    if not image_file or not image_file.filename:
        return jsonify({
            "error": "Please select an image."
        }), 400

    try:
        image_path = save_guild_image(image_file)
    except ValueError as error:
        return jsonify({
            "error": str(error)
        }), 400

    connection = get_db()

    connection.execute("""
        UPDATE Guilds
        SET image_path = ?
        WHERE guild_id = 1
    """, (image_path,))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Guild image updated",
        "image": image_path
    })

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LOCAL_DATABASE = os.path.join(BASE_DIR, "guildhub.db")

VOLUME_PATH = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH")

if VOLUME_PATH:
    DATABASE_PATH = os.path.join(VOLUME_PATH, "guildhub.db")

    if not os.path.exists(DATABASE_PATH):
        shutil.copy2(LOCAL_DATABASE, DATABASE_PATH)
else:
    DATABASE_PATH = LOCAL_DATABASE

def ensure_image_columns():
    connection = get_db()

    user_columns = {
        row["name"]
        for row in connection.execute("PRAGMA table_info(Users)")
    }

    guild_columns = {
        row["name"]
        for row in connection.execute("PRAGMA table_info(Guilds)")
    }

    if "image_path" not in user_columns:
        connection.execute(
            "ALTER TABLE Users ADD COLUMN image_path TEXT"
        )

    if "image_path" not in guild_columns:
        connection.execute(
            "ALTER TABLE Guilds ADD COLUMN image_path TEXT"
        )

    connection.commit()
    connection.close()

def get_db():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection

def login_required(route_function):
    @wraps(route_function)
    def wrapped_route(*args, **kwargs):
        if "user_id" not in session:
            if request.path.startswith("/api/"):
                return jsonify({
                    "error": "Authentication required"
                }), 401

            return redirect(url_for("login"))

        return route_function(*args, **kwargs)

    return wrapped_route

def edit_required(route_function):
    @wraps(route_function)
    def wrapped_route(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({
                "error": "Authentication required"
            }), 401

        if session.get("role") not in ["leader", "officer"]:
            return jsonify({
                "error": "You do not have permission to make changes."
            }), 403

        return route_function(*args, **kwargs)

    return wrapped_route

@app.route("/login", methods=["GET", "POST"])
def login():
    error = None

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")

        connection = get_db()

        user = connection.execute("""
            SELECT
                Users.user_id,
                Users.username,
                Users.display_name,
                Users.password_hash,
                GuildRoles.role_name,
                GuildMembers.membership_status
            FROM Users
            JOIN GuildMembers
                ON Users.user_id = GuildMembers.user_id
            JOIN GuildRoles
                ON GuildMembers.role_id = GuildRoles.role_id
            WHERE Users.username = ?
              AND GuildMembers.guild_id = 1
        """, (username,)).fetchone()

        connection.close()

        if user and user["password_hash"]:
            if check_password_hash(
                user["password_hash"],
                password
            ):
                session["user_id"] = user["user_id"]
                session["username"] = user["username"]
                session["role"] = user["role_name"]

                return redirect(url_for("home"))

        error = "Invalid username or password."

    return render_template(
        "Login.html",
        error=error
    )

@app.before_request
def require_login():
    allowed_endpoints = {
        "login",
        "static"
    }

    if request.endpoint in allowed_endpoints:
        return

    if "user_id" not in session:
        if request.path.startswith("/api/"):
            return jsonify({
                "error": "Authentication required"
            }), 401

        return redirect(url_for("login"))



@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


@app.route("/")
def home():
    return render_template("Guild.html")

@app.route("/events")
def events_page():
    return render_template("Events.html")

@app.route("/api/events")
def get_events():
    connection = get_db()

    rows = connection.execute("""
        SELECT
            GuildEvents.event_id,
            GuildEvents.event_name,
            GuildEvents.description,
            GuildEvents.start_date,
            GuildEvents.end_date,
            GuildEvents.status,
            EventModes.mode_name,
            COUNT(
                CASE
                    WHEN EventParticipation.participation_status IN ('joined', 'completed')
                    THEN 1
                END
            ) AS joined_members,
            COUNT(EventParticipation.participation_id) AS total_members
        FROM GuildEvents

        JOIN EventModes
            ON GuildEvents.mode_id = EventModes.mode_id

        LEFT JOIN EventParticipation
            ON GuildEvents.event_id = EventParticipation.event_id

        GROUP BY
            GuildEvents.event_id,
            GuildEvents.event_name,
            GuildEvents.description,
            GuildEvents.start_date,
            GuildEvents.end_date,
            GuildEvents.status,
            EventModes.mode_name

        ORDER BY GuildEvents.start_date
    """).fetchall()

    events = []

    for row in rows:
        events.append({
            "id": row["event_id"],
            "name": row["event_name"],
            "type": row["mode_name"],
            "status": row["status"],
            "start": row["start_date"],
            "end": row["end_date"] or row["start_date"],

            "icon": "⚔" if row["mode_name"] == "Guild Duel"
                else "♜" if row["mode_name"] == "Battle Drills"
                else "✦",
            "phase": "Not Set",
            "location": "Not Set",
            "members": f"{row['joined_members']}/{row['total_members']}",
            "description": row["description"],
            "objectives": [],
            "rewards": [],
            "rules": [],
            "leadership": []
        })
    return jsonify(events)

@app.route("/api/events", methods=["POST"])
@edit_required
def create_event():
    data = request.get_json()

    connection = get_db()

    mode = connection.execute("""
        SELECT mode_id
        FROM EventModes
        WHERE mode_name = ?
    """, (data["type"],)).fetchone()

    if mode is None:
        connection.close()
        return jsonify({"error": "Invalid event mode"}), 400

    cursor = connection.execute("""
        INSERT INTO GuildEvents (
            guild_id,
            mode_id,
            event_name,
            description,
            start_date,
            end_date,
            status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (
        1,
        mode["mode_id"],
        data["name"],
        data.get("description"),
        data["start"],
        data["end"],
        data["status"]
    ))

    connection.commit()

    new_event_id = cursor.lastrowid

    connection.close()

    return jsonify({
        "message": "Event created successfully",
        "event_id": new_event_id
    }), 201

@app.route("/api/objectives/<int:objective_id>/progress")
def get_objective_progress(objective_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            ObjectiveProgress.progress_id,
            ObjectiveProgress.current_value,
            ObjectiveProgress.progress_status,
            ObjectiveProgress.updated_at,
            Users.display_name,
            GuildRoles.role_name
        FROM ObjectiveProgress
        JOIN GuildMembers
            ON ObjectiveProgress.guild_member_id = GuildMembers.guild_member_id
        JOIN Users
            ON GuildMembers.user_id = Users.user_id
        JOIN GuildRoles
            ON GuildMembers.role_id = GuildRoles.role_id
        WHERE ObjectiveProgress.objective_id = ?
        ORDER BY Users.display_name
    """, (objective_id,)).fetchall()

    connection.close()
    progress = []
    for row in rows:
        progress.append({
            "id": row["progress_id"],
            "member:": row["display_name"],
            "role": row["role_name"],
            "current:": row["current_value"],
            "status:": row["progress_status"],
            "updatedAt:": row["updated_at"]
        })
    return jsonify(progress)

@app.route("/api/rewards")
def get_rewards():
    connection = get_db()

    rows = connection.execute("""
        SELECT
            EventRewards.reward_id,
            EventRewards.event_id,
            EventRewards.reward_name,
            EventRewards.description,
            EventRewards.reward_value,
            EventRewards.reward_status,
            GuildEvents.event_name,
            EventModes.mode_name
        FROM EventRewards
        JOIN GuildEvents
            ON EventRewards.event_id = GuildEvents.event_id
        JOIN EventModes
            ON GuildEvents.mode_id = EventModes.mode_id
        ORDER BY EventRewards.reward_id
    """).fetchall()
    connection.close()
    rewards = []

    for row in rows:
        rewards.append({
            "id": row["reward_id"],
            "eventId": row["event_id"],
            "eventName": row["event_name"],
            "eventType": row["mode_name"],
            "name": row["reward_name"],
            "description": row["description"],
            "value": int(row["reward_value"]) if row["reward_value"] is not None else None,
            "status": row["reward_status"]
        })
    return jsonify(rewards)


@app.route("/api/events/<int:event_id>/phases")
def get_event_phases(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            phase_id,
            phase_name,
            start_date,
            end_date,
            phase_status
        FROM EventPhases
        WHERE event_id = ?
        ORDER BY start_date
    """, (event_id,)).fetchall()

    connection.close()

    phases = []

    for row in rows:
        phases.append({
            "id": row["phase_id"],
            "name": row["phase_name"],
            "start": row["start_date"],
            "end": row["end_date"],
            "status": row["phase_status"]
        })

    return jsonify(phases)


@app.route("/api/events/<int:event_id>/crests")
def get_event_crests(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            GuildMembers.guild_member_id,
            Users.display_name,
            GuildRoles.role_name,
            SUM(
                CASE
                    WHEN DuelCrestLedger.transaction_type = 'earned'
                        THEN DuelCrestLedger.crest_amount
                    WHEN DuelCrestLedger.transaction_type = 'spent'
                        THEN -DuelCrestLedger.crest_amount
                    ELSE DuelCrestLedger.crest_amount
                END
            ) AS crest_balance
        FROM DuelCrestLedger
        JOIN GuildMembers
            ON DuelCrestLedger.guild_member_id = GuildMembers.guild_member_id
        JOIN Users
            ON GuildMembers.user_id = Users.user_id
        JOIN GuildRoles
            ON GuildMembers.role_id = GuildRoles.role_id
        WHERE DuelCrestLedger.event_id = ?
        GROUP BY
            GuildMembers.guild_member_id,
            Users.display_name,
            GuildRoles.role_name
        ORDER BY crest_balance DESC
    """, (event_id,)).fetchall()

    connection.close()

    crests = []

    for row in rows:
        crests.append({
            "memberId": row["guild_member_id"],
            "member": row["display_name"],
            "role": row["role_name"],
            "balance": row["crest_balance"]
        })

    return jsonify(crests)

@app.route("/api/events/<int:event_id>/teams")
def get_event_teams(event_id):
    connection = get_db()

    team_rows = connection.execute("""
        SELECT
            team_id,
            team_name,
            team_status,
            notes
        FROM EventTeams
        WHERE event_id = ?
        ORDER BY team_id
    """, (event_id,)).fetchall()

    teams = []

    for team in team_rows:
        hero_rows = connection.execute("""
            SELECT
                event_team_hero_id,
                hero_name,
                position_number,
                notes
            FROM EventTeamHeroes
            WHERE team_id = ?
            ORDER BY position_number
        """, (team["team_id"],)).fetchall()

        heroes = []

        for hero in hero_rows:
            heroes.append({
                "id": hero["event_team_hero_id"],
                "name": hero["hero_name"],
                "position": hero["position_number"],
                "notes": hero["notes"]
            })

        teams.append({
            "id": team["team_id"],
            "name": team["team_name"],
            "status": team["team_status"],
            "notes": team["notes"],
            "heroes": heroes
        })

    connection.close()

    return jsonify(teams)

@app.route("/api/events/<int:event_id>/targets")
def get_event_targets(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            target_id,
            target_name,
            target_type,
            target_status,
            target_value,
            notes
        FROM EventTargets
        WHERE event_id = ?
        ORDER BY target_id
    """, (event_id,)).fetchall()

    connection.close()

    targets = []

    for row in rows:
        targets.append({
            "id": row["target_id"],
            "name": row["target_name"],
            "type": row["target_type"],
            "status": row["target_status"],
            "value": row["target_value"],
            "notes": row["notes"]
        })

    return jsonify(targets)

@app.route("/api/events/<int:event_id>/results")
def get_event_results(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            EventResults.result_id,
            EventAttempts.attempt_id,
            EventAttempts.attempt_number,
            EventAttempts.attempt_date,
            EventAttempts.attempt_status,
            Users.display_name,
            EventTeams.team_name,
            EventTargets.target_name,
            EventResults.damage,
            EventResults.score,
            EventResults.result_status,
            EventResults.submitted_at,
            EventResults.notes
        FROM EventResults
        JOIN EventAttempts
            ON EventResults.attempt_id = EventAttempts.attempt_id
        JOIN GuildMembers
            ON EventAttempts.guild_member_id = GuildMembers.guild_member_id
        JOIN Users
            ON GuildMembers.user_id = Users.user_id
        LEFT JOIN EventTeams
            ON EventAttempts.team_id = EventTeams.team_id
        LEFT JOIN EventTargets
            ON EventAttempts.target_id = EventTargets.target_id
        WHERE EventAttempts.event_id = ?
        ORDER BY EventResults.result_id
    """, (event_id,)).fetchall()

    connection.close()

    results = []

    for row in rows:
        results.append({
            "resultId": row["result_id"],
            "attemptId": row["attempt_id"],
            "attemptNumber": row["attempt_number"],
            "attemptDate": row["attempt_date"],
            "attemptStatus": row["attempt_status"],
            "member": row["display_name"],
            "team": row["team_name"],
            "target": row["target_name"],
            "damage": row["damage"],
            "score": row["score"],
            "resultStatus": row["result_status"],
            "submittedAt": row["submitted_at"],
            "notes": row["notes"]
        })

    return jsonify(results)



# GUILDHUB 2.0

@app.route("/api/guild")
def get_guild():
    connection = get_db()

    row = connection.execute("""
        SELECT
            guild_id,
            guild_name,
            description,
            server_name,
            status,
            image_path
        FROM Guilds
        WHERE guild_id = 1
    """).fetchone()

    connection.close()

    if row is None:
        return jsonify({"error": "Guild not found"}), 404

    return jsonify({
        "id": row["guild_id"],
        "name": row["guild_name"],
        "description": row["description"],
        "server": row["server_name"],
        "status": row["status"],
        "image": row["image_path"] or "/static/images/guild-placeholder.png"
    })

@app.route("/api/members")
def get_members():
    connection = get_db()

    rows = connection.execute("""
        SELECT
            GuildMembers.guild_member_id,
            Users.display_name,
            Users.username,
            Users.server_name,
            Users.image_path,
            Users.active_points,
            Users.clashfront_points,
            Users.guild_duel_points,
            Users.battle_drills_points,
            GuildRoles.role_name,
            GuildMembers.membership_status,
            GuildMembers.joined_date
        FROM GuildMembers
        JOIN Users
            ON GuildMembers.user_id = Users.user_id
        JOIN GuildRoles
            ON GuildMembers.role_id = GuildRoles.role_id
        WHERE GuildMembers.guild_id = 1
        ORDER BY 
            CASE GuildRoles.role_name
                WHEN 'leader' THEN 1
                WHEN 'officer' THEN 2
                WHEN 'member' THEN 3
                ELSE 4
            END,
            Users.display_name
    """).fetchall()

    connection.close()

    return jsonify([
        {
            "id": row["guild_member_id"],
            "name": row["display_name"],
            "username": row["username"],
            "server": row["server_name"],
            "image": row["image_path"]
                or "/static/images/player-placeholder.png",
            "role": row["role_name"],
            "status": row["membership_status"],
            "joinedDate": row["joined_date"],
            "activePoints": json.loads(row["active_points"] or "[0,0,0,0,0,0]"),
            "clashfrontContributionPoints": json.loads(row["clashfront_points"] or "[0,0,0,0,0,0]"),
            "guildDuelContributionPoints": json.loads(row["guild_duel_points"] or "[0,0,0,0,0,0]"),
            "battleDrillsContributionPoints": json.loads(row["battle_drills_points"] or "[0,0,0,0,0,0]")
        }
        for row in rows
    ])

@app.route("/api/members", methods=["POST"])
@edit_required
def create_member():
    data = request.form

    username = data.get("username", "").strip()
    name = data.get("name", "").strip()
    server = data.get("server", "").strip()
    role = data.get("role", "member")
    status = data.get("status", "active")
    image_file = request.files.get("image")

    if not username or not name:
        return jsonify({
            "error": "Username and name are required."
        }), 400

    connection = get_db()

    try:
        role_row = connection.execute("""
            SELECT role_id
            FROM GuildRoles
            WHERE role_name = ?
        """, (role,)).fetchone()

        if not role_row:
            return jsonify({
                "error": "Invalid role."
            }), 400

        image_path = None

        if image_file and image_file.filename:
            image_path = save_member_image(image_file)

        cursor = connection.execute("""
            INSERT INTO Users (
                username,
                display_name,
                server_name,
                image_path
            )
            VALUES (?, ?, ?, ?)
        """, (
            username,
            name,
            server,
            image_path
        ))

        user_id = cursor.lastrowid

        cursor = connection.execute("""
            INSERT INTO GuildMembers (
                guild_id,
                user_id,
                role_id,
                membership_status
            )
            VALUES (?, ?, ?, ?)
        """, (
            1,
            user_id,
            role_row["role_id"],
            status
        ))

        member_id = cursor.lastrowid

        connection.commit()

        return jsonify({
            "message": "Member created successfully.",
            "member_id": member_id
        }), 201

    except sqlite3.IntegrityError:
        connection.rollback()

        return jsonify({
            "error": "Username already exists or member could not be created."
        }), 409

    finally:
        connection.close()

@app.route("/api/members/<int:member_id>", methods=["PUT"])
@edit_required
def update_member(member_id):
    data = request.form

    username = data.get("username", "").strip()
    name = data.get("name", "").strip()
    server = data.get("server", "").strip()
    role = data.get("role", "member")
    status = data.get("status", "active")
    image_file = request.files.get("image")

    if not username or not name:
        return jsonify({
            "error": "Username and name are required."
        }), 400

    connection = get_db()

    try:
        member = connection.execute("""
            SELECT user_id
            FROM GuildMembers
            WHERE guild_member_id = ?
        """, (member_id,)).fetchone()

        if not member:
            return jsonify({
                "error": "Member not found."
            }), 404

        role_row = connection.execute("""
            SELECT role_id
            FROM GuildRoles
            WHERE role_name = ?
        """, (role,)).fetchone()

        if not role_row:
            return jsonify({
                "error": "Invalid role."
            }), 400

        if image_file and image_file.filename:
            image_path = save_member_image(image_file)

            connection.execute("""
                UPDATE Users
                SET username = ?,
                    display_name = ?,
                    server_name = ?,
                    image_path = ?
                WHERE user_id = ?
            """, (
                username,
                name,
                server,
                image_path,
                member["user_id"]
            ))
        else:
            connection.execute("""
                UPDATE Users
                SET username = ?,
                    display_name = ?,
                    server_name = ?
                WHERE user_id = ?
            """, (
                username,
                name,
                server,
                member["user_id"]
            ))

        connection.execute("""
            UPDATE GuildMembers
            SET role_id = ?,
                membership_status = ?
            WHERE guild_member_id = ?
        """, (
            role_row["role_id"],
            status,
            member_id
        ))

        connection.commit()

        return jsonify({
            "message": "Member updated successfully."
        }), 200

    except sqlite3.IntegrityError:
        connection.rollback()

        return jsonify({
            "error": "Username already exists."
        }), 409

    finally:
        connection.close()

@app.route("/api/members/<int:member_id>", methods=["DELETE"])
@edit_required
def delete_member(member_id):
    connection = get_db()

    try:
        member = connection.execute(
            """
            SELECT user_id
            FROM GuildMembers
            WHERE guild_member_id = ?
            """,
            (member_id,)
        ).fetchone()

        if not member:
            return jsonify({"error": "Member not found"}), 404

        connection.execute(
            """
            DELETE FROM GuildMembers
            WHERE guild_member_id = ?
            """,
            (member_id,)
        )

        connection.execute(
            """
            DELETE FROM Users
            WHERE user_id = ?
            """,
            (member["user_id"],)
        )

        connection.commit()

        return jsonify({
            "message": "Member deleted"
        })

    except sqlite3.IntegrityError:
        connection.rollback()

        return jsonify({
            "error":
            "Cannot delete this member because event records depend on them."
        }), 409

    finally:
        connection.close()


@app.route("/api/members/<int:member_id>/points", methods=["PUT"])
@login_required
def update_member_points(member_id):
    data = request.get_json() or {}

    point_sets = {
        "active_points": data.get("activePoints"),
        "clashfront_points": data.get("clashfrontPoints"),
        "guild_duel_points": data.get("guildDuelPoints"),
        "battle_drills_points": data.get("battleDrillsPoints")
    }

    for column, points in point_sets.items():
        if (
            not isinstance(points, list)
            or len(points) != 6
            or not all(isinstance(point, int) for point in points)
        ):
            return jsonify({
                "error": f"{column} must contain six integers."
            }), 400

    connection = get_db()

    try:
        member = connection.execute("""
            SELECT user_id
            FROM GuildMembers
            WHERE guild_member_id = ?
        """, (member_id,)).fetchone()

        if not member:
            return jsonify({
                "error": "Member not found."
            }), 404

        connection.execute("""
            UPDATE Users
            SET active_points = ?,
                clashfront_points = ?,
                guild_duel_points = ?,
                battle_drills_points = ?
            WHERE user_id = ?
        """, (
            json.dumps(point_sets["active_points"]),
            json.dumps(point_sets["clashfront_points"]),
            json.dumps(point_sets["guild_duel_points"]),
            json.dumps(point_sets["battle_drills_points"]),
            member["user_id"]
        ))

        connection.commit()

        return jsonify({
            "message": "Points updated successfully."
        })

    finally:
        connection.close()


@app.route("/api/objectives")
def get_objectives():
    connection = get_db()

    rows = connection.execute("""
        SELECT
            EventObjectives.objective_id,
            EventObjectives.event_id,
            EventObjectives.objective_name,
            EventObjectives.description,
            EventObjectives.target_value,
            EventObjectives.current_value,
            EventObjectives.objective_status,
            GuildEvents.event_name,
            EventModes.mode_name
        FROM EventObjectives
        JOIN GuildEvents
            ON EventObjectives.event_id = GuildEvents.event_id
        JOIN EventModes
            ON GuildEvents.mode_id = EventModes.mode_id
        ORDER BY EventObjectives.objective_id
    """).fetchall()

    connection.close()

    objectives = []

    for row in rows:
        target = row["target_value"] or 0
        current = row["current_value"] or 0

        progress = 0

        if target > 0:
            progress = round((current / target) * 100)

        objectives.append({
            "id": row["objective_id"],
            "eventId": row["event_id"],
            "eventName": row["event_name"],
            "eventType": row["mode_name"],
            "title": row["objective_name"],
            "description": row["description"],
            "current": current,
            "target": target,
            "progress": progress,
            "status": row["objective_status"]
        })

    return jsonify(objectives)

@app.route("/objectives")
def objectives_page():
    return render_template("Objectives.html")

@app.route("/api/event-modes")
def get_event_modes():
    connection = get_db()

    rows = connection.execute("""
        SELECT
            mode_id,
            mode_name
        FROM EventModes
        ORDER BY mode_id
    """).fetchall()

    connection.close()

    modes = []

    for row in rows:
        modes.append({
            "id": row["mode_id"],
            "name": row["mode_name"]
        })

    return jsonify(modes)

@app.route("/objectives/event")
def objectives_event_page():
    return render_template("ObjectivesEvent.html")


@app.route("/api/events/<int:event_id>/clashfront-matchups")
def get_clashfront_matchups(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            matchup_id,
            opponent_name,
            opponent_score,
            guild_score,
            matchup_status
        FROM ClashfrontMatchups
        WHERE event_id = ?
        ORDER BY matchup_id
    """, (event_id,)).fetchall()

    connection.close()

    matchups = []

    for row in rows:
        matchups.append({
            "id": row["matchup_id"],
            "opponent": row["opponent_name"],
            "opponentScore": row["opponent_score"],
            "guildScore": row["guild_score"],
            "status": row["matchup_status"]
        })

    return jsonify(matchups)

@app.route("/api/events/<int:event_id>/participation")
def get_event_participation(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            Users.display_name,
            GuildRoles.role_name,
            EventParticipation.contribution_value,
            EventParticipation.participation_status
        FROM EventParticipation
        JOIN GuildMembers
            ON EventParticipation.guild_member_id = GuildMembers.guild_member_id
        JOIN Users
            ON GuildMembers.user_id = Users.user_id
        JOIN GuildRoles
            ON GuildMembers.role_id = GuildRoles.role_id
        WHERE EventParticipation.event_id = ?
        ORDER BY EventParticipation.contribution_value DESC
    """, (event_id,)).fetchall()

    connection.close()

    participation = []

    for row in rows:
        participation.append({
            "member": row["display_name"],
            "role": row["role_name"],
            "contribution": row["contribution_value"],
            "status": row["participation_status"]
        })

    return jsonify(participation)

@app.route("/api/events/<int:event_id>/battle-drills")
def get_battle_drills(event_id):
    connection = get_db()

    rows = connection.execute("""
        SELECT
            drill_id,
            drill_name,
            current_value,
            target_value,
            drill_status
        FROM BattleDrills
        WHERE event_id = ?
        ORDER BY drill_id
    """, (event_id,)).fetchall()

    connection.close()

    drills = []

    for row in rows:
        drills.append({
            "id": row["drill_id"],
            "name": row["drill_name"],
            "current": row["current_value"],
            "target": row["target_value"],
            "status": row["drill_status"]
        })

    return jsonify(drills)

@app.route("/api/events/<int:event_id>/battle-drills", methods=["POST"])
@edit_required
def create_battle_drill(event_id):
    data = request.get_json()

    name = data.get("name")
    current = data.get("current", 0)
    target = data.get("target")
    status = data.get("status", "active")

    if not name or target is None:
        return jsonify({
            "error": "Boss name and target health are required."
        }), 400

    connection = get_db()

    cursor = connection.execute(
        """
        INSERT INTO BattleDrills (
            event_id,
            drill_name,
            current_value,
            target_value,
            drill_status
        )
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            event_id,
            name,
            current,
            target,
            status
        )
    )

    connection.commit()
    drill_id = cursor.lastrowid
    connection.close()

    return jsonify({
        "message": "Boss created successfully",
        "id": drill_id
    }), 201


@app.route(
    "/api/events/<int:event_id>/battle-drills/<int:drill_id>",
    methods=["PUT"]
)
@edit_required
def update_battle_drill(event_id, drill_id):
    data = request.get_json()

    connection = get_db()

    connection.execute("""
        UPDATE BattleDrills
        SET
            drill_name = ?,
            current_value = ?,
            target_value = ?,
            drill_status = ?
        WHERE drill_id = ?
          AND event_id = ?
    """, (
        data["name"],
        data.get("current", 0),
        data["target"],
        data.get("status", "active"),
        drill_id,
        event_id
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Boss updated successfully"
    })

@app.route(
    "/api/events/<int:event_id>/battle-drills/<int:drill_id>",
    methods=["DELETE"]
)
@edit_required
def delete_battle_drill(event_id, drill_id):
    connection = get_db()

    connection.execute("""
        DELETE FROM BattleDrills
        WHERE drill_id = ?
          AND event_id = ?
    """, (
        drill_id,
        event_id
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Boss deleted successfully"
    })



@app.route("/api/events/<int:event_id>", methods=["PUT"])
@edit_required
def update_event(event_id):
    data = request.get_json()

    connection = get_db()

    mode = connection.execute("""
        SELECT mode_id
        FROM EventModes
        WHERE mode_name = ?
    """, (data["type"],)).fetchone()

    if mode is None:
        connection.close()
        return jsonify({"error": "Invalid event mode"}), 400

    existing_event = connection.execute("""
        SELECT event_id
        FROM GuildEvents
        WHERE event_id = ?
    """, (event_id,)).fetchone()

    if existing_event is None:
        connection.close()
        return jsonify({"error": "Event not found"}), 404

    connection.execute("""
        UPDATE GuildEvents
        SET
            mode_id = ?,
            event_name = ?,
            description = ?,
            start_date = ?,
            end_date = ?,
            status = ?
        WHERE event_id = ?
    """, (
        mode["mode_id"],
        data["name"],
        data.get("description", ""),
        data["start"],
        data["end"],
        data["status"],
        event_id
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Event updated successfully"
    })

@app.route("/api/events/<int:event_id>", methods=["DELETE"])
@edit_required
def delete_event(event_id):
    connection = get_db()

    existing_event = connection.execute("""
        SELECT event_id
        FROM GuildEvents
        WHERE event_id = ?
    """, (event_id,)).fetchone()

    if existing_event is None:
        connection.close()
        return jsonify({"error": "Event not found"}), 404

    try:
        connection.execute("""
            DELETE FROM GuildEvents
            WHERE event_id = ?
        """, (event_id,))

        connection.commit()
        connection.close()

        return jsonify({
            "message": "Event deleted successfully"
        })

    except sqlite3.IntegrityError:
        connection.rollback()
        connection.close()

        return jsonify({
            "error": "Cannot delete this event because other database records depend on it."
        }), 409

@app.route("/api/objectives", methods=["POST"])
@edit_required
def create_objective():
    data = request.get_json()

    connection = get_db()

    cursor = connection.execute("""
        INSERT INTO EventObjectives (
            event_id,
            objective_name,
            description,
            target_value,
            current_value,
            objective_status
        )
        VALUES (?, ?, ?, ?, ?, ?)
    """, (
        data["eventId"],
        data["title"],
        data.get("description", ""),
        data["target"],
        data.get("current", 0),
        data.get("status", "active")
    ))

    connection.commit()
    new_objective_id = cursor.lastrowid
    connection.close()

    return jsonify({
        "message": "Objective created successfully",
        "objective_id": new_objective_id
    }), 201

@app.route("/api/objectives/<int:objective_id>", methods=["PUT"])
@edit_required
def update_objective(objective_id):
    data = request.get_json()

    connection = get_db()

    connection.execute("""
        UPDATE EventObjectives
        SET
            objective_name = ?,
            description = ?,
            target_value = ?,
            current_value = ?,
            objective_status = ?
        WHERE objective_id = ?
    """, (
        data["title"],
        data.get("description", ""),
        data["target"],
        data.get("current", 0),
        data.get("status", "active"),
        objective_id
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Objective updated successfully"
    })

@app.route("/api/objectives/<int:objective_id>", methods=["DELETE"])
@edit_required
def delete_objective(objective_id):
    connection = get_db()

    try:
        connection.execute("""
            DELETE FROM EventObjectives
            WHERE objective_id = ?
        """, (objective_id,))

        connection.commit()
        connection.close()

        return jsonify({
            "message": "Objective deleted successfully"
        })

    except sqlite3.IntegrityError:
        connection.rollback()
        connection.close()

        return jsonify({
            "error": "Cannot delete this objective because progress records depend on it."
        }), 409

@app.route("/members")
def members():
    return render_template("Members.html")

if __name__ == "__main__":
    app.run(debug=True)