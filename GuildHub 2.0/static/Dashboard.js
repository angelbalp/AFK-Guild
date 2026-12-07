let players = [];

const guildImageUpload =
  document.getElementById("guild-image-upload");

guildImageUpload.addEventListener("change", async () => {
  if (!guildImageUpload.files.length) {
    return;
  }

  const formData = new FormData();

  formData.append(
    "image",
    guildImageUpload.files[0]
  );

  try {
    const response = await fetch("/api/guild/image", {
      method: "PUT",
      body: formData
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not upload guild image.");
      return;
    }

    document.getElementById("guild-image").src =
      `${result.image}?t=${Date.now()}`;

  } catch (error) {
    console.error("Error uploading guild image:", error);
    alert("Could not upload guild image.");
  }
});

async function loadPlayers() {
    try {
        const response = await fetch("/api/members");

        if (!response.ok) {
            throw new Error("Could not load members");
        }

        players = await response.json();

        displayPlayers();

    } catch (error) {
        console.error("Error loading members:", error);
    }
}

async function displayGuild() {
  try {
    const response = await fetch("/api/guild");

    if (!response.ok) {
      throw new Error("Could not load guild");
    }

    const guild = await response.json();

    document.getElementById("guild-image").src =
      guild.image || "/static/images/guild-placeholder.png";

    document.getElementById("guild-name").textContent =
      guild.name || "Unnamed Guild";

    document.getElementById("guild-level").textContent =
      guild.server || "Server not set";

    document.getElementById("guild-description").textContent =
      guild.description || "No description available";

  } catch (error) {
    console.error("Error loading guild:", error);
  }
}

function displayPlayers() {
  const playerGrid = document.getElementById("player-grid");

  playerGrid.innerHTML = "";

  players.forEach((player) => {
    const playerCard = document.createElement("div");
    playerCard.className = "player-card";

    playerCard.innerHTML = `
        <img
            class="player-image"
            src="${player.image || "/static/images/player-placeholder.png"}"
            alt="${player.name}"
        >

        <div class="player-info">
            <div class="player-name">
            ${player.name}
            </div>

            <div class="player-role">
            ${player.role}
            </div>

            <div class="player-points">
            ${player.server || "Server not set"}
            </div>
        </div>

            <span class="player-level">
            ${player.role.charAt(0).toUpperCase() + player.role.slice(1)}
            </span>
    `;

    playerGrid.appendChild(playerCard);
  });
}

let events = [];

async function loadEvents() {
    try {
        const response = await fetch("/api/events");

        if (!response.ok) {
            throw new Error("Could not load events");
        }

        events = await response.json();

        displayEvents();

    } catch (error) {
        console.error("Error loading events:", error);
    }
}

function formatDate(dateString) {
  const [year, month, day] = dateString
    .split("T")[0]
    .split("-")
    .map(Number);

  return `${month}/${day}/${year}`;
}

function displayEvents() {
    const eventList = document.getElementById("event-list");

    eventList.innerHTML = "";

    events.forEach((event) => {
        const eventCard = document.createElement("article");
        eventCard.className = "event-card";

        const eventImage = getEventImage(event.type);

        eventCard.style.backgroundImage = `
            linear-gradient(
                rgba(0, 0, 0, 0.35),
                rgba(0, 0, 0, 0.35)
            ),
            url("${eventImage}")
        `;

        let durationText;

        if (event.status === "active") {
            durationText =
                `Active: ${formatDate(event.start)} ~ ${formatDate(event.end)}`;
        } else if (event.status === "upcoming") {
            durationText =
                `Upcoming: ${formatDate(event.start)} ~ ${formatDate(event.end)}`;
        } else {
            durationText =
                `Completed: ${formatDate(event.start)} ~ ${formatDate(event.end)}`;
        }

        eventCard.innerHTML = `
            <p class="event-time">
                ${event.name}<br>
                ${durationText}<br>
                ${event.members} participating
            </p>
        `;

        eventList.appendChild(eventCard);
    });
}

function getEventImage(eventType) {
    if (eventType === "Guild Duel") {
        return "/static/images/Battle_Mode_Guild_Duel.png";
    }

    if (eventType === "Clashfronts") {
        return "/static/images/Battle_Mode_Clashfronts.png";
    }

    if (eventType === "Battle Drills") {
        return "/static/images/Battle_Drill_Mode_Card.png";
    }

    return "/static/images/guild-placeholder.png";
}

displayGuild();
loadPlayers();
loadEvents();