import API_KEYS from "./config.js";
import { getAssetForAnimal } from "./assetMap.js";

const NYC_CENTER = [-74.006, 40.7128];
const NYC_TIMEZONE = "America/New_York";

const summaryEl = document.getElementById("layer-summary");
const statusEl = document.getElementById("panel-status");
const buttons = Array.from(document.querySelectorAll(".layer-toggle"));
const buttonMap = Object.fromEntries(
  buttons.map((button) => [button.dataset.layer, button])
);

const buildLayerUrl = (baseUrl) => {
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}$$app_token=${encodeURIComponent(API_KEYS.socrata)}`;
};

const layerState = {
  blackMarket: {
    label: "The Black Market",
    isActive: false,
    url: buildLayerUrl(
      "https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=(complaint_type='Illegal Animal Kept as Pet' OR complaint_type='Illegal Animal Sold') AND latitude IS NOT NULL&$limit=1000"
    ),
    markers: [],
    requestId: 0
  },
  swarms: {
    label: "The Swarms",
    isActive: false,
    url: buildLayerUrl(
      "https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=complaint_type='Harboring Bees/Wasps' AND latitude IS NOT NULL&$limit=1000"
    ),
    markers: [],
    requestId: 0
  },
  safari: {
    label: "Urban Safari",
    isActive: false,
    url: buildLayerUrl(
      "https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=complaint_type='Animal in a Park' AND descriptor!='Animal Waste' AND latitude IS NOT NULL&$limit=1000"
    ),
    markers: [],
    requestId: 0
  },
  roadkill: {
    label: "Roadkill Radar",
    isActive: false,
    url: buildLayerUrl(
      "https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=complaint_type='Dead Animal' AND latitude IS NOT NULL&$limit=1000"
    ),
    markers: [],
    requestId: 0
  }
};

mapboxgl.accessToken = API_KEYS.mapbox;

const map = new mapboxgl.Map({
  container: "map",
  style: "mapbox://styles/mapbox/dark-v11",
  center: NYC_CENTER,
  zoom: 10,
  attributionControl: false,
  antialias: true
});

map.addControl(new mapboxgl.NavigationControl(), "top-right");
map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-right");

map.on("load", () => {
  setButtonsEnabled(true);
  setStatus("Choose one or more layers to illuminate the city grid.");
});

map.on("error", () => {
  setStatus("Mapbox hit a snag while loading the basemap.");
});

buttons.forEach((button) => {
  button.addEventListener("click", () => toggleLayer(button.dataset.layer));
});

updateSummary();

async function toggleLayer(layerKey) {
  const layer = layerState[layerKey];

  if (!layer) {
    return;
  }

  if (layer.isActive) {
    deactivateLayer(layerKey);
    return;
  }

  await activateLayer(layerKey);
}

async function activateLayer(layerKey) {
  const layer = layerState[layerKey];
  const button = buttonMap[layerKey];
  const requestId = layer.requestId + 1;

  layer.isActive = true;
  layer.requestId = requestId;

  updateButtonState(button, { active: true, loading: true });
  updateSummary();
  setStatus(`Loading ${layer.label}...`);

  try {
    const response = await fetch(layer.url);

    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    const rows = await response.json();

    if (!layer.isActive || layer.requestId !== requestId) {
      return;
    }

    const freshMarkers = [];

    for (const row of rows) {
      if (!layer.isActive || layer.requestId !== requestId) {
        clearMarkers(freshMarkers);
        return;
      }

      const marker = createMarker(row, layerKey);

      if (marker) {
        freshMarkers.push(marker);
      }
    }

    layer.markers = freshMarkers;
    updateButtonState(button, { active: true, loading: false });
    updateSummary();

    if (freshMarkers.length === 0) {
      setStatus(`${layer.label} is active, but this pull returned no mappable incidents.`);
      return;
    }

    setStatus(`${layer.label} mapped ${freshMarkers.length} incidents.`);
  } catch (error) {
    if (layer.requestId !== requestId) {
      return;
    }

    console.error(`Failed to load ${layer.label}:`, error);
    layer.isActive = false;
    layer.requestId += 1;
    clearMarkers(layer.markers);
    layer.markers = [];
    updateButtonState(button, { active: false, loading: false });
    updateSummary();
    setStatus(`Unable to load ${layer.label}. Check the network or API token and try again.`);
  }
}

function deactivateLayer(layerKey) {
  const layer = layerState[layerKey];
  const button = buttonMap[layerKey];

  if (!layer) {
    return;
  }

  layer.isActive = false;
  layer.requestId += 1;
  clearMarkers(layer.markers);
  layer.markers = [];

  updateButtonState(button, { active: false, loading: false });
  updateSummary();

  const activeLayers = getActiveLayerCount();

  if (activeLayers === 0) {
    setStatus("All layers muted. Toggle a category to repopulate the map.");
    return;
  }

  setStatus(`${layer.label} hidden. ${activeLayers} layer${activeLayers === 1 ? "" : "s"} still active.`);
}

function createMarker(row, layerKey) {
  const latitude = Number.parseFloat(row.latitude);
  const longitude = Number.parseFloat(row.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const asset = getAssetForAnimal(row.descriptor);
  const emoji =
    typeof asset === "string"
      ? asset
      : asset?.content || asset?.emoji || (layerKey === "swarms" ? "🐝" : "🐾");

  const markerEl = document.createElement("div");
  markerEl.className = `animal-marker layer-${layerKey}`;
  markerEl.textContent = emoji;
  markerEl.setAttribute("role", "img");
  markerEl.setAttribute("aria-label", row.descriptor || "Animal incident");

  const popup = new mapboxgl.Popup({
    offset: 18,
    closeButton: true,
    maxWidth: "320px"
  }).setHTML(buildPopupMarkup(row));

  return new mapboxgl.Marker({
    element: markerEl,
    anchor: "center"
  })
    .setLngLat([longitude, latitude])
    .setPopup(popup)
    .addTo(map);
}

function buildPopupMarkup(row) {
  const complaintType = escapeHtml(row.complaint_type || "Animal Incident");
  const descriptor = escapeHtml(row.descriptor || "Unspecified animal activity");
  const reported = escapeHtml(formatDate(row.created_date));
  const address = row.incident_address
    ? `
      <div>
        <span class="popup-field-label">Address</span>
        <div class="popup-field-value">${escapeHtml(row.incident_address)}</div>
      </div>
    `
    : "";
  const notes = escapeHtml(
    row.resolution_description || "No resolution notes were recorded for this incident."
  );

  return `
    <article class="popup-card">
      <p class="popup-field-label">${complaintType}</p>
      <h2 class="popup-title">${descriptor}</h2>
      <div class="popup-data">
        <div>
          <span class="popup-field-label">Reported</span>
          <div class="popup-field-value">${reported}</div>
        </div>
        ${address}
      </div>
      <p class="popup-notes">${notes}</p>
    </article>
  `;
}

function formatDate(value) {
  if (!value) {
    return "Unknown date";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: NYC_TIMEZONE
  }).format(date);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

function clearMarkers(markers) {
  markers.forEach((marker) => marker.remove());
}

function updateButtonState(button, { active, loading }) {
  if (!button) {
    return;
  }

  button.classList.toggle("is-active", active);
  button.classList.toggle("is-loading", loading);
  button.setAttribute("aria-pressed", String(active));
}

function updateSummary() {
  summaryEl.textContent = `Active Layers: ${getActiveLayerCount()} | Total Animals Mapped: ${getMappedAnimalCount()}`;
}

function getActiveLayerCount() {
  return Object.values(layerState).filter((layer) => layer.isActive).length;
}

function getMappedAnimalCount() {
  return Object.values(layerState).reduce(
    (count, layer) => count + layer.markers.length,
    0
  );
}

function setButtonsEnabled(enabled) {
  buttons.forEach((button) => {
    button.disabled = !enabled;
  });
}

function setStatus(message) {
  statusEl.textContent = message;
}
