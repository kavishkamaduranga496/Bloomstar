let galleryItems = [];
let activeGalleryFilter = "All";

const GALLERY_CATEGORIES = [
  "All",
  "Wedding",
  "Birthday",
  "Anniversary",
  "Corporate",
  "Baby Shower",
  "Music Festival",
  "Carnival"
];

async function initGalleryPage() {
  const siteData = await BloomstarApp.fetchSiteData();
  BloomstarApp.applyBrandSettings(siteData.settings);
  galleryItems = siteData.gallery || [];

  renderGalleryFilters();
  renderGalleryGrid();
  setupLightbox();
}

function renderGalleryFilters() {
  const container = document.getElementById("galleryFilters");
  if (!container) return;

  container.innerHTML = GALLERY_CATEGORIES.map(
    (cat) => `
      <button type="button" class="filter-btn ${
        cat === activeGalleryFilter ? "active" : ""
      }" data-category="${cat}">${cat}</button>
    `
  ).join("");

  container.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeGalleryFilter = btn.dataset.category;
      renderGalleryFilters();
      renderGalleryGrid();
    });
  });
}

function renderGalleryGrid() {
  const grid = document.getElementById("galleryGrid");
  if (!grid) return;

  const filtered =
    activeGalleryFilter === "All"
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeGalleryFilter);

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="panel" style="grid-column: 1 / -1; text-align: center;">
        <h3>No photos uploaded for "${activeGalleryFilter}" yet</h3>
        <p style="color: var(--text-secondary); margin-top: 8px;">
          Upload real photos from your completed ${activeGalleryFilter} events via the
          <a href="admin.html" style="color: var(--gold); text-decoration: underline;">Admin Dashboard</a>.
        </p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="card gallery-card" data-id="${item.id}">
        <div class="card-media">
          <img src="${item.imageUrl}" alt="${item.title}" />
          <span class="card-badge">${item.category}</span>
        </div>
        <div class="card-body">
          <div class="card-meta">${BloomstarApp.formatDate(item.eventDate)} • ${item.location}</div>
          <h3>${item.title}</h3>
          <p>${item.description || "Bespoke Bloomstar production & styling."}</p>
        </div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".gallery-card").forEach((card) => {
    card.addEventListener("click", () => {
      const item = galleryItems.find((g) => g.id === card.dataset.id);
      if (item) openLightbox(item);
    });
  });
}

function openLightbox(item) {
  const modal = document.getElementById("galleryLightbox");
  document.getElementById("lightboxBadge").textContent = item.category;
  document.getElementById("lightboxTitle").textContent = item.title;
  document.getElementById("lightboxMeta").textContent = `${BloomstarApp.formatDate(
    item.eventDate
  )} • ${item.location}`;
  document.getElementById("lightboxImage").src = item.imageUrl;
  document.getElementById("lightboxImage").alt = item.title;
  document.getElementById("lightboxDesc").textContent =
    item.description || "Styled and managed by Bloomstar Events & Entertainment.";

  const cta = document.getElementById("lightboxCtaBtn");
  const isEntertainment = ["Music Festival", "Carnival", "Concert"].includes(item.category);
  if (isEntertainment) {
    cta.href = "entertainment.html";
    cta.textContent = "Explore Upcoming Festivals & Tickets →";
    cta.className = "btn btn-entertainment";
  } else {
    cta.href = `events.html?type=${encodeURIComponent(item.category)}#consultationFormSection`;
    cta.textContent = `Plan a Similar ${item.category} →`;
    cta.className = "btn btn-gold";
  }

  modal.classList.add("open");
}

function setupLightbox() {
  const modal = document.getElementById("galleryLightbox");
  const close = () => modal.classList.remove("open");
  document.getElementById("closeLightboxBtn")?.addEventListener("click", close);
  document.getElementById("lightboxDismissBtn")?.addEventListener("click", close);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
}

document.addEventListener("DOMContentLoaded", initGalleryPage);
