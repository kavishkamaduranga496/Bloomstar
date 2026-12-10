const INITIAL_SEED = {
  entertainmentEvents: [
    {
      id: "evt-neon-pulse",
      title: "Bloomstar Neon Pulse Music Festival",
      category: "Music Festival",
      date: "2027-02-20",
      time: "4:00 PM – 11:45 PM",
      venue: "Lotus Tower Grounds, Colombo",
      image: "images/entertainment-festival.svg",
      badge: "Flagship Festival",
      description:
        "Two massive open-air stages featuring international DJs, live electronic bands, synchronized laser artistry, and artisan food villages.",
      highlights: [
        "12+ Live Artists & Headliner DJs",
        "360° Laser & Pyrotechnic Stage",
        "Craft Food & Mocktail Boulevard"
      ],
      tiers: [
        { id: "general", name: "General Admission", priceLkr: 4500, priceUsd: 15, remaining: 420 },
        { id: "vip", name: "VIP Elevated Lounge", priceLkr: 11500, priceUsd: 38, remaining: 110 },
        { id: "vvip", name: "VVIP Backstage & Bar", priceLkr: 22000, priceUsd: 72, remaining: 32 }
      ]
    },
    {
      id: "evt-starlight-carnival",
      title: "Starlight Grand Carnival & Night Fair",
      category: "Carnival",
      date: "2027-03-14",
      time: "3:00 PM – 11:00 PM",
      venue: "Galle Face Promenade, Colombo",
      image: "images/carnival-night.svg",
      badge: "Family & Youth Favorite",
      description:
        "An enchanted coastal carnival packed with illuminated Ferris wheel rides, arcade booths, fire dancers, live street bands, and gourmet dessert pavilions.",
      highlights: [
        "Illuminated Ferris Wheel & Carnival Rides",
        "Live Acoustic & Brass Street Performers",
        "60+ Boutique Food & Game Stalls"
      ],
      tiers: [
        { id: "entry", name: "Carnival Entry Pass", priceLkr: 2500, priceUsd: 9, remaining: 680 },
        { id: "unlimited", name: "All-Rides Unlimited Pass", priceLkr: 6500, priceUsd: 22, remaining: 215 },
        { id: "family", name: "Family Pass (4 Guests)", priceLkr: 19500, priceUsd: 65, remaining: 60 }
      ]
    },
    {
      id: "evt-midnight-mirage",
      title: "Midnight Mirage EDM & Laser Arena",
      category: "Concert",
      date: "2027-04-03",
      time: "7:00 PM – 2:00 AM",
      venue: "Port City Beachfront Arena",
      image: "images/entertainment-festival.svg",
      badge: "Limited Capacity",
      description:
        "Oceanfront late-night dance arena with world-class sound engineering, immersive LED tunnels, and sunrise after-party vibes.",
      highlights: [
        "Beachfront Open-Air Sound System",
        "Immersive Neon Art Installations",
        "Dedicated VIP Cabana Deck"
      ],
      tiers: [
        { id: "standing", name: "Dance Floor Pass", priceLkr: 5500, priceUsd: 18, remaining: 310 },
        { id: "vip-deck", name: "Ocean VIP Deck", priceLkr: 14000, priceUsd: 46, remaining: 75 },
        { id: "cabana", name: "Private Cabana (6 Guests)", priceLkr: 75000, priceUsd: 245, remaining: 10 }
      ]
    }
  ],
  celebrationPackages: [
    {
      id: "pkg-wedding",
      category: "Wedding",
      title: "Royal Floral & Bespoke Wedding Styling",
      startingPriceLkr: 285000,
      image: "images/celebration-wedding.svg",
      description:
        "End-to-end wedding planning, custom floral mandaps & aisle arches, luxury table scapes, chandelier draping, and full day-of coordination.",
      inclusions: [
        "Bespoke 3D Concept & Moodboard",
        "Fresh Imported & Local Floral Installations",
        "Poruwa / Ceremony Stage & Reception Styling",
        "Dedicated Lead Planner & On-Site Crew"
      ]
    },
    {
      id: "pkg-birthday",
      category: "Birthday",
      title: "Signature Milestone & Theme Birthdays",
      startingPriceLkr: 85000,
      image: "images/events-gala-decor.svg",
      description:
        "Custom themed backdrops, organic sculptural balloon garlands, neon signage, dessert tables, and curated entertainment for kids and adults.",
      inclusions: [
        "Custom Backdrop & Sculptural Balloon Art",
        "Themed Dessert & Cake Pedestal Styling",
        "Ambient Uplighting & Photo Booth Corner",
        "Optional DJ, Magician or Host Coordination"
      ]
    },
    {
      id: "pkg-anniversary",
      category: "Anniversary",
      title: "Candlelight & Champagne Anniversary Soirées",
      startingPriceLkr: 95000,
      image: "images/celebration-wedding.svg",
      description:
        "Romantic terrace, garden, or ballroom transformations featuring cascading florals, crystal candleholders, and intimate dining setups.",
      inclusions: [
        "Private Dining or Ballroom Tablescape",
        "Crystal Candelabra & Warm Fairy Canopy",
        "Custom Memory Gallery Wall",
        "Live Violin / Acoustic Trio Arrangement"
      ]
    },
    {
      id: "pkg-corporate",
      category: "Corporate",
      title: "Corporate Galas, Launches & Award Nights",
      startingPriceLkr: 350000,
      image: "images/events-gala-decor.svg",
      description:
        "Precision production for brand launches, annual conferences, VIP networking dinners, and executive award ceremonies.",
      inclusions: [
        "Stage LED Wall, Branding & Audio-Visual Rig",
        "VIP Red-Carpet Arrival & Media Wall",
        "Executive Table Styling & Centerpieces",
        "Show-Calling & Run-of-Show Management"
      ]
    },
    {
      id: "pkg-baby-shower",
      category: "Baby Shower",
      title: "Pastel Cloud & Botanical Baby Showers",
      startingPriceLkr: 75000,
      image: "images/events-gala-decor.svg",
      description:
        "Soft, photogenic setups with custom welcome arches, teddy or botanical props, curated guest favors, and interactive game stations.",
      inclusions: [
        "Custom Welcome Arch & Lounge Seating",
        "Gender-Reveal / Welcome Neon & Florals",
        "Styled Favor & Sweet Treat Bar",
        "Full Setup & Teardown Service"
      ]
    }
  ],
  ticketBookings: [],
  eventInquiries: []
};

module.exports = { INITIAL_SEED };
