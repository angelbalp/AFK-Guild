let objectives = [];
let allEvents = [];
let selectedModeEventId = null;
let editingObjectiveId = null;
let editingBossId = null;

const clashfrontNodePositions = [
  { left: 10, top: 7 },
  { left: 50, top: 7 },
  { left: 90, top: 7 },
  { left: 10, top: 25 },
  { left: 50, top: 25 },
  { left: 90, top: 25 },
  { left: 50, top: 50 },
  { left: 10, top: 72 },
  { left: 50, top: 72 },
  { left: 90, top: 72 },
  { left: 10, top: 96 },
  { left: 50, top: 96 },
  { left: 90, top: 96 }
];

function createClashfrontMapNodes() {
  return clashfrontNodePositions.map((position, index) => `
    <select
      class="clashfront-map-node"
      data-node-index="${index + 1}"
      aria-label="Clashfront map node ${index + 1}"
      style="left: ${position.left}%; top: ${position.top}%;"
    >
      <option value="">-</option>
      <option value="red">Red</option>
      <option value="yellow">Yellow</option>
      <option value="blue">Blue</option>
      <option value="purple">Purple</option>
    </select>
  `).join("");
}

function updateClashfrontNodeColor(node) {
  node.classList.remove("node-red", "node-yellow", "node-blue", "node-purple");

  if (node.value) {
    node.classList.add(`node-${node.value}`);
  }
}

const eventData = {
  clashfronts: {
    name: "Clashfronts",
    duration: "11/1 ~ 11/4",
    mapImage: "images/clashfronts-map.png",

    game: "3/4",
    round: "3/5",

    otherGuilds: [
      {
        name: "Enemy Guild 1",
        icon: "images/guild-placeholder.png"
      },
      {
        name: "Enemy Guild 2",
        icon: "images/guild-placeholder.png"
      },
      {
        name: "Enemy Guild 3",
        icon: "images/guild-placeholder.png"
      }
    ],
  },

  "battle-drills": {
    name: "Battle Drills",
    duration: "11/9 ~ 11/10",
    mapImage: "/static/images/battle-drills-map.png",

    bosses: [
      {
        name: "BOSS1",
        currentHealth: 7500,
        maxHealth: 10000
      },
      {
        name: "BOSS2",
        currentHealth: 4200,
        maxHealth: 12000
      },
      {
        name: "BOSS3",
        currentHealth: 1500,
        maxHealth: 15000
      }
    ],
  },

  "guild-duel": {
    name: "Guild Duel",
    duration: "11/5 ~ 11/8"
  }
};

async function loadStoredContributions(modeKey) {
  const response = await fetch("/api/members");

  if (!response.ok) {
    throw new Error("Could not load member contributions");
  }

  const members = await response.json();

  const pointsProperty = {
    clashfronts: "clashfrontContributionPoints",
    "guild-duel": "guildDuelContributionPoints",
    "battle-drills": "battleDrillsContributionPoints"
  }[modeKey];

  return members
    .map((member) => {
      const points = Array.isArray(member[pointsProperty])
        ? member[pointsProperty]
        : [0, 0, 0, 0, 0, 0];

      return {
        name: member.name,
        points: Number(points.at(-1) || 0)
      };
    })
    .sort((first, second) => second.points - first.points);
}


function displayContributions(contributions) {
  const contributionList =
    document.getElementById("right-content");

  if (!contributionList) {
    console.error("Contribution container not found.");
    return;
  }

  contributionList.innerHTML = `
    <h3 class="recap-heading">Contribution</h3>
  `;

  contributions.forEach((player) => {
    const playerRow = document.createElement("div");
    playerRow.className = "contribution-row";

    playerRow.innerHTML = `
      <span class="contributor-name">${player.name}</span>
      <strong>${Number(player.points).toLocaleString()} pts</strong>
    `;

    contributionList.appendChild(playerRow);
  });
}

async function displayClashfronts(event) {
  const eventLayout = document.getElementById("event-layout");
  const middlePanel = document.getElementById("middle-panel");

  middlePanel.style.display = "";
  eventLayout.classList.remove("guild-duel-layout");

  const matchupData = await loadClashfrontMatchups(selectedModeEventId);
  const contributionData =
  await loadStoredContributions("clashfronts");

  const leftTitle = document.getElementById("left-panel-title");
  const leftContent = document.getElementById("left-content");

  const middleTitle = document.getElementById("middle-panel-title");
  const middleContent = document.getElementById("middle-content");

  const rightTitle = document.getElementById("right-panel-title");

  leftTitle.textContent = "Map Layout";
  middleTitle.textContent = "Game Information";
  rightTitle.textContent = "Contribution";

  leftContent.innerHTML = `
    <div class="clashfront-map-wrapper">
      <img
        class="map-image"
        src="/static/images/clashfronts-map.png"
        alt="${event.name} map"
      >
      <div class="clashfront-map-nodes">
        ${createClashfrontMapNodes()}
      </div>
    </div>
  `;

  document.querySelectorAll(".clashfront-map-node").forEach((node) => {
    node.addEventListener("change", () => updateClashfrontNodeColor(node));
  });

  const guildTotal = matchupData.reduce(
    (total, matchup) => total + Number(matchup.guildScore || 0),
    0
  );

  middleContent.innerHTML = `
    <div class="clashfront-controls">

      <div class="clashfront-selector-group">
        <h3>Game</h3>

        <div class="selector-buttons">
          <button class="selector-button">1</button>
          <button class="selector-button">2</button>
          <button class="selector-button active">3</button>
          <button class="selector-button">4</button>
        </div>
      </div>

      <div class="clashfront-selector-group">
        <h3>Round</h3>

        <div class="selector-buttons">
          <button class="selector-button">1</button>
          <button class="selector-button">2</button>
          <button class="selector-button active">3</button>
          <button class="selector-button">4</button>
          <button class="selector-button">5</button>
        </div>
      </div>

    </div>

    <div class="clashfront-tally">
      <h3>Current Tally</h3>

      <div class="tally-row">
        <div>
          <span class="tally-label">Crab Nation</span>
          <strong class="tally-score">${guildTotal.toLocaleString()}</strong>
        </div>
      </div>
    </div>

    <div class="guild-list-block">
      <h2>Other Guilds</h2>
      <div id="guild-list"></div>
    </div>
  `;

  const guildList = document.getElementById("guild-list");

  matchupData.forEach((guild) => {
    const guildRow = document.createElement("div");
    guildRow.className = "other-guild-row";

    guildRow.innerHTML = `
      <img
        src="/static/images/guild-placeholder.png"
        alt="${guild.opponent}"
      >

      <div>
        <span>${guild.opponent}</span>

        <small>
          Crab Nation ${guild.guildScore}
          - ${guild.opponentScore}
          ${guild.status}
        </small>
      </div>
    `;

    guildList.appendChild(guildRow);
  });

  displayContributions(contributionData);
}

async function displayBattleDrills(event) {
  const eventLayout = document.getElementById("event-layout");
  const middlePanel = document.getElementById("middle-panel");

  middlePanel.style.display = "";
  eventLayout.classList.remove("guild-duel-layout");

  const drillData = await loadBattleDrills(selectedModeEventId);
  const contributionData =
  await loadStoredContributions("battle-drills");
  const leftTitle = document.getElementById("left-panel-title");
  const leftContent = document.getElementById("left-content");

  const middleTitle = document.getElementById("middle-panel-title");
  const middleContent = document.getElementById("middle-content");

  const rightTitle = document.getElementById("right-panel-title");

  leftTitle.textContent = "Map Layout";
  middleTitle.textContent = "Bosses";
  rightTitle.textContent = "Contribution";

  leftContent.innerHTML = `
    <img
      class="map-image"
      src="${event.mapImage}"
      alt="${event.name} map"
    >
  `;

  middleContent.innerHTML = `
    <div class="panel-title-row">
      <button
        type="button"
        class="event-action-button create-objective-button"
        onclick="openBossModal()">
        + Add Boss
      </button>
    </div>

    <div id="boss-list" class="boss-list"></div>
  `;

  const bossList = document.getElementById("boss-list");

  drillData.forEach((boss) => {
    const healthPercentage =
      (boss.current / boss.target) * 100;

    const bossCard = document.createElement("div");
    bossCard.className = "boss-card";

    bossCard.innerHTML = `
      <div class="boss-header">
        <strong>${boss.name}</strong>
        <span>
          ${Number(boss.current).toLocaleString()} /
          ${Number(boss.target).toLocaleString()}
        </span>
      </div>

      <div class="boss-health-bar">
        <div
          class="boss-health-fill"
          style="width: ${healthPercentage}%">
        </div>
      </div>

      <p>${Math.round(healthPercentage)}% completed</p>

      <div class="objective-actions">
        <button
          class="event-action-button edit-event-button"
          onclick="editBoss(${boss.id})">
          Edit
        </button>

        <button
          class="event-action-button delete-event-button"
          onclick="deleteBoss(${boss.id})">
          Delete
        </button>
      </div>
    `;

    bossList.appendChild(bossCard);
  });

  displayContributions(contributionData);
}

async function editBoss(bossId) {
  const bosses = await loadBattleDrills(selectedModeEventId);

  const boss = bosses.find(
    (item) => Number(item.id) === Number(bossId)
  );

  if (!boss) {
    return;
  }

  editingBossId = bossId;

  document.getElementById("boss-name").value = boss.name;
  document.getElementById("boss-current").value = boss.current;
  document.getElementById("boss-target").value = boss.target;
  document.getElementById("boss-status").value = boss.status;

  document
    .getElementById("boss-modal")
    .classList.add("open");
}


function displayContributions(contributions) {
  const rightContent = document.getElementById("right-content");

  rightContent.innerHTML = "";

  contributions.forEach((player) => {
    const playerRow = document.createElement("div");
    playerRow.className = "contribution-row";

    playerRow.innerHTML = `
      <span class="contributor-name">${player.name}</span>
      <strong>${player.points} pts</strong>
    `;

    rightContent.appendChild(playerRow);
  });
}

async function displayGuildDuel(event) {
  const eventLayout = document.getElementById("event-layout");
  const middlePanel = document.getElementById("middle-panel");

  middlePanel.style.display = "none";
  eventLayout.classList.add("guild-duel-layout");

  const crestData = await loadCrests(selectedModeEventId);
  const phaseData = await loadPhases(selectedModeEventId);
  const targetData = await loadTargets(selectedModeEventId);
  const resultData = await loadResults(selectedModeEventId);



  const leftTitle = document.getElementById("left-panel-title");
  const leftContent = document.getElementById("left-content");

  const rightTitle = document.getElementById("right-panel-title");
  const rightContent = document.getElementById("right-content");

  leftTitle.textContent = "Objective List";
  rightTitle.textContent = "Last Recap";

  leftContent.innerHTML = "";

  const guildDuelObjectives = objectives.filter(
    (objective) => Number(objective.eventId) === Number(selectedModeEventId)
  );

  if (guildDuelObjectives.length === 0) {
    leftContent.innerHTML = `
      <p>No Guild Duel objectives found.</p>
    `;
  } else {
    for (const objective of guildDuelObjectives) {
      const memberProgress =
        await loadObjectiveProgress(objective.id);
      const missionCard = document.createElement("div");
      missionCard.className = "mission-card";

      missionCard.innerHTML = `
        <h3>${objective.title}</h3>

        <p>${objective.description || "No description available."}</p>

        <div class="mission-progress-bar">
          <div
            class="mission-progress-fill"
            style="width: ${objective.progress}%">
          </div>
        </div>

        <span class="mission-progress-text">
          ${Number(objective.current).toLocaleString()} /
          ${Number(objective.target).toLocaleString()}
          · ${objective.progress}%
        </span>

        <div class="objective-actions">
          <button
            class="event-action-button edit-event-button"
            onclick="editObjective(${objective.id})">
            Edit
          </button>

          <button
            class="event-action-button delete-event-button"
            onclick="deleteObjective(${objective.id})">
            Delete
          </button>
        </div>
      `;

      leftContent.appendChild(missionCard);
    };
  }


  

  const totalCrests = crestData.reduce(
    (total, member) => total + Number(member.balance || 0),
    0
  );

  rightContent.innerHTML = `
    <div class="recap-resource">
      <span>Total Crests</span>
      <strong>${totalCrests.toLocaleString()} Crests</strong>
    </div>

    <h3 class="recap-heading">Contribution</h3>

    <div id="duel-contribution-list"></div>

    

    <h3 class="recap-heading">Targets</h3>

    <div class="mission-card">
      ${targetData.length > 0
        ? targetData.map((target) => `
            <p>${target.name} · ${target.status}</p>
          `).join("")
        : "<p>No targets found.</p>"
      }
    </div>

    <h3 class="recap-heading">Results</h3>

    <div class="mission-card">
      ${resultData.length > 0
        ? resultData.map((result) => `
            <p>
              ${result.member} ·
              ${Number(result.damage).toLocaleString()} damage ·
              ${Number(result.score).toLocaleString()} score
            </p>
          `).join("")
        : "<p>No results found.</p>"
      }
    </div>
  `;

  const contributionList =
    document.getElementById("duel-contribution-list");

  crestData.forEach((player) => {
    const contributionRow = document.createElement("div");
    contributionRow.className = "contribution-row";

    contributionRow.innerHTML = `
      <span>${player.member}</span>
      <strong>${Number(player.balance).toLocaleString()} Crests</strong>
    `;

    contributionList.appendChild(contributionRow);
  });
}

async function displayEventPage() {
  const parameters =
    new URLSearchParams(window.location.search);

  const modeKey = parameters.get("event");

  const selectedEvent = eventData[modeKey];

  if (!selectedEvent) {
    document.getElementById("event-title").textContent =
      "Event Not Found";
    return;
  }

  let modeName = "";

  if (modeKey === "clashfronts") {
    modeName = "Clashfronts";
  }

  if (modeKey === "guild-duel") {
    modeName = "Guild Duel";
  }

  if (modeKey === "battle-drills") {
    modeName = "Battle Drills";
  }

  const databaseEvent = setupEventSelector(modeName);

  document.getElementById("event-title").textContent =
    modeName;

  if (!databaseEvent) {
    document.getElementById("event-duration").textContent =
      "No events available";
    return;
  }

  document.getElementById("event-duration").textContent =
    `${databaseEvent.start} ~ ${databaseEvent.end}`;

  if (modeKey === "clashfronts") {
    await displayClashfronts(selectedEvent);
  }

  if (modeKey === "battle-drills") {
    await displayBattleDrills(selectedEvent);
  }

  if (modeKey === "guild-duel") {
    await displayGuildDuel(selectedEvent);
  }
}


async function loadObjectives() {
  try {
    const response = await fetch("/api/objectives");

    if (!response.ok) {
      throw new Error("Could not load objectives");
    }

    objectives = await response.json();

    console.log("Objectives loaded:", objectives);

  } catch (error) {
    console.error("Error loading objectives:", error);
  }
}

async function loadObjectiveProgress(objectiveId) {
  try {
    const response = await fetch(
      `/api/objectives/${objectiveId}/progress`
    );

    if (!response.ok) {
      throw new Error("Could not load objective progress");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading objective progress:", error);
    return [];
  }
}

async function loadCrests(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/crests`);

    if (!response.ok) {
      throw new Error("Could not load crests");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading crests:", error);
    return [];
  }
}

async function loadPhases(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/phases`);

    if (!response.ok) {
      throw new Error("Could not load phases");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading phases:", error);
    return [];
  }
}

async function loadTeams(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/teams`);
    if (!response.ok) throw new Error("Could not load teams");
    return await response.json();
  } catch (error) {
    console.error("Error loading teams:", error);
    return [];
  }
}

async function loadTargets(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/targets`);
    if (!response.ok) throw new Error("Could not load targets");
    return await response.json();
  } catch (error) {
    console.error("Error loading targets:", error);
    return [];
  }
}

async function loadResults(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/results`);
    if (!response.ok) throw new Error("Could not load results");
    return await response.json();
  } catch (error) {
    console.error("Error loading results:", error);
    return [];
  }
}

async function loadClashfrontMatchups(eventId) {
  try {
    const response = await fetch(
      `/api/events/${eventId}/clashfront-matchups`
    );

    if (!response.ok) {
      throw new Error("Could not load Clashfront matchups");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading Clashfront matchups:", error);
    return [];
  }
}

async function loadParticipation(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/participation`);

    if (!response.ok) {
      throw new Error("Could not load participation");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading participation:", error);
    return [];
  }
}

async function loadBattleDrills(eventId) {
  try {
    const response = await fetch(
      `/api/events/${eventId}/battle-drills`
    );

    if (!response.ok) {
      throw new Error("Could not load Battle Drills");
    }

    return await response.json();

  } catch (error) {
    console.error("Error loading Battle Drills:", error);
    return [];
  }
}

function editObjective(objectiveId) {
  const objective = objectives.find(
    (item) => Number(item.id) === Number(objectiveId)
  );

  if (!objective) {
    return;
  }

  editingObjectiveId = objectiveId;

  document.getElementById("objective-modal-title").textContent =
    "Edit Objective";

  document.getElementById("objective-name").value =
    objective.title;

  document.getElementById("objective-description").value =
    objective.description || "";

  document.getElementById("objective-target").value =
    objective.target;

  document.getElementById("objective-current").value =
    objective.current;

  document.getElementById("objective-status").value =
    objective.status;

  document
    .getElementById("objective-modal")
    .classList.add("open");
}

async function deleteObjective(objectiveId) {
  const confirmed = confirm(
    "Are you sure you want to delete this objective?"
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(
      `/api/objectives/${objectiveId}`,
      {
        method: "DELETE"
      }
    );

    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not delete objective");
      return;
    }

    await loadObjectives();
    displayEventPage();

  } catch (error) {
    console.error("Error deleting objective:", error);
    alert("Could not delete objective.");
  }
}

function openObjectiveModal() {
  editingObjectiveId = null;

  document.getElementById("objective-modal-title").textContent =
    "Create Objective";

  document.getElementById("objective-name").value = "";
  document.getElementById("objective-description").value = "";
  document.getElementById("objective-target").value = "";
  document.getElementById("objective-current").value = 0;
  document.getElementById("objective-status").value = "active";

  document
    .getElementById("objective-modal")
    .classList.add("open");
}

function openBossModal() {
  editingBossId = null;
  document.getElementById("boss-name").value = "";
  document.getElementById("boss-current").value = 0;
  document.getElementById("boss-target").value = "";
  document.getElementById("boss-status").value = "active";

  document
    .getElementById("boss-modal")
    .classList.add("open");
}

function closeBossModal() {
  document
    .getElementById("boss-modal")
    .classList.remove("open");
  editingBossId = null;
}

function closeObjectiveModal() {
  document
    .getElementById("objective-modal")
    .classList.remove("open");

  editingObjectiveId = null;
}

document
  .getElementById("boss-form")
  .addEventListener("submit", async function (event) {
    event.preventDefault();

    const bossData = {
      name: document.getElementById("boss-name").value,
      current: Number(
        document.getElementById("boss-current").value
      ),
      target: Number(
        document.getElementById("boss-target").value
      ),
      status: document.getElementById("boss-status").value
    };

    const url = editingBossId
      ? `/api/events/${selectedModeEventId}/battle-drills/${editingBossId}`
      : `/api/events/${selectedModeEventId}/battle-drills`;

    const method = editingBossId
      ? "PUT"
      : "POST";

    try {
      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(bossData)
      });

      const result = await response.json();

      if (!response.ok) {
        alert(result.error || "Could not add boss.");
        return;
      }

      closeBossModal();

      await displayEventPage();

    } catch (error) {
      console.error("Error adding boss:", error);
      alert("Could not add boss.");
    }
  });

async function deleteBoss(bossId) {
  const confirmed = confirm(
    "Are you sure you want to delete this boss?"
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(
      `/api/events/${selectedModeEventId}/battle-drills/${bossId}`,
      {
        method: "DELETE"
      }
    );

    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not delete boss.");
      return;
    }

    await displayEventPage();

  } catch (error) {
    console.error("Error deleting boss:", error);
    alert("Could not delete boss.");
  }
}

document
  .getElementById("objective-form")
  .addEventListener("submit", async function (event) {
    event.preventDefault();

    const objectiveData = {
      eventId: selectedModeEventId,
      title: document.getElementById("objective-name").value,
      description:
        document.getElementById("objective-description").value,
      target: Number(
        document.getElementById("objective-target").value
      ),
      current: Number(
        document.getElementById("objective-current").value
      ),
      status:
        document.getElementById("objective-status").value
    };

    const url = editingObjectiveId
      ? `/api/objectives/${editingObjectiveId}`
      : "/api/objectives";

    const method = editingObjectiveId
      ? "PUT"
      : "POST";

    try {
      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(objectiveData)
      });

      const result = await response.json();

      if (!response.ok) {
        alert(result.error || "Could not save objective.");
        return;
      }

      closeObjectiveModal();

      await loadObjectives();
      await displayEventPage();

    } catch (error) {
      console.error("Error saving objective:", error);
      alert("Could not save objective.");
    }
  });

async function startPage() {
  await loadObjectives();
  await displayEventPage();
}

async function loadAllEvents() {
  try {
    const response = await fetch("/api/events");

    if (!response.ok) {
      throw new Error("Could not load events");
    }

    allEvents = await response.json();

  } catch (error) {
    console.error("Error loading events:", error);
    allEvents = [];
  }
}

function setupEventSelector(modeName) {
  const selector = document.getElementById("event-instance-select");

  const modeEvents = allEvents.filter(
    (event) => event.type === modeName
  );

  selector.innerHTML = "";

  if (modeEvents.length === 0) {
    selector.innerHTML = `
      <option value="">No events available</option>
    `;

    selectedModeEventId = null;
    return null;
  }

  modeEvents.forEach((event) => {
    const option = document.createElement("option");

    option.value = event.id;
    option.textContent =
      `${event.name} (${formatEventDate(event.start)} - ${formatEventDate(event.end)})`;

    selector.appendChild(option);
  });

  if (
    !selectedModeEventId ||
    !modeEvents.some(
      (event) =>
        Number(event.id) === Number(selectedModeEventId)
    )
  ) {
    selectedModeEventId = modeEvents[0].id;
  }

  selector.value = selectedModeEventId;

  return modeEvents.find(
    (event) =>
      Number(event.id) === Number(selectedModeEventId)
  );
}

document
  .getElementById("event-instance-select")
  .addEventListener("change", async function () {

    selectedModeEventId = Number(this.value);

    await displayEventPage();
  });

async function initializePage() {
  await loadAllEvents();
  await loadObjectives();
  await displayEventPage();
}

function formatEventDate(date) {
  const [year, month, day] = date.split("-");
  return `${month}/${day}/${year}`;
}

initializePage();
startPage();
