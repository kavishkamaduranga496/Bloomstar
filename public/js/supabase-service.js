const BloomstarSupabase = {
  client: null,

  hasKeys() {
    const cfg = window.BLOOMSTAR_CONFIG || {};
    return Boolean(
      cfg.SUPABASE_URL &&
        cfg.SUPABASE_ANON_KEY &&
        cfg.SUPABASE_URL.startsWith("https://")
    );
  },

  async ensureSdkLoaded() {
    if (!this.hasKeys()) return false;
    if (window.supabase?.createClient) return true;

    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js";
      script.onload = () => resolve(Boolean(window.supabase?.createClient));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  },

  isConfigured() {
    return Boolean(this.hasKeys() && window.supabase?.createClient);
  },

  getClient() {
    if (!this.isConfigured()) return null;
    if (!this.client) {
      const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.BLOOMSTAR_CONFIG;
      this.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
    return this.client;
  },

  async signIn(email, password) {
    const sb = this.getClient();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return data.session;
  },

  async signOut() {
    const sb = this.getClient();
    if (sb) await sb.auth.signOut();
  },

  async getSession() {
    const sb = this.getClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  },

  mapSettings(row) {
    if (!row) return window.BLOOMSTAR_FALLBACK_DATA.siteSettings;
    return {
      brandName: row.brand_name,
      tagline: row.tagline,
      heroEyebrow: row.hero_eyebrow,
      heroTitle: row.hero_title,
      heroSubtitle: row.hero_subtitle,
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      address: row.address
    };
  },

  mapGallery(row) {
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      eventDate: row.event_date,
      location: row.location,
      description: row.description,
      imageUrl: row.image_url,
      createdAt: row.created_at
    };
  },

  mapPackage(row) {
    return {
      id: row.id,
      category: row.category,
      title: row.title,
      startingPriceLkr: row.starting_price_lkr,
      image: row.image,
      description: row.description,
      inclusions: row.inclusions || []
    };
  },

  async fetchSiteData() {
    const sb = this.getClient();
    const [settingsRes, galleryRes, eventsRes, packagesRes] = await Promise.all([
      sb.from("site_settings").select("*").eq("id", "main").maybeSingle(),
      sb.from("gallery_items").select("*").order("created_at", { ascending: false }),
      sb.from("entertainment_events").select("*").order("created_at", { ascending: false }),
      sb.from("celebration_packages").select("*").order("id", { ascending: true })
    ]);

    return {
      settings: this.mapSettings(settingsRes.data),
      gallery: (galleryRes.data || []).map((r) => this.mapGallery(r)),
      events: eventsRes.data || [],
      packages: (packagesRes.data || []).map((r) => this.mapPackage(r))
    };
  },

  async dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return await res.blob();
  },

  async uploadImageToStorage(dataUrl, prefix = "gallery") {
    const sb = this.getClient();
    const blob = await this.dataUrlToBlob(dataUrl);
    const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;

    const { error } = await sb.storage.from("bloomstar-media").upload(filename, blob, {
      contentType: "image/jpeg",
      upsert: false
    });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);

    const { data } = sb.storage.from("bloomstar-media").getPublicUrl(filename);
    return data.publicUrl;
  },

  async addGalleryItem({ title, category, eventDate, location, description, imageDataUrl }) {
    const sb = this.getClient();
    const publicUrl = await this.uploadImageToStorage(imageDataUrl, "event");
    const row = {
      id: `gal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      category,
      event_date: eventDate,
      location,
      description,
      image_url: publicUrl
    };
    const { data, error } = await sb.from("gallery_items").insert(row).select().single();
    if (error) throw new Error(error.message);
    return this.mapGallery(data);
  },

  async deleteGalleryItem(id, imageUrl = "") {
    const sb = this.getClient();
    const { error } = await sb.from("gallery_items").delete().eq("id", id);
    if (error) throw new Error(error.message);

    if (imageUrl && imageUrl.includes("/bloomstar-media/")) {
      const objectName = imageUrl.split("/bloomstar-media/")[1];
      if (objectName) {
        await sb.storage.from("bloomstar-media").remove([objectName]);
      }
    }
  },

  async addEntertainmentEvent(payload) {
    const sb = this.getClient();
    let image = "images/entertainment-festival.svg";
    if (payload.imageDataUrl) {
      image = await this.uploadImageToStorage(payload.imageDataUrl, "poster");
    }
    const row = {
      id: `evt-${Date.now().toString(36)}`,
      title: payload.title,
      category: payload.category,
      date: payload.date,
      time: payload.time,
      venue: payload.venue,
      image,
      badge: payload.badge || "Upcoming Show",
      description: payload.description || "",
      highlights: ["Live Entertainment", "Food & Beverage Stalls"],
      tiers: [
        {
          id: "general",
          name: "General Admission",
          priceLkr: Number(payload.generalPriceLkr),
          priceUsd: Math.max(5, Math.round(Number(payload.generalPriceLkr) / 300)),
          remaining: 250
        },
        {
          id: "vip",
          name: "VIP Lounge Pass",
          priceLkr: Number(payload.vipPriceLkr),
          priceUsd: Math.max(10, Math.round(Number(payload.vipPriceLkr) / 300)),
          remaining: 80
        }
      ]
    };
    const { data, error } = await sb.from("entertainment_events").insert(row).select().single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteEntertainmentEvent(id) {
    const sb = this.getClient();
    const { error } = await sb.from("entertainment_events").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },

  async updateCelebrationPackage(id, patch) {
    const sb = this.getClient();
    const { error } = await sb
      .from("celebration_packages")
      .update({
        title: patch.title,
        starting_price_lkr: patch.startingPriceLkr,
        description: patch.description,
        updated_at: new Date().toISOString()
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
  },

  async updateSiteSettings(patch) {
    const sb = this.getClient();
    const { error } = await sb
      .from("site_settings")
      .update({
        brand_name: patch.brandName,
        hero_eyebrow: patch.heroEyebrow,
        hero_title: patch.heroTitle,
        hero_subtitle: patch.heroSubtitle,
        phone: patch.phone,
        whatsapp: patch.whatsapp,
        email: patch.email,
        address: patch.address,
        updated_at: new Date().toISOString()
      })
      .eq("id", "main");
    if (error) throw new Error(error.message);
  },

  async createBooking(booking) {
    const sb = this.getClient();
    const row = {
      booking_id: booking.bookingId,
      event_id: booking.eventId,
      event_title: booking.eventTitle,
      event_date: booking.eventDate,
      event_time: booking.eventTime,
      event_venue: booking.eventVenue,
      tier_id: booking.tierId,
      tier_name: booking.tierName,
      quantity: booking.quantity,
      total_lkr: booking.totalLkr,
      total_usd: booking.totalUsd,
      customer_name: booking.customerName,
      customer_email: booking.customerEmail,
      customer_phone: booking.customerPhone,
      payment_provider: booking.paymentProvider,
      payment_status: booking.paymentStatus,
      e_ticket_code: booking.eTicketCode
    };
    const { error } = await sb.from("ticket_bookings").insert(row);
    if (error) throw new Error(error.message);
    return booking;
  },

  async lookupBooking(bookingId) {
    const sb = this.getClient();
    const { data, error } = await sb.rpc("lookup_booking_by_id", { p_booking_id: bookingId });
    if (error || !data || !data.length) return null;
    const r = data[0];
    return {
      bookingId: r.booking_id,
      eventTitle: r.event_title,
      eventDate: r.event_date,
      eventTime: r.event_time,
      eventVenue: r.event_venue,
      tierName: r.tier_name,
      quantity: r.quantity,
      totalLkr: r.total_lkr,
      customerName: r.customer_name,
      paymentStatus: r.payment_status,
      eTicketCode: r.e_ticket_code
    };
  },

  async createInquiry(inquiry) {
    const sb = this.getClient();
    const row = {
      inquiry_id: inquiry.inquiryId,
      event_type: inquiry.eventType,
      event_date: inquiry.eventDate,
      guest_count: Number(inquiry.guestCount) || 0,
      venue_preference: inquiry.venuePreference || "",
      budget_range: inquiry.budgetRange || "",
      decor_style: inquiry.decorStyle || "",
      customer_name: inquiry.customerName,
      customer_email: inquiry.customerEmail,
      customer_phone: inquiry.customerPhone,
      notes: inquiry.notes || "",
      status: "received"
    };
    const { error } = await sb.from("event_inquiries").insert(row);
    if (error) throw new Error(error.message);
    return inquiry;
  },

  async getAdminOverview() {
    const sb = this.getClient();
    const [site, bookingsRes, inquiriesRes] = await Promise.all([
      this.fetchSiteData(),
      sb.from("ticket_bookings").select("*").order("created_at", { ascending: false }),
      sb.from("event_inquiries").select("*").order("created_at", { ascending: false })
    ]);

    return {
      ...site,
      bookings: (bookingsRes.data || []).map((b) => ({
        bookingId: b.booking_id,
        eventTitle: b.event_title,
        tierName: b.tier_name,
        quantity: b.quantity,
        totalLkr: b.total_lkr,
        customerName: b.customer_name,
        customerPhone: b.customer_phone,
        paymentStatus: b.payment_status
      })),
      inquiries: (inquiriesRes.data || []).map((i) => ({
        inquiryId: i.inquiry_id,
        eventType: i.event_type,
        eventDate: i.event_date,
        guestCount: i.guest_count,
        budgetRange: i.budget_range,
        customerName: i.customer_name,
        customerPhone: i.customer_phone,
        customerEmail: i.customer_email,
        status: i.status
      }))
    };
  }
};
