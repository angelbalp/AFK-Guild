let eventObjectives = [];

function getModeImage(modeName) {
  if (modeName === "Clashfronts") {
    return "/static/images/Battle_Mode_Clashfronts.png";
  }

  if (modeName === "Guild Duel") {
    return "/static/images/Battle_Mode_Guild_Duel.png";
  }

  if (modeName === "Battle Drills") {
    return "/static/images/Battle_Drill_Mode_Card.png";
  }

  return "/static/images/guild-placeholder.png";
}

function getModeDescription(modeName) {
  if (modeName === "Clashfronts") {
    return "Strategize, Deploy, and Conquer";
  }

  if (modeName === "Guild Duel") {
    return "Track Guild Duel objectives and progress";
  }

  if (modeName === "Battle Drills") {
    return "Track Battle Drills objectives and progress";
  }

  return "";
}

async function loadEventModes() {
  try {
    const response = await fetch("/api/event-modes");

    if (!response.ok) {
      throw new Error("Could not load event modes");
    }

    const modes = await response.json();

    eventObjectives = modes.map((mode) => ({
      id: mode.id,
      name: mode.name,
      image: getModeImage(mode.name),
      description: getModeDescription(mode.name)
    }));

    displayObjectiveEvents();

  } catch (error) {
    console.error("Error loading event modes:", error);
  }
}

function displayObjectiveEvents() {
  const eventList = document.getElementById("objective-event-list");

  eventObjectives.forEach((event) => {
    const eventCard = document.createElement("button");
    eventCard.className = "objective-event-card";

    eventCard.style.backgroundImage = `
      linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.55)),
      url("${event.image}")
    `;

    eventCard.innerHTML = `
      <span class="objective-event-name">${event.name}</span>
      <span class="objective-event-description">
        ${event.description}
      </span>
    `;

    eventCard.addEventListener("click", () => {
      window.location.href =
        `/objectives/event?event=${getModeSlug(event.name)}`;
    });

    eventList.appendChild(eventCard);
  });
}

function getModeSlug(modeName) {
  if (modeName === "Clashfronts") {
    return "clashfronts";
  }

  if (modeName === "Guild Duel") {
    return "guild-duel";
  }

  if (modeName === "Battle Drills") {
    return "battle-drills";
  }

  return "";
}

loadEventModes();