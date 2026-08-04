import { useState, useEffect, useRef } from "react";
import {
  Heart, ChevronDown, Check, Menu, X, MapPin, Clock, Camera,
  Home, Gem, PartyPopper, Users, Wine, UtensilsCrossed, Sparkles,
  Shirt, Baby, Car, UserPlus, Plus, Trash2, Copy, QrCode, ArrowLeft, Link as LinkIcon, Download, Lock, Unlock, Pencil,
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
  { q: "What should I wear?", a: "Cocktail attire. The ceremony and reception are both outdoors on grass, so we'd gently steer you away from stilettos.", icon: Shirt },
  { q: "Are kids welcome?", a: "We love your little ones, but we're keeping the evening adults-only so everyone (including you) can relax.", icon: Baby },
  { q: "Is there parking?", a: "Yes, free on-site parking is available, and we'll also arrange a shuttle from the nearby hotel block.", icon: Car },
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
        <p className="font-mono text-sm tracking-widest text-[#232420]/70">SATURDAY · MAY 15, 2027 · HILLBARN TAGAYTAY</p>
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

function GuestCard({ guest, onDelete, onUpdate }) {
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

  useEffect(() => {
    refreshGuests();
    if (sheetsConnected()) refreshResponses();
  }, []);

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
    try {
      if (sheetsConnected()) {
        await deleteGuestRemote(id);
        refreshGuests();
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
    try {
      if (sheetsConnected()) {
        await updateGuestRemote(updatedGuest);
        refreshGuests();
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

  function goToSite() {
    window.location.search = "";
  }

  function goToPreview() {
    window.location.search = "preview=1";
  }

  function handleSignOut() {
    setAdminAuthed(false);
    window.location.reload();
  }

  return (
    <div className="font-body max-w-3xl mx-auto px-6 py-16">
      <div className="flex items-center justify-between mb-8">
        <button onClick={goToSite} className="flex items-center gap-2 text-sm text-[#232420]/60 hover:text-[#232420]">
          <ArrowLeft size={16} /> Back to wedding site
        </button>
        <button onClick={handleSignOut} className="text-sm text-[#232420]/40 hover:text-[#232420]/70">
          Sign out
        </button>
      </div>

      <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#7C8B6F] mb-3">Couple only</p>
      <h1 className="font-display text-4xl text-[#232420] font-light mb-2">Guest list &amp; invites</h1>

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
          <GuestCard key={g.id} guest={g} onDelete={handleDelete} onUpdate={handleUpdate} />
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

function FAQItem({ q, a, icon: Icon, isOpen, onToggle }) {
  return (
    <div className="border-b border-[#E2DFD6]">
      <button onClick={onToggle} className="w-full flex items-center justify-between py-5 text-left gap-4">
        <span className="flex items-center gap-3">
          <Icon size={16} className="text-[#7C8B6F] shrink-0" />
          <span className="font-display text-lg text-[#232420]">{q}</span>
        </span>
        <ChevronDown size={18} className={`text-[#7C8B6F] transition-transform shrink-0 ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && <p className="text-sm text-[#232420]/65 leading-relaxed pb-5 pl-7 pr-8">{a}</p>}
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
          <AdminPage />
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
