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

  formatLkr(amount) {
    return `LKR ${Number(amount).toLocaleString("en-US")}`;
  },

  formatDate(isoDate) {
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

  saveLocalInquiry(inquiry) {
    const existing = JSON.parse(localStorage.getItem("bloomstar_inquiries") || "[]");
    existing.push(inquiry);
    localStorage.setItem("bloomstar_inquiries", JSON.stringify(existing));
  }
};

document.addEventListener("DOMContentLoaded", () => {
  BloomstarApp.initNavigation();
});
