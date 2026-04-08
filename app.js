const STORAGE_KEY = "migratory-habits-v1";

const form = document.querySelector("#habit-form");
const intentInput = document.querySelector("#habit-intent");
const energyInput = document.querySelector("#habit-energy");
const chaosInput = document.querySelector("#habit-chaos");
const windowInput = document.querySelector("#habit-window");
const speciesListEl = document.querySelector("#species-list");
const clearBtn = document.querySelector("#clear-all");
const clockStateEl = document.querySelector("#clock-state");
const canvas = document.querySelector("#habitat");
const ctx = canvas.getContext("2d");

let species = loadSpecies();
let focusId = species[0]?.id ?? null;
let animationTime = 0;

const windows = {
  dawn: { start: 5, end: 9, label: "Dawn" },
  day: { start: 10, end: 15, label: "Midday" },
  dusk: { start: 16, end: 20, label: "Dusk" },
  night: { start: 21, end: 25, label: "Night" },
};

form?.addEventListener("submit", (event) => {
  event.preventDefault();

  const intent = intentInput.value.trim();
  const energy = Number(energyInput.value);
  const chaos = Number(chaosInput.value);
  const window = windowInput.value;

  if (!intent || intent.length < 8) {
    return;
  }

  const dna = buildSpecies(intent, energy, chaos, window);
  species.unshift(dna);
  focusId = dna.id;

  if (species.length > 16) {
    species = species.slice(0, 16);
  }

  saveSpecies(species);
  renderSpeciesList();
  form.reset();
  energyInput.value = "6";
  chaosInput.value = "4";
});

clearBtn?.addEventListener("click", () => {
  species = [];
  focusId = null;
  saveSpecies(species);
  renderSpeciesList();
});

speciesListEl?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const card = target.closest("[data-id]");
  if (!card) {
    return;
  }

  const id = card.getAttribute("data-id");
  if (!id) {
    return;
  }

  if (target.matches("button[data-action='remove']")) {
    species = species.filter((item) => item.id !== id);
    if (focusId === id) {
      focusId = species[0]?.id ?? null;
    }
    saveSpecies(species);
    renderSpeciesList();
    return;
  }

  focusId = id;
  renderSpeciesList();
});

function hashText(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash +=
      (hash << 1) +
      (hash << 4) +
      (hash << 7) +
      (hash << 8) +
      (hash << 24);
  }
  return hash >>> 0;
}

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeName(seedRand) {
  const starts = [
    "Aero",
    "Brine",
    "Cinder",
    "Drift",
    "Ember",
    "Flux",
    "Glim",
    "Harbor",
    "Iris",
    "Juno",
    "Kite",
    "Lumen",
    "Myco",
    "Nettle",
    "Orbit",
    "Pulse",
    "Quill",
    "Rune",
    "Sol",
    "Tidal",
    "Umbra",
    "Vega",
  ];
  const ends = [
    "fin",
    "bloom",
    "mane",
    "fowl",
    "coil",
    "wisp",
    "whorl",
    "drift",
    "beast",
    "spore",
    "kind",
    "trace",
    "moth",
    "ridge",
  ];

  const start = starts[Math.floor(seedRand() * starts.length)];
  const end = ends[Math.floor(seedRand() * ends.length)];
  return `${start}${end}`;
}

function buildSpecies(intent, energy, chaos, window) {
  const source = `${intent}|${energy}|${chaos}|${window}`;
  const seed = hashText(source);
  const rng = seeded(seed);

  const hue = Math.floor(rng() * 360);
  const hue2 = (hue + 50 + Math.floor(rng() * 90)) % 360;
  const hue3 = (hue + 170 + Math.floor(rng() * 120)) % 360;

  return {
    id: `${Date.now()}-${Math.floor(rng() * 100000)}`,
    name: makeName(rng),
    intent,
    energy,
    chaos,
    window,
    seed,
    createdAt: new Date().toISOString(),
    arms: 3 + Math.floor(rng() * 8),
    wobble: 12 + rng() * 46,
    radius: 22 + rng() * 58,
    orbit: 45 + rng() * 140,
    drift: 0.25 + rng() * 1.15,
    pulse: 0.5 + rng() * 1.5,
    sat: 54 + Math.floor(rng() * 26),
    light: 46 + Math.floor(rng() * 15),
    colors: [
      `hsl(${hue} 88% 60%)`,
      `hsl(${hue2} 82% 58%)`,
      `hsl(${hue3} 78% 66%)`,
    ],
  };
}

function saveSpecies(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadSpecies() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
}

function nowState() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const inWindow = Object.entries(windows)
    .filter(([, value]) => hour >= value.start && hour <= value.end)
    .map(([key]) => key);

  const date = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return {
    hour,
    date,
    inWindow,
    circadianPulse: (Math.sin((hour / 24) * Math.PI * 2 - Math.PI / 2) + 1) / 2,
  };
}

function windowBoost(speciesEntry, state) {
  if (state.inWindow.includes(speciesEntry.window)) {
    return 1.35;
  }
  return 0.85;
}

function drawBackground(state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const hueShift = Math.floor(state.circadianPulse * 36);

  gradient.addColorStop(0, `hsl(${205 + hueShift} 58% 11%)`);
  gradient.addColorStop(1, `hsl(${219 + hueShift} 62% 7%)`);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 120; i += 1) {
    const x = ((i * 91.7 + animationTime * 18) % (canvas.width + 200)) - 100;
    const y = ((i * 53.1 + animationTime * 9) % (canvas.height + 150)) - 75;
    const glow = 0.02 + (i % 8) * 0.01;

    ctx.fillStyle = `rgba(150, 208, 255, ${glow})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpecies(speciesEntry, index, total, state, focus) {
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;

  const orbitAngle =
    (animationTime * speciesEntry.drift + index * (Math.PI * 2) / Math.max(1, total)) %
    (Math.PI * 2);

  const driftRadius = speciesEntry.orbit * (0.7 + speciesEntry.chaos / 15);
  const boost = windowBoost(speciesEntry, state);

  const x = centerX + Math.cos(orbitAngle) * driftRadius;
  const y =
    centerY +
    Math.sin(orbitAngle * (1.1 + speciesEntry.chaos * 0.03)) *
      (driftRadius * 0.45 + index * 5);

  const pulse =
    1 +
    Math.sin(animationTime * (speciesEntry.pulse * boost) + index) *
      (speciesEntry.energy / 48);

  const scale = pulse * (focus ? 1.2 : 1);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(orbitAngle * 0.4);

  const radial = ctx.createRadialGradient(0, 0, 4, 0, 0, speciesEntry.radius * scale * 1.6);
  radial.addColorStop(0, speciesEntry.colors[0]);
  radial.addColorStop(0.6, speciesEntry.colors[1]);
  radial.addColorStop(1, "rgba(8, 13, 22, 0)");
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(0, 0, speciesEntry.radius * scale * 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = speciesEntry.colors[2];
  ctx.lineWidth = focus ? 2 : 1.2;
  ctx.beginPath();

  const points = 72;
  for (let i = 0; i <= points; i += 1) {
    const t = (i / points) * Math.PI * 2;
    const wobble = Math.sin(t * speciesEntry.arms + animationTime * speciesEntry.drift) *
      speciesEntry.wobble *
      (0.18 + speciesEntry.chaos / 18);

    const r = speciesEntry.radius * scale + wobble;
    const px = Math.cos(t) * r;
    const py = Math.sin(t) * r;

    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.stroke();

  if (focus) {
    ctx.fillStyle = "rgba(255, 209, 102, 0.95)";
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPulseRing(state) {
  const r = 115 + state.circadianPulse * 60;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.strokeStyle = `rgba(255, 138, 53, ${0.16 + state.circadianPulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -animationTime * 20;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function animate() {
  const state = nowState();
  animationTime += 0.016;

  clockStateEl.textContent = `Local time: ${state.date} | Circadian pulse ${Math.round(
    state.circadianPulse * 100,
  )}%`;

  drawBackground(state);
  drawPulseRing(state);

  const sorted = [...species].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  sorted.forEach((entry, index) => {
    drawSpecies(entry, index, sorted.length, state, entry.id === focusId);
  });

  requestAnimationFrame(animate);
}

function chipForWindow(value) {
  return windows[value]?.label ?? value;
}

function renderSpeciesList() {
  if (!speciesListEl) {
    return;
  }

  if (species.length === 0) {
    speciesListEl.innerHTML = `
      <li class="card">
        <div class="card-head">
          <span class="card-title">No species yet</span>
          <span class="card-meta">seed the ecosystem</span>
        </div>
        <p>Create one habit species above to begin the simulation.</p>
      </li>
    `;
    return;
  }

  speciesListEl.innerHTML = species
    .map((entry) => {
      const selected = entry.id === focusId;
      return `
        <li class="card" data-id="${entry.id}" style="border-color:${selected ? "rgba(255, 209, 102, 0.75)" : "rgba(255,255,255,0.14)"};">
          <div class="card-head">
            <span class="card-title">${entry.name}</span>
            <span class="card-meta">${chipForWindow(entry.window)} | E${entry.energy} / C${entry.chaos}</span>
          </div>
          <p>${escapeHtml(entry.intent)}</p>
          <span class="card-meta">DNA-${String(entry.seed).slice(-6)} | Arms ${entry.arms}</span>
          <br />
          <button data-action="remove" type="button">Cull species</button>
        </li>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

renderSpeciesList();
animate();
