const palettes = [
  { slug: "ocean-voyage", name: "Ocean Voyage" },
  { slug: "forest-trail", name: "Forest Trail" },
  { slug: "desert-dune", name: "Desert Dune" },
  { slug: "sunset-flight", name: "Sunset Flight" },
  { slug: "night-sky", name: "Night Sky" },
  { slug: "morning-mist", name: "Morning Mist" },
  { slug: "autumn-harvest", name: "Autumn Harvest" },
  { slug: "cherry-blossom", name: "Cherry Blossom" },
  { slug: "mountain-slate", name: "Mountain Slate" },
  { slug: "citrus-grove", name: "Citrus Grove" },
  { slug: "terracotta-clay", name: "Terracotta Clay" },
  { slug: "lavender-field", name: "Lavender Field" },
  { slug: "coral-reef", name: "Coral Reef" },
  { slug: "espresso", name: "Espresso" },
  { slug: "arctic-ice", name: "Arctic Ice" },
  { slug: "vintage-map", name: "Vintage Map" },
  { slug: "botanical", name: "Botanical" },
  { slug: "sunrise-peak", name: "Sunrise Peak" },
  { slug: "denim", name: "Denim" },
  { slug: "ember", name: "Ember" },
];
const DEFAULT_PALETTE = "ocean-voyage";

function initPaletteSelect() {
  const select = document.getElementById("palette-select");
  select.innerHTML = palettes
    .map((p) => `<option value="${p.slug}">${p.name}</option>`)
    .join("");

  const saved = localStorage.getItem("palette") || DEFAULT_PALETTE;
  document.documentElement.setAttribute("data-palette", saved);
  select.value = saved;

  select.addEventListener("change", () => {
    document.documentElement.setAttribute("data-palette", select.value);
    localStorage.setItem("palette", select.value);
  });
}

let mapInstance = null;
const markersById = {};

function renderMap() {
  const withLocation = items.filter((item) => item.location);
  if (withLocation.length === 0) return;

  const pinIcon = L.divIcon({
    className: "",
    html: '<div class="map-pin"></div>',
    iconSize: [14, 14],
    iconAnchor: [7, 14],
  });

  const map = L.map("map").setView([withLocation[0].location.lat, withLocation[0].location.lng], 3);
  mapInstance = map;
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);

  withLocation.forEach((item) => {
    const marker = L.marker([item.location.lat, item.location.lng], { icon: pinIcon })
      .addTo(map)
      .bindPopup(
        `${item.title}<br>${item.location.name}<br><span class="popup-link" onclick="jumpToItem(${item.id})">リストで見る</span>`
      );
    markersById[item.id] = marker;
  });
}

function jumpToItem(id) {
  const el = document.getElementById(`item-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("highlight");
  setTimeout(() => el.classList.remove("highlight"), 1200);
}

function jumpToPin(id) {
  const marker = markersById[id];
  if (!marker || !mapInstance) return;
  document.getElementById("map").scrollIntoView({ behavior: "smooth", block: "center" });
  mapInstance.setView(marker.getLatLng(), Math.max(mapInstance.getZoom(), 6));
  marker.openPopup();
}

function loadOrderedItems() {
  const saved = localStorage.getItem("itemOrder");
  if (!saved) return items.slice();
  let ids;
  try {
    ids = JSON.parse(saved);
  } catch {
    return items.slice();
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  const orderedIds = new Set(ordered.map((item) => item.id));
  const missing = items.filter((item) => !orderedIds.has(item.id));
  return [...ordered, ...missing];
}

function saveOrder() {
  localStorage.setItem("itemOrder", JSON.stringify(orderedItems.map((item) => item.id)));
}

let orderedItems = loadOrderedItems();

const LONG_PRESS_MS = 500;
const MOVE_CANCEL_THRESHOLD = 10;
let draggingId = null;
let suppressNextClick = false;
let reorderModeActive = false;

function enterReorderMode() {
  reorderModeActive = true;
  document.getElementById("list").classList.add("jiggle-mode");
  document.getElementById("reorder-done").hidden = false;
}

function exitReorderMode() {
  reorderModeActive = false;
  document.getElementById("list").classList.remove("jiggle-mode");
  document.getElementById("reorder-done").hidden = true;
}

function handleCardPointerDown(event, id) {
  if (event.pointerType === "mouse" && event.button !== 0) return;

  if (reorderModeActive) {
    startCardDrag(id);
    return;
  }

  const startX = event.clientX;
  const startY = event.clientY;
  let pressTimer = null;

  const cancelPress = () => {
    clearTimeout(pressTimer);
    document.removeEventListener("pointermove", onEarlyMove);
    document.removeEventListener("pointerup", cancelPress);
  };
  const onEarlyMove = (moveEvent) => {
    const dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    if (Math.hypot(dx, dy) > MOVE_CANCEL_THRESHOLD) cancelPress();
  };

  document.addEventListener("pointermove", onEarlyMove);
  document.addEventListener("pointerup", cancelPress, { once: true });

  pressTimer = setTimeout(() => {
    document.removeEventListener("pointermove", onEarlyMove);
    document.removeEventListener("pointerup", cancelPress);
    enterReorderMode();
    startCardDrag(id);
  }, LONG_PRESS_MS);
}

function startCardDrag(id) {
  draggingId = id;
  suppressNextClick = true;
  const card = document.getElementById(`item-${id}`);
  if (card) card.classList.add("active-drag");

  const onMove = (moveEvent) => {
    if (draggingId === null) return;
    const target = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest(".card");
    if (!target) return;
    const targetId = Number(target.id.replace("item-", ""));
    if (targetId === draggingId) return;
    const fromIndex = orderedItems.findIndex((item) => item.id === draggingId);
    const toIndex = orderedItems.findIndex((item) => item.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;
    const [moved] = orderedItems.splice(fromIndex, 1);
    orderedItems.splice(toIndex, 0, moved);
    renderList(orderedItems);
    const el = document.getElementById(`item-${draggingId}`);
    if (el) el.classList.add("active-drag");
  };

  const onUp = () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    saveOrder();
    draggingId = null;
    setTimeout(() => {
      suppressNextClick = false;
    }, 0);
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp, { once: true });
}

function matchesQuery(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    item.title.toLowerCase().includes(q) ||
    (item.location && item.location.name.toLowerCase().includes(q)) ||
    item.comment.toLowerCase().includes(q)
  );
}

function renderList(list) {
  const main = document.getElementById("list");
  main.innerHTML = list
    .map((item) => {
      const done = item.status >= 100 ? "done" : "";
      const locationLine = item.location
        ? `<div class="card-location">${item.location.name} <span class="popup-link" onclick="jumpToPin(${item.id})">地図で見る</span></div>`
        : "";
      const visitedDateLine = item.visitedDate
        ? `<div class="card-visited-date">${item.visitedDate}</div>`
        : "";
      const commentLine = item.comment
        ? `<div class="card-comment">${item.comment}</div>`
        : "";
      const urlLine = item.url
        ? `<div class="card-url"><a href="${item.url}" target="_blank" rel="noopener noreferrer">${item.url}</a></div>`
        : "";
      const thumb = item.photos[0]
        ? `<img class="card-thumb" src="photos/${item.photos[0]}" alt="${item.title}" draggable="false" />`
        : "";
      const topClickable = item.photos[0] ? `class="card-top clickable" onclick="togglePhoto(${item.id})"` : `class="card-top"`;
      const expandedPhoto = item.photos[0]
        ? `<div class="card-photo-expand" id="photo-expand-${item.id}">
            <div class="photo-gallery">
              ${item.photos
                .map(
                  (p, i) =>
                    `<img src="photos/${p}" alt="${item.title}" loading="lazy" decoding="async" draggable="false" onclick="openPhotoModal(${item.id}, ${i})" />`
                )
                .join("")}
            </div>
          </div>`
        : "";
      const jiggleDelay = (-Math.random() * 0.3).toFixed(2);
      return `
        <div class="card ${done}" id="item-${item.id}" style="animation-delay: ${jiggleDelay}s" onpointerdown="handleCardPointerDown(event, ${item.id})">
          <div ${topClickable}>
            <div class="card-title">${item.title}</div>
            ${thumb}
          </div>
          ${locationLine}
          ${visitedDateLine}
          <div class="progress-row">
            <div class="progress-bar"><div class="progress-fill" style="width:${item.status}%"></div></div>
            <div class="progress-label">${item.status}%</div>
          </div>
          ${commentLine}
          ${urlLine}
          ${expandedPhoto}
        </div>
      `;
    })
    .join("");
}

function filterMapPins(query) {
  if (!mapInstance) return;
  items.forEach((item) => {
    if (!item.location) return;
    const marker = markersById[item.id];
    if (!marker) return;
    const match = matchesQuery(item, query);
    if (match && !mapInstance.hasLayer(marker)) {
      marker.addTo(mapInstance);
    } else if (!match && mapInstance.hasLayer(marker)) {
      mapInstance.removeLayer(marker);
    }
  });
}

function initSearch() {
  const input = document.getElementById("search-input");
  input.addEventListener("input", () => {
    const query = input.value.trim();
    renderList(orderedItems.filter((item) => matchesQuery(item, query)));
    filterMapPins(query);
  });
}

function togglePhoto(id) {
  if (suppressNextClick) return;
  document.getElementById(`photo-expand-${id}`).classList.toggle("open");
}

let modalItemId = null;
let modalIndex = 0;

function openPhotoModal(itemId, index) {
  modalItemId = itemId;
  modalIndex = index;
  showModalImage();
  document.getElementById("photo-modal").classList.add("open");
}

function showModalImage() {
  const item = items.find((i) => i.id === modalItemId);
  document.getElementById("photo-modal-img").src = `photos/${item.photos[modalIndex]}`;
}

function modalPrev(event) {
  event.stopPropagation();
  const item = items.find((i) => i.id === modalItemId);
  modalIndex = (modalIndex - 1 + item.photos.length) % item.photos.length;
  showModalImage();
}

function modalNext(event) {
  event.stopPropagation();
  const item = items.find((i) => i.id === modalItemId);
  modalIndex = (modalIndex + 1) % item.photos.length;
  showModalImage();
}

function closePhotoModal() {
  document.getElementById("photo-modal").classList.remove("open");
}

document.getElementById("list").addEventListener(
  "click",
  (event) => {
    if (reorderModeActive || suppressNextClick) {
      event.preventDefault();
      event.stopPropagation();
    }
  },
  true
);

initPaletteSelect();
initSearch();
renderMap();
renderList(orderedItems);
