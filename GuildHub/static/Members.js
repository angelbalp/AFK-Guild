let members = [];
let selectedMember = null;
let selectedContributionEvent = null;
let editingMemberId = null;

const contributionEvents = [
  { id: "clashfronts", name: "Clashfronts", image: "/static/images/Battle_Mode_Clashfronts.png", weeklyPoints: [5200, 6800, 7600, 8500, 9400, 10800] },
  { id: "guild-duel", name: "Guild Duel", image: "/static/images/Battle_Mode_Guild_Duel.png", weeklyPoints: [4300, 5900, 6700, 7900, 8600, 9800] },
  { id: "battle-drills", name: "Battle Drills", image: "/static/images/Battle_Drill_Mode_Card.png", weeklyPoints: [3000, 4100, 5300, 6200, 7500, 8900] }
];

let allEvents = [];

async function loadAllEvents() {
  const response = await fetch("/api/events");

  if (!response.ok) {
    throw new Error("Could not load events");
  }

  allEvents = await response.json();
}

function sixWeeks(values, fallback = 0) {
  return Array.isArray(values) && values.length === 6
    ? values.map((value) => Number(value) || 0)
    : Array(6).fill(fallback);
}

function formatEventDuration(start, end) {
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);

  const startText = startDate.toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric"
  });

  const endText = endDate.toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric"
  });

  return `${startText}-${endText}`;
}

function getEventGraphLabels(modeKey) {
  const modeNames = {
    clashfronts: "Clashfronts",
    "guild-duel": "Guild Duel",
    "battle-drills": "Battle Drills"
  };

  const events = allEvents
    .filter((event) => event.type === modeNames[modeKey])
    .sort((first, second) =>
      first.start.localeCompare(second.start)
    );

  const latestSixEvents = events.slice(-6);

  const labels = latestSixEvents.map((event) =>
    formatEventDuration(event.start, event.end)
  );

  return [
    ...Array(6 - labels.length).fill("n/a"),
    ...labels
  ];
}

function calculateTotalPoints(property, graphLabels) {
  return Array.from({ length: 6 }, (_, index) => {
    const total = members.reduce((sum, member) => {
      const value = Number(member[property]?.[index] || 0);

      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);

    return {
      week: graphLabels[index],
      points: total
    };
  });
}

function setPointInputs(selector, values) {
  const inputs = document.querySelectorAll(selector);
  const points = sixWeeks(values);

  inputs.forEach((input, index) => {
    input.value = points[index];
  });
}

function getPointInputs(selector) {
  return [...document.querySelectorAll(selector)].map(
    (input) => Number(input.value) || 0
  );
}

function normalizeMember(member, index) {
  const activePoints = sixWeeks(member.activePoints);

  console.table(
    members.map((member) => ({
      name: member.name,
      active: member.activePoints,
      clashfronts: member.clashfrontsContributionPoints,
      guildDuel: member.guildDuelContributionPoints,
      battleDrills: member.battleDrillsContributionPoints
    }))
  );

  return {
    ...member,
    id: member.id,
    name: member.name || `Player ${index + 1}`,
    username: member.username || "",
    image: member.image || "/static/images/player-placeholder.png",
    role: member.role || "member",
    server: member.server || "",
    status: member.status || "active",
    level: Number(member.level) || 1,

    activePoints: activePoints,
    weeklyPoints: activePoints,

    clashfrontsContributionPoints: sixWeeks(
      member.clashfrontContributionPoints
    ),

    guildDuelContributionPoints: sixWeeks(
      member.guildDuelContributionPoints
    ),

    battleDrillsContributionPoints: sixWeeks(
      member.battleDrillsContributionPoints
    )
  };
}
async function loadMembers() {
  const membersGrid = document.getElementById("members-grid");

  try {
    const response = await fetch("/api/members");

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Could not load members (${response.status}): ${errorText}`
      );
    }

    const data = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
      membersGrid.innerHTML = `
        <p class="empty-message">
          No guild members found.
        </p>
      `;
      return;
    }

    members = data.map(normalizeMember);

    selectedMember = null;
    selectedContributionEvent = null;

    displayMembers();
    drawActiveGraph();

  } catch (error) {
    console.error("Error loading members:", error);

    membersGrid.innerHTML = `
      <p class="error-message">
        ${error.message}
      </p>
    `;
  }
}

function displayMembers() {
  const membersGrid = document.getElementById("members-grid");
  if (!membersGrid) return;
  membersGrid.innerHTML = "";

  members.forEach((member) => {
    const card = document.createElement("div");
    card.className = "member-card";
    const role = member.role.charAt(0).toUpperCase() + member.role.slice(1);

    card.innerHTML = `
      <img class="member-image" src="${member.image}" alt="${member.name}">
      <div class="member-info">
        <div class="member-name">${member.name}</div>
        <div class="member-username">${member.username}</div>
        <div class="member-role">${role}</div>
        <div class="member-points">${member.server || "Server not set"}</div>
        <div class="member-points">Active Points: ${Number(member.activePoints.at(-1) || 0).toLocaleString()}</div>
      </div>
      <div class="member-actions">
        <span class="member-level ${member.status === "inactive" ? "member-inactive" : ""}">Level ${member.level}</span>
        <span class="member-status">${member.status}</span>
        <button type="button" class="event-action-button edit-event-button">Edit</button>
        <button type="button" class="event-action-button delete-event-button">Delete</button>
      </div>
    `;

    card.querySelector(".edit-event-button").addEventListener("click", (event) => {
      event.stopPropagation();
      editMember(member.id);
    });

    card.querySelector(".delete-event-button").addEventListener("click", (event) => {
      event.stopPropagation();
      deleteMember(member.id);
    });

    card.addEventListener("click", () => {
      document.querySelectorAll(".member-card").forEach((item) => item.classList.remove("selected-member"));
      selectedMember = selectedMember === member ? null : member;
      if (selectedMember) card.classList.add("selected-member");
      selectedContributionEvent ? drawSelectedGraph() : drawActiveGraph();
    });

    membersGrid.appendChild(card);
  });
}

function displayContributionEvents() {
  const eventSelector = document.getElementById("event-selector");
  if (!eventSelector) return;
  eventSelector.innerHTML = "";

  contributionEvents.forEach((event) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "contribution-event-card";
    card.style.backgroundImage = `linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.55)),url("${event.image}")`;
    card.innerHTML = `<span>${event.name}</span>`;

    card.addEventListener("click", () => {
      if (selectedContributionEvent === event) {
        selectedContributionEvent = null;
        card.classList.remove("selected-event");
        drawActiveGraph();
        return;
      }

      document.querySelectorAll(".contribution-event-card").forEach((item) => item.classList.remove("selected-event"));
      selectedContributionEvent = event;
      card.classList.add("selected-event");
      drawSelectedGraph();
    });

    eventSelector.appendChild(card);
  });
}

function openMemberModal() {
  editingMemberId = null;

  const modal = document.getElementById("member-modal");
  const forms = document.querySelector(".member-modal-forms");

  modal.classList.remove("points-edit-mode");
  forms.classList.remove("editing-points");

  document.getElementById("member-username").value = "";
  document.getElementById("member-name").value = "";
  document.getElementById("member-server").value = "";
  document.getElementById("member-role").value = "member";
  document.getElementById("member-status").value = "active";

  setPointInputs(".active-point", []);
  setPointInputs(".clashfront-point", []);
  setPointInputs(".guild-duel-point", []);
  setPointInputs(".battle-drills-point", []);

  modal.classList.add("open");
}

function editMember(memberId) {
  const member = members.find(
    (item) => Number(item.id) === Number(memberId)
  );

  if (!member) return;

  editingMemberId = memberId;

  document
    .getElementById("member-modal")
    .classList.add("points-edit-mode");

  document
    .querySelector(".member-modal-forms")
    .classList.add("editing-points");

  document.getElementById("member-username").value =
    member.username || "";
  document.getElementById("member-name").value =
    member.name || "";
  document.getElementById("member-server").value =
    member.server || "";
  document.getElementById("member-role").value =
    member.role || "member";
  document.getElementById("member-status").value =
    member.status || "active";

  setPointInputs(".active-point", member.activePoints);
  setPointInputs(
    ".clashfront-point",
    member.clashfrontContributionPoints
  );
  setPointInputs(
    ".guild-duel-point",
    member.guildDuelContributionPoints
  );
  setPointInputs(
    ".battle-drills-point",
    member.battleDrillsContributionPoints
  );

  document.getElementById("member-modal").classList.add("open");
}

async function saveMember(event) {
  event.preventDefault();
  const memberData = new FormData();
  memberData.append("username", document.getElementById("member-username").value.trim());
  memberData.append("name", document.getElementById("member-name").value.trim());
  memberData.append("server", document.getElementById("member-server").value.trim());
  memberData.append("role", document.getElementById("member-role").value);
  memberData.append("status", document.getElementById("member-status").value);

  const imageInput = document.getElementById("member-image");
  if (imageInput && imageInput.files.length > 0) {
    memberData.append("image", imageInput.files[0]);
  }

  const url = editingMemberId ? `/api/members/${editingMemberId}` : "/api/members";

  try {
    const response = await fetch(url, {
      method: editingMemberId ? "PUT" : "POST",
      body: memberData
    });
    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not save member.");
      return;
    }

    closeMemberModal();
    if (imageInput) imageInput.value = "";
    await loadMembers();
  } catch (error) {
    console.error("Error saving member:", error);
    alert("Could not save member.");
  }
}

async function saveMemberPoints(event) {
  event.preventDefault();

  if (!editingMemberId) {
    alert("Please edit an existing member first.");
    return;
  }

  const pointsData = {
    activePoints: getPointInputs(".active-point"),
    clashfrontPoints: getPointInputs(".clashfront-point"),
    guildDuelPoints: getPointInputs(".guild-duel-point"),
    battleDrillsPoints: getPointInputs(".battle-drills-point")
  };

  try {
    const response = await fetch(
      `/api/members/${editingMemberId}/points`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(pointsData)
      }
    );

    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not save points.");
      return;
    }

    const updatedMemberId = editingMemberId;

    await loadMembers();

    const updatedMember = members.find(
      (member) => Number(member.id) === Number(updatedMemberId)
    );

    if (updatedMember) {
      editMember(updatedMemberId);
    }

    alert("Points updated successfully.");

  } catch (error) {
    console.error("Error saving points:", error);
    alert("Could not save points.");
  }
}

document
  .getElementById("member-points-form")
  .addEventListener("submit", saveMemberPoints);

async function deleteMember(memberId) {
  if (!confirm("Are you sure you want to delete this member?")) return;

  try {
    const response = await fetch(`/api/members/${memberId}`, { method: "DELETE" });
    const result = await response.json();

    if (!response.ok) {
      alert(result.error || "Could not delete member.");
      return;
    }

    await loadMembers();
  } catch (error) {
    console.error("Error deleting member:", error);
    alert("Could not delete member.");
  }
}

function getActivePointDates() {
  const currentMonday = getMonday();

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(currentMonday);
    date.setDate(currentMonday.getDate() - (5 - index) * 7);

    return formatGraphDate(date);
  });
}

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

function parseLocalDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatGraphDate(date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });
}

function getMonday(date = new Date()) {
  const monday = new Date(date);
  const day = monday.getDay();

  const daysSinceMonday = day === 0 ? 6 : day - 1;
  monday.setDate(monday.getDate() - daysSinceMonday);
  monday.setHours(0, 0, 0, 0);

  return monday;
}

function getEventPointDates(startDate, endDate) {
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  const dates = [];

  const current = new Date(start);

  while (current <= end) {
    dates.push(formatGraphDate(current));
    current.setDate(current.getDate() + 1);
  }

  const latestSixDates = dates.slice(-6);

  return [
    ...Array(6 - latestSixDates.length).fill("n/a"),
    ...latestSixDates
  ];
}

function drawActiveGraph() {
  const graphLabels = getActivePointDates();

  const totalData = calculateTotalPoints(
  "weeklyPoints",
  graphLabels
  );

  const memberData = selectedMember
    ? selectedMember.weeklyPoints.map((points, index) => ({
        week: graphLabels[index],
        points
      }))
    : null;

  drawChart(
    totalData,
    memberData,
    selectedMember
      ? `Active Points: Total Guild vs. ${selectedMember.name}`
      : "Total Active Points Over Time",
    "Total Guild Active Points",
    selectedMember ? selectedMember.name : null
  );
}

function drawSelectedGraph() {
  if (!selectedContributionEvent) {
    drawActiveGraph();
    return;
  }

  const property = {
    clashfronts: "clashfrontsContributionPoints",
    "guild-duel": "guildDuelContributionPoints",
    "battle-drills": "battleDrillsContributionPoints"
  }[selectedContributionEvent.id];

  const graphLabels = getEventGraphLabels(
    selectedContributionEvent.id
  );

  const totalData = calculateTotalPoints(
    property,
    graphLabels
  );

  const memberData = selectedMember
    ? selectedMember[property].map((points, index) => ({
        week: graphLabels[index],
        points
      }))
    : null;

  drawChart(
    totalData,
    memberData,
    `${selectedContributionEvent.name} Contribution Points`,
    "Total Contribution",
    selectedMember ? selectedMember.name : null
  );
}

function drawChart(totalData, memberData, title, totalLabel, memberLabel) {
  const canvas = document.getElementById("points-chart");
  if (!canvas) return;

  const container = canvas.parentElement;
  const width = Math.max(container.clientWidth - 48, 300);
  const height = 360;
  const ratio = window.devicePixelRatio || 1;
  const context = canvas.getContext("2d");
  const padding = { top: 30, right: 20, bottom: 50, left: 65 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const values = totalData.concat(memberData || []).map((item) => item.points);
  const graphMax = Math.max(1000, Math.ceil(Math.max(...values) / 1000) * 1000);
  const x = (index, length) => padding.left + (length === 1 ? chartWidth / 2 : index / (length - 1) * chartWidth);
  const y = (value) => padding.top + chartHeight - value / graphMax * chartHeight;

  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.font = "10px Arial";
  context.textAlign = "right";
  context.fillStyle = "#78909c";
  context.strokeStyle = "#dce3e8";

  const numberOfLabels = 6;
  const tickStep = Math.max(
    1000,
    Math.ceil(graphMax / numberOfLabels / 1000) * 1000
  );

  for (let value = 0; value <= graphMax; value += tickStep) {
    context.beginPath();
    context.moveTo(padding.left, y(value));
    context.lineTo(width - padding.right, y(value));
    context.stroke();

    context.fillText(
      value.toLocaleString(),
      padding.left - 10,
      y(value) + 4
    );
  }

  function drawLine(data, color, offset) {
    const points = data.map((item, index) => ({ x: x(index, data.length), y: y(item.points), value: item.points }));
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
    context.stroke();
    points.forEach((point) => {
      context.beginPath();
      context.arc(point.x, point.y, 5, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
      context.fillStyle = "#37474f";
      context.textAlign = "center";
      context.fillText(point.value.toLocaleString(), point.x, point.y + offset);
    });
  }

  drawLine(totalData, "#1976d2", -12);
  if (memberData) drawLine(memberData, "#e76f00", 20);

  context.fillStyle = "#78909c";
  totalData.forEach((item, index) => context.fillText(item.week, x(index, totalData.length), height - 18));

  document.getElementById("chart-title").textContent = title;
  document.getElementById("chart-legend").innerHTML = `
    <span class="legend-item"><span class="legend-color total-color"></span>${totalLabel}</span>
    ${memberLabel ? `<span class="legend-item"><span class="legend-color player-color"></span>${memberLabel}</span>` : ""}
  `;
  document.getElementById("point-summary").innerHTML = `
    <div class="point-summary-item"><span>${totalLabel}</span><strong>${totalData.at(-1).points.toLocaleString()} pts</strong></div>
    ${memberData ? `<div class="point-summary-item player-summary"><span>${memberLabel}</span><strong>${memberData.at(-1).points.toLocaleString()} pts</strong></div>` : ""}
  `;
}

const memberForm = document.getElementById("member-form");
if (memberForm) memberForm.addEventListener("submit", saveMember);

async function initializePage() {
  await loadAllEvents();
  await loadMembers();
  displayContributionEvents();
}

initializePage();

window.addEventListener("resize", () => {
  selectedContributionEvent ? drawSelectedGraph() : drawActiveGraph();
});

function closeMemberModal() {
  const modal = document.getElementById("member-modal");
  const forms = document.querySelector(".member-modal-forms");

  modal.classList.remove("open", "points-edit-mode");

  if (forms) {
    forms.classList.remove("editing-points");
  }

  const memberForm = document.getElementById("member-form");
  const pointsForm = document.getElementById("member-points-form");

  if (memberForm) memberForm.reset();
  if (pointsForm) pointsForm.reset();

  editingMemberId = null;
}