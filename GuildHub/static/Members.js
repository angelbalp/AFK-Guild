let members = [];
let selectedMember = null;
let selectedContributionEvent = null;
let editingMemberId = null;

const contributionEvents = [
  { id: "clashfronts", name: "Clashfronts", image: "/static/images/Battle_Mode_Clashfronts.png", weeklyPoints: [5200, 6800, 7600, 8500, 9400, 10800] },
  { id: "guild-duel", name: "Guild Duel", image: "/static/images/Battle_Mode_Guild_Duel.png", weeklyPoints: [4300, 5900, 6700, 7900, 8600, 9800] },
  { id: "battle-drills", name: "Battle Drills", image: "/static/images/Battle_Drill_Mode_Card.png", weeklyPoints: [3000, 4100, 5300, 6200, 7500, 8900] }
];

const weeklyActivePoints = [4200, 5600, 7100, 6800, 8300, 9700].map((points, index) => ({
  week: `Week ${index + 1}`,
  points
}));

function sixWeeks(values, fallback = 0) {
  return Array.isArray(values) && values.length === 6
    ? values.map((value) => Number(value) || 0)
    : Array(6).fill(fallback);
}

function normalizeMember(member, index) {
  const activePoints = Number(member.activePoints) || 0;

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
    activePoints,
    weeklyPoints: sixWeeks(member.weeklyPoints, activePoints),
    clashfrontsContributionPoints: sixWeeks(member.clashfrontsContributionPoints),
    guildDuelContributionPoints: sixWeeks(member.guildDuelContributionPoints),
    battleDrillsContributionPoints: sixWeeks(member.battleDrillsContributionPoints)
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
        <div class="member-points">Active Points: ${member.activePoints.toLocaleString()}</div>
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
  document.getElementById("member-modal-title").textContent = "Add Member";
  document.getElementById("member-username").value = "";
  document.getElementById("member-name").value = "";
  document.getElementById("member-server").value = "";
  document.getElementById("member-role").value = "member";
  document.getElementById("member-status").value = "active";
  document.getElementById("member-modal").classList.add("open");
}

function closeMemberModal() {
  document.getElementById("member-modal").classList.remove("open");
  editingMemberId = null;
}

function editMember(memberId) {
  const member = members.find((item) => Number(item.id) === Number(memberId));
  if (!member) return;

  editingMemberId = memberId;
  document.getElementById("member-modal-title").textContent = "Edit Member";
  document.getElementById("member-username").value = member.username || "";
  document.getElementById("member-name").value = member.name || "";
  document.getElementById("member-server").value = member.server || "";
  document.getElementById("member-role").value = member.role || "member";
  document.getElementById("member-status").value = member.status || "active";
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

function drawActiveGraph() {
  const memberData = selectedMember
    ? selectedMember.weeklyPoints.map((points, index) => ({ week: `Week ${index + 1}`, points }))
    : null;

  drawChart(
    weeklyActivePoints,
    memberData,
    selectedMember ? `Active Points: Total Guild vs. ${selectedMember.name}` : "Total Active Points Over Time",
    "Total Guild Active Points",
    selectedMember ? selectedMember.name : null
  );
}

function drawSelectedGraph() {
  if (!selectedContributionEvent) {
    drawActiveGraph();
    return;
  }

  const totalData = selectedContributionEvent.weeklyPoints.map((points, index) => ({ week: `Week ${index + 1}`, points }));
  const property = {
    clashfronts: "clashfrontsContributionPoints",
    "guild-duel": "guildDuelContributionPoints",
    "battle-drills": "battleDrillsContributionPoints"
  }[selectedContributionEvent.id];

  const memberData = selectedMember && selectedMember[property]
    ? selectedMember[property].map((points, index) => ({ week: `Week ${index + 1}`, points }))
    : null;

  drawChart(totalData, memberData, `${selectedContributionEvent.name} Contribution Points`, "Total Contribution", selectedMember ? selectedMember.name : null);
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
  context.font = "12px Arial";
  context.textAlign = "right";
  context.fillStyle = "#78909c";
  context.strokeStyle = "#dce3e8";

  for (let value = 0; value <= graphMax; value += 1000) {
    context.beginPath();
    context.moveTo(padding.left, y(value));
    context.lineTo(width - padding.right, y(value));
    context.stroke();
    context.fillText(value.toLocaleString(), padding.left - 10, y(value) + 4);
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

displayContributionEvents();
loadMembers();

window.addEventListener("resize", () => {
  selectedContributionEvent ? drawSelectedGraph() : drawActiveGraph();
});
