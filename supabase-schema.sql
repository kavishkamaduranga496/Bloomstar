-- ============================================================================
-- BLOOMSTAR SUPABASE SETUP SCRIPT
-- Copy & paste this entire file into Supabase -> SQL Editor -> Run
-- ============================================================================

-- 1. Site Settings (Single row id = 'main')
create table if not exists public.site_settings (
  id text primary key,
  brand_name text not null default 'BLOOMSTAR',
  tagline text not null default 'Events & Entertainment',
  hero_eyebrow text not null default 'Two Signature Divisions Under One Roof',
  hero_title text not null default 'Unforgettable Festivals. Timeless Celebrations.',
  hero_subtitle text not null default '',
  phone text not null default '+94 77 123 4567',
  whatsapp text not null default '94771234567',
  email text not null default 'hello@bloomstarevents.com',
  address text not null default 'Colombo, Sri Lanka',
  updated_at timestamptz not null default now()
);

-- 2. Completed Events Photo Gallery
create table if not exists public.gallery_items (
  id text primary key,
  title text not null,
  category text not null,
  event_date text not null,
  location text not null default 'Sri Lanka',
  description text not null default '',
  image_url text not null,
  created_at timestamptz not null default now()
);

-- 3. Entertainment Events (Music Festivals, Carnivals, Concerts)
create table if not exists public.entertainment_events (
  id text primary key,
  title text not null,
  category text not null,
  date text not null,
  time text not null,
  venue text not null,
  image text not null default 'images/entertainment-festival.svg',
  badge text not null default 'Upcoming Show',
  description text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  tiers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Celebration & Decor Packages
create table if not exists public.celebration_packages (
  id text primary key,
  category text not null,
  title text not null,
  starting_price_lkr integer not null default 75000,
  image text not null default 'images/celebration-wedding.svg',
  description text not null default '',
  inclusions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 5. Ticket Bookings
create table if not exists public.ticket_bookings (
  booking_id text primary key,
  event_id text not null,
  event_title text not null,
  event_date text not null,
  event_time text not null,
  event_venue text not null,
  tier_id text not null,
  tier_name text not null,
  quantity integer not null check (quantity >= 1 and quantity <= 10),
  total_lkr integer not null,
  total_usd numeric(10, 2) not null default 0,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  payment_provider text not null default 'sandbox',
  payment_status text not null default 'paid',
  e_ticket_code text,
  created_at timestamptz not null default now()
);

-- 6. Event Planning & Consultation Inquiries
create table if not exists public.event_inquiries (
  inquiry_id text primary key,
  event_type text not null,
  event_date text not null,
  guest_count integer not null default 0,
  venue_preference text not null default '',
  budget_range text not null default '',
  decor_style text not null default '',
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  notes text not null default '',
  status text not null default 'received',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.site_settings enable row level security;
alter table public.gallery_items enable row level security;
alter table public.entertainment_events enable row level security;
alter table public.celebration_packages enable row level security;
alter table public.ticket_bookings enable row level security;
alter table public.event_inquiries enable row level security;

-- Public read access for website visitors
drop policy if exists "Public read site_settings" on public.site_settings;
create policy "Public read site_settings" on public.site_settings
  for select using (true);

drop policy if exists "Public read gallery_items" on public.gallery_items;
create policy "Public read gallery_items" on public.gallery_items
  for select using (true);

drop policy if exists "Public read entertainment_events" on public.entertainment_events;
create policy "Public read entertainment_events" on public.entertainment_events
  for select using (true);

drop policy if exists "Public read celebration_packages" on public.celebration_packages;
create policy "Public read celebration_packages" on public.celebration_packages
  for select using (true);

-- Admin write access (authenticated users only)
drop policy if exists "Admin write site_settings" on public.site_settings;
create policy "Admin write site_settings" on public.site_settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Admin write gallery_items" on public.gallery_items;
create policy "Admin write gallery_items" on public.gallery_items
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Admin write entertainment_events" on public.entertainment_events;
create policy "Admin write entertainment_events" on public.entertainment_events
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Admin write celebration_packages" on public.celebration_packages;
create policy "Admin write celebration_packages" on public.celebration_packages
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Customers can submit bookings & inquiries; only Admin can list/manage all records
drop policy if exists "Public insert ticket_bookings" on public.ticket_bookings;
create policy "Public insert ticket_bookings" on public.ticket_bookings
  for insert with check (true);

drop policy if exists "Admin manage ticket_bookings" on public.ticket_bookings;
create policy "Admin manage ticket_bookings" on public.ticket_bookings
  for select using (auth.role() = 'authenticated');

drop policy if exists "Public insert event_inquiries" on public.event_inquiries;
create policy "Public insert event_inquiries" on public.event_inquiries
  for insert with check (true);

drop policy if exists "Admin manage event_inquiries" on public.event_inquiries;
create policy "Admin manage event_inquiries" on public.event_inquiries
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Safe single-booking lookup RPC for guests verifying their own ticket ID
create or replace function public.lookup_booking_by_id(p_booking_id text)
returns table (
  booking_id text,
  event_title text,
  event_date text,
  event_time text,
  event_venue text,
  tier_name text,
  quantity integer,
  total_lkr integer,
  customer_name text,
  payment_status text,
  e_ticket_code text
)
language sql
security definer
set search_path = public
as $$
  select
    b.booking_id,
    b.event_title,
    b.event_date,
    b.event_time,
    b.event_venue,
    b.tier_name,
    b.quantity,
    b.total_lkr,
    b.customer_name,
    b.payment_status,
    b.e_ticket_code
  from public.ticket_bookings b
  where b.booking_id = p_booking_id
  limit 1;
$$;

grant execute on function public.lookup_booking_by_id(text) to anon, authenticated;

-- ============================================================================
-- STORAGE BUCKET FOR EVENT PHOTOS (1 GB FREE TIER)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('bloomstar-media', 'bloomstar-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public view bloomstar media" on storage.objects;
create policy "Public view bloomstar media" on storage.objects
  for select using (bucket_id = 'bloomstar-media');

drop policy if exists "Admin upload bloomstar media" on storage.objects;
create policy "Admin upload bloomstar media" on storage.objects
  for insert with check (bucket_id = 'bloomstar-media' and auth.role() = 'authenticated');

drop policy if exists "Admin delete bloomstar media" on storage.objects;
create policy "Admin delete bloomstar media" on storage.objects
  for delete using (bucket_id = 'bloomstar-media' and auth.role() = 'authenticated');

-- ============================================================================
-- DEFAULT STARTER DATA
-- ============================================================================

insert into public.site_settings (
  id, brand_name, tagline, hero_eyebrow, hero_title, hero_subtitle, phone, whatsapp, email, address
) values (
  'main',
  'BLOOMSTAR',
  'Events & Entertainment',
  'Two Signature Divisions Under One Roof',
  'Unforgettable Festivals. Timeless Celebrations.',
  'From high-energy music festivals and grand carnivals with instant online ticketing, to bespoke weddings, birthdays, corporate galas, and luxury event styling.',
  '+94 77 123 4567',
  '94771234567',
  'hello@bloomstarevents.com',
  'Colombo, Sri Lanka'
) on conflict (id) do nothing;

insert into public.gallery_items (id, title, category, event_date, location, description, image_url) values
  ('gal-royal-wedding', 'Shangri-La Grand Ballroom Floral Wedding', 'Wedding', '2026-11-18', 'Colombo', '320-guest luxury wedding featuring a custom ivory rose ceremony arch, crystal chandeliers, and champagne gold reception tablescapes.', 'images/celebration-wedding.svg'),
  ('gal-neon-fest', 'Colombo Twilight Music & Laser Festival', 'Music Festival', '2026-10-25', 'Lotus Tower Grounds', '2,500+ attendees, synchronized 360-degree stage lighting, live electronic acts, and multi-tier VIP hospitality decks.', 'images/entertainment-festival.svg'),
  ('gal-gala-birthday', '21st Milestone Sculptural Gala & Lounge', 'Birthday', '2026-09-12', 'Cinnamon Grand Terrace', 'Organic sculptural balloon arch, champagne gold pedestal cake stage, and warm architectural uplighting.', 'images/events-gala-decor.svg'),
  ('gal-coastal-carnival', 'Galle Face Starlight Family Carnival', 'Carnival', '2026-08-30', 'Galle Face Promenade', 'Illuminated Ferris wheel, boutique game pavilions, street performers, and gourmet food alley.', 'images/carnival-night.svg')
on conflict (id) do nothing;

insert into public.entertainment_events (id, title, category, date, time, venue, image, badge, description, highlights, tiers) values
  (
    'evt-neon-pulse',
    'Bloomstar Neon Pulse Music Festival',
    'Music Festival',
    '2027-02-20',
    '4:00 PM – 11:45 PM',
    'Lotus Tower Grounds, Colombo',
    'images/entertainment-festival.svg',
    'Flagship Festival',
    'Two massive open-air stages featuring international DJs, live electronic bands, synchronized laser artistry, and artisan food villages.',
    '["12+ Live Artists & Headliner DJs","360° Laser & Pyrotechnic Stage","Craft Food & Mocktail Boulevard"]'::jsonb,
    '[{"id":"general","name":"General Admission","priceLkr":4500,"priceUsd":15,"remaining":420},{"id":"vip","name":"VIP Elevated Lounge","priceLkr":11500,"priceUsd":38,"remaining":110},{"id":"vvip","name":"VVIP Backstage & Bar","priceLkr":22000,"priceUsd":72,"remaining":32}]'::jsonb
  ),
  (
    'evt-starlight-carnival',
    'Starlight Grand Carnival & Night Fair',
    'Carnival',
    '2027-03-14',
    '3:00 PM – 11:00 PM',
    'Galle Face Promenade, Colombo',
    'images/carnival-night.svg',
    'Family & Youth Favorite',
    'An enchanted coastal carnival packed with illuminated Ferris wheel rides, arcade booths, fire dancers, live street bands, and gourmet dessert pavilions.',
    '["Illuminated Ferris Wheel & Carnival Rides","Live Acoustic & Brass Street Performers","60+ Boutique Food & Game Stalls"]'::jsonb,
    '[{"id":"entry","name":"Carnival Entry Pass","priceLkr":2500,"priceUsd":9,"remaining":680},{"id":"unlimited","name":"All-Rides Unlimited Pass","priceLkr":6500,"priceUsd":22,"remaining":215},{"id":"family","name":"Family Pass (4 Guests)","priceLkr":19500,"priceUsd":65,"remaining":60}]'::jsonb
  ),
  (
    'evt-midnight-mirage',
    'Midnight Mirage EDM & Laser Arena',
    'Concert',
    '2027-04-03',
    '7:00 PM – 2:00 AM',
    'Port City Beachfront Arena',
    'images/entertainment-festival.svg',
    'Limited Capacity',
    'Oceanfront late-night dance arena with world-class sound engineering, immersive LED tunnels, and sunrise after-party vibes.',
    '["Beachfront Open-Air Sound System","Immersive Neon Art Installations","Dedicated VIP Cabana Deck"]'::jsonb,
    '[{"id":"standing","name":"Dance Floor Pass","priceLkr":5500,"priceUsd":18,"remaining":310},{"id":"vip-deck","name":"Ocean VIP Deck","priceLkr":14000,"priceUsd":46,"remaining":75},{"id":"cabana","name":"Private Cabana (6 Guests)","priceLkr":75000,"priceUsd":245,"remaining":10}]'::jsonb
  )
on conflict (id) do nothing;

insert into public.celebration_packages (id, category, title, starting_price_lkr, image, description, inclusions) values
  ('pkg-wedding', 'Wedding', 'Royal Floral & Bespoke Wedding Styling', 285000, 'images/celebration-wedding.svg', 'End-to-end wedding planning, custom floral mandaps & aisle arches, luxury table scapes, chandelier draping, and full day-of coordination.', '["Bespoke 3D Concept & Moodboard","Fresh Imported & Local Floral Installations","Poruwa / Ceremony Stage & Reception Styling","Dedicated Lead Planner & On-Site Crew"]'::jsonb),
  ('pkg-birthday', 'Birthday', 'Signature Milestone & Theme Birthdays', 85000, 'images/events-gala-decor.svg', 'Custom themed backdrops, organic sculptural balloon garlands, neon signage, dessert tables, and curated entertainment for kids and adults.', '["Custom Backdrop & Sculptural Balloon Art","Themed Dessert & Cake Pedestal Styling","Ambient Uplighting & Photo Booth Corner","Optional DJ, Magician or Host Coordination"]'::jsonb),
  ('pkg-anniversary', 'Anniversary', 'Candlelight & Champagne Anniversary Soirées', 95000, 'images/celebration-wedding.svg', 'Romantic terrace, garden, or ballroom transformations featuring cascading florals, crystal candleholders, and intimate dining setups.', '["Private Dining or Ballroom Tablescape","Crystal Candelabra & Warm Fairy Canopy","Custom Memory Gallery Wall","Live Violin / Acoustic Trio Arrangement"]'::jsonb),
  ('pkg-corporate', 'Corporate', 'Corporate Galas, Launches & Award Nights', 350000, 'images/events-gala-decor.svg', 'Precision production for brand launches, annual conferences, VIP networking dinners, and executive award ceremonies.', '["Stage LED Wall, Branding & Audio-Visual Rig","VIP Red-Carpet Arrival & Media Wall","Executive Table Styling & Centerpieces","Show-Calling & Run-of-Show Management"]'::jsonb),
  ('pkg-baby-shower', 'Baby Shower', 'Pastel Cloud & Botanical Baby Showers', 75000, 'images/events-gala-decor.svg', 'Soft, photogenic setups with custom welcome arches, teddy or botanical props, curated guest favors, and interactive game stations.', '["Custom Welcome Arch & Lounge Seating","Gender-Reveal / Welcome Neon & Florals","Styled Favor & Sweet Treat Bar","Full Setup & Teardown Service"]'::jsonb)
on conflict (id) do nothing;
