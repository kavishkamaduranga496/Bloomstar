const BloomstarApp = {
  isBackendAvailable: false,
  health: null,

  async initNavigation() {
    const toggle = document.getElementById("menuToggle");
    const links = document.getElementById("navLinks");
    if (toggle && links) {
      toggle.addEventListener("click", () => {
        links.classList.toggle("open");
      });
    }
    await this.checkBackendHealth();
  },

  async checkBackendHealth() {
    if (window.location.protocol === "file:") {
      this.isBackendAvailable = false;
      return null;
    }
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error("Health check failed");
      this.health = await res.json();
      this.isBackendAvailable = true;
      return this.health;
    } catch {
      this.isBackendAvailable = false;
      return null;
    }
  },

  getLocalOverrides() {
    try {
      return JSON.parse(localStorage.getItem("bloomstar_preview_cms") || "{}");
    } catch {
      return {};
    }
  },

  saveLocalOverrides(cms) {
    localStorage.setItem("bloomstar_preview_cms", JSON.stringify(cms));
  },

  async fetchSiteData() {
    if (window.BloomstarSupabase?.hasKeys?.()) {
      await BloomstarSupabase.ensureSdkLoaded();
    }
    if (window.BloomstarSupabase?.isConfigured()) {
      try {
        return await BloomstarSupabase.fetchSiteData();
      } catch {
        // Fallback below if table setup not completed yet
      }
    }
    await this.checkBackendHealth();
    if (this.isBackendAvailable) {
      try {
        const res = await fetch("/api/site-data", { cache: "no-store" });
        if (res.ok) return await res.json();
      } catch {
        // Fallback below
      }
    }
    const base = window.BLOOMSTAR_FALLBACK_DATA;
    const overrides = this.getLocalOverrides();
    return {
      settings: { ...base.siteSettings, ...(overrides.settings || {}) },
      gallery: overrides.gallery || base.galleryItems,
      events: overrides.events || base.entertainmentEvents,
      packages: overrides.packages || base.celebrationPackages
    };
  },

  applyBrandSettings(settings) {
    if (!settings) return;
    document.querySelectorAll("[data-setting='brandName']").forEach((el) => {
      el.textContent = settings.brandName || "BLOOMSTAR";
    });
    document.querySelectorAll("[data-setting='heroEyebrow']").forEach((el) => {
      el.textContent = `✦ ${settings.heroEyebrow}`;
    });
    document.querySelectorAll("[data-setting='heroTitle']").forEach((el) => {
      el.textContent = settings.heroTitle;
    });
    document.querySelectorAll("[data-setting='heroSubtitle']").forEach((el) => {
      el.textContent = settings.heroSubtitle;
    });
    document.querySelectorAll("[data-setting='contactLine']").forEach((el) => {
      el.textContent = `${settings.address} • ${settings.phone} • ${settings.email}`;
    });
  },

  compressImageFile(file, maxWidth = 1400, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read selected image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  formatLkr(amount) {
    return `LKR ${Number(amount).toLocaleString("en-US")}`;
  },

  formatDate(isoDate) {
    if (!isoDate) return "";
    const dt = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return isoDate;
    return dt.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  },

  saveLocalBooking(booking) {
    const existing = JSON.parse(localStorage.getItem("bloomstar_bookings") || "[]");
    existing.push(booking);
    localStorage.setItem("bloomstar_bookings", JSON.stringify(existing));
  },

  getLocalBooking(bookingId) {
    const existing = JSON.parse(localStorage.getItem("bloomstar_bookings") || "[]");
    return existing.find((b) => b.bookingId === bookingId) || null;
  },

  getAllLocalBookings() {
    return JSON.parse(localStorage.getItem("bloomstar_bookings") || "[]").reverse();
  },

  saveLocalInquiry(inquiry) {
    const existing = JSON.parse(localStorage.getItem("bloomstar_inquiries") || "[]");
    existing.push(inquiry);
    localStorage.setItem("bloomstar_inquiries", JSON.stringify(existing));
  },

  getAllLocalInquiries() {
    return JSON.parse(localStorage.getItem("bloomstar_inquiries") || "[]").reverse();
  }
};

document.addEventListener("DOMContentLoaded", () => {
  BloomstarApp.initNavigation();
});
