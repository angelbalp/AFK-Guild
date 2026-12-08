PRAGMA foreign_keys = ON;

CREATE TABLE Users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    server_name TEXT,
    timezone TEXT,
    password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    image_path TEXT,

    active_points TEXT NOT NULL DEFAULT '[0,0,0,0,0,0]',
    clashfront_points TEXT NOT NULL DEFAULT '[0,0,0,0,0,0]',
    guild_duel_points TEXT NOT NULL DEFAULT '[0,0,0,0,0,0]',
    battle_drills_points TEXT NOT NULL DEFAULT '[0,0,0,0,0,0]'
);

CREATE TABLE Guilds (
    guild_id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_name TEXT NOT NULL UNIQUE,
    description TEXT,
    server_name TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    image_path TEXT
);

CREATE TABLE GuildRoles (
    role_id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_name TEXT NOT NULL UNIQUE
);

CREATE TABLE GuildMembers (
    guild_member_id iNTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id INTEGER NOT NULL,
    user_id iNTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    membership_status TEXT NOT NULL DEFAULT 'active',
    joined_date TEXT NOT NULL DEFAULT CURRENT_DATE,

    UNIQUE (guild_id, user_id),

    FOREIGN KEY (guild_id)
        REFERENCES Guilds(guild_id),
    FOREIGN KEY (user_id)
        REFERENCES Users(user_id),
    FOREIGN KEY (role_id)
        REFERENCES GuildRoles(role_id)
);

CREATE TABLE EventModes (
    mode_id INTEGER PRIMARY KEY AUTOINCREMENT,
    mode_name TEXT NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE GuildEvents (
    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id INTEGER NOT NULL,
    mode_id INTEGER NOT NULL,
    event_name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT,
    status TEXT NOT NULL DEFAULT 'upcoming',
        CHECK (status IN ('upcoming', 'active', 'completed')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (guild_id)
        REFERENCES Guilds(guild_id),

    FOREIGN KEY (mode_id)
        REFERENCES EventModes(mode_id)
);

CREATE TABLE GuildDuelRewardTiers (
    reward_tier_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    rank_from INTEGER NOT NULL,
    rank_to INTEGER,
    duel_crests INTEGER NOT NULL,
    in_game_label TEXT,

    CHECK (category IN ('Dream Realm', 'AFK Stage')),
    CHECK (rank_from > 0),
    CHECK (rank_to IS NULL OR rank_to >= rank_from),
    CHECK (duel_crests > 0),
    UNIQUE (category, rank_from)
);

CREATE TABLE GuildDuelDailyResults (
    duel_result_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    guild_member_id INTEGER NOT NULL,

    week_number INTEGER NOT NULL,
    day_name TEXT NOT NULL,

    dream_realm_rank INTEGER,
    dream_realm_crests INTEGER,

    afk_stage_rank INTEGER,
    afk_stage_crests INTEGER,

    day_total_crests INTEGER NOT NULL,

    CHECK (week_number BETWEEN 1 AND 4),

    CHECK (
        day_name IN (
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday'
        )
    ),

    UNIQUE (
        event_id,
        guild_member_id,
        week_number,
        day_name
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id),

    FOREIGN KEY (guild_member_id)
        REFERENCES GuildMembers(guild_member_id)
);

CREATE TABLE EventParticipation (
    participation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    guild_member_id INTEGER NOT NULL,

    availability_status TEXT NOT NULL DEFAULT 'unknown',
    participation_status TEXT NOT NULL DEFAULT 'not_joined',
    contribution_value INTEGER NOT NULL DEFAULT 0,
    notes TEXT,

    UNIQUE (event_id, guild_member_id),

    CHECK (
        availability_status IN (
            'unknown',
            'available',
            'unavailable'
        )
    ),

    CHECK (
        participation_status IN (
            'not_joined',
            'joined',
            'completed'
        )
    ),

    CHECK (contribution_value >= 0),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id),

    FOREIGN KEY (guild_member_id)
        REFERENCES GuildMembers(guild_member_id)
);

CREATE TABLE EventObjectives (
    objective_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    objective_name TEXT NOT NULL,
    description TEXT,
    target_value INTEGER,
    current_value INTEGER NOT NULL DEFAULT 0,
    objective_status TEXT NOT NULL DEFAULT 'active',

    CHECK (target_value IS NULL OR target_value >= 0),
    CHECK (current_value >= 0),
    CHECK (objective_status IN ('active', 'completed', 'failed')),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id)
);

CREATE TABLE ObjectiveProgress (
    progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
    objective_id INTEGER NOT NULL,
    guild_member_id INTEGER NOT NULL,
    current_value INTEGER NOT NULL DEFAULT 0,
    progress_status TEXT NOT NULL DEFAULT 'in_progress',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (objective_id, guild_member_id),
    CHECK (current_value >= 0),
    CHECK (
        progress_status IN (
            'not started',
            'in_progress',
            'completed'
        )
    ),

    FOREIGN KEY (objective_id)
        REFERENCES EventObjectives(objective_id),
    FOREIGN KEY (guild_member_id)
        REFERENCES GuildMembers(guild_member_id)
);

CREATE TABLE EventRewards (
    reward_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    reward_name TEXT NOT NULL,
    description TEXT,
    reward_value TEXT,
    reward_status TEXT NOT NULL DEFAULT 'available',

    CHECK (reward_value IS NULL OR reward_value >= 0),

    CHECK (
        reward_status IN (
            'available',
            'earned',
            'claimed'
        )
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id)
);

CREATE TABLE EventPhases (
    phase_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    phase_name TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    phase_status TEXT NOT NULL DEFAULT 'upcoming',
    
    CHECK (
        phase_status IN (
            'upcoming',
            'active',
            'completed'
        )
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id)
);

CREATE TABLE DuelCrestLedger (
    ledger_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    guild_member_id INTEGER NOT NULL,
    transaction_type TEXT NOT NULL,
    crest_amount INTEGER NOT NULL,
    description TEXT,
    transaction_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (
        transaction_type IN (
            'earned',
            'spent',
            'adjustment'
        )
    ),

    CHECK (crest_amount >= 0),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id),

    FOREIGN KEY (guild_member_id)
        REFERENCES GuildMembers(guild_member_id)
);

CREATE TABLE EventTeams (
    team_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    team_name TEXT NOT NULL,
    team_status TEXT NOT NULL DEFAULT 'planned',
    notes TEXT,

    CHECK (
        team_status IN (
            'planned',
            'active',
            'completed'
        )
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id)
);

CREATE TABLE EventTeamHeroes (
    event_team_hero_id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    hero_name TEXT NOT NULL,
    position_number INTEGER,
    notes TEXT,

    CHECK (
        position_number IS NULL
        OR position_number > 0
    ),

    FOREIGN KEY (team_id)
        REFERENCES EventTeams(team_id)
);

CREATE TABLE EventTargets (
    target_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    target_name TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_status TEXT NOT NULL DEFAULT 'active',
    target_value INTEGER,
    notes TEXT,

    CHECK (
        target_status IN (
            'active',
            'completed',
            'failed'
        )
    ),

    CHECK (
        target_value IS NULL
        OR target_value >= 0
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id)
);

CREATE TABLE EventAttempts (
    attempt_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    guild_member_id INTEGER NOT NULL,
    team_id INTEGER,
    target_id INTEGER,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    attempt_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    attempt_status TEXT NOT NULL DEFAULT 'submitted',
    notes TEXT,

    CHECK (attempt_number > 0),

    CHECK (
        attempt_status IN (
            'practice',
            'submitted',
            'completed'
        )
    ),

    FOREIGN KEY (event_id)
        REFERENCES GuildEvents(event_id),

    FOREIGN KEY (guild_member_id)
        REFERENCES GuildMembers(guild_member_id),

    FOREIGN KEY (team_id)
        REFERENCES EventTeams(team_id),

    FOREIGN KEY (target_id)
        REFERENCES EventTargets(target_id)
);

CREATE TABLE EventResults (
    result_id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL,
    damage INTEGER,
    score INTEGER,
    result_status TEXT NOT NULL DEFAULT 'recorded',
    submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,

    CHECK (damage IS NULL OR damage >= 0),
    CHECK (score IS NULL OR score >= 0),

    CHECK (
        result_status IN (
            'recorded',
            'verified',
            'rejected'
        )
    ),

    FOREIGN KEY (attempt_id)
        REFERENCES EventAttempts(attempt_id)
);

CREATE TABLE IF NOT EXISTS ClashfrontMatchups (
    matchup_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    opponent_name TEXT NOT NULL,
    opponent_score INTEGER DEFAULT 0,
    guild_score INTEGER DEFAULT 0,
    matchup_status TEXT DEFAULT 'upcoming',
    FOREIGN KEY (event_id) REFERENCES GuildEvents(event_id)
);

CREATE TABLE IF NOT EXISTS BattleDrills (
    drill_id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    drill_name TEXT NOT NULL,
    current_value INTEGER DEFAULT 0,
    target_value INTEGER DEFAULT 0,
    drill_status TEXT DEFAULT 'active',
    FOREIGN KEY (event_id) REFERENCES GuildEvents(event_id)
);

CREATE INDEX IF NOT EXISTS idx_guildmembers_guild_id
ON GuildMembers(guild_id);

CREATE INDEX IF NOT EXISTS idx_guildevents_mode_id
ON GuildEvents(mode_id);

CREATE INDEX IF NOT EXISTS idx_eventparticipation_event_id
ON EventParticipation(event_id);

CREATE INDEX IF NOT EXISTS idx_eventobjectives_event_id
ON EventObjectives(event_id);

CREATE VIEW IF NOT EXISTS MemberEventSummary AS
SELECT
    GuildMembers.guild_member_id,
    Users.display_name,
    GuildRoles.role_name,
    GuildEvents.event_name,
    EventModes.mode_name,
    EventParticipation.contribution_value,
    EventParticipation.participation_status
FROM EventParticipation

JOIN GuildMembers
    ON EventParticipation.guild_member_id =
       GuildMembers.guild_member_id

JOIN Users
    ON GuildMembers.user_id = Users.user_id

JOIN GuildRoles
    ON GuildMembers.role_id = GuildRoles.role_id

JOIN GuildEvents
    ON EventParticipation.event_id = GuildEvents.event_id

JOIN EventModes
    ON GuildEvents.mode_id = EventModes.mode_id;

SELECT *
FROM MemberEventSummary;

-- SQL Examples

-- JOIN example
SELECT
    Users.display_name,
    GuildRoles.role_name
FROM GuildMembers
JOIN Users
    ON GuildMembers.user_id = Users.user_id
JOIN GuildRoles
    ON GuildMembers.role_id = GuildRoles.role_id;

-- Aggregate example
SELECT
    GuildEvents.event_name,
    SUM(EventParticipation.contribution_value) AS total_contribution
FROM EventParticipation
JOIN GuildEvents
    ON EventParticipation.event_id = GuildEvents.event_id
GROUP BY GuildEvents.event_id;

-- Subquery example
SELECT display_name
FROM Users
WHERE user_id IN (
    SELECT user_id
    FROM GuildMembers
    WHERE role_id = (
        SELECT role_id
        FROM GuildRoles
        WHERE role_name = 'leader'
    )
);