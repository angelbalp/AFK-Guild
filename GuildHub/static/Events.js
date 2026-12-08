let events = [];
let objectives = [];
let phases = [];
let targets = [];
let teams = [];
let results = [];
let rewards = [];
let crests = [];


async function loadEvents() {
  try {
    const response = await fetch("/api/events");

    if (!response.ok) {
      throw new Error("Could not load events");
    }

    events = await response.json();

    const today = new Date();

    currentYear = today.getFullYear();
    currentMonth = today.getMonth();
    selectedDate = getTodayDateKey();

    const todayEvents = getEventsForDate(selectedDate);

    if (todayEvents.length > 0) {
      selectedEventId = todayEvents[0].id;
    } else {
      selectedEventId = null;
    }

    renderCalendar();
    displayEventsForSelectedDate();
    openEventFromDashboard();

  } catch (error) {
    console.error("Error loading events:", error);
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

async function loadPhases(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/phases`);

    if (!response.ok) {
      throw new Error("Could not load phases");
    }

    phases = await response.json();

    console.log("Phases loaded:", phases);

    return phases;

  } catch (error) {
    console.error("Error loading phases:", error);

    return [];
  }
}

async function loadTargets(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/targets`);

    if (!response.ok) {
      throw new Error("Could not load targets");
    }

    targets = await response.json();

    return targets;

  } catch (error) {
    console.error("Error loading targets:", error);

    return [];
  }
}

async function loadTeams(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/teams`);

    if (!response.ok) {
      throw new Error("Could not load teams");
    }

    teams = await response.json();

    return teams;

  } catch (error) {
    console.error("Error loading teams:", error);

    return [];
  }
}

async function loadResults(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/results`);

    if (!response.ok) {
      throw new Error("Could not load results");
    }

    results = await response.json();

    return results;

  } catch (error) {
    console.error("Error loading results:", error);

    return [];
  }
}

async function loadRewards(eventId) {
  try {
    const response = await fetch("/api/rewards");

    if (!response.ok) {
      throw new Error("Could not load rewards");
    }

    const allRewards = await response.json();

    rewards = allRewards.filter(
      (reward) => Number(reward.eventId) === Number(eventId)
    );

    return rewards;

  } catch (error) {
    console.error("Error loading rewards:", error);

    return [];
  }
}

async function loadCrests(eventId) {
  try {
    const response = await fetch(`/api/events/${eventId}/crests`);

    if (!response.ok) {
      throw new Error("Could not load crests");
    }

    crests = await response.json();

    return crests;

  } catch (error) {
    console.error("Error loading crests:", error);

    return [];
  }
}













let currentYear = 2026;
let currentMonth = 10;
let selectedDate = "2026-11-01";
let selectedEventId = null;

function createDateKey(year, month, day) {
  const monthText = String(month + 1).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");

  return `${year}-${monthText}-${dayText}`;
}

function formatDate(dateKey) {
  const [year, month, day] = dateKey.split("-");

  return `${month}/${day}/${year}`;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function eventOccursOnDate(event, dateKey) {
  return dateKey >= event.start && dateKey <= event.end;
}

function getEventsForDate(dateKey) {
  return events.filter((event) => eventOccursOnDate(event, dateKey));
}

function renderCalendar() {
  const calendarDays = document.getElementById("calendar-days");
  const calendarMonth = document.getElementById("calendar-month");

  calendarDays.innerHTML = "";

  const monthName = new Date(
    currentYear,
    currentMonth
  ).toLocaleString("default", {
    month: "long",
    year: "numeric"
  });

  calendarMonth.textContent = monthName;

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const numberOfDays = new Date(
    currentYear,
    currentMonth + 1,
    0
  ).getDate();

  for (let i = 0; i < firstDay; i++) {
    const emptyDay = document.createElement("div");
    emptyDay.className = "calendar-day empty";
    calendarDays.appendChild(emptyDay);
  }

  for (let day = 1; day <= numberOfDays; day++) {
    const dateKey = createDateKey(currentYear, currentMonth, day);
    const dayEvents = getEventsForDate(dateKey);

    const dayButton = document.createElement("button");
    dayButton.className = "calendar-day";

    if (dateKey === selectedDate) {
      dayButton.classList.add("selected-day");
    }

    dayButton.innerHTML = `
      <span class="day-number">${day}</span>

      <div class="calendar-event-dots">
        ${dayEvents.map(() => `<span class="event-dot"></span>`).join("")}
      </div>
    `;

    dayButton.addEventListener("click", () => {
      selectedDate = dateKey;

      const dayEvents = getEventsForDate(dateKey);

      if (dayEvents.length > 0) {
        selectedEventId = dayEvents[0].id;
      } else {
        selectedEventId = null;
      }

      renderCalendar();
      displayEventsForSelectedDate();

      if (dayEvents.length > 0) {
        displayEventDetails(dayEvents[0]);
      }
    });

    calendarDays.appendChild(dayButton);
  }
}

function displayEventsForSelectedDate() {
  const dayEventList = document.getElementById("day-event-list");
  const selectedDateTitle = document.getElementById("selected-date-title");

  selectedDateTitle.textContent = `Events on ${formatDate(selectedDate)}`;
  dayEventList.innerHTML = "";

  const dayEvents = getEventsForDate(selectedDate);

  if (dayEvents.length === 0) {
    dayEventList.innerHTML = `
      <p class="no-events">There are no events on this date.</p>
    `;

    document.getElementById("event-details").innerHTML = `
      <p>Select an event to view its details.</p>
    `;

    return;
  }

  dayEvents.forEach((event) => {
    const eventButton = document.createElement("button");
    eventButton.className = "day-event-button";

    if (event.id === selectedEventId) {
      eventButton.classList.add("selected-event");
    }

    eventButton.innerHTML = `
      <span>${event.name}</span>
      <span class="small-status">${event.status}</span>
    `;

    eventButton.addEventListener("click", () => {
      selectedEventId = event.id;
      displayEventsForSelectedDate();
      displayEventDetails(event);
    });

    dayEventList.appendChild(eventButton);
  });

  if (!selectedEventId || !dayEvents.some((event) => event.id === selectedEventId)) {
    selectedEventId = dayEvents[0].id;
    displayEventDetails(dayEvents[0]);
  }
}

async function displayEventDetails(event) {


  const eventDetails = document.getElementById("event-details");

  const eventObjectives = objectives.filter(
    (objective) => Number(objective.eventId) === Number(event.id)
  );

  const objectiveHTML = eventObjectives.length > 0
    ? eventObjectives.map((objective) => `
        <div class="objective">
            <div class="objective-row">
                <span>${objective.title}</span>
                <span>${objective.progress}%</span>
            </div>

            <div class="progress-track">
                <div
                    class="progress-fill"
                    style="width: ${objective.progress}%">
                </div>
            </div>

            <div class="objective-row">
                <span>${objective.current} / ${objective.target}</span>
                <span>${objective.status}</span>
            </div>
        </div>
    `).join("")
    : `<p>No objectives for this event.</p>`;

  eventDetails.innerHTML = `
    <h3>${event.name}</h3>

    <span class="detail-status">${event.status}</span>

    <div style="display: flex; gap: 10px; margin: 15px 0;">
      <button
        class="event-action-button edit-event-button"
        onclick="editEvent(${event.id})">
        Edit Event
      </button>

      <button
        class="event-action-button delete-event-button"
        onclick="deleteEvent(${event.id})">
        Delete Event
      </button>
    </div>
  
    <div class="detail-row">
      <strong>Mode</strong>
      <span>${event.type}</span>
    </div>

    <div class="detail-row">
      <strong>Duration</strong>
      <span>${formatDate(event.start)} ~ ${formatDate(event.end)}</span>
    </div>

    <div class="detail-row">
      <strong>Participation</strong>
      <span>${event.members}</span>
    </div>

    <div class="detail-block">
      <strong>Description</strong>
      <p>${event.description || "No description available."}</p>
    </div>

    <div class="detail-block">
      <strong>Objectives</strong>

      <div style="margin-top: 10px;">
        ${objectiveHTML}
      </div>
    </div>
  `;
  
}

document.getElementById("previous-month").addEventListener("click", () => {
  currentMonth--;

  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  }

  selectedEventId = null;
  renderCalendar();
  displayEventsForSelectedDate();
});

document.getElementById("next-month").addEventListener("click", () => {
  currentMonth++;

  if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  }

  selectedEventId = null;
  renderCalendar();
  displayEventsForSelectedDate();
});

function getTodayDateKey() {
  const today = new Date();

  return createDateKey(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
}

document.getElementById("today-button").addEventListener("click", () => {
  const today = new Date();

  currentYear = today.getFullYear();
  currentMonth = today.getMonth();
  selectedDate = getTodayDateKey();
  selectedEventId = null;

  renderCalendar();
  displayEventsForSelectedDate();
});

function openEventFromDashboard() {
  const parameters = new URLSearchParams(window.location.search);
  const eventId = parameters.get("event");

  if (!eventId) {
    return;
  }

  const selectedEvent = events.find((event) => event.id === eventId);

  if (!selectedEvent) {
    return;
  }

  selectedEventId = selectedEvent.id;

  if (selectedEvent.active) {
    selectedDate = getTodayDateKey();
  } else {
    selectedDate = selectedEvent.start;
  }

  const [year, month, day] = selectedDate
    .split("T")[0]
    .split("-")
    .map(Number);

  currentYear = year;
  currentMonth = month - 1;

  renderCalendar();
  displayEventsForSelectedDate();
  displayEventDetails(selectedEvent);
}

let editingEventId = null;

function editEvent(eventId) {
  const event = events.find(
    (item) => Number(item.id) === Number(eventId)
  );

  if (!event) {
    return;
  }

  editingEventId = eventId;

  document.getElementById("edit-event-name").value =
    event.name;
  
  document.getElementById("edit-event-description").value =
    event.description || "";  

  document.getElementById("edit-event-type").value =
    event.type;

  document.getElementById("edit-event-status").value =
    event.status;

  document.getElementById("edit-event-start").value =
    event.start;

  document.getElementById("edit-event-end").value =
    event.end;

  document.querySelector(
    "#edit-event-modal h2"
  ).textContent = "Edit Event";

  document
    .getElementById("edit-event-modal")
    .classList.add("open");
}

function closeEditEvent() {
  document
    .getElementById("edit-event-modal")
    .classList.remove("open");

  editingEventId = null;
}

async function deleteEvent(eventId) {
  const confirmed = confirm(
    "Are you sure you want to delete this event?"
  );

  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`/api/events/${eventId}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not delete event");
      return;
    }

    selectedEventId = null;

    await loadEvents();

  } catch (error) {
    console.error("Error deleting event:", error);
    alert("Could not delete event.");
  }
}

document
  .getElementById("edit-event-form")
  .addEventListener("submit", async function (event) {

    event.preventDefault();

    const eventData = {
      name: document.getElementById("edit-event-name").value,
      description: document.getElementById("edit-event-description").value,
      type: document.getElementById("edit-event-type").value,
      status: document.getElementById("edit-event-status").value,
      start: document.getElementById("edit-event-start").value,
      end: document.getElementById("edit-event-end").value
    };

    try {
      const url = editingEventId
        ? `/api/events/${editingEventId}`
        : "/api/events";

      const method = editingEventId
        ? "PUT"
        : "POST";

      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(eventData)
      });

      if (!response.ok) {
        throw new Error("Could not save event");
      }

      const result = await response.json();

      const savedEventId = editingEventId
        ? editingEventId
        : result.event_id;

      closeEditEvent();

      await loadEvents();

      const savedEvent = events.find(
        (item) =>
          Number(item.id) === Number(savedEventId)
      );

      if (savedEvent) {
        selectedEventId = savedEvent.id;
        selectedDate = savedEvent.start;

        const [year, month] =
          savedEvent.start.split("-").map(Number);

        currentYear = year;
        currentMonth = month - 1;

        renderCalendar();
        displayEventsForSelectedDate();
        displayEventDetails(savedEvent);
      }

    } catch (error) {
      console.error("Error saving event:", error);
      alert("Could not save event.");
    }
  });

function getDefaultDescription(eventType) {
  if (eventType === "Guild Duel") {
    return "Guild Duel is a competitive guild event where members contribute toward shared objectives and earn Crests for their performance.";
  }

  if (eventType === "Clashfronts") {
    return "Clashfronts is a guild-versus-guild event where members work together to compete against opposing guilds across multiple matchups.";
  }

  if (eventType === "Battle Drills") {
    return "Battle Drills is a cooperative guild event where members work together to defeat enemies and complete progression goals.";
  }

  return "";
}




function openCreateEvent() {
  editingEventId = null;

  document.getElementById("edit-event-name").value = "";
  document.getElementById("edit-event-type").value = "Guild Duel";
  document.getElementById("edit-event-status").value = "upcoming";

  const today = getTodayDateKey();

  document.getElementById("edit-event-start").value = today;
  document.getElementById("edit-event-end").value = today;

  document.querySelector(
    "#edit-event-modal h2"
  ).textContent = "Create Event";

  document
    .getElementById("edit-event-modal")
    .classList.add("open");
  
  const defaultType = "Guild Duel";

  document.getElementById("edit-event-type").value = defaultType;

  document.getElementById("edit-event-description").value =
    getDefaultDescription(defaultType);
}

document
  .getElementById("edit-event-type")
  .addEventListener("change", function () {

    if (editingEventId === null) {
      document.getElementById("edit-event-description").value =
        getDefaultDescription(this.value);
    }
  });


loadEvents();
loadObjectives();