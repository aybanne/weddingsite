import { useState, useEffect, useRef } from "react";
import {
  Heart, ChevronDown, Check, Menu, X, MapPin, Clock, Camera,
  Home, Gem, PartyPopper, Users, Wine, UtensilsCrossed, Sparkles,
  Shirt, Baby, Car, UserPlus, Plus, Trash2, Copy, QrCode, ArrowLeft, Link as LinkIcon, Download, Lock, Unlock, Pencil,
  LayoutDashboard, Mail, ArrowRight, RefreshCw, Search, Armchair,
} from "lucide-react";

const FONT_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
  .font-display { font-family: 'Fraunces', serif; }
  .font-body { font-family: 'Inter', sans-serif; }
  .font-mono { font-family: 'JetBrains Mono', monospace; }
`;

const NAV_LINKS = [
  { id: "story", label: "Our Story" },
  { id: "schedule", label: "Schedule" },
  { id: "gallery", label: "Gallery" },
  { id: "faq", label: "FAQ" },
];

const STORY = [
  { year: "2022", title: "First met", copy: "Set up by a mutual friend over samgyup in Poblacion, Makati — grilled meat, a few too many soju shots, and a conversation that didn't want to end.", icon: Heart },
  { year: "2022", title: "Became a couple", copy: "On a movie date, Ivanne kept nudging, \"so are we a couple now?\" — again, and again, and again — until Lyca finally laughed and said yes. But a dark theater was no anniversary story, so she picked a cuter date for it to officially start instead.", icon: Sparkles },
  { year: "2026", title: "The proposal", copy: "A quiet steakhouse, candlelight, and mid-bite over dinner — he suddenly went down on one knee, hands shaking more than his voice, ring box already halfway out of his pocket before she even noticed.", icon: Gem },
  { year: "2027", title: "The wedding", copy: "Everyone we love, in one room, for one very long toast-filled evening.", icon: PartyPopper },
];

const SCHEDULE = [
  { time: "12:30 PM", label: "Guests arrive", detail: "San Antonio de Padua, Silang, Cavite — please be seated by 12:50", icon: Users },
  { time: "1:00 PM", label: "Ceremony", detail: "San Antonio de Padua Parish Church, Silang, Cavite", icon: Heart },
  { time: "3:30 PM", label: "Cocktail hour", detail: "Hillbarn Tagaytay — welcome drinks and photos", icon: Wine },
  { time: "5:00 PM", label: "Reception", detail: "Hillbarn Tagaytay — dinner, toasts, and dancing", icon: UtensilsCrossed },
];

// Ceremony start, used for the countdown. Philippines time (UTC+8).
const WEDDING_DATE = new Date("2027-05-15T13:00:00+08:00");

const CHURCH_MAP_LINK = "https://maps.app.goo.gl/g7yYmwFJqm2NMKCt5";
const RECEPTION_MAP_LINK = "https://maps.app.goo.gl/5FUbeAaNQ675wGnc8";

const GALLERY_COLORS = ["#7C8B6F", "#B08D57", "#232420", "#A9B79C", "#D9C6A5", "#4A5240"];

const FAQS = [
  { q: "What should I wear?", a: "Please dress in our color palette: champagne, blush nude, beige, khaki, sand, taupe or mocha. Dresses, t-shirts, polo shirts, blouses, jeans and pants are all welcome, so feel free to mix and match whatever you're comfortable in. The colors are the only thing we ask you to follow. We kindly ask that you avoid white tops or all-white outfits, as white is reserved for the bride.", icon: Shirt,
    image: { src: "/outfit-guide.jpg", alt: "Guests outfit guide: color palette of champagne, blush nude, beige, khaki, sand, taupe and mocha, with outfit ideas for women and men. Kindly avoid white tops or white outfits." } },
  { q: "Are kids welcome?", a: "We love your little ones, but we're keeping the evening adults-only so everyone (including you) can relax.", icon: Baby },
  { q: "Is there parking?", a: "Yes, free on-site parking is available on a first-come, first-served basis.", icon: Car },
  { q: "Can I bring a plus one?", a: "If your invitation lists a plus one by name, you're all set. Otherwise, we've had to keep the guest list tight — thanks for understanding.", icon: UserPlus },
];

// --- Google Sheet connection ----------------------------------------------
// Paste the deployment URL from your Google Apps Script Web App here to make
// the guest list and RSVP replies live in a Google Sheet instead of the
// browser. See SETUP.md / the Apps Script code for how to set this up.
// Leave blank to keep using local browser storage only.
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzJddWZwgVlDTLzEwOau4yxH5HMD_Y6QIVvK40WupzLojcnI-rAtQdjATxbNeiiHE0/exec"; // e.g. "https://script.google.com/macros/s/AKfycb.../exec"

const sheetsConnected = () => Boolean(GOOGLE_SCRIPT_URL);

async function sheetGet(params) {
  const query = typeof params === "string" ? `action=${encodeURIComponent(params)}` : new URLSearchParams(params).toString();
  const res = await fetch(`${GOOGLE_SCRIPT_URL}?${query}`);
  if (!res.ok) throw new Error(`Sheet request failed: ${res.status}`);
  return res.json();
}

async function sheetPost(payload) {
  // text/plain avoids a CORS preflight, which Apps Script web apps don't handle.
  const res = await fetch(GOOGLE_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Sheet request failed: ${res.status}`);
  return res.json();
}

// --- Guest list storage --------------------------------------------------
// Uses the Google Sheet when GOOGLE_SCRIPT_URL is configured. Otherwise uses
// window.storage when available (Claude artifact preview), otherwise
// falls back to localStorage so the same code works in a standalone deploy.
const GUEST_LIST_KEY = "ivanne-lyca-guest-list";

async function loadGuestList() {
  if (sheetsConnected()) {
    const data = await sheetGet("guests");
    return Array.isArray(data.guests) ? data.guests : [];
  }
  try {
    if (typeof window !== "undefined" && window.storage) {
      const result = await window.storage.get(GUEST_LIST_KEY, false);
      return result ? JSON.parse(result.value) : [];
    }
  } catch {
    /* key not found or storage unavailable */
  }
  try {
    const raw = localStorage.getItem(GUEST_LIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function addGuestRemote(guest) {
  if (sheetsConnected()) {
    await sheetPost({ action: "addGuest", ...guest });
    return;
  }
  throw new Error("not-connected");
}

async function deleteGuestRemote(id) {
  if (sheetsConnected()) {
    await sheetPost({ action: "deleteGuest", id });
    return;
  }
  throw new Error("not-connected");
}

async function updateGuestRemote(guest) {
  if (sheetsConnected()) {
    await sheetPost({ action: "updateGuest", ...guest });
    return;
  }
  throw new Error("not-connected");
}

async function saveGuestList(list) {
  try {
    if (typeof window !== "undefined" && window.storage) {
      await window.storage.set(GUEST_LIST_KEY, JSON.stringify(list), false);
      return;
    }
  } catch {
    /* fall through to localStorage */
  }
  try {
    localStorage.setItem(GUEST_LIST_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

async function submitRsvpRemote(reply) {
  if (sheetsConnected()) {
    await sheetPost({ action: "rsvp", ...reply });
    return true;
  }
  return false;
}

async function fetchExistingResponse(id) {
  if (!sheetsConnected() || !id) return null;
  const data = await sheetGet({ action: "response", id });
  return data.response || null;
}

async function fetchGuestById(id) {
  if (!sheetsConnected() || !id) return null;
  const data = await sheetGet({ action: "guest", id });
  return data.guest || null;
}

async function loadResponses() {
  if (!sheetsConnected()) return [];
  const data = await sheetGet({ action: "responses" });
  return Array.isArray(data.responses) ? data.responses : [];
}

async function setResponseLock(id, locked) {
  if (!sheetsConnected()) throw new Error("not-connected");
  await sheetPost({ action: "setLock", id, locked });
}

// --- Guest list ("GuestList" tab: name | type | table | invitation) --------
// One row per person, maintained directly in the Google Sheet. Needs
// google-apps-script.gs (with the GuestList routes) deployed; until then the script
// answers "Unknown action" and loadGuestListSheet returns { ready: false }.
async function loadGuestListSheet() {
  if (!sheetsConnected()) return { ready: false, guests: [] };
  const data = await sheetGet({ action: "guestList" });
  if (data && Array.isArray(data.guests)) return { ready: true, guests: data.guests };
  return { ready: false, guests: [] };
}

async function guestListPost(payload) {
  const res = await sheetPost(payload);
  // An older deployment without these actions answers "Unknown action".
  if (!res || res.ok === false) throw new Error((res && res.error) || "save failed");
  return res;
}

// patch holds any of type, table, invitation; only those are written.
const updateGuestListRow = ({ row, name }, patch) =>
  guestListPost({ action: "updateGuestListRow", row, name, ...patch });

const addGuestListRows = (guests) => guestListPost({ action: "addGuestListRows", guests });

const deleteGuestListRow = ({ row, name }) => guestListPost({ action: "deleteGuestListRow", row, name });

// --- Tables ("Tables" tab: table | name | seats) ---------------------------
// Returns { ready: false } until the Apps Script with the tables actions is deployed.
async function loadTables() {
  if (!sheetsConnected()) return { ready: false, tables: [] };
  const data = await sheetGet({ action: "tables" });
  if (data && Array.isArray(data.tables)) return { ready: true, tables: data.tables };
  return { ready: false, tables: [] };
}

const saveTablesRemote = (tables) => guestListPost({ action: "saveTables", tables });

async function loadGalleryPhotos() {
  if (!sheetsConnected()) return [];
  try {
    const data = await sheetGet({ action: "gallery" });
    return Array.isArray(data.photos) ? data.photos.filter(Boolean) : [];
  } catch {
    return [];
  }
}

// --- Guest invite encode/decode ------------------------------------------
// Guest details (party label, names, max pax) are packed straight into the
// RSVP link itself, so no backend/database is needed to look a guest up —
// the link is the record.
function encodeGuestInvite(invite) {
  const json = JSON.stringify(invite);
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeGuestInvite(code) {
  try {
    let s = code.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return JSON.parse(decodeURIComponent(escape(atob(s))));
  } catch {
    return null;
  }
}

function buildGuestLink(guest) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?g=${encodeGuestInvite({ id: guest.id, label: guest.label, names: guest.names, maxPax: guest.maxPax })}#rsvp`;
}

function qrCodeUrl(link) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(link)}`;
}

// --- Admin login -----------------------------------------------------------
// Simple username/password gate for the guest manager. This is NOT strong
// security (it's client-side, visible in the bundle if someone inspects the
// source) — it just keeps casual visitors from stumbling into the admin
// page. Change these before sharing your site.
const ADMIN_USERNAME = "ivannelyca";
const ADMIN_PASSWORD = "May152027!";
const ADMIN_SESSION_KEY = "ivanne-lyca-admin-authed";

function isAdminAuthed() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function setAdminAuthed(value) {
  try {
    if (value) sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
    else sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

function Nav({ active, onNavigate, showRsvp }) {
  const [open, setOpen] = useState(false);
  const links = showRsvp ? [...NAV_LINKS, { id: "rsvp", label: "RSVP" }] : NAV_LINKS;
  return (
    <nav className="font-body sticky top-0 z-40 bg-[#FAFAF8]/90 backdrop-blur-sm border-b border-[#E2DFD6]">
      <div className="max-w-5xl mx-auto px-6 flex items-center justify-between h-16">
        <button onClick={() => onNavigate("hero")} className="font-display text-lg tracking-wide text-[#232420]">
          I &amp; L
        </button>
        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => onNavigate(l.id)}
              className={`text-sm tracking-wide transition-colors ${active === l.id ? "text-[#7C8B6F]" : "text-[#232420]/70 hover:text-[#232420]"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <button className="md:hidden text-[#232420]" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div className="md:hidden flex flex-col border-t border-[#E2DFD6] bg-[#FAFAF8]">
          {links.map((l) => (
            <button
              key={l.id}
              onClick={() => { onNavigate(l.id); setOpen(false); }}
              className="text-left px-6 py-3 text-sm text-[#232420]/80 border-b border-[#E2DFD6]/60"
            >
              {l.label}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
}

function getTimeLeft() {
  const diff = WEDDING_DATE.getTime() - Date.now();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

function Countdown() {
  const [timeLeft, setTimeLeft] = useState(getTimeLeft);

  useEffect(() => {
    const id = setInterval(() => setTimeLeft(getTimeLeft()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!timeLeft) {
    return <p className="font-display text-2xl text-[#7C8B6F] mt-10">We're married! 🎉</p>;
  }

  const units = [
    { label: "Days", value: timeLeft.days },
    { label: "Hours", value: timeLeft.hours },
    { label: "Minutes", value: timeLeft.minutes },
    { label: "Seconds", value: timeLeft.seconds },
  ];

  return (
    <div className="flex items-center justify-center gap-4 md:gap-8 mt-10">
      {units.map((u, i) => (
        <div key={i} className="flex flex-col items-center min-w-[3.5rem]">
          <span className="font-mono text-3xl md:text-5xl text-[#232420] tabular-nums">
            {String(u.value).padStart(2, "0")}
          </span>
          <span className="font-mono text-[10px] tracking-widest uppercase text-[#7C8B6F] mt-1">{u.label}</span>
        </div>
      ))}
    </div>
  );
}

function Hero({ onNavigate, showRsvp }) {
  return (
    <section id="hero" className="font-body relative overflow-hidden">
      <div className="max-w-5xl mx-auto px-6 pt-20 pb-24 md:pt-32 md:pb-36 text-center">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-6">Together with our families</p>
        <h1 className="font-display text-[15vw] leading-[0.95] md:text-8xl text-[#232420] font-light">
          Ivanne <span className="text-[#B08D57] italic">&amp;</span> Lyca
        </h1>
        <div className="flex items-center justify-center gap-3 mt-8 mb-4">
          <span className="h-px w-10 bg-[#232420]/30" />
          <Heart size={14} className="text-[#7C8B6F]" fill="#7C8B6F" />
          <span className="h-px w-10 bg-[#232420]/30" />
        </div>
        <p className="font-mono text-sm tracking-widest text-[#232420]/70">SATURDAY · MAY 15, 2027 · SAN ANTONIO DE PADUA PARISH SILANG</p>
        <Countdown />
        {showRsvp && (
          <button
            onClick={() => onNavigate("rsvp")}
            className="mt-12 font-body text-sm tracking-wide px-8 py-3 bg-[#232420] text-[#FAFAF8] rounded-full hover:bg-[#7C8B6F] transition-colors"
          >
            RSVP
          </button>
        )}
      </div>
      <div className="absolute -bottom-1 left-0 right-0 h-px bg-[#E2DFD6]" />
    </section>
  );
}

function Story() {
  return (
    <section id="story" className="font-body max-w-3xl mx-auto px-6 py-24">
      <SectionEyebrow label="How we got here" />
      <h2 className="font-display text-4xl md:text-5xl text-[#232420] font-light mb-14">Our story</h2>
      <div className="relative pl-8 md:pl-10">
        <div className="absolute left-0 md:left-1 top-2 bottom-2 w-px bg-[#E2DFD6]" />
        <div className="flex flex-col gap-14">
          {STORY.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={i} className="relative">
                <div className="absolute -left-8 md:-left-10 top-0.5 w-6 h-6 rounded-full bg-[#7C8B6F] flex items-center justify-center">
                  <Icon size={12} className="text-white" />
                </div>
                <p className="font-mono text-xs tracking-widest text-[#B08D57] mb-1">{s.year}</p>
                <h3 className="font-display text-2xl text-[#232420] mb-2">{s.title}</h3>
                <p className="text-[#232420]/70 leading-relaxed">{s.copy}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function SectionEyebrow({ label }) {
  return <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">{label}</p>;
}

function TicketRow({ time, label, detail, icon: Icon, isLast }) {
  return (
    <div className={`flex gap-4 py-5 ${!isLast ? "border-b border-dashed border-[#D9BE84]" : ""}`}>
      <div className="w-9 h-9 rounded-full bg-[#F7EFDD] flex items-center justify-center shrink-0">
        <Icon size={16} className="text-[#B08D57]" />
      </div>
      <span className="font-mono text-sm text-[#B08D57] w-16 shrink-0 pt-2">{time}</span>
      <div>
        <p className="font-display text-lg text-[#232420]">{label}</p>
        <p className="text-sm text-[#232420]/60 mt-0.5">{detail}</p>
      </div>
    </div>
  );
}

function MapQr({ label, link }) {
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col items-center gap-2 flex-1"
    >
      <img
        src={qrCodeUrl(link)}
        alt={`Map to ${label}`}
        className="w-24 h-24 rounded-lg border border-[#D9BE84] bg-white p-1"
      />
      <span className="font-mono text-[10px] tracking-widest text-[#B08D57] flex items-center gap-1">
        <MapPin size={10} /> {label.toUpperCase()}
      </span>
    </a>
  );
}

function Schedule() {
  return (
    <section id="schedule" className="font-body bg-gradient-to-b from-[#FBF6EA] to-[#F3E6C4] py-24">
      <div className="max-w-2xl mx-auto px-6">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#B08D57] mb-3">The day of</p>
        <h2 className="font-display text-4xl md:text-5xl text-[#232420] font-light mb-14">Schedule</h2>

        <div className="relative bg-white rounded-2xl shadow-xl border border-[#D9BE84]">
          <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F3E6C4] border border-[#D9BE84]" />
          <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F3E6C4] border border-[#D9BE84]" />
          <div className="px-8 py-3 border-b border-dashed border-[#D9BE84] flex items-center justify-between bg-[#FBF6EA] rounded-t-2xl">
            <span className="font-mono text-[10px] tracking-widest text-[#B08D57]">BOARDING PASS</span>
            <span className="font-mono text-[10px] tracking-widest text-[#B08D57]">HILLBARN TAGAYTAY</span>
          </div>
          <div className="px-8">
            {SCHEDULE.map((s, i) => (
              <TicketRow key={i} {...s} isLast={i === SCHEDULE.length - 1} />
            ))}
          </div>
          <div className="px-8 py-4 flex items-center gap-2 text-[#B08D57] border-t border-dashed border-[#D9BE84]">
            <MapPin size={14} />
            <p className="text-xs">Ceremony: San Antonio de Padua, Silang, Cavite · Reception: Hillbarn Tagaytay</p>
          </div>
          <div className="px-8 pb-6 pt-2 flex items-center gap-6 border-t border-dashed border-[#D9BE84]">
            <MapQr label="Church" link={CHURCH_MAP_LINK} />
            <MapQr label="Reception" link={RECEPTION_MAP_LINK} />
          </div>
        </div>
        <p className="text-xs text-[#232420]/40 mt-4 font-mono text-center">Scan for directions, or tap to open in Google Maps</p>
      </div>
    </section>
  );
}

const GALLERY_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];

function GalleryImage({ index, color }) {
  const [extIndex, setExtIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="aspect-square rounded-lg flex items-center justify-center" style={{ backgroundColor: color }}>
        <Camera size={20} className="text-white/40" />
      </div>
    );
  }

  return (
    <img
      src={`/gallery/photo${index + 1}.${GALLERY_PHOTO_EXTENSIONS[extIndex]}`}
      alt={`Wedding gallery photo ${index + 1}`}
      className="aspect-square rounded-lg object-cover w-full h-full"
      onError={() => {
        if (extIndex < GALLERY_PHOTO_EXTENSIONS.length - 1) setExtIndex(extIndex + 1);
        else setFailed(true);
      }}
    />
  );
}

function Gallery() {
  const [sheetPhotos, setSheetPhotos] = useState([]);
  const [checkedSheet, setCheckedSheet] = useState(false);

  useEffect(() => {
    loadGalleryPhotos()
      .then((photos) => setSheetPhotos(photos))
      .finally(() => setCheckedSheet(true));
  }, []);

  const usingSheetPhotos = checkedSheet && sheetPhotos.length > 0;

  return (
    <section id="gallery" className="font-body max-w-5xl mx-auto px-6 py-24">
      <SectionEyebrow label="A few favorites" />
      <h2 className="font-display text-4xl md:text-5xl text-[#232420] font-light mb-14">Gallery</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {usingSheetPhotos
          ? sheetPhotos.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Wedding gallery photo ${i + 1}`}
                className="aspect-square rounded-lg object-cover w-full h-full bg-[#F1EFE9]"
                loading="lazy"
              />
            ))
          : GALLERY_COLORS.map((c, i) => <GalleryImage key={i} index={i} color={c} />)}
      </div>
    </section>
  );
}

// Searchable dropdown of people in the GuestList tab, for filling an
// invitation's names. Picking calls onPick(guest); names already on the
// invitation are left out.
function GuestPicker({ guestList, exclude, onPick, placeholder = "Optional: search the guest list to add someone", autoFocus = false }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const taken = new Set(exclude.map(normalizeName));
  const q = normalizeName(query);
  const matches = guestList
    .filter((g) => !taken.has(normalizeName(g.name)))
    .filter((g) => !q || normalizeName(g.name).includes(q) || normalizeName(g.type).includes(q))
    .slice(0, 8);

  function pick(g) {
    onPick(g);
    setQuery("");
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-white border border-[#E2DFD6] rounded-lg px-3 focus-within:border-[#7C8B6F] transition-colors">
        <Search size={14} className="text-[#232420]/35 shrink-0" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          autoFocus={autoFocus}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (open && matches[0]) pick(matches[0]);
            }
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search the guest list"
          className="flex-1 py-2.5 text-sm text-[#232420] bg-transparent outline-none"
        />
      </div>
      {open && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#E2DFD6] rounded-lg shadow-lg max-h-72 overflow-y-auto">
          {matches.length === 0 && (
            <li className="px-4 py-3 text-sm text-[#232420]/45">
              {q ? "No one on the guest list matches." : "No one left to add."}
            </li>
          )}
          {matches.map((g) => (
            <li key={`${g.row}-${g.name}`}>
              <button
                type="button"
                // mousedown so the pick happens before the input's blur closes the list
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(g);
                }}
                className="w-full text-left px-4 py-2 hover:bg-[#F1EFE9] flex items-center justify-between gap-3"
              >
                <span className="text-sm text-[#232420]">{g.name}</span>
                <span className="text-[11px] font-mono text-[#232420]/45 text-right">
                  {g.type || "No type"}
                  {g.invitation ? ` · on ${g.invitation}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Keeps the GuestList tab's invitation column in step with an invitation.
// before/after are { label, names } (or null when creating / deleting).
// Guests named on the invitation get linked to it; guests who were on it
// before but no longer are get unlinked. Returns how many updates failed.
async function syncGuestListLinks(guestList, before, after) {
  const afterNames = new Set(after ? after.names.map(normalizeName) : []);
  const beforeNames = new Set(before ? before.names.map(normalizeName) : []);
  const beforeLabel = before ? normalizeName(before.label) : null;
  const updates = [];
  for (const g of guestList) {
    const name = normalizeName(g.name);
    if (after && afterNames.has(name)) {
      if (g.invitation !== after.label) updates.push([g, after.label]);
    } else if (beforeNames.has(name) && normalizeName(g.invitation) === beforeLabel) {
      updates.push([g, ""]);
    }
  }
  let failed = 0;
  for (const [g, invitation] of updates) {
    try {
      await updateGuestListRow(g, { invitation });
    } catch {
      failed++;
    }
  }
  return failed;
}

function GuestCard({ guest, guestList = [], onDelete, onUpdate }) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editLabel, setEditLabel] = useState(guest.label);
  const [editNames, setEditNames] = useState(guest.names.length ? [...guest.names] : [""]);
  const [editMaxPax, setEditMaxPax] = useState(guest.maxPax);
  const [savingEdit, setSavingEdit] = useState(false);
  const editNameRefs = useRef([]);
  const [focusLastEditName, setFocusLastEditName] = useState(false);

  const link = buildGuestLink(guest);
  const qrUrl = qrCodeUrl(link);
  const fileName = `${guest.label.trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "guest"}-qr.png`;

  useEffect(() => {
    if (focusLastEditName) {
      editNameRefs.current[editNames.length - 1]?.focus();
      setFocusLastEditName(false);
    }
  }, [editNames, focusLastEditName]);

  function handleCopy() {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  async function handleDownloadQr() {
    setDownloading(true);
    try {
      const res = await fetch(qrUrl);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // Fallback if the browser blocks the cross-origin fetch: open it so
      // they can right-click > Save image as manually.
      window.open(qrUrl, "_blank");
    } finally {
      setDownloading(false);
    }
  }

  function startEditing() {
    setEditLabel(guest.label);
    setEditNames(guest.names.length ? [...guest.names] : [""]);
    setEditMaxPax(guest.maxPax);
    setIsEditing(true);
  }

  function updateEditName(idx, value) {
    setEditNames((prev) => prev.map((n, i) => (i === idx ? value : n)));
  }

  function addEditNameField() {
    setEditNames((prev) => [...prev, ""]);
    setFocusLastEditName(true);
  }

  function removeEditNameField(idx) {
    setEditNames((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleEditNameKeyDown(e, idx) {
    if (e.key === "Tab" && !e.shiftKey && idx === editNames.length - 1) {
      e.preventDefault();
      addEditNameField();
    }
  }

  async function handleSaveEdit() {
    const cleanNames = editNames.map((n) => n.trim()).filter(Boolean);
    if (!editLabel.trim() || cleanNames.length === 0) return;
    setSavingEdit(true);
    try {
      const ok = await onUpdate({
        ...guest,
        label: editLabel.trim(),
        names: cleanNames,
        maxPax: Math.max(1, Number(editMaxPax) || 1),
      });
      if (ok) setIsEditing(false);
    } finally {
      setSavingEdit(false);
    }
  }

  if (isEditing) {
    return (
      <div className="bg-white border border-[#7C8B6F] rounded-xl p-5 flex flex-col gap-4">
        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Invitation label</label>
          <input
            value={editLabel}
            onChange={(e) => setEditLabel(e.target.value)}
            className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-2.5 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
        </div>

        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Family / household names</label>
          {guestList.length > 0 && (
            <div className="mt-2">
              <GuestPicker
                guestList={guestList}
                exclude={editNames}
                onPick={(g) => setEditNames((prev) => [...prev.filter((n) => n.trim()), g.name])}
              />
            </div>
          )}
          <div className="mt-2 flex flex-col gap-2">
            {editNames.map((n, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  ref={(el) => (editNameRefs.current[i] = el)}
                  value={n}
                  onChange={(e) => updateEditName(i, e.target.value)}
                  onKeyDown={(e) => handleEditNameKeyDown(e, i)}
                  placeholder={`Guest ${i + 1} full name`}
                  className="flex-1 bg-white border border-[#E2DFD6] rounded-lg px-4 py-2 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
                />
                {editNames.length > 1 && (
                  <button type="button" onClick={() => removeEditNameField(i)} className="text-[#232420]/30 hover:text-[#B23A3A] transition-colors shrink-0" aria-label="Remove name">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addEditNameField}
            className="mt-2 flex items-center gap-1.5 text-sm text-[#7C8B6F] hover:text-[#232420] transition-colors"
          >
            <Plus size={14} /> Add another name
          </button>
        </div>

        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Max guests allowed to attend</label>
          <input
            type="number"
            min={1}
            value={editMaxPax}
            onChange={(e) => setEditMaxPax(e.target.value)}
            className="mt-2 w-32 bg-white border border-[#E2DFD6] rounded-lg px-4 py-2 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSaveEdit}
            disabled={savingEdit}
            className="text-sm px-4 py-2 rounded-full bg-[#232420] text-white hover:bg-[#7C8B6F] transition-colors disabled:opacity-50"
          >
            {savingEdit ? "Saving…" : "Save changes"}
          </button>
          <button
            onClick={() => setIsEditing(false)}
            disabled={savingEdit}
            className="text-sm px-4 py-2 rounded-full border border-[#232420]/20 text-[#232420]/70 hover:border-[#232420]/50 transition-colors"
          >
            Cancel
          </button>
        </div>
        <p className="text-xs text-[#232420]/40">
          The invite link and QR code stay the same after editing — you don't need to reshare them.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E2DFD6] rounded-xl p-5 flex flex-col md:flex-row gap-5">
      <div className="shrink-0 flex flex-col items-center gap-2">
        <img src={qrUrl} alt={`QR code for ${guest.label}`} className="w-28 h-28 rounded-lg border border-[#E2DFD6]" />
        <button
          onClick={handleDownloadQr}
          disabled={downloading}
          className="text-[11px] shrink-0 px-2.5 py-1 rounded-md border border-[#232420]/20 text-[#232420]/60 hover:border-[#232420]/50 hover:text-[#232420] transition-colors flex items-center gap-1 disabled:opacity-50"
        >
          <Download size={11} /> {downloading ? "Saving…" : "Download"}
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-lg text-[#232420]">{guest.label}</p>
            <p className="text-xs text-[#232420]/50 font-mono mt-0.5">
              {guest.names.join(", ")} · max {guest.maxPax} pax
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={startEditing} className="text-[#232420]/30 hover:text-[#7C8B6F] transition-colors" aria-label="Edit guest">
              <Pencil size={16} />
            </button>
            <button onClick={() => onDelete(guest.id)} className="text-[#232420]/30 hover:text-[#B23A3A] transition-colors" aria-label="Delete guest">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 bg-[#F1EFE9] rounded-lg px-3 py-2">
          <LinkIcon size={14} className="text-[#7C8B6F] shrink-0" />
          <input readOnly value={link} className="bg-transparent text-xs font-mono text-[#232420]/70 flex-1 min-w-0 outline-none truncate" />
          <button onClick={handleCopy} className="text-xs shrink-0 px-3 py-1.5 rounded-md bg-[#232420] text-white hover:bg-[#7C8B6F] transition-colors flex items-center gap-1">
            <Copy size={12} /> {copied ? "Copied" : "Copy"}
          </button>
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs shrink-0 px-3 py-1.5 rounded-md border border-[#232420]/20 text-[#232420]/70 hover:border-[#232420]/50 transition-colors"
          >
            Open
          </a>
        </div>
      </div>
    </div>
  );
}

function AdminGate({ children }) {
  const [authed, setAuthed] = useState(isAdminAuthed());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      setAdminAuthed(true);
      setAuthed(true);
      setError(false);
    } else {
      setError(true);
    }
  }

  if (authed) return children;

  return (
    <div className="font-body min-h-screen flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-[#F1EFE9] rounded-xl p-8 flex flex-col gap-4">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F]">Couple only</p>
        <h1 className="font-display text-2xl text-[#232420] font-light mb-2">Sign in to manage guests</h1>

        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Username</label>
          <input
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
        </div>
        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
        </div>

        {error && <p className="text-xs text-[#B23A3A]">Incorrect username or password.</p>}

        <button
          type="submit"
          className="mt-2 bg-[#232420] text-white rounded-full py-3 text-sm tracking-wide hover:bg-[#7C8B6F] transition-colors"
        >
          Sign in
        </button>
      </form>
    </div>
  );
}

function ResponseRow({ response, onToggleLock }) {
  const [busy, setBusy] = useState(false);
  const isLocked = response.locked !== false;

  async function handleToggle() {
    setBusy(true);
    try {
      await onToggleLock(response.id, !isLocked);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border border-[#E2DFD6] rounded-xl p-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-display text-base text-[#232420]">{response.label}</p>
        <p className="text-xs text-[#232420]/60 mt-0.5">
          {response.attending === "yes" ? "Attending" : "Not attending"}
          {response.attendingNames ? ` — ${response.attendingNames}` : ""}
        </p>
        {response.message && <p className="text-xs text-[#232420]/40 mt-1 italic">"{response.message}"</p>}
      </div>
      <button
        onClick={handleToggle}
        disabled={busy || !response.id}
        className={`shrink-0 text-xs px-3 py-1.5 rounded-md border flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
          isLocked
            ? "border-[#232420]/20 text-[#232420]/60 hover:border-[#232420]/50"
            : "border-[#7C8B6F] text-[#7C8B6F] bg-[#EAF1E4]"
        }`}
      >
        {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
        {busy ? "…" : isLocked ? "Locked" : "Unlocked"}
      </button>
    </div>
  );
}

function AdminPage() {
  const [guests, setGuests] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [label, setLabel] = useState("");
  const [names, setNames] = useState([""]);
  const [maxPax, setMaxPax] = useState(1);
  const [maxPaxTouched, setMaxPaxTouched] = useState(false);
  const nameInputRefs = useRef([]);
  const [focusLastName, setFocusLastName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [responses, setResponses] = useState([]);
  const [responsesLoaded, setResponsesLoaded] = useState(false);
  // People from the GuestList tab, for the "pick from guest list" search.
  const [guestList, setGuestList] = useState([]);

  useEffect(() => {
    refreshGuests();
    if (sheetsConnected()) refreshResponses();
    refreshGuestList();
  }, []);

  function refreshGuestList() {
    loadGuestListSheet()
      .then((res) => setGuestList(res.guests))
      .catch(() => setGuestList([]));
  }

  // Links/unlinks GuestList people after an invitation is saved; a failure
  // here doesn't undo the invitation, it just says so.
  async function linkGuestList(before, after) {
    if (!guestList.length) return;
    const failed = await syncGuestListLinks(guestList, before, after);
    refreshGuestList();
    if (failed) {
      alert(`The invitation was saved, but ${failed} guest${failed === 1 ? "" : "s"} couldn't be linked to it in Guest management. You can set their invitation there.`);
    }
  }

  function pickName(g) {
    setNames((prev) => {
      const next = [...prev.filter((n) => n.trim()), g.name];
      if (!maxPaxTouched) setMaxPax(next.length);
      return next;
    });
  }

  function refreshResponses() {
    setResponsesLoaded(false);
    loadResponses()
      .then((list) => setResponses(list))
      .catch(() => setResponses([]))
      .finally(() => setResponsesLoaded(true));
  }

  async function handleToggleLock(id, locked) {
    try {
      await setResponseLock(id, locked);
      refreshResponses();
    } catch {
      alert("Couldn't update that response's lock. Try again.");
    }
  }

  function refreshGuests() {
    setLoaded(false);
    setLoadError(false);
    loadGuestList()
      .then((list) => {
        setGuests(list);
        setLoaded(true);
      })
      .catch(() => {
        setLoadError(true);
        setLoaded(true);
      });
  }

  useEffect(() => {
    if (focusLastName) {
      nameInputRefs.current[names.length - 1]?.focus();
      setFocusLastName(false);
    }
  }, [names, focusLastName]);

  function updateName(idx, value) {
    setNames((prev) => {
      const next = prev.map((n, i) => (i === idx ? value : n));
      if (!maxPaxTouched) setMaxPax(Math.max(1, next.filter((n) => n.trim()).length));
      return next;
    });
  }

  function addNameField() {
    setNames((prev) => {
      const next = [...prev, ""];
      if (!maxPaxTouched) setMaxPax(next.filter((n) => n.trim()).length || 1);
      return next;
    });
    setFocusLastName(true);
  }

  function handleNameKeyDown(e, idx) {
    if (e.key === "Tab" && !e.shiftKey && idx === names.length - 1) {
      e.preventDefault();
      addNameField();
    }
  }

  function removeNameField(idx) {
    setNames((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (!maxPaxTouched) setMaxPax(Math.max(1, next.filter((n) => n.trim()).length));
      return next;
    });
  }

  async function handleAddGuest(e) {
    e.preventDefault();
    const cleanNames = names.map((n) => n.trim()).filter(Boolean);
    if (!label.trim() || cleanNames.length === 0) return;
    const guest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: label.trim(),
      names: cleanNames,
      maxPax: Math.max(1, Number(maxPax) || 1),
    };
    setSaving(true);
    try {
      if (sheetsConnected()) {
        await addGuestRemote(guest);
        refreshGuests();
        await linkGuestList(null, guest);
      } else {
        const next = [...guests, guest];
        setGuests(next);
        saveGuestList(next);
      }
      setLabel("");
      setNames([""]);
      setMaxPax(1);
      setMaxPaxTouched(false);
    } catch {
      alert("Couldn't save to the Google Sheet. Check the connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    const before = guests.find((g) => g.id === id);
    try {
      if (sheetsConnected()) {
        await deleteGuestRemote(id);
        refreshGuests();
        if (before) await linkGuestList(before, null);
      } else {
        const next = guests.filter((g) => g.id !== id);
        setGuests(next);
        saveGuestList(next);
      }
    } catch {
      alert("Couldn't remove that guest from the Google Sheet. Try again.");
    }
  }

  async function handleUpdate(updatedGuest) {
    const before = guests.find((g) => g.id === updatedGuest.id);
    try {
      if (sheetsConnected()) {
        await updateGuestRemote(updatedGuest);
        refreshGuests();
        await linkGuestList(before || null, updatedGuest);
      } else {
        const next = guests.map((g) => (g.id === updatedGuest.id ? updatedGuest : g));
        setGuests(next);
        saveGuestList(next);
      }
      return true;
    } catch {
      alert("Couldn't save changes to the Google Sheet. Try again.");
      return false;
    }
  }

  function goToPreview() {
    window.location.search = "preview=1";
  }

  return (
    <div className="font-body max-w-3xl mx-auto px-6 py-12">
      <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">RSVP management</p>
      <h1 className="font-display text-4xl text-[#232420] font-light mb-2">Invites &amp; replies</h1>

      <div className={`mb-6 text-xs font-mono rounded-lg px-4 py-2.5 inline-flex items-center gap-2 ${
        sheetsConnected() ? "bg-[#EAF1E4] text-[#4A5240]" : "bg-[#F7EFDD] text-[#B08D57]"
      }`}>
        <span className={`w-1.5 h-1.5 rounded-full ${sheetsConnected() ? "bg-[#7C8B6F]" : "bg-[#B08D57]"}`} />
        {sheetsConnected() ? "Connected to Google Sheet" : "Not connected — saving in this browser only. See SETUP.md to connect a Google Sheet."}
      </div>

      <p className="text-sm text-[#232420]/60 mb-4">
        Add each invitation below to generate a unique RSVP link and QR code. The link carries the guest names and pax
        allowance right in it, so when they open it (or scan the code) their RSVP form is pre-filled just for them.
      </p>
      <p className="text-sm text-[#232420]/60 mb-10">
        The RSVP section is hidden on the public site — visitors without a guest link never see it or a generic form.{" "}
        <button onClick={goToPreview} className="text-[#7C8B6F] underline underline-offset-2 hover:text-[#232420]">
          Preview a blank RSVP form
        </button>{" "}
        to see how it looks yourself.
      </p>

      <form onSubmit={handleAddGuest} className="bg-[#F1EFE9] rounded-xl p-6 mb-10 flex flex-col gap-4">
        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Invitation label</label>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. The Reyes Family, or Maria Santos"
            className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
        </div>

        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">
            Family / household names
          </label>
          {guestList.length > 0 && (
            <div className="mt-2">
              <GuestPicker guestList={guestList} exclude={names} onPick={pickName} />
            </div>
          )}
          <div className="mt-2 flex flex-col gap-2">
            {names.map((n, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  ref={(el) => (nameInputRefs.current[i] = el)}
                  value={n}
                  onChange={(e) => updateName(i, e.target.value)}
                  onKeyDown={(e) => handleNameKeyDown(e, i)}
                  placeholder={`Guest ${i + 1} full name`}
                  className="flex-1 bg-white border border-[#E2DFD6] rounded-lg px-4 py-2.5 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
                />
                {names.length > 1 && (
                  <button type="button" onClick={() => removeNameField(i)} className="text-[#232420]/30 hover:text-[#B23A3A] transition-colors shrink-0" aria-label="Remove name">
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addNameField}
            className="mt-3 flex items-center gap-1.5 text-sm text-[#7C8B6F] hover:text-[#232420] transition-colors"
          >
            <Plus size={16} /> Add another name to this invite
          </button>
          <p className="text-[11px] text-[#232420]/35 mt-1">Tip: press Tab on the last name field to add another.</p>
        </div>

        <div>
          <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">
            Max guests allowed to attend
          </label>
          <input
            type="number"
            min={1}
            max={Math.max(names.filter((n) => n.trim()).length, 1)}
            value={maxPax}
            onChange={(e) => {
              setMaxPaxTouched(true);
              setMaxPax(e.target.value);
            }}
            className="mt-2 w-32 bg-white border border-[#E2DFD6] rounded-lg px-4 py-2.5 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
          />
          <p className="text-xs text-[#232420]/40 mt-2">
            List everyone in the household above, then set how many of them can actually attend — the guest picks
            who, up to this number, when they RSVP.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-2 self-start bg-[#232420] text-white rounded-full px-6 py-2.5 text-sm tracking-wide hover:bg-[#7C8B6F] transition-colors disabled:opacity-50"
        >
          {saving ? "Saving…" : "Generate link & QR code"}
        </button>
      </form>

      <h2 className="font-display text-2xl text-[#232420] font-light mb-4">
        {loaded ? `${guests.length} invitation${guests.length === 1 ? "" : "s"} created` : "Loading…"}
      </h2>

      {loadError && (
        <p className="text-sm text-[#B23A3A] mb-4">
          Couldn't reach the Google Sheet. Double-check the deployment URL and that it's deployed with "Anyone" access.
        </p>
      )}

      {loaded && guests.length === 0 && !loadError && (
        <p className="text-sm text-[#232420]/50 flex items-center gap-2">
          <QrCode size={16} /> No invitations yet — add one above to get started.
        </p>
      )}

      <div className="flex flex-col gap-4">
        {guests.map((g) => (
          <GuestCard key={g.id} guest={g} guestList={guestList} onDelete={handleDelete} onUpdate={handleUpdate} />
        ))}
      </div>

      {sheetsConnected() && (
        <>
          <h2 className="font-display text-2xl text-[#232420] font-light mb-2 mt-14">
            {responsesLoaded ? `${responses.length} RSVP repl${responses.length === 1 ? "y" : "ies"}` : "Loading replies…"}
          </h2>
          <p className="text-xs text-[#232420]/40 mb-4">
            Replies are locked by default once submitted. Click a reply to unlock it and let that guest resubmit —
            it locks again automatically once they do.
          </p>
          <div className="flex flex-col gap-3">
            {responses.map((r, i) => (
              <ResponseRow key={r.id || i} response={r} onToggleLock={handleToggleLock} />
            ))}
          </div>
          {responsesLoaded && responses.length === 0 && (
            <p className="text-sm text-[#232420]/50">No RSVP replies yet.</p>
          )}
        </>
      )}

      <p className="text-xs text-[#232420]/40 mt-10 font-mono leading-relaxed">
        {sheetsConnected()
          ? "Guests and RSVP replies are both saved to your connected Google Sheet, viewable/editable there anytime."
          : "Note: each link is self-contained (no shared database), so it personalizes invites without needing one. But guests and replies are only saved in this browser right now — see SETUP.md to connect a Google Sheet so everything is saved centrally."}
      </p>
    </div>
  );
}

// --- Admin dashboard -------------------------------------------------------
// After login the couple lands on a dashboard with a summary and one card per
// module. The current module is kept in the URL (?admin=1&view=rsvp) so a
// refresh stays on the same screen.
const ADMIN_VIEWS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "rsvp", label: "RSVP management", icon: Mail },
  { id: "guests", label: "Guest management", icon: Users },
  { id: "tables", label: "Tables", icon: Armchair },
];

function readAdminView() {
  const v = new URLSearchParams(window.location.search).get("view");
  return ADMIN_VIEWS.some((x) => x.id === v) ? v : "dashboard";
}

function writeAdminView(view) {
  const params = new URLSearchParams(window.location.search);
  if (view === "dashboard") params.delete("view");
  else params.set("view", view);
  window.history.pushState(null, "", `${window.location.pathname}?${params}`);
}

function countAttendingPax(response) {
  if (response.attending !== "yes") return 0;
  const count = Number(response.guestCount);
  if (count > 0) return count;
  const names = Array.isArray(response.attendingNames)
    ? response.attendingNames
    : String(response.attendingNames || "").split(",");
  return names.map((n) => String(n).trim()).filter(Boolean).length;
}

function StatTile({ label, value, hint }) {
  return (
    <div className="bg-white border border-[#E2DFD6] rounded-xl p-5">
      <p className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/50">{label}</p>
      <p className="font-display text-3xl text-[#232420] font-light mt-2 tabular-nums">{value}</p>
      {hint && <p className="text-xs text-[#232420]/40 mt-1">{hint}</p>}
    </div>
  );
}

function ModuleCard({ icon: Icon, title, description, badge, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="group text-left bg-[#F1EFE9] hover:bg-[#EAE7DE] rounded-xl p-6 flex flex-col gap-3 transition-colors"
    >
      <div className="flex items-center justify-between">
        <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-[#7C8B6F]">
          <Icon size={18} />
        </span>
        {badge && (
          <span className="text-[10px] font-mono tracking-widest uppercase px-2 py-1 rounded-full bg-[#F7EFDD] text-[#B08D57]">
            {badge}
          </span>
        )}
      </div>
      <p className="font-display text-xl text-[#232420]">{title}</p>
      <p className="text-sm text-[#232420]/60">{description}</p>
      <span className="text-sm text-[#7C8B6F] flex items-center gap-1 group-hover:gap-2 transition-all">
        Open <ArrowRight size={14} />
      </span>
    </button>
  );
}

function AdminDashboard({ onOpen }) {
  const [guests, setGuests] = useState([]);
  const [responses, setResponses] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    Promise.all([loadGuestList(), loadResponses()])
      .then(([g, r]) => {
        setGuests(g);
        setResponses(r);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoaded(true));
  }, []);

  const invitedPax = guests.reduce((sum, g) => sum + (Number(g.maxPax) || 0), 0);
  const attendingPax = responses.reduce((sum, r) => sum + countAttendingPax(r), 0);
  const declined = responses.filter((r) => r.attending && r.attending !== "yes").length;
  const awaiting = Math.max(0, guests.length - responses.length);
  const show = (n) => (loaded && !loadError ? n : "—");

  return (
    <div className="font-body max-w-3xl mx-auto px-6 py-12">
      <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">Couple only</p>
      <h1 className="font-display text-4xl text-[#232420] font-light mb-8">Dashboard</h1>

      {loadError && (
        <p className="text-sm text-[#B23A3A] mb-4">Couldn't load the numbers from the Google Sheet.</p>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-12">
        <StatTile label="Invitations" value={show(guests.length)} hint={`${show(invitedPax)} seats offered`} />
        <StatTile label="Replies" value={show(responses.length)} hint={`${show(awaiting)} awaiting`} />
        <StatTile label="Attending" value={show(attendingPax)} hint="guests confirmed" />
        <StatTile label="Declined" value={show(declined)} hint="invitations" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <ModuleCard
          icon={Mail}
          title="RSVP management"
          description="Create invite links and QR codes, and review or unlock RSVP replies."
          onOpen={() => onOpen("rsvp")}
        />
        <ModuleCard
          icon={Users}
          title="Guest management"
          description="Every guest by name, with their type, table number and whether they're attending."
          onOpen={() => onOpen("guests")}
        />
        <ModuleCard
          icon={Armchair}
          title="Tables"
          description="Set up the reception tables and choose who sits in each seat."
          onOpen={() => onOpen("tables")}
        />
      </div>
    </div>
  );
}

// Stored in the sheet as these exact labels; the Apps Script puts the same
// list on the type column as a dropdown.
const GUEST_TYPES = [
  "Bride",
  "Groom",
  "Family of bride",
  "Family of groom",
  "Sponsor (bride)",
  "Sponsor (groom)",
  "Ninong & Ninang (bride)",
  "Ninong & Ninang (groom)",
  "Entourage (bride)",
  "Entourage (groom)",
  "Bride guest",
  "Groom guest",
];

const GUEST_STATUS = {
  attending: { label: "Attending", className: "bg-[#EAF1E4] text-[#4A5240]" },
  declined: { label: "Not attending", className: "bg-[#F6E4E4] text-[#B23A3A]" },
  pending: { label: "Pending", className: "bg-[#F7EFDD] text-[#B08D57]" },
  unmatched: { label: "No invite found", className: "bg-[#F1EFE9] text-[#232420]/50" },
};

const normalizeName = (n) => String(n || "").trim().toLowerCase().replace(/\s+/g, " ");

// "tbd" in the sheet means the same as an empty cell.
const cleanTable = (t) => (normalizeName(t) === "tbd" ? "" : String(t || "").trim());

// Matches a typed-in type to the canonical label, ignoring case; anything
// else is kept as written so nothing in the sheet is lost.
function canonicalType(type) {
  const t = normalizeName(type);
  return GUEST_TYPES.find((x) => normalizeName(x) === t) || String(type || "").trim();
}

// Finds the person's invitation (by the invitation column, else by looking
// for their name on any invitation) and works out their RSVP status:
// named in the reply = attending, reply without them = not attending,
// no reply yet = pending.
function guestStatus(guest, invites, replyById) {
  // The couple are attending regardless of any test RSVPs with their names.
  if (["Bride", "Groom"].includes(canonicalType(guest.type))) return "attending";
  const name = normalizeName(guest.name);
  const label = normalizeName(guest.invitation);
  const invite = label
    ? invites.find((i) => normalizeName(i.label) === label)
    : invites.find((i) => (i.names || []).some((n) => normalizeName(n) === name));
  if (!invite) return "unmatched";
  const reply = replyById.get(String(invite.id));
  if (!reply) return "pending";
  if (reply.attending !== "yes") return "declined";
  const going = String(reply.attendingNames || "").split(",").map(normalizeName);
  if (going.includes(name)) return "attending";
  // Replied yes but this exact name isn't on the invitation (e.g. spelled
  // differently in the GuestList), so we can't tell.
  const onInvite = (invite.names || []).some((n) => normalizeName(n) === name);
  return onInvite ? "declined" : "unmatched";
}

// Shows a guest's name with a pencil; click it to rename inline.
// Enter or clicking away saves, Esc cancels.
function GuestNameCell({ name, onRename }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);

  function start() {
    setDraft(name);
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    const next = draft.replace(/\s+/g, " ").trim();
    if (next && next !== name) onRename(next);
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
        aria-label="Guest name"
        className="w-44 bg-white border border-[#7C8B6F] rounded-md px-2 py-1 text-sm text-[#232420] outline-none"
      />
    );
  }

  return (
    <span className="group inline-flex items-center gap-1.5">
      {name}
      <button
        onClick={start}
        className="text-[#232420]/25 hover:text-[#7C8B6F] transition-colors"
        aria-label={`Rename ${name}`}
      >
        <Pencil size={12} />
      </button>
    </span>
  );
}

function GuestTableInput({ value, onSave }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  function commit() {
    const next = draft.trim();
    if (next !== value) onSave(next);
  }

  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      placeholder="TBD"
      aria-label="Table number"
      className="w-16 bg-white border border-[#E2DFD6] rounded-md px-2 py-1 text-sm text-[#232420] placeholder:text-[#232420]/35 outline-none focus:border-[#7C8B6F]"
    />
  );
}

function GuestListSetupNotice() {
  return (
    <div className="bg-[#F7EFDD] rounded-xl p-6 text-sm text-[#232420]/80 flex flex-col gap-2">
      <p className="font-display text-xl text-[#232420]">Connect the GuestList tab</p>
      <p>
        The Google Sheet isn't serving a guest list yet. Update your Apps Script with <span className="font-mono">google-apps-script.gs</span>{" "}
        from this project and redeploy it.
      </p>
      <p>
        Then fill in the <span className="font-mono">GuestList</span> tab, one person per row:{" "}
        <span className="font-mono">name | type | table | invitation</span>.
      </p>
    </div>
  );
}

// Turns pasted text into guests. Each line is one person: either just a name,
// or columns copied from a spreadsheet (tab-separated) in the order
// name, type, table, invitation. Blank fields fall back to the defaults.
function parseGuestPaste(text, defaults) {
  return text
    .split(/\r?\n/)
    .map((line) => line.split("\t").map((c) => c.trim()))
    .filter((cols) => cols[0])
    .filter((cols) => normalizeName(cols[0]) !== "name") // skip a pasted header row
    .map(([name, type, table, invitation]) => ({
      name: name.replace(/\s+/g, " "),
      type: canonicalType(type || defaults.type),
      table: cleanTable(table || defaults.table),
      invitation: invitation || defaults.invitation,
    }));
}

function saveErrorMessage(err, what) {
  if (err && err.message === "Unknown action") {
    return `Couldn't ${what}: the Apps Script deployment doesn't have this feature yet. Paste the latest google-apps-script.gs into the editor and deploy a new version.`;
  }
  if (err && err.message === "Name already used") {
    return `Couldn't ${what}: another guest already has that name. Add something to tell them apart, like "(2)" or a surname.`;
  }
  if (err && err.message === "Name can't be empty") {
    return `Couldn't ${what}: the name can't be empty.`;
  }
  if (err && err.message === "Guest not found") {
    return `Couldn't ${what}: that guest isn't in the GuestList tab anymore. Click Refresh to reload it.`;
  }
  return `Couldn't ${what} in the Google Sheet. Try again.`;
}

function AddGuestsPanel({ invites, existing, onAdd, onClose }) {
  const [text, setText] = useState("");
  const [type, setType] = useState("");
  const [table, setTable] = useState("");
  const [invitation, setInvitation] = useState("");
  const [saving, setSaving] = useState(false);

  const parsed = parseGuestPaste(text, { type, table, invitation });
  const seen = new Set(existing);
  const fresh = [];
  let skipped = 0;
  for (const g of parsed) {
    const key = normalizeName(g.name);
    if (seen.has(key)) skipped++;
    else {
      seen.add(key);
      fresh.push(g);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!fresh.length) return;
    setSaving(true);
    try {
      await onAdd(fresh);
      setText("");
    } finally {
      setSaving(false);
    }
  }

  const fieldClass =
    "w-full bg-white border border-[#E2DFD6] rounded-lg px-3 py-2 text-sm text-[#232420] outline-none focus:border-[#7C8B6F]";
  const labelClass = "text-[11px] font-mono tracking-widest uppercase text-[#232420]/50";

  return (
    <form onSubmit={handleSubmit} className="bg-[#F1EFE9] rounded-xl p-6 mb-8 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="font-display text-xl text-[#232420]">Add guests</p>
        <button type="button" onClick={onClose} className="text-[#232420]/40 hover:text-[#232420]" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div>
        <label className={labelClass}>Names, one per line</label>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"Maria Santos\nJuan Santos\nRuben Cruz"}
          className={`${fieldClass} mt-2 font-mono`}
        />
        <p className="text-xs text-[#232420]/40 mt-1">
          You can also paste rows copied from a spreadsheet with columns in this order: name, type, table, invitation.
          Empty columns use the settings below.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className={`${fieldClass} mt-2`}>
            <option value="">Set later</option>
            {GUEST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Table</label>
          <input value={table} onChange={(e) => setTable(e.target.value)} placeholder="TBD" className={`${fieldClass} mt-2`} />
        </div>
        <div>
          <label className={labelClass}>Invitation</label>
          <select value={invitation} onChange={(e) => setInvitation(e.target.value)} className={`${fieldClass} mt-2`}>
            <option value="">None / set later</option>
            {invites.map((i) => <option key={i.id} value={i.label}>{i.label}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving || fresh.length === 0}
          className="bg-[#232420] text-white rounded-full px-6 py-2.5 text-sm tracking-wide hover:bg-[#7C8B6F] transition-colors disabled:opacity-50"
        >
          {saving ? "Adding…" : `Add ${fresh.length || ""} guest${fresh.length === 1 ? "" : "s"}`}
        </button>
        {skipped > 0 && (
          <p className="text-xs text-[#B08D57]">
            {skipped} name{skipped === 1 ? " is" : "s are"} already on the list and will be skipped.
          </p>
        )}
      </div>
    </form>
  );
}

function GuestManagement() {
  const [guests, setGuests] = useState([]);
  const [invites, setInvites] = useState([]);
  const [responses, setResponses] = useState([]);
  const [ready, setReady] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showMissing, setShowMissing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [importing, setImporting] = useState(false);

  function refresh() {
    setLoaded(false);
    setLoadError(false);
    return Promise.all([loadGuestListSheet(), loadGuestList(), loadResponses()])
      .then(([list, inv, resp]) => {
        setReady(list.ready);
        setGuests(list.guests);
        setInvites(inv);
        setResponses(resp);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoaded(true));
  }

  useEffect(() => {
    refresh();
  }, []);

  async function updateGuest(guest, patch) {
    const updated = { ...guest, ...patch };
    setGuests((list) => list.map((g) => (g === guest ? updated : g)));
    try {
      const res = await updateGuestListRow(guest, patch);
      if (res.row && res.row !== guest.row) {
        setGuests((list) => list.map((g) => (g === updated ? { ...updated, row: res.row } : g)));
      }
    } catch (err) {
      setGuests((list) => list.map((g) => (g === updated ? guest : g)));
      alert(saveErrorMessage(err, `save ${guest.name}'s details`));
    }
  }

  async function renameGuest(guest, newName) {
    const taken = guests.some((g) => g !== guest && normalizeName(g.name) === normalizeName(newName));
    if (taken) {
      alert(saveErrorMessage(new Error("Name already used"), `rename ${guest.name}`));
      return;
    }
    const updated = { ...guest, name: newName };
    setGuests((list) => list.map((g) => (g === guest ? updated : g)));
    try {
      const res = await updateGuestListRow(guest, { newName });
      // An older script deployment ignores newName without complaining.
      if (!res.renamed) throw new Error("Unknown action");
      if (res.row && res.row !== guest.row) {
        setGuests((list) => list.map((g) => (g === updated ? { ...updated, row: res.row } : g)));
      }
    } catch (err) {
      setGuests((list) => list.map((g) => (g === updated ? guest : g)));
      alert(saveErrorMessage(err, `rename ${guest.name}`));
    }
  }

  async function addGuests(list) {
    try {
      await addGuestListRows(list);
      await refresh();
      return true;
    } catch (err) {
      alert(saveErrorMessage(err, "add guests"));
      return false;
    }
  }

  async function deleteGuest(guest) {
    if (!window.confirm(`Remove ${guest.name} from the guest list?`)) return;
    setGuests((list) => list.filter((g) => g !== guest));
    try {
      await deleteGuestListRow(guest);
      // Rows below it moved up one, so reload to keep row numbers right.
      refresh();
    } catch (err) {
      alert(saveErrorMessage(err, `remove ${guest.name}`));
      refresh();
    }
  }

  const replyById = new Map(responses.map((r) => [String(r.id), r]));
  const rows = guests.map((g) => ({
    guest: g,
    type: canonicalType(g.type),
    table: cleanTable(g.table),
    status: guestStatus(g, invites, replyById),
  }));

  const query = normalizeName(search);
  const visible = rows.filter(
    (r) =>
      (typeFilter === "all" || (typeFilter === "" ? !r.type : r.type === typeFilter)) &&
      (statusFilter === "all" || r.status === statusFilter) &&
      (!query ||
        normalizeName(r.guest.name).includes(query) ||
        normalizeName(r.guest.invitation).includes(query) ||
        normalizeName(r.table) === query)
  );
  const count = (status) => rows.filter((r) => r.status === status).length;
  // Per-type totals for the type filter, and status totals for what's shown.
  const typeCount = (type) => rows.filter((r) => r.type === type).length;
  const visibleCount = (status) => visible.filter((r) => r.status === status).length;

  // Names on invitations that aren't in the GuestList tab yet.
  const listedNames = guests.map((g) => normalizeName(g.name));
  const listed = new Set(listedNames);
  const missing = invites.flatMap((i) =>
    (i.names || []).filter((n) => !listed.has(normalizeName(n))).map((n) => ({ name: n, invite: i.label }))
  );

  async function importMissing() {
    setImporting(true);
    const ok = await addGuests(missing.map((m) => ({ name: m.name, type: "", table: "", invitation: m.invite })));
    setImporting(false);
    if (ok) setShowMissing(false);
  }

  const extraTypes = [...new Set(rows.map((r) => r.type).filter((t) => t && !GUEST_TYPES.includes(t)))];
  const inviteLabels = invites.map((i) => i.label);
  const selectClass =
    "bg-white border border-[#E2DFD6] rounded-lg px-3 py-2 text-sm text-[#232420] outline-none focus:border-[#7C8B6F]";

  return (
    <div className="font-body max-w-5xl mx-auto px-6 py-12">
      <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">Guest management</p>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="font-display text-4xl text-[#232420] font-light">Guests</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={refresh}
            disabled={!loaded}
            className="text-sm px-4 py-2 rounded-full border border-[#232420]/20 text-[#232420]/70 hover:border-[#232420]/50 transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loaded ? "" : "animate-spin"} /> Refresh
          </button>
          {ready && (
            <button
              onClick={() => setShowAdd((v) => !v)}
              className="text-sm px-4 py-2 rounded-full bg-[#232420] text-white hover:bg-[#7C8B6F] transition-colors flex items-center gap-1.5"
            >
              <UserPlus size={14} /> Add guests
            </button>
          )}
        </div>
      </div>

      {loadError && <p className="text-sm text-[#B23A3A] mb-4">Couldn't load the guest list from the Google Sheet.</p>}

      {loaded && !loadError && !ready ? (
        <GuestListSetupNotice />
      ) : (
        <>
          {showAdd && (
            <AddGuestsPanel
              invites={invites}
              existing={listedNames}
              onAdd={async (list) => {
                if (await addGuests(list)) setShowAdd(false);
              }}
              onClose={() => setShowAdd(false)}
            />
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            <StatTile label="Guests" value={loaded ? rows.length : "—"} hint="in the GuestList tab" />
            <StatTile label="Attending" value={loaded ? count("attending") : "—"} />
            <StatTile label="Not attending" value={loaded ? count("declined") : "—"} />
            <StatTile
              label="Pending"
              value={loaded ? count("pending") : "—"}
              hint={loaded && count("unmatched") ? `+${count("unmatched")} with no invite found` : "no RSVP yet"}
            />
          </div>

          {loaded && missing.length > 0 && (
            <div className="mb-6 text-sm rounded-lg px-4 py-3 bg-[#F1EFE9] text-[#232420]/70">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button onClick={() => setShowMissing((v) => !v)} className="flex items-center gap-1.5 text-left">
                  <ChevronDown size={14} className={`transition-transform ${showMissing ? "rotate-180" : ""}`} />
                  {missing.length} name{missing.length === 1 ? "" : "s"} on invitations {missing.length === 1 ? "isn't" : "aren't"} on
                  the guest list yet
                </button>
                <button
                  onClick={importMissing}
                  disabled={importing}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#7C8B6F] text-[#7C8B6F] hover:bg-[#7C8B6F] hover:text-white transition-colors disabled:opacity-50"
                >
                  {importing ? "Adding…" : `Add ${missing.length === 1 ? "it" : `all ${missing.length}`}`}
                </button>
              </div>
              {showMissing && (
                <ul className="mt-2 ml-5 list-disc text-xs font-mono text-[#232420]/60 flex flex-col gap-0.5">
                  {missing.map((m, i) => (
                    <li key={i}>{m.name} — {m.invite}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, invitation or table"
              className={`${selectClass} flex-1 min-w-[12rem]`}
            />
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectClass} aria-label="Filter by type">
              <option value="all">All types ({rows.length})</option>
              {[...GUEST_TYPES, ...extraTypes].map((t) => (
                <option key={t} value={t}>{t} ({typeCount(t)})</option>
              ))}
              <option value="">No type yet ({typeCount("")})</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {Object.entries(GUEST_STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
            </select>
          </div>

          {loaded && (
            <p className="text-sm text-[#232420]/70 mb-3">
              <span className="font-display text-xl text-[#232420] mr-1">{visible.length}</span>
              {typeFilter === "all" ? "guests" : typeFilter === "" ? "guests with no type yet" : typeFilter}
              {visible.length !== rows.length && <span className="text-[#232420]/40"> of {rows.length}</span>}
              <span className="text-xs text-[#232420]/45 ml-2">
                · {visibleCount("attending")} attending · {visibleCount("declined")} not attending ·{" "}
                {visibleCount("pending")} pending
                {visibleCount("unmatched") ? ` · ${visibleCount("unmatched")} no invite found` : ""}
              </span>
            </p>
          )}

          <div className="bg-white border border-[#E2DFD6] rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-mono tracking-widest uppercase text-[#232420]/50 border-b border-[#E2DFD6]">
                  <th className="px-4 py-3 font-normal">Name</th>
                  <th className="px-4 py-3 font-normal">Invitation</th>
                  <th className="px-4 py-3 font-normal">Type</th>
                  <th className="px-4 py-3 font-normal">Table</th>
                  <th className="px-4 py-3 font-normal">Status</th>
                  <th className="px-2 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const inviteOptions = r.guest.invitation && !inviteLabels.includes(r.guest.invitation)
                    ? [r.guest.invitation, ...inviteLabels]
                    : inviteLabels;
                  return (
                    <tr key={`${r.guest.row}-${r.guest.name}`} className="border-b border-[#E2DFD6] last:border-0">
                      <td className="px-4 py-2.5 text-[#232420] whitespace-nowrap">
                        <GuestNameCell name={r.guest.name} onRename={(n) => renameGuest(r.guest, n)} />
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={r.guest.invitation}
                          onChange={(e) => updateGuest(r.guest, { invitation: e.target.value })}
                          aria-label={`Invitation for ${r.guest.name}`}
                          className={`${selectClass} py-1 max-w-[12rem] ${r.guest.invitation ? "" : "text-[#232420]/40"}`}
                        >
                          <option value="">None</option>
                          {inviteOptions.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={r.type}
                          onChange={(e) => updateGuest(r.guest, { type: e.target.value })}
                          aria-label={`Type for ${r.guest.name}`}
                          className={`${selectClass} py-1 ${r.type ? "" : "text-[#232420]/40"}`}
                        >
                          <option value="">Choose…</option>
                          {[...GUEST_TYPES, ...extraTypes].map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <GuestTableInput value={r.table} onSave={(table) => updateGuest(r.guest, { table })} />
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${GUEST_STATUS[r.status].className}`}>
                          {GUEST_STATUS[r.status].label}
                        </span>
                      </td>
                      <td className="px-2 py-2.5">
                        <button
                          onClick={() => deleteGuest(r.guest)}
                          className="text-[#232420]/30 hover:text-[#B23A3A] transition-colors"
                          aria-label={`Remove ${r.guest.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {loaded && !loadError && visible.length === 0 && (
              <p className="text-sm text-[#232420]/50 px-4 py-6 text-center">
                {rows.length === 0 ? "No guests yet. Click Add guests to start the list." : "No guests match these filters."}
              </p>
            )}
            {!loaded && <p className="text-sm text-[#232420]/50 px-4 py-6 text-center">Loading…</p>}
          </div>

          <p className="text-xs text-[#232420]/40 mt-4 leading-relaxed">
            Everything here is saved to the GuestList tab of the Google Sheet, and edits made in the sheet show up after
            Refresh. Status comes from each guest's invitation and RSVP reply; "No invite found" means the guest has no
            invitation set, or their name is spelled differently on it.
          </p>
        </>
      )}
    </div>
  );
}

// --- Table management --------------------------------------------------------

const initials = (name) =>
  String(name || "")
    .replace(/\(.*?\)|\+\d*/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase() || "?";

// A round table drawn in SVG with its seats around it. Seat numbers start at
// the top and go clockwise.
function RoundTable({ table, seatMap, selectedSeat, placing, onSeatClick }) {
  const n = Math.max(1, table.seats);
  const size = 240;
  const c = size / 2;
  const ring = 92;
  const seatR = Math.min(17, (Math.PI * ring) / n - 2);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[260px] mx-auto select-none">
      <circle cx={c} cy={c} r={56} fill="#FBF6EA" stroke="#D9BE84" strokeWidth="1.5" />
      <text x={c} y={c - 4} textAnchor="middle" className="font-display" fontSize="22" fill="#232420">
        {table.table}
      </text>
      <text x={c} y={c + 16} textAnchor="middle" fontSize="9" letterSpacing="1.5" fill="#232420" opacity="0.5">
        {(table.name || "TABLE").toUpperCase().slice(0, 16)}
      </text>
      {Array.from({ length: n }, (_, i) => {
        const seat = i + 1;
        const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
        const x = c + ring * Math.cos(angle);
        const y = c + ring * Math.sin(angle);
        const guest = seatMap[seat];
        const isSelected = selectedSeat === seat;
        const highlight = placing && !guest;
        return (
          <g
            key={seat}
            role="button"
            tabIndex={0}
            aria-label={guest ? `Seat ${seat}: ${guest.name}` : `Seat ${seat}: empty`}
            onClick={() => onSeatClick(seat)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSeatClick(seat)}
            className="cursor-pointer outline-none"
          >
            <title>{guest ? `Seat ${seat}: ${guest.name}` : `Seat ${seat} (empty)`}</title>
            <circle
              cx={x}
              cy={y}
              r={seatR}
              fill={guest ? "#7C8B6F" : highlight ? "#EAF1E4" : "#FFFFFF"}
              stroke={isSelected ? "#232420" : guest ? "#4A5240" : highlight ? "#7C8B6F" : "#D9BE84"}
              strokeWidth={isSelected ? 2.5 : 1.5}
              strokeDasharray={highlight ? "3 2" : undefined}
            />
            <text
              x={x}
              y={y + 3.5}
              textAnchor="middle"
              fontSize={guest ? Math.min(10, seatR * 0.7) : Math.min(10, seatR * 0.75)}
              fontWeight={guest ? 600 : 400}
              fill={guest ? "#FFFFFF" : "#B08D57"}
              pointerEvents="none"
            >
              {guest ? initials(guest.name) : seat}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function TableCard({ table, seated, unplacedHere, candidates, placing, onAssign, onUnassign, onStartMove, onUpdateTable, onDeleteTable }) {
  const [activeSeat, setActiveSeat] = useState(null);
  const [name, setName] = useState(table.name);
  const [editingName, setEditingName] = useState(false);
  const [seats, setSeats] = useState(String(table.seats));
  useEffect(() => setName(table.name), [table.name]);
  useEffect(() => setSeats(String(table.seats)), [table.seats]);

  const seatMap = {};
  for (const s of seated) seatMap[s.seat] = s.guest;
  const filled = seated.length;
  const occupant = activeSeat ? seatMap[activeSeat] : null;

  function handleSeatClick(seat) {
    if (placing && !seatMap[seat]) {
      onAssign(placing, table.table, seat);
      setActiveSeat(null);
      return;
    }
    setActiveSeat(activeSeat === seat ? null : seat);
  }

  function commitSeats() {
    const next = Math.max(1, Math.min(30, parseInt(seats, 10) || table.seats));
    setSeats(String(next));
    if (next !== table.seats) {
      onUpdateTable(table, { seats: next }).then((ok) => !ok && setSeats(String(table.seats)));
    }
  }

  const inputClass =
    "bg-transparent border-b border-transparent hover:border-[#E2DFD6] focus:border-[#7C8B6F] outline-none text-[#232420]";

  return (
    <div className="bg-white border border-[#E2DFD6] rounded-xl p-4 flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/45">Table {table.table}</p>
          {editingName ? (
            <form
              className="flex items-center gap-1.5 mt-1"
              onSubmit={(e) => {
                e.preventDefault();
                setEditingName(false);
                const next = name.replace(/\s+/g, " ").trim();
                setName(next);
                if (next !== table.name) {
                  onUpdateTable(table, { name: next }).then((ok) => !ok && setName(table.name));
                }
              }}
            >
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setName(table.name);
                    setEditingName(false);
                  }
                }}
                maxLength={40}
                placeholder="e.g. Family, Sponsors, Barkada"
                aria-label={`Name for table ${table.table}`}
                className="flex-1 min-w-0 bg-white border border-[#7C8B6F] rounded-md px-2 py-1 text-sm text-[#232420] outline-none"
              />
              <button type="submit" className="text-xs px-2.5 py-1.5 rounded-md bg-[#232420] text-white hover:bg-[#7C8B6F]">
                Save
              </button>
            </form>
          ) : (
            <button
              onClick={() => setEditingName(true)}
              className="group flex items-center gap-1.5 text-left max-w-full"
              aria-label={`Rename table ${table.table}`}
            >
              <span className={`font-display text-lg truncate ${table.name ? "text-[#232420]" : "text-[#232420]/35 italic"}`}>
                {table.name || "No name yet"}
              </span>
              <span className="shrink-0 flex items-center gap-1 text-[11px] text-[#7C8B6F] opacity-70 group-hover:opacity-100">
                <Pencil size={12} /> {table.name ? "Rename" : "Add name"}
              </span>
            </button>
          )}
        </div>
        <button
          onClick={() => onDeleteTable(table)}
          className="text-[#232420]/25 hover:text-[#B23A3A] transition-colors shrink-0 mt-1"
          aria-label={`Delete table ${table.table}`}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-[#232420]/55 mt-1">
        <span className={filled >= table.seats ? "text-[#4A5240] font-medium" : ""}>{filled}</span> /
        <input
          value={seats}
          onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))}
          onBlur={commitSeats}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          aria-label={`Seats at table ${table.table}`}
          className={`${inputClass} w-7 text-center text-xs`}
        />
        seats filled
      </div>

      <RoundTable table={table} seatMap={seatMap} selectedSeat={activeSeat} placing={placing} onSeatClick={handleSeatClick} />

      {activeSeat && !placing && (
        <div className="mt-2 bg-[#F1EFE9] rounded-lg p-3 text-sm">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/50">Seat {activeSeat}</p>
            <button onClick={() => setActiveSeat(null)} className="text-[#232420]/40 hover:text-[#232420]" aria-label="Close">
              <X size={14} />
            </button>
          </div>
          {occupant ? (
            <>
              <p className="text-[#232420]">{occupant.name}</p>
              <p className="text-xs text-[#232420]/45">{occupant.type || "No type"}</p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => {
                    onStartMove(occupant);
                    setActiveSeat(null);
                  }}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#232420]/20 text-[#232420]/70 hover:border-[#232420]/50"
                >
                  Move
                </button>
                <button
                  onClick={() => {
                    onUnassign(occupant);
                    setActiveSeat(null);
                  }}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#B23A3A]/30 text-[#B23A3A] hover:bg-[#B23A3A] hover:text-white transition-colors"
                >
                  Remove from seat
                </button>
              </div>
            </>
          ) : (
            <GuestPicker
              guestList={candidates}
              exclude={[]}
              autoFocus
              placeholder="Search a guest to seat here"
              onPick={(g) => {
                onAssign(g, table.table, activeSeat);
                setActiveSeat(null);
              }}
            />
          )}
        </div>
      )}

      {seated.length > 0 && (
        <ol className="mt-3 text-xs text-[#232420]/65 grid grid-cols-1 gap-0.5">
          {seated
            .slice()
            .sort((a, b) => a.seat - b.seat)
            .map((s) => (
              <li key={s.seat} className="flex gap-2">
                <span className="font-mono text-[#B08D57] w-5 text-right shrink-0">{s.seat}</span>
                <span className="truncate">{s.guest.name}</span>
              </li>
            ))}
        </ol>
      )}

      {unplacedHere.length > 0 && (
        <div className="mt-3 text-xs">
          <p className="text-[#B08D57] mb-1">At this table, no seat yet:</p>
          <div className="flex flex-wrap gap-1">
            {unplacedHere.map((g) => (
              <button
                key={`${g.row}-${g.name}`}
                onClick={() => onStartMove(g)}
                className="px-2 py-0.5 rounded-full bg-[#F7EFDD] text-[#232420]/70 hover:bg-[#EAD9B5]"
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TableManagement() {
  const [tables, setTables] = useState([]);
  const [guests, setGuests] = useState([]);
  const [invites, setInvites] = useState([]);
  const [responses, setResponses] = useState([]);
  const [ready, setReady] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [placing, setPlacing] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [newCount, setNewCount] = useState("1");
  const [newSeats, setNewSeats] = useState("10");
  const [newName, setNewName] = useState("");

  function refresh() {
    setLoaded(false);
    setLoadError(false);
    return Promise.all([loadTables(), loadGuestListSheet(), loadGuestList(), loadResponses()])
      .then(([t, gl, inv, resp]) => {
        setReady(t.ready && gl.ready);
        setTables(t.tables);
        setGuests(gl.guests);
        setInvites(inv);
        setResponses(resp);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoaded(true));
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!placing) return;
    const onKey = (e) => e.key === "Escape" && setPlacing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placing]);

  // Work out who sits where. A guest is placed when their table exists and
  // their seat is a free seat number at it; anyone else is "not seated yet".
  const byNumber = new Map(tables.map((t) => [String(t.table), t]));
  const seatedByTable = {};
  const unplacedByTable = {};
  const placedKeys = new Set();
  for (const g of guests) {
    const t = byNumber.get(cleanTable(g.table));
    if (!t) continue;
    const seat = parseInt(g.seat, 10);
    const list = (seatedByTable[t.table] ||= []);
    if (seat >= 1 && seat <= t.seats && !list.some((s) => s.seat === seat)) {
      list.push({ seat, guest: g });
      placedKeys.add(g);
    } else {
      (unplacedByTable[t.table] ||= []).push(g);
    }
  }

  const replyById = new Map(responses.map((r) => [String(r.id), r]));
  const statusOf = (g) => guestStatus(g, invites, replyById);
  const unseated = guests.filter((g) => !placedKeys.has(g));
  const declined = unseated.filter((g) => statusOf(g) === "declined");
  const candidates = unseated.filter((g) => statusOf(g) !== "declined");

  const q = normalizeName(search);
  const sidebar = candidates.filter(
    (g) =>
      (typeFilter === "all" || canonicalType(g.type) === typeFilter) &&
      (!q || normalizeName(g.name).includes(q))
  );
  const totalSeats = tables.reduce((sum, t) => sum + t.seats, 0);
  const types = [...new Set(candidates.map((g) => canonicalType(g.type)).filter(Boolean))];

  async function saveGuestSeat(guest, table, seat) {
    const updated = { ...guest, table, seat };
    setGuests((list) => list.map((g) => (g === guest ? updated : g)));
    try {
      const res = await updateGuestListRow(guest, { table, seat });
      if (res.row && res.row !== guest.row) {
        setGuests((list) => list.map((g) => (g === updated ? { ...updated, row: res.row } : g)));
      }
      return true;
    } catch (err) {
      setGuests((list) => list.map((g) => (g === updated ? guest : g)));
      alert(saveErrorMessage(err, `seat ${guest.name}`));
      return false;
    }
  }

  async function assign(guest, table, seat) {
    setPlacing(null);
    await saveGuestSeat(guest, String(table), String(seat));
  }

  async function unassign(guest) {
    await saveGuestSeat(guest, "", "");
  }

  async function persistTables(next) {
    const previous = tables;
    setTables(next);
    try {
      await saveTablesRemote(next);
      return true;
    } catch (err) {
      setTables(previous);
      alert(saveErrorMessage(err, "save the tables"));
      return false;
    }
  }

  async function addTables(e) {
    e.preventDefault();
    const count = Math.max(1, Math.min(50, parseInt(newCount, 10) || 1));
    const seats = Math.max(1, Math.min(30, parseInt(newSeats, 10) || 10));
    let next = Math.max(0, ...tables.map((t) => parseInt(t.table, 10) || 0));
    const name = newName.replace(/\s+/g, " ").trim();
    const added = Array.from({ length: count }, () => ({ table: String(++next), name, seats }));
    if (await persistTables([...tables, ...added])) setNewName("");
  }

  async function updateTable(table, patch) {
    if (patch.seats !== undefined) {
      const over = (seatedByTable[table.table] || []).filter((s) => s.seat > patch.seats);
      if (over.length) {
        alert(
          `Table ${table.table} can't go down to ${patch.seats} seats: ` +
            over.map((s) => `${s.guest.name} (seat ${s.seat})`).join(", ") +
            ` would lose their seat. Move them first.`
        );
        return false;
      }
    }
    return persistTables(tables.map((t) => (t === table ? { ...t, ...patch } : t)));
  }

  async function deleteTable(table) {
    const atTable = guests.filter((g) => cleanTable(g.table) === String(table.table));
    const msg = atTable.length
      ? `Delete table ${table.table}? ${atTable.length} guest${atTable.length === 1 ? "" : "s"} will go back to "not seated yet".`
      : `Delete table ${table.table}?`;
    if (!window.confirm(msg)) return;
    if (!(await persistTables(tables.filter((t) => t !== table)))) return;
    for (const g of atTable) await saveGuestSeat(g, "", "");
  }

  const selectClass =
    "bg-white border border-[#E2DFD6] rounded-lg px-3 py-2 text-sm text-[#232420] outline-none focus:border-[#7C8B6F]";

  return (
    <div className="font-body max-w-6xl mx-auto px-6 py-12">
      <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">Table management</p>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <h1 className="font-display text-4xl text-[#232420] font-light">Seating</h1>
        <button
          onClick={refresh}
          disabled={!loaded}
          className="text-sm px-4 py-2 rounded-full border border-[#232420]/20 text-[#232420]/70 hover:border-[#232420]/50 transition-colors disabled:opacity-50 flex items-center gap-1.5"
        >
          <RefreshCw size={14} className={loaded ? "" : "animate-spin"} /> Refresh
        </button>
      </div>

      {loadError && <p className="text-sm text-[#B23A3A] mb-4">Couldn't load tables from the Google Sheet.</p>}

      {loaded && !loadError && !ready ? (
        <div className="bg-[#F7EFDD] rounded-xl p-6 text-sm text-[#232420]/80 flex flex-col gap-2">
          <p className="font-display text-xl text-[#232420]">Update the Apps Script for tables</p>
          <p>
            The Google Sheet isn't serving tables yet. Paste the latest <span className="font-mono">google-apps-script.gs</span>{" "}
            into your Apps Script, then Deploy → Manage deployments → edit → New version.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            <StatTile label="Tables" value={loaded ? tables.length : "—"} hint={`${loaded ? totalSeats : "—"} seats`} />
            <StatTile label="Seated" value={loaded ? placedKeys.size : "—"} hint="guests with a seat" />
            <StatTile label="Not seated" value={loaded ? candidates.length : "—"} hint="excluding declined" />
            <StatTile
              label="Free seats"
              value={loaded ? Math.max(0, totalSeats - placedKeys.size) : "—"}
              hint={loaded && candidates.length > totalSeats - placedKeys.size ? "not enough for everyone" : "across all tables"}
            />
          </div>

          {placing && (
            <div className="sticky top-16 z-20 mb-6 bg-[#232420] text-white rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <p className="text-sm">
                Seating <span className="font-medium">{placing.name}</span>: click an empty seat (dashed) on any table.
              </p>
              <button onClick={() => setPlacing(null)} className="text-xs px-3 py-1.5 rounded-full border border-white/30 hover:bg-white/10">
                Cancel (Esc)
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-[280px_1fr] gap-6 items-start">
            <aside className="bg-[#F1EFE9] rounded-xl p-4 lg:sticky lg:top-20">
              <p className="font-display text-lg text-[#232420]">Not seated yet</p>
              <p className="text-xs text-[#232420]/50 mb-3">Click a name, then click a seat.</p>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className={`${selectClass} w-full mb-2`}
              />
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={`${selectClass} w-full mb-3`} aria-label="Filter by type">
                <option value="all">All types ({candidates.length})</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t} ({candidates.filter((g) => canonicalType(g.type) === t).length})
                  </option>
                ))}
              </select>
              <ul className="flex flex-col gap-1 max-h-[55vh] overflow-y-auto pr-1">
                {sidebar.map((g) => {
                  const active = placing === g;
                  return (
                    <li key={`${g.row}-${g.name}`}>
                      <button
                        onClick={() => setPlacing(active ? null : g)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                          active ? "bg-[#232420] text-white" : "bg-white hover:bg-[#EAF1E4] text-[#232420]"
                        }`}
                      >
                        <span className="block truncate">{g.name}</span>
                        <span className={`block text-[11px] truncate ${active ? "text-white/60" : "text-[#232420]/45"}`}>
                          {canonicalType(g.type) || "No type"}
                          {statusOf(g) === "attending" ? " · attending" : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {loaded && sidebar.length === 0 && (
                  <li className="text-sm text-[#232420]/50 py-2">
                    {candidates.length === 0 ? "Everyone has a seat. 🎉" : "No one matches."}
                  </li>
                )}
              </ul>
              {declined.length > 0 && (
                <p className="text-[11px] text-[#232420]/40 mt-3">
                  {declined.length} guest{declined.length === 1 ? "" : "s"} who declined {declined.length === 1 ? "isn't" : "aren't"} listed.
                </p>
              )}
            </aside>

            <div>
              <form onSubmit={addTables} className="flex flex-wrap items-end gap-3 mb-5 bg-white border border-[#E2DFD6] rounded-xl p-4">
                <div>
                  <label className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/50 block mb-1">Add tables</label>
                  <input value={newCount} onChange={(e) => setNewCount(e.target.value.replace(/\D/g, ""))} className={`${selectClass} w-20`} aria-label="Number of tables" />
                </div>
                <div>
                  <label className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/50 block mb-1">Seats each</label>
                  <input value={newSeats} onChange={(e) => setNewSeats(e.target.value.replace(/\D/g, ""))} className={`${selectClass} w-20`} aria-label="Seats per table" />
                </div>
                <div className="flex-1 min-w-[10rem]">
                  <label className="text-[11px] font-mono tracking-widest uppercase text-[#232420]/50 block mb-1">Name (optional)</label>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={40}
                    placeholder="e.g. Family"
                    className={`${selectClass} w-full`}
                    aria-label="Table name"
                  />
                </div>
                <button type="submit" className="text-sm px-5 py-2 rounded-full bg-[#232420] text-white hover:bg-[#7C8B6F] transition-colors flex items-center gap-1.5">
                  <Plus size={14} /> Add
                </button>
                <p className="text-xs text-[#232420]/40 basis-full">
                  Tables are numbered in order. Use Rename on a table to change its name, or click its seat count to resize it.
                </p>
              </form>

              {loaded && tables.length === 0 && (
                <div className="text-center text-sm text-[#232420]/50 py-16 border border-dashed border-[#E2DFD6] rounded-xl">
                  <Armchair size={24} className="mx-auto mb-2 text-[#7C8B6F]" />
                  No tables yet. Add some above to start seating guests.
                </div>
              )}
              {!loaded && <p className="text-sm text-[#232420]/50 py-6 text-center">Loading…</p>}

              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {tables.map((t) => (
                  <TableCard
                    key={t.table}
                    table={t}
                    seated={seatedByTable[t.table] || []}
                    unplacedHere={unplacedByTable[t.table] || []}
                    candidates={candidates}
                    placing={placing}
                    onAssign={assign}
                    onUnassign={unassign}
                    onStartMove={setPlacing}
                    onUpdateTable={updateTable}
                    onDeleteTable={deleteTable}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function AdminShell() {
  const [view, setView] = useState(readAdminView);

  useEffect(() => {
    const onPop = () => setView(readAdminView());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function open(next) {
    writeAdminView(next);
    setView(next);
    window.scrollTo(0, 0);
  }

  function handleSignOut() {
    setAdminAuthed(false);
    window.location.reload();
  }

  return (
    <>
      <header className="font-body sticky top-0 z-20 bg-[#FAFAF8]/90 backdrop-blur border-b border-[#E2DFD6]">
        <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1 overflow-x-auto">
            {ADMIN_VIEWS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => open(id)}
                className={`shrink-0 flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full transition-colors ${
                  view === id ? "bg-[#232420] text-white" : "text-[#232420]/60 hover:text-[#232420]"
                }`}
              >
                <Icon size={14} /> <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-4 shrink-0">
            <button
              onClick={() => { window.location.search = ""; }}
              className="flex items-center gap-1.5 text-sm text-[#232420]/60 hover:text-[#232420]"
            >
              <ArrowLeft size={14} /> Site
            </button>
            <button onClick={handleSignOut} className="text-sm text-[#232420]/40 hover:text-[#232420]/70">
              Sign out
            </button>
          </div>
        </div>
      </header>

      {view === "dashboard" && <AdminDashboard onOpen={open} />}
      {view === "rsvp" && <AdminPage />}
      {view === "guests" && <GuestManagement />}
      {view === "tables" && <TableManagement />}
    </>
  );
}

function parseInviteFromUrl() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const g = params.get("g");
  if (!g) return null;
  const decoded = decodeGuestInvite(g);
  return decoded && Array.isArray(decoded.names) && decoded.names.length > 0 ? decoded : null;
}

function RSVP() {
  const initialInvite = parseInviteFromUrl();
  const isPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1";

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [attending, setAttending] = useState("yes");
  const [name, setName] = useState("");
  const [guestCount, setGuestCount] = useState("Just me");
  const [message, setMessage] = useState("");
  const [invite, setInvite] = useState(initialInvite);
  const [checkedNames, setCheckedNames] = useState(
    initialInvite ? initialInvite.names.slice(0, initialInvite.maxPax) : []
  );
  const [checkingExisting, setCheckingExisting] = useState(Boolean(initialInvite && initialInvite.id));
  const [existingResponse, setExistingResponse] = useState(null);

  useEffect(() => {
    if (!initialInvite || !initialInvite.id) return;

    async function init() {
      // Re-check the guest's current details from the sheet, in case the
      // admin edited names/pax after this link was already shared. Falls
      // back to what's encoded in the URL if this fails or isn't connected.
      try {
        const freshGuest = await fetchGuestById(initialInvite.id);
        if (freshGuest) {
          setInvite((prev) => ({ ...prev, label: freshGuest.label, names: freshGuest.names, maxPax: freshGuest.maxPax }));
          setCheckedNames((prev) => prev.filter((n) => freshGuest.names.includes(n)).slice(0, freshGuest.maxPax));
        }
      } catch {
        /* keep using the URL-encoded invite details */
      }

      try {
        const res = await fetchExistingResponse(initialInvite.id);
        if (res && res.label) {
          setExistingResponse(res);
          setAttending(res.attending || "yes");
          setMessage(res.message || "");
          setCheckedNames(
            res.attendingNames
              ? String(res.attendingNames).split(",").map((s) => s.trim()).filter(Boolean)
              : []
          );
          const isLocked = res.locked !== false; // treat missing/blank as locked, matching prior behavior
          if (isLocked) setSubmitted(true);
        }
      } catch {
        /* if this fails, just fall back to letting them fill out the form */
      }

      setCheckingExisting(false);
    }

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isReopened = existingResponse && existingResponse.locked === false && !submitted;

  if (!invite && !isPreview) return null;

  function toggleName(n) {
    setCheckedNames((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (invite && prev.length >= invite.maxPax) return prev;
      return [...prev, n];
    });
  }

  const confirmedNames = invite ? checkedNames : name ? [name] : [];

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setSaveFailed(false);
    try {
      await submitRsvpRemote({
        id: invite ? invite.id : undefined,
        label: invite ? invite.label : name,
        attendingNames: confirmedNames,
        attending,
        guestCount: invite ? confirmedNames.length : guestCount,
        message,
      });
    } catch {
      setSaveFailed(true);
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  }

  return (
    <section id="rsvp" className="font-body bg-[#F1EFE9] py-24">
      <div className="max-w-lg mx-auto px-6">
        <SectionEyebrow label="Kindly reply by Sept 1" />
        <h2 className="font-display text-4xl md:text-5xl text-[#232420] font-light mb-3">RSVP</h2>
        {invite && (
          <p className="text-sm text-[#232420]/60 mb-8">
            You're invited, <span className="text-[#232420] font-medium">{invite.label}</span> — up to {invite.maxPax}{" "}
            guest{invite.maxPax === 1 ? "" : "s"}.
          </p>
        )}
        {!invite && <div className="mb-2" />}

        {checkingExisting ? (
          <div className="bg-white rounded-xl p-8 text-center border border-[#E2DFD6] text-sm text-[#232420]/50">
            Checking your invite…
          </div>
        ) : submitted ? (
          <div className="bg-white rounded-xl p-8 text-center border border-[#E2DFD6]">
            <Check size={28} className="mx-auto text-[#7C8B6F] mb-3" />
            <p className="font-display text-xl text-[#232420] mb-1">
              Thank you{confirmedNames.length ? `, ${confirmedNames.join(" & ")}` : ""}.
            </p>
            <p className="text-sm text-[#232420]/60">
              {attending === "yes" ? "We can't wait to celebrate with you." : "You'll be missed — thank you for letting us know."}
            </p>
            {saveFailed && (
              <p className="text-xs text-[#B08D57] mt-3">
                Heads up — we couldn't reach the guest book to save this automatically. Please let the couple know directly just in case.
              </p>
            )}
            {existingResponse && (
              <p className="text-xs text-[#232420]/40 mt-3">
                This response is already recorded and locked in. Contact the couple directly if you need to change it.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {isReopened && (
              <p className="text-xs text-[#B08D57] bg-[#F7EFDD] rounded-lg px-4 py-3">
                You already responded before, but the couple reopened this so you can update it. Your previous answer
                is filled in below — change anything and resend.
              </p>
            )}
            {invite ? (
              <div>
                <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Who's coming?</label>
                <div className="mt-2 flex flex-col gap-2">
                  {invite.names.map((n) => {
                    const isChecked = checkedNames.includes(n);
                    const atLimit = checkedNames.length >= invite.maxPax && !isChecked;
                    return (
                      <label
                        key={n}
                        className={`flex items-center gap-3 bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 ${
                          atLimit ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={atLimit}
                          onChange={() => toggleName(n)}
                          className="accent-[#7C8B6F] w-4 h-4"
                        />
                        <span className="text-[#232420]">{n}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-[#232420]/40 mt-2 font-mono">
                  {checkedNames.length} of {invite.maxPax} attending
                  {checkedNames.length >= invite.maxPax ? " — limit reached" : ""}
                </p>
              </div>
            ) : (
              <div>
                <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Full name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F] transition-colors"
                  placeholder="Jamie Rivera"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Will you attend?</label>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {["yes", "no"].map((v) => (
                  <button
                    type="button"
                    key={v}
                    onClick={() => setAttending(v)}
                    className={`py-3 rounded-lg border text-sm tracking-wide transition-colors ${
                      attending === v
                        ? "bg-[#232420] text-[#FAFAF8] border-[#232420]"
                        : "bg-white text-[#232420]/70 border-[#E2DFD6] hover:border-[#232420]/40"
                    }`}
                  >
                    {v === "yes" ? "Joyfully accept" : "Regretfully decline"}
                  </button>
                ))}
              </div>
            </div>

            {attending === "yes" && !invite && (
              <div>
                <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Guests attending</label>
                <select
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F]"
                >
                  <option>Just me</option>
                  <option>Me + 1</option>
                  <option>Me + 2</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-mono tracking-widest uppercase text-[#232420]/50">Message (optional)</label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-2 w-full bg-white border border-[#E2DFD6] rounded-lg px-4 py-3 text-[#232420] outline-none focus:border-[#7C8B6F] resize-none"
                placeholder="A note for the couple"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 bg-[#7C8B6F] text-white rounded-full py-3 text-sm tracking-wide hover:bg-[#232420] transition-colors disabled:opacity-50"
            >
              {submitting ? "Sending…" : isReopened ? "Update RSVP" : "Send RSVP"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function FAQItem({ q, a, icon: Icon, image, isOpen, onToggle }) {
  return (
    <div className="border-b border-[#E2DFD6]">
      <button onClick={onToggle} className="w-full flex items-center justify-between py-5 text-left gap-4">
        <span className="flex items-center gap-3">
          <Icon size={16} className="text-[#7C8B6F] shrink-0" />
          <span className="font-display text-lg text-[#232420]">{q}</span>
        </span>
        <ChevronDown size={18} className={`text-[#7C8B6F] transition-transform shrink-0 ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div className="pb-5 pl-7 pr-8">
          <p className="text-sm text-[#232420]/65 leading-relaxed">{a}</p>
          {image && (
            <a href={image.src} target="_blank" rel="noopener noreferrer" className="block mt-5 group">
              <img
                src={image.src}
                alt={image.alt}
                width={1536}
                height={1024}
                loading="lazy"
                className="w-full h-auto rounded-lg border border-[#E2DFD6] shadow-sm group-hover:shadow-md transition-shadow"
              />
              <span className="block text-[11px] text-[#232420]/40 mt-1.5">Tap the image to view it full size.</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function FAQ() {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <section id="faq" className="font-body max-w-2xl mx-auto px-6 py-24">
      <SectionEyebrow label="Good to know" />
      <h2 className="font-display text-4xl md:text-5xl text-[#232420] font-light mb-10">FAQ</h2>
      <div>
        {FAQS.map((f, i) => (
          <FAQItem key={i} {...f} isOpen={openIdx === i} onToggle={() => setOpenIdx(openIdx === i ? -1 : i)} />
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="font-body border-t border-[#E2DFD6] py-10 text-center">
      <div className="flex items-center justify-center gap-2 mb-2">
        <span className="h-px w-6 bg-[#232420]/30" />
        <Heart size={12} className="text-[#7C8B6F]" fill="#7C8B6F" />
        <span className="h-px w-6 bg-[#232420]/30" />
      </div>
      <p className="font-mono text-xs text-[#232420]/40 tracking-wide">IVANNE &amp; LYCA · MAY 15, 2027</p>
      <button
        onClick={() => { window.location.search = "admin=1"; }}
        className="mt-3 text-[11px] text-[#232420]/25 hover:text-[#232420]/50 transition-colors"
      >
        Guest list manager (couple only)
      </button>
    </footer>
  );
}

export default function WeddingWebsite() {
  const [active, setActive] = useState("hero");
  const isAdmin =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "1";
  const isPreview =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "1";
  const hasInvite = !!parseInviteFromUrl();
  const showRsvp = hasInvite || isPreview;

  function handleNavigate(id) {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  if (isAdmin) {
    return (
      <div className="bg-[#FAFAF8] min-h-screen">
        <style>{FONT_STYLES}</style>
        <AdminGate>
          <AdminShell />
        </AdminGate>
      </div>
    );
  }

  return (
    <div className="bg-[#FAFAF8] min-h-screen">
      <style>{FONT_STYLES}</style>
      <Nav active={active} onNavigate={handleNavigate} showRsvp={showRsvp} />
      <Hero onNavigate={handleNavigate} showRsvp={showRsvp} />
      <Story />
      <Schedule />
      <Gallery />
      <RSVP />
      <FAQ />
      <Footer />
    </div>
  );
}
