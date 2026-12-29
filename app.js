/* LeadPulse — Instagram CSV Leads & 1-Click Outreach Hub */
(() => {
  "use strict";

  const STORAGE_KEYS = {
    meta: "leadpulse_lead_meta_v1",
    dataset: "leadpulse_custom_dataset_v1",
    templates: "leadpulse_dm_templates_v1",
    theme: "leadpulse_theme_v1",
    chartsHidden: "leadpulse_charts_hidden_v1",
  };

  const DEFAULT_TEMPLATES = [
    {
      id: "price",
      name: "Price & Sample",
      body:
        "Namaste! Maine dekha aapne {source} ke reel pe \"{comment}\" comment kiya tha 😊\n\nMain pharmacy/business ke liye clean mobile-friendly website + admin panel banata hoon (licence details, pharmacist info, medicine stock display, QR code ready).\n\nKya main aapko live sample aur affordable pricing bhej doon?",
    },
    {
      id: "pharmacy",
      name: "Pharmacy / Hospital",
      body:
        "Hello! Aapka {niche} se related comment dekha ({source} par).\n\nHum medical stores, clinics & hospital pharmacies ke liye fast public website + easy admin panel banate hain jahan licence details, registered pharmacist photo/reg no. aur stock/price list manage kar sakte ho.\n\nAgar interest ho to live demo link share karoon?",
    },
    {
      id: "general",
      name: "General Business",
      body:
        "Hi! Maine aapka recent comment dekha website requirement ke baare mein (\"{comment}\").\n\nMain businesses ke liye modern, mobile-friendly aur fast websites banata hoon with WhatsApp/lead inquiry setup.\n\nAapki exact requirement batayenge? Main free mein sample layout aur quote share kar dunga!",
    },
  ];

  const PRIORITY_META = {
    "High - Verified/Healthcare": {
      label: "Verified / Healthcare",
      short: "Verified",
      badgeClass: "badge-verified",
      color: "#10b981",
      weight: 4,
    },
    "High - Direct Price/Intent": {
      label: "Direct Price / Intent",
      short: "Direct Intent",
      badgeClass: "badge-direct",
      color: "#38bdf8",
      weight: 3,
    },
    "Medium - Keyword Reply": {
      label: "Keyword Reply",
      short: "Keyword",
      badgeClass: "badge-keyword",
      color: "#f59e0b",
      weight: 2,
    },
    "Low - Possible Dev/Agency": {
      label: "Possible Dev / Agency",
      short: "Dev?",
      badgeClass: "badge-dev",
      color: "#f43f5e",
      weight: 1,
    },
  };

  const STATUSES = ["New", "Contacted", "Replied", "Interested", "Skipped"];

  const AVATAR_PALETTE = [
    "#6366f1", "#10b981", "#0ea5e9", "#ec4899", "#f59e0b",
    "#8b5cf6", "#14b8a6", "#ef4444", "#3b82f6", "#d946ef",
  ];

  const DEMO_LEADS_CSV = [
    "rank,priority,username,profile_url,comment_text,relative_age,date_utc,source_creator,source_post_url,niche,notes",
    '1,High - Verified/Healthcare,@demo_city_hospital,https://www.instagram.com/demo_city_hospital/,Website needed for hospital pharmacy,5h,2026-12-28T18:00:00Z,@demo_agency_in,https://www.instagram.com/,Hospital Pharmacy Website,"Sample demo lead (not real data)"',
    '2,High - Direct Price/Intent,@demo_med_store,https://www.instagram.com/demo_med_store/,Price and sample please?,8h,2026-12-28T15:00:00Z,@demo_agency_in,https://www.instagram.com/,Medical Store Website,"Sample demo lead (not real data)"',
    '3,High - Direct Price/Intent,@demo_event_studio,https://www.instagram.com/demo_event_studio/,I want a business website,1d,2026-12-27T12:00:00Z,@demo_web_studio,https://www.instagram.com/,Event Business Website,"Sample demo lead (not real data)"',
    '4,Medium - Keyword Reply,@demo_care_clinic,https://www.instagram.com/demo_care_clinic/,Clinic,2d,2026-12-26T10:00:00Z,@demo_clinic_hub,https://www.instagram.com/,Clinic & Pharmacy Website,"Sample demo lead (not real data)"',
    '5,Low - Possible Dev/Agency,@demo_web_dev,https://www.instagram.com/demo_web_dev/,Price kitna liya,3d,2026-12-25T09:00:00Z,@demo_agency_in,https://www.instagram.com/,Pharmacy Website,"Sample demo lead — looks like dev"',
  ].join("\n");

  const state = {
    leads: [],
    datasetName: "No CSV loaded yet",
    metaByKey: {},
    templates: [],
    filters: {
      search: "",
      priority: "",
      status: "",
      time: "",
      day: "",
      creator: "",
      niche: "",
      hideDevs: false,
      sort: "newest",
    },
    view: "table",
    filteredLeads: [],
    activeLeadKey: null,
    activeTemplateId: "price",
    pendingImport: null,
  };

  /* -------------------- Utilities -------------------- */
  const $ = (id) => document.getElementById(id);

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn("Storage write failed:", err);
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    const raw = String(url ?? "").trim();
    if (!raw) return "";
    try {
      const parsed = new URL(raw);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function normalizeHandle(raw) {
    const s = String(raw ?? "").trim().replace(/^@+/, "");
    return s.replace(/[^a-zA-Z0-9._]/g, "");
  }

  function formatHandle(raw) {
    const clean = normalizeHandle(raw);
    return clean ? `@${clean}` : String(raw ?? "").trim() || "@unknown";
  }

  function leadKeyOf(lead) {
    const clean = normalizeHandle(lead.username).toLowerCase();
    return clean || `row_${lead.rank}`;
  }

  function hashColor(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  }

  function initialsOf(username) {
    const clean = normalizeHandle(username).replace(/[._]/g, " ").trim();
    if (!clean) return "IG";
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  function extractNiceName(lead) {
    const note = String(lead.notes || "");
    const m = note.match(/Profile checked:\s*([^,\n(]+)/i);
    if (m && m[1]) return m[1].trim();
    return "";
  }

  function parseTimestamp(str) {
    if (!str) return null;
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function formatIstDateTime(isoStr) {
    const d = parseTimestamp(isoStr);
    if (!d) return "—";
    try {
      return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(d);
    } catch {
      return isoStr;
    }
  }

  function formatIstDayKey(isoStr) {
    const d = parseTimestamp(isoStr);
    if (!d) return "";
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const y = parts.find((p) => p.type === "year")?.value;
      const m = parts.find((p) => p.type === "month")?.value;
      const day = parts.find((p) => p.type === "day")?.value;
      return `${y}-${m}-${day}`;
    } catch {
      return isoStr.slice(0, 10);
    }
  }

  function shortDayLabel(dayKey) {
    if (!dayKey) return "";
    const [y, m, d] = dayKey.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${d} ${months[(m || 1) - 1]}`;
  }

  function highlightComment(text) {
    const escaped = escapeHtml(text || "—");
    return escaped.replace(
      /\b(price|prices|cost|charge|charges|sample|demo|want|need|website|webside|pharmacy chain|official notice|reply|kitna)\b/gi,
      '<span class="kw-hit">$1</span>'
    );
  }

  function simplifyNiche(niche) {
    const s = String(niche || "General").trim();
    if (/hospital|pharmacy chain/i.test(s)) return "Hospital / Chain";
    if (/clinic/i.test(s)) return "Clinic & Pharmacy";
    if (/pharmacy|medical store/i.test(s)) return "Pharmacy / Medical";
    if (/event|decoration/i.test(s)) return "Event / Local Biz";
    if (/small business|business|general/i.test(s)) return "Business Website";
    return s;
  }

  function getPriorityMeta(priority) {
    return (
      PRIORITY_META[priority] || {
        label: priority || "Unclassified",
        short: priority || "Other",
        badgeClass: "badge-keyword",
        color: "#6366f1",
        weight: 2,
      }
    );
  }

  function inferPriority(row) {
    if (row.priority && PRIORITY_META[row.priority]) return row.priority;
    if (row.priority) return row.priority;
    const text = `${row.username} ${row.comment_text} ${row.notes}`.toLowerCase();
    if (/\b(hospital|pharmacist|drx_|dr_|dr\.)\b/.test(text) || /pharmacy chain/i.test(text)) {
      return "High - Verified/Healthcare";
    }
    if (/\b(price|cost|charge|sample|demo|i want|i need|kitna|bana tha)\b/.test(text)) {
      return "High - Direct Price/Intent";
    }
    if (/\b(dev|programmer|agency|designer|wireframe|\.git|webrand|digital)\b/.test(row.username.toLowerCase())) {
      return "Low - Possible Dev/Agency";
    }
    return "Medium - Keyword Reply";
  }

  function getLatestDatasetMs() {
    let max = 0;
    for (const lead of state.leads) {
      const d = parseTimestamp(lead.date_utc);
      if (d && d.getTime() > max) max = d.getTime();
    }
    return max || Date.now();
  }

  function showToast(msg, variant = "default") {
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${variant === "success" ? "success" : ""}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2700);
  }

  /* -------------------- RFC-4180 CSV Parser -------------------- */
  function parseCsv(rawText) {
    const text = String(rawText || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    const nonEmpty = rows.filter((r) => r.some((cell) => String(cell).trim() !== ""));
    if (nonEmpty.length < 2) return { headers: [], records: [] };

    const headers = nonEmpty[0].map((h) => String(h).trim());
    const records = nonEmpty.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] !== undefined ? String(cols[idx]).trim() : "";
      });
      return obj;
    });
    return { headers, records };
  }

  function pickField(obj, aliases) {
    const lowerMap = {};
    for (const k of Object.keys(obj)) {
      lowerMap[k.toLowerCase().trim()] = obj[k];
    }
    for (const alias of aliases) {
      const v = lowerMap[alias];
      if (v !== undefined && String(v).trim() !== "") return String(v).trim();
    }
    return "";
  }

  function normalizeRecords(records) {
    return records
      .map((r, idx) => {
        const usernameRaw = pickField(r, [
          "username", "handle", "instagram", "ig_handle", "user", "id", "account",
        ]);
        const handle = normalizeHandle(usernameRaw);
        let profileUrl = safeUrl(
          pickField(r, ["profile_url", "profile", "instagram_url", "url", "link", "id_link"])
        );
        if (!profileUrl && handle) {
          profileUrl = `https://www.instagram.com/${handle}/`;
        }
        const rankRaw = Number(pickField(r, ["rank", "sr", "no", "index"]));
        const lead = {
          rank: Number.isFinite(rankRaw) && rankRaw > 0 ? rankRaw : idx + 1,
          priority: pickField(r, ["priority", "tier", "lead_quality"]),
          username: handle ? `@${handle}` : usernameRaw || `lead_${idx + 1}`,
          profile_url: profileUrl,
          comment_text: pickField(r, ["comment_text", "comment", "message", "text", "inquiry"]),
          relative_age: pickField(r, ["relative_age", "age", "when", "time_ago"]),
          date_utc: pickField(r, ["date_utc", "date", "timestamp", "created_at", "posted_at"]),
          source_creator: pickField(r, ["source_creator", "creator", "source", "page"]),
          source_post_url: safeUrl(
            pickField(r, ["source_post_url", "post_url", "reel_url", "source_url"])
          ),
          niche: pickField(r, ["niche", "category", "type", "industry"]) || "General",
          notes: pickField(r, ["notes", "bio", "details", "note"]),
          importedStatus: pickField(r, ["status", "outreach_status"]),
          importedMyNotes: pickField(r, ["my_notes", "outreach_notes"]),
        };
        lead.priority = inferPriority(lead);
        lead.key = leadKeyOf(lead);
        lead.nicheGroup = simplifyNiche(lead.niche);
        lead.dayKey = formatIstDayKey(lead.date_utc);
        return lead;
      })
      .filter((l) => l.username && l.username !== "@");
  }

  /* -------------------- Outreach Meta Helpers -------------------- */
  function getLeadMeta(key) {
    return (
      state.metaByKey[key] || {
        status: "New",
        myNotes: "",
        dmDraft: "",
        contactedAt: "",
      }
    );
  }

  function updateLeadMeta(key, patch) {
    const prev = getLeadMeta(key);
    const next = { ...prev, ...patch };
    if (patch.status === "Contacted" && !prev.contactedAt) {
      next.contactedAt = new Date().toISOString();
    }
    state.metaByKey[key] = next;
    saveJson(STORAGE_KEYS.meta, state.metaByKey);
  }

  function getLeadStatus(lead) {
    const m = state.metaByKey[lead.key];
    if (m && m.status) return m.status;
    if (lead.importedStatus && STATUSES.includes(lead.importedStatus)) return lead.importedStatus;
    return "New";
  }

  function getDirectDmUrl(lead) {
    const handle = normalizeHandle(lead.username);
    return handle ? `https://ig.me/m/${encodeURIComponent(handle)}` : safeUrl(lead.profile_url);
  }

  function getProfileUrl(lead) {
    const handle = normalizeHandle(lead.username);
    return safeUrl(lead.profile_url) || (handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : "");
  }

  function pickDefaultTemplateFor(lead) {
    const txt = `${lead.comment_text} ${lead.niche}`.toLowerCase();
    if (/pharmacy|medical|hospital|clinic|drx/.test(txt)) {
      if (/price|cost|charge|sample|demo/.test(lead.comment_text.toLowerCase())) {
        return state.templates.find((t) => t.id === "price") || state.templates[0];
      }
      return state.templates.find((t) => t.id === "pharmacy") || state.templates[0];
    }
    return state.templates.find((t) => t.id === "general") || state.templates[0];
  }

  function fillTemplate(body, lead) {
    const name = extractNiceName(lead) || formatHandle(lead.username);
    return String(body || "")
      .replaceAll("{username}", formatHandle(lead.username))
      .replaceAll("{name}", name)
      .replaceAll("{niche}", lead.niche || "website")
      .replaceAll("{comment}", lead.comment_text || "website inquiry")
      .replaceAll("{source}", lead.source_creator || "Instagram");
  }

  /* -------------------- Copy Helper -------------------- */
  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg, "success");
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast(successMsg, "success");
        ta.remove();
        return true;
      } catch {
        ta.remove();
        showToast("Copy failed — manually select & copy kar lo");
        return false;
      }
    }
  }

  /* -------------------- Filtering & Sorting -------------------- */
  function computeFilteredLeads() {
    const f = state.filters;
    const latestMs = getLatestDatasetMs();
    const q = f.search.trim().toLowerCase();

    const list = state.leads.filter((lead) => {
      if (f.hideDevs && lead.priority === "Low - Possible Dev/Agency") return false;
      if (f.priority === "__HOT__") {
        if (!lead.priority.startsWith("High -")) return false;
      } else if (f.priority && lead.priority !== f.priority) {
        return false;
      }
      if (f.status && getLeadStatus(lead) !== f.status) return false;
      if (f.creator && lead.source_creator !== f.creator) return false;
      if (f.niche && lead.nicheGroup !== f.niche) return false;
      if (f.day && lead.dayKey !== f.day) return false;

      if (f.time) {
        const d = parseTimestamp(lead.date_utc);
        if (!d) return false;
        const diffHours = (latestMs - d.getTime()) / (1000 * 60 * 60);
        if (f.time === "24h" && diffHours > 24) return false;
        if (f.time === "3d" && diffHours > 72) return false;
        if (f.time === "7d" && diffHours > 168) return false;
      }

      if (q) {
        const meta = getLeadMeta(lead.key);
        const hay = `${lead.username} ${lead.comment_text} ${lead.niche} ${lead.source_creator} ${lead.notes} ${meta.myNotes} ${getLeadStatus(lead)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (f.sort === "priority") {
        const diff = getPriorityMeta(b.priority).weight - getPriorityMeta(a.priority).weight;
        if (diff !== 0) return diff;
      }
      if (f.sort === "rank") return a.rank - b.rank;
      if (f.sort === "username") return a.username.localeCompare(b.username);
      const da = parseTimestamp(a.date_utc)?.getTime() || 0;
      const db = parseTimestamp(b.date_utc)?.getTime() || 0;
      if (f.sort === "oldest") return da - db;
      return db - da || a.rank - b.rank;
    });

    state.filteredLeads = list;
  }

  /* -------------------- Render KPIs -------------------- */
  function renderKpis() {
    const total = state.leads.length;
    const latestMs = getLatestDatasetMs();
    const highCount = state.leads.filter((l) => l.priority.startsWith("High -")).length;
    const freshCount = state.leads.filter((l) => {
      const d = parseTimestamp(l.date_utc);
      return d && (latestMs - d.getTime()) / 3600000 <= 24;
    }).length;

    let contacted = 0;
    let replied = 0;
    let interested = 0;
    for (const l of state.leads) {
      const st = getLeadStatus(l);
      if (st === "Contacted" || st === "Replied" || st === "Interested") contacted++;
      if (st === "Replied") replied++;
      if (st === "Interested") interested++;
    }

    $("kpiTotal").textContent = String(total);
    $("kpiFilteredMeta").textContent =
      state.filteredLeads.length === total
        ? "All imported rows visible"
        : `${state.filteredLeads.length} matching current filters`;
    $("kpiHigh").textContent = String(highCount);
    $("kpiFresh").textContent = String(freshCount);
    $("kpiFreshMeta").textContent =
      latestMs > 0 ? `Within 24h of ${shortDayLabel(formatIstDayKey(new Date(latestMs).toISOString()))}` : "—";
    $("kpiContacted").textContent = String(contacted);
    $("kpiContactedDenom").textContent = ` / ${total}`;
    const pct = total ? Math.round((contacted / total) * 100) : 0;
    $("kpiProgressBar").style.width = `${pct}%`;
    $("kpiRepliedMeta").textContent = `${replied} replied · ${interested} interested (${pct}% reached)`;
  }

  /* -------------------- Render Charts -------------------- */
  function renderPriorityChart() {
    const counts = {};
    for (const l of state.leads) {
      counts[l.priority] = (counts[l.priority] || 0) + 1;
    }
    const entries = Object.entries(counts).sort(
      (a, b) => getPriorityMeta(b[0]).weight - getPriorityMeta(a[0]).weight
    );
    const total = state.leads.length || 1;
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const slices = entries
      .map(([prio, count]) => {
        const meta = getPriorityMeta(prio);
        const len = (count / total) * circumference;
        const active = state.filters.priority === prio;
        const strokeW = active ? 22 : 18;
        const circle = `<circle cx="66" cy="66" r="${radius}" fill="none" stroke="${meta.color}" stroke-width="${strokeW}" stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}" style="cursor:pointer;transition:stroke-width 0.15s" data-prio="${escapeHtml(prio)}"><title>${escapeHtml(meta.label)}: ${count}</title></circle>`;
        offset += len;
        return circle;
      })
      .join("");

    const legend = entries
      .map(([prio, count]) => {
        const meta = getPriorityMeta(prio);
        const pct = Math.round((count / total) * 100);
        const active = state.filters.priority === prio;
        return `
          <button type="button" class="legend-item ${active ? "active" : ""}" data-prio="${escapeHtml(prio)}">
            <span class="legend-left">
              <span class="legend-swatch" style="background:${meta.color}"></span>
              <span class="legend-name">${escapeHtml(meta.label)}</span>
            </span>
            <span class="legend-val">${count} (${pct}%)</span>
          </button>`;
      })
      .join("");

    $("priorityChart").innerHTML = `
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 132 132" width="132" height="132" style="transform:rotate(-90deg)">
          <circle cx="66" cy="66" r="${radius}" fill="none" stroke="var(--chart-track)" stroke-width="18"></circle>
          ${slices}
        </svg>
        <div class="donut-center">
          <strong>${state.leads.length}</strong>
          <span>leads</span>
        </div>
      </div>
      <div class="donut-legend">${legend || '<div class="panel-sub">No data</div>'}</div>`;

    $("priorityChart")
      .querySelectorAll("[data-prio]")
      .forEach((el) => {
        el.addEventListener("click", () => {
          const prio = el.getAttribute("data-prio");
          state.filters.priority = state.filters.priority === prio ? "" : prio;
          renderAll();
        });
      });
  }

  function renderTimelineChart() {
    const counts = {};
    for (const l of state.leads) {
      if (!l.dayKey) continue;
      counts[l.dayKey] = (counts[l.dayKey] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]));
    if (!entries.length) {
      $("timelineChart").innerHTML = '<div class="panel-sub">No timestamp data</div>';
      $("timelineSpan").textContent = "—";
      return;
    }
    $("timelineSpan").textContent = `${shortDayLabel(entries[0][0])} → ${shortDayLabel(entries[entries.length - 1][0])}`;
    const max = Math.max(...entries.map(([, c]) => c), 1);

    $("timelineChart").innerHTML = entries
      .map(([dayKey, count]) => {
        const hPct = Math.max(8, Math.round((count / max) * 100));
        const active = state.filters.day === dayKey;
        return `
          <button type="button" class="vbar-col ${active ? "active" : ""}" data-day="${escapeHtml(dayKey)}" title="${escapeHtml(shortDayLabel(dayKey))}: ${count} leads">
            <span class="vbar-count">${count}</span>
            <span class="vbar-track"><span class="vbar-fill" style="height:${hPct}%"></span></span>
            <span class="vbar-label">${escapeHtml(shortDayLabel(dayKey))}</span>
          </button>`;
      })
      .join("");

    $("timelineChart")
      .querySelectorAll("[data-day]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const d = btn.getAttribute("data-day");
          state.filters.day = state.filters.day === d ? "" : d;
          renderAll();
        });
      });
  }

  function renderHbarChart(containerId, countsMap, filterKey, color) {
    const entries = Object.entries(countsMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    if (!entries.length) {
      $(containerId).innerHTML = '<div class="panel-sub">No data</div>';
      return;
    }
    const max = Math.max(...entries.map(([, c]) => c), 1);
    $(containerId).innerHTML = entries
      .map(([name, count]) => {
        const w = Math.max(4, Math.round((count / max) * 100));
        const active = state.filters[filterKey] === name;
        return `
          <button type="button" class="hbar-item ${active ? "active" : ""}" data-val="${escapeHtml(name)}">
            <span class="hbar-head">
              <span class="hbar-label">${escapeHtml(name)}</span>
              <span class="hbar-count">${count}</span>
            </span>
            <span class="hbar-track"><span class="hbar-fill" style="width:${w}%;background:${color}"></span></span>
          </button>`;
      })
      .join("");

    $(containerId)
      .querySelectorAll("[data-val]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const val = btn.getAttribute("data-val");
          state.filters[filterKey] = state.filters[filterKey] === val ? "" : val;
          renderAll();
        });
      });
  }

  function renderCharts() {
    renderPriorityChart();
    renderTimelineChart();

    const creatorCounts = {};
    const nicheCounts = {};
    for (const l of state.leads) {
      if (l.source_creator) creatorCounts[l.source_creator] = (creatorCounts[l.source_creator] || 0) + 1;
      nicheCounts[l.nicheGroup] = (nicheCounts[l.nicheGroup] || 0) + 1;
    }
    renderHbarChart("creatorChart", creatorCounts, "creator", "linear-gradient(90deg, #dd2a7b, #8134af)");
    renderHbarChart("nicheChart", nicheCounts, "niche", "linear-gradient(90deg, #10b981, #38bdf8)");
  }

  /* -------------------- Render Filter Controls -------------------- */
  function populateFilterDropdowns() {
    const creators = [...new Set(state.leads.map((l) => l.source_creator).filter(Boolean))].sort();
    const niches = [...new Set(state.leads.map((l) => l.nicheGroup).filter(Boolean))].sort();

    const creatorSel = $("creatorFilter");
    const prevCreator = state.filters.creator;
    creatorSel.innerHTML =
      '<option value="">All Creators</option>' +
      creators.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    creatorSel.value = creators.includes(prevCreator) ? prevCreator : "";

    const nicheSel = $("nicheFilter");
    const prevNiche = state.filters.niche;
    nicheSel.innerHTML =
      '<option value="">All Niches</option>' +
      niches.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    nicheSel.value = niches.includes(prevNiche) ? prevNiche : "";
  }

  function renderPriorityPills() {
    const items = [
      { value: "", label: "All" },
      { value: "__HOT__", label: "All High" },
      { value: "High - Verified/Healthcare", label: "Verified / Healthcare" },
      { value: "High - Direct Price/Intent", label: "Direct Price/Intent" },
      { value: "Medium - Keyword Reply", label: "Keyword Reply" },
      { value: "Low - Possible Dev/Agency", label: "Dev?" },
    ];
    $("priorityPills").innerHTML = items
      .map(
        (it) =>
          `<button type="button" class="filter-pill ${state.filters.priority === it.value ? "active" : ""}" data-pill="${escapeHtml(it.value)}">${escapeHtml(it.label)}</button>`
      )
      .join("");

    $("priorityPills")
      .querySelectorAll("[data-pill]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          state.filters.priority = btn.getAttribute("data-pill");
          renderAll();
        });
      });
  }

  function renderActiveChips() {
    const f = state.filters;
    const chips = [];
    if (f.search) chips.push({ label: `Search: "${f.search}"`, clear: () => (f.search = "") });
    if (f.priority) {
      const lbl = f.priority === "__HOT__" ? "All High Priority" : getPriorityMeta(f.priority).short;
      chips.push({ label: `Priority: ${lbl}`, clear: () => (f.priority = "") });
    }
    if (f.status) chips.push({ label: `Status: ${f.status}`, clear: () => (f.status = "") });
    if (f.time) chips.push({ label: `Recency: ≤ ${f.time}`, clear: () => (f.time = "") });
    if (f.day) chips.push({ label: `Date: ${shortDayLabel(f.day)}`, clear: () => (f.day = "") });
    if (f.creator) chips.push({ label: `Creator: ${f.creator}`, clear: () => (f.creator = "") });
    if (f.niche) chips.push({ label: `Niche: ${f.niche}`, clear: () => (f.niche = "") });
    if (f.hideDevs) chips.push({ label: "Hiding devs", clear: () => (f.hideDevs = false) });

    $("activeChips").innerHTML = chips
      .map(
        (c, i) =>
          `<span class="chip">${escapeHtml(c.label)} <button type="button" data-chip="${i}" aria-label="Remove filter">×</button></span>`
      )
      .join("");

    $("activeChips")
      .querySelectorAll("[data-chip]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          chips[Number(btn.getAttribute("data-chip"))].clear();
          syncFilterInputs();
          renderAll();
        });
      });

    $("resetFiltersBtn").hidden = chips.length === 0;
    $("resultCount").textContent = `Showing ${state.filteredLeads.length} of ${state.leads.length}`;
  }

  function syncFilterInputs() {
    $("searchInput").value = state.filters.search;
    $("clearSearchBtn").hidden = !state.filters.search;
    $("statusFilter").value = state.filters.status;
    $("timeFilter").value = state.filters.time;
    $("creatorFilter").value = state.filters.creator;
    $("nicheFilter").value = state.filters.niche;
    $("sortSelect").value = state.filters.sort;
    $("hideDevsToggle").checked = state.filters.hideDevs;
  }

  /* -------------------- Render Leads Table & Cards -------------------- */
  function statusSelectHtml(lead) {
    const cur = getLeadStatus(lead);
    const opts = STATUSES.map(
      (s) => `<option value="${s}" ${s === cur ? "selected" : ""}>${s}</option>`
    ).join("");
    return `<select class="status-select" data-status="${escapeHtml(cur)}" data-status-key="${escapeHtml(lead.key)}" aria-label="Outreach status for ${escapeHtml(lead.username)}">${opts}</select>`;
  }

  function renderLeads() {
    const list = state.filteredLeads;
    const isEmpty = list.length === 0;
    $("emptyState").hidden = !isEmpty;
    $("tableView").hidden = isEmpty || state.view !== "table";
    $("cardsView").hidden = isEmpty || state.view !== "cards";

    if (isEmpty) {
      const noDataLoaded = state.leads.length === 0;
      $("emptyTitle").textContent = noDataLoaded
        ? "Apni Instagram Leads CSV import karo"
        : "Koi matching lead nahi mila";
      $("emptySub").textContent = noDataLoaded
        ? "CSV drag & drop karo ya Import button dabao — tumhara data 100% private browser mein hi rehta hai."
        : "Filters reset karo ya naya Instagram leads CSV import karo.";
      $("emptyImportBtn").hidden = !noDataLoaded;
      $("emptyDemoBtn").hidden = !noDataLoaded;
      $("emptyResetBtn").hidden = noDataLoaded;
      return;
    }

    if (state.view === "table") {
      $("leadsTableBody").innerHTML = list
        .map((lead) => {
          const meta = getPriorityMeta(lead.priority);
          const color = hashColor(lead.key);
          const dmUrl = getDirectDmUrl(lead);
          const isSel = state.activeLeadKey === lead.key;
          return `
            <tr data-open-key="${escapeHtml(lead.key)}" class="${isSel ? "selected" : ""}">
              <td>
                <div class="lead-cell">
                  <div class="avatar" style="background:${color}">${escapeHtml(initialsOf(lead.username))}</div>
                  <div>
                    <div class="lead-handle">${escapeHtml(lead.username)}</div>
                    <div class="lead-rank">#${lead.rank} · ${escapeHtml(extractNiceName(lead) || "Instagram User")}</div>
                  </div>
                </div>
              </td>
              <td><span class="badge ${meta.badgeClass}">${escapeHtml(meta.short)}</span></td>
              <td><div class="comment-preview">${highlightComment(lead.comment_text)}</div></td>
              <td class="time-cell">
                <div class="rel">${escapeHtml(lead.relative_age || "—")}</div>
                <div class="abs">${escapeHtml(formatIstDateTime(lead.date_utc))}</div>
              </td>
              <td class="source-cell">
                <div class="creator">${escapeHtml(lead.source_creator || "—")}</div>
                <div class="niche" title="${escapeHtml(lead.niche)}">${escapeHtml(lead.niche)}</div>
              </td>
              <td data-stop="true">${statusSelectHtml(lead)}</td>
              <td class="col-actions" data-stop="true">
                <div class="row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-view-key="${escapeHtml(lead.key)}">Info</button>
                  <a class="btn btn-ig btn-sm" href="${escapeHtml(dmUrl)}" target="_blank" rel="noopener noreferrer" data-quick-dm="${escapeHtml(lead.key)}" title="Copy DM & open Instagram chat">DM ↗</a>
                </div>
              </td>
            </tr>`;
        })
        .join("");
    } else {
      $("cardsView").innerHTML = list
        .map((lead) => {
          const meta = getPriorityMeta(lead.priority);
          const color = hashColor(lead.key);
          const dmUrl = getDirectDmUrl(lead);
          return `
            <article class="lead-card" data-open-key="${escapeHtml(lead.key)}">
              <div class="card-top">
                <div class="lead-cell">
                  <div class="avatar" style="background:${color}">${escapeHtml(initialsOf(lead.username))}</div>
                  <div>
                    <div class="lead-handle">${escapeHtml(lead.username)}</div>
                    <div class="lead-rank">${escapeHtml(lead.relative_age || "—")} · ${escapeHtml(formatIstDateTime(lead.date_utc))}</div>
                  </div>
                </div>
                <span class="badge ${meta.badgeClass}">${escapeHtml(meta.short)}</span>
              </div>
              <div class="card-comment">${highlightComment(lead.comment_text)}</div>
              <div class="card-meta">
                <span>${escapeHtml(lead.source_creator || "—")} · ${escapeHtml(lead.nicheGroup)}</span>
                <span data-stop="true">${statusSelectHtml(lead)}</span>
              </div>
              <div class="card-actions" data-stop="true">
                <button type="button" class="btn btn-secondary btn-sm" data-view-key="${escapeHtml(lead.key)}">Full Info</button>
                <a class="btn btn-ig btn-sm" href="${escapeHtml(dmUrl)}" target="_blank" rel="noopener noreferrer" data-quick-dm="${escapeHtml(lead.key)}">Message IG ↗</a>
              </div>
            </article>`;
        })
        .join("");
    }

    bindLeadListEvents();
  }

  function bindLeadListEvents() {
    document.querySelectorAll("[data-stop]").forEach((el) => {
      el.addEventListener("click", (e) => e.stopPropagation());
    });

    document.querySelectorAll("[data-open-key]").forEach((el) => {
      el.addEventListener("click", () => openDrawer(el.getAttribute("data-open-key")));
    });

    document.querySelectorAll("[data-view-key]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openDrawer(btn.getAttribute("data-view-key"));
      });
    });

    document.querySelectorAll("[data-status-key]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const key = sel.getAttribute("data-status-key");
        updateLeadMeta(key, { status: sel.value });
        sel.setAttribute("data-status", sel.value);
        renderKpis();
        showToast(`Status updated → ${sel.value}`, "success");
      });
    });

    document.querySelectorAll("[data-quick-dm]").forEach((link) => {
      link.addEventListener("click", async () => {
        const key = link.getAttribute("data-quick-dm");
        const lead = state.leads.find((l) => l.key === key);
        if (!lead) return;
        const tpl = pickDefaultTemplateFor(lead);
        const savedDraft = getLeadMeta(key).dmDraft;
        const msg = savedDraft || fillTemplate(tpl.body, lead);
        await copyText(msg, `DM copied for ${lead.username}! Chat mein Ctrl+V karo`);
      });
    });
  }

  /* -------------------- Slide-Over Lead Detail Drawer -------------------- */
  function openDrawer(key) {
    const idx = state.filteredLeads.findIndex((l) => l.key === key);
    const lead = idx >= 0 ? state.filteredLeads[idx] : state.leads.find((l) => l.key === key);
    if (!lead) return;

    state.activeLeadKey = lead.key;
    $("drawerBackdrop").hidden = false;
    $("leadDrawer").hidden = false;

    const posIdx = idx >= 0 ? idx : 0;
    const total = state.filteredLeads.length || 1;
    $("drawerPosition").textContent = `${posIdx + 1} / ${total}`;
    $("prevLeadBtn").disabled = posIdx <= 0;
    $("nextLeadBtn").disabled = posIdx >= total - 1;

    const meta = getPriorityMeta(lead.priority);
    const saved = getLeadMeta(lead.key);
    const currentStatus = getLeadStatus(lead);
    const profileUrl = getProfileUrl(lead);
    const dmUrl = getDirectDmUrl(lead);
    const sourceUrl = safeUrl(lead.source_post_url);
    const color = hashColor(lead.key);

    const defaultTpl = pickDefaultTemplateFor(lead);
    state.activeTemplateId = defaultTpl.id;
    const initialDm = saved.dmDraft || fillTemplate(defaultTpl.body, lead);

    const tplButtons = state.templates
      .map(
        (t) =>
          `<button type="button" class="tpl-btn ${t.id === state.activeTemplateId ? "active" : ""}" data-tpl-id="${escapeHtml(t.id)}">${escapeHtml(t.name)}</button>`
      )
      .join("");

    const statusOptions = STATUSES.map(
      (s) => `<option value="${s}" ${s === currentStatus ? "selected" : ""}>${s}</option>`
    ).join("");

    $("drawerBody").innerHTML = `
      <div class="drawer-profile">
        <div class="avatar avatar-lg" style="background:${color}">${escapeHtml(initialsOf(lead.username))}</div>
        <div class="drawer-profile-info">
          <h2 class="drawer-username">${escapeHtml(lead.username)}</h2>
          <div class="drawer-badges">
            <span class="badge ${meta.badgeClass}">${escapeHtml(meta.label)}</span>
            <select class="status-select" id="drawerStatusSelect" data-status="${escapeHtml(currentStatus)}">${statusOptions}</select>
          </div>
          <div class="drawer-quick-copy" style="margin-top:10px">
            <button type="button" class="btn btn-ghost btn-sm" id="copyHandleBtn">Copy Handle</button>
            <button type="button" class="btn btn-ghost btn-sm" id="copyProfileUrlBtn">Copy Link</button>
            ${profileUrl ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(profileUrl)}" target="_blank" rel="noopener noreferrer">Open Profile ↗</a>` : ""}
          </div>
        </div>
      </div>

      <div>
        <div class="section-label">Exact Comment</div>
        <div class="quote-box">${highlightComment(lead.comment_text)}</div>
      </div>

      <div class="info-grid">
        <div class="info-tile">
          <div class="label">Posted (IST)</div>
          <div class="val">${escapeHtml(lead.relative_age || "—")} · ${escapeHtml(formatIstDateTime(lead.date_utc))}</div>
        </div>
        <div class="info-tile">
          <div class="label">Website Niche</div>
          <div class="val">${escapeHtml(lead.niche)}</div>
        </div>
        <div class="info-tile">
          <div class="label">Source Creator</div>
          <div class="val">${escapeHtml(lead.source_creator || "—")}</div>
        </div>
        <div class="info-tile">
          <div class="label">Source Reel / Post</div>
          ${sourceUrl ? `<a class="val" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">Open Source Post ↗</a>` : `<div class="val">—</div>`}
        </div>
      </div>

      ${lead.notes ? `
      <div>
        <div class="section-label">Profile / Research Notes</div>
        <div class="info-tile"><div class="val">${escapeHtml(lead.notes)}</div></div>
      </div>` : ""}

      <div class="dm-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
          <div class="section-label" style="margin:0">1-Click Instagram Message Composer</div>
          <button type="button" class="link-btn" id="drawerEditTplBtn">Edit Templates</button>
        </div>
        <div class="template-tabs" id="drawerTplTabs">${tplButtons}</div>
        <textarea class="dm-textarea" id="dmMessageInput" rows="6">${escapeHtml(initialDm)}</textarea>

        <div class="dm-cta-stack">
          <button type="button" class="btn btn-ig btn-lg" id="copyAndOpenDmBtn">
            Copy DM &amp; Open Instagram Chat ↗
          </button>
          <div class="dm-cta-row">
            <button type="button" class="btn btn-secondary" id="copyAndOpenProfileBtn">Copy DM &amp; Open Profile ↗</button>
            <button type="button" class="btn btn-emerald" id="markContactedBtn">✓ Mark Contacted</button>
          </div>
          <div class="dm-cta-row">
            <button type="button" class="btn btn-ghost btn-sm" id="copyDmOnlyBtn">Copy DM Only</button>
            <button type="button" class="btn btn-ghost btn-sm" id="resetDraftBtn">Refill from Template</button>
          </div>
          <p class="dm-hint">
            Safety note: Instagram external sites se auto-send allow nahi karta. Button message clipboard mein copy karke seedha <code>ig.me/m/${escapeHtml(normalizeHandle(lead.username))}</code> chat kholta hai — bas <strong>Ctrl+V</strong> &amp; Send!
          </p>
        </div>
      </div>

      <div>
        <div class="section-label">My Outreach Notes (auto-saved)</div>
        <textarea class="notes-box" id="drawerNotesInput" rows="3" placeholder="Follow-up date, quote sent, WhatsApp number, reply summary…">${escapeHtml(saved.myNotes || lead.importedMyNotes || "")}</textarea>
      </div>
    `;

    // Bind drawer controls
    $("copyHandleBtn").addEventListener("click", () => copyText(lead.username, `Copied ${lead.username}`));
    $("copyProfileUrlBtn").addEventListener("click", () => copyText(profileUrl, "Profile link copied!"));

    $("drawerStatusSelect").addEventListener("change", (e) => {
      updateLeadMeta(lead.key, { status: e.target.value });
      e.target.setAttribute("data-status", e.target.value);
      renderKpis();
      renderLeads();
      showToast(`Status → ${e.target.value}`, "success");
    });

    $("drawerNotesInput").addEventListener("input", (e) => {
      updateLeadMeta(lead.key, { myNotes: e.target.value });
    });

    $("dmMessageInput").addEventListener("input", (e) => {
      updateLeadMeta(lead.key, { dmDraft: e.target.value });
    });

    $("drawerTplTabs")
      .querySelectorAll("[data-tpl-id]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-tpl-id");
          const tpl = state.templates.find((t) => t.id === id);
          if (!tpl) return;
          state.activeTemplateId = id;
          const filled = fillTemplate(tpl.body, lead);
          $("dmMessageInput").value = filled;
          updateLeadMeta(lead.key, { dmDraft: filled });
          $("drawerTplTabs").querySelectorAll(".tpl-btn").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-tpl-id") === id);
          });
        });
      });

    $("resetDraftBtn").addEventListener("click", () => {
      const tpl = state.templates.find((t) => t.id === state.activeTemplateId) || state.templates[0];
      const filled = fillTemplate(tpl.body, lead);
      $("dmMessageInput").value = filled;
      updateLeadMeta(lead.key, { dmDraft: filled });
      showToast("Template refilled");
    });

    $("copyDmOnlyBtn").addEventListener("click", () =>
      copyText($("dmMessageInput").value, "DM message copied!")
    );

    $("copyAndOpenDmBtn").addEventListener("click", async () => {
      await copyText($("dmMessageInput").value, "DM copied! Instagram chat mein Ctrl+V karke bhej do");
      if (dmUrl) window.open(dmUrl, "_blank", "noopener,noreferrer");
    });

    $("copyAndOpenProfileBtn").addEventListener("click", async () => {
      await copyText($("dmMessageInput").value, "DM copied! Profile par Message button dabao & Ctrl+V");
      if (profileUrl) window.open(profileUrl, "_blank", "noopener,noreferrer");
    });

    $("markContactedBtn").addEventListener("click", () => {
      updateLeadMeta(lead.key, { status: "Contacted" });
      $("drawerStatusSelect").value = "Contacted";
      $("drawerStatusSelect").setAttribute("data-status", "Contacted");
      renderKpis();
      renderLeads();
      showToast(`${lead.username} marked as Contacted!`, "success");
    });

    $("drawerEditTplBtn").addEventListener("click", openTemplatesModal);

    // Refresh row highlight without losing scroll
    document.querySelectorAll("tr[data-open-key]").forEach((tr) => {
      tr.classList.toggle("selected", tr.getAttribute("data-open-key") === lead.key);
    });
  }

  function closeDrawer() {
    state.activeLeadKey = null;
    $("drawerBackdrop").hidden = true;
    $("leadDrawer").hidden = true;
    document.querySelectorAll("tr.selected").forEach((tr) => tr.classList.remove("selected"));
  }

  function navigateDrawer(delta) {
    if (!state.activeLeadKey) return;
    const idx = state.filteredLeads.findIndex((l) => l.key === state.activeLeadKey);
    if (idx < 0) return;
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < state.filteredLeads.length) {
      openDrawer(state.filteredLeads[nextIdx].key);
    }
  }

  /* -------------------- Import & Export CSV -------------------- */
  function handleIncomingFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && !file.type.includes("csv")) {
      showToast("Please .csv file hi select karo");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result || ""));
      const leads = normalizeRecords(parsed.records);
      if (!leads.length) {
        showToast("CSV mein valid lead rows nahi mili");
        return;
      }
      state.pendingImport = { name: file.name, headers: parsed.headers, leads };
      $("importFileSummary").textContent = `"${file.name}" mein ${leads.length} leads mil gaye (${parsed.headers.length} columns detected).`;
      $("importPreview").textContent =
        "Detected columns: " + parsed.headers.join(", ") +
        " | Sample: " + leads.slice(0, 3).map((l) => l.username).join(", ");
      $("importModalBackdrop").hidden = false;
    };
    reader.readAsText(file, "UTF-8");
  }

  function applyPendingImport() {
    if (!state.pendingImport) return;
    const mode = document.querySelector('input[name="importMode"]:checked')?.value || "replace";
    const incoming = state.pendingImport.leads;

    if (mode === "merge") {
      const map = new Map(state.leads.map((l) => [l.key, l]));
      for (const l of incoming) {
        map.set(l.key, { ...map.get(l.key), ...l });
      }
      state.leads = Array.from(map.values());
      state.datasetName = `${state.datasetName} + ${state.pendingImport.name}`;
      showToast(`Merged! Total ${state.leads.length} unique leads`, "success");
    } else {
      state.leads = incoming;
      state.datasetName = state.pendingImport.name;
      showToast(`Imported ${incoming.length} leads from ${state.pendingImport.name}`, "success");
    }

    saveJson(STORAGE_KEYS.dataset, { name: state.datasetName, leads: state.leads });
    state.pendingImport = null;
    $("importModalBackdrop").hidden = true;
    resetAllFilters();
    populateFilterDropdowns();
    renderAll();
  }

  function csvCell(val) {
    const s = String(val ?? "");
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function exportCsv() {
    const headers = [
      "rank", "priority", "username", "profile_url", "comment_text",
      "relative_age", "date_utc", "source_creator", "source_post_url",
      "niche", "notes", "status", "my_notes", "contacted_at",
    ];
    const lines = [headers.join(",")];
    for (const l of state.leads) {
      const m = getLeadMeta(l.key);
      lines.push(
        [
          l.rank, l.priority, l.username, l.profile_url, l.comment_text,
          l.relative_age, l.date_utc, l.source_creator, l.source_post_url,
          l.niche, l.notes, getLeadStatus(l), m.myNotes || l.importedMyNotes || "", m.contactedAt || "",
        ]
          .map(csvCell)
          .join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leadpulse_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Updated CSV exported!", "success");
  }

  /* -------------------- Templates Modal -------------------- */
  function openTemplatesModal() {
    $("templatesEditorList").innerHTML = state.templates
      .map(
        (t, i) => `
        <div class="tpl-editor-card">
          <input type="text" data-tpl-name="${i}" value="${escapeHtml(t.name)}" />
          <textarea class="dm-textarea" rows="4" data-tpl-body="${i}">${escapeHtml(t.body)}</textarea>
        </div>`
      )
      .join("");
    $("templatesModalBackdrop").hidden = false;
  }

  function saveTemplatesFromModal() {
    state.templates = state.templates.map((t, i) => ({
      ...t,
      name: document.querySelector(`[data-tpl-name="${i}"]`).value.trim() || t.name,
      body: document.querySelector(`[data-tpl-body="${i}"]`).value,
    }));
    saveJson(STORAGE_KEYS.templates, state.templates);
    $("templatesModalBackdrop").hidden = true;
    showToast("DM templates saved!", "success");
    if (state.activeLeadKey) openDrawer(state.activeLeadKey);
  }

  /* -------------------- Full Render -------------------- */
  function renderAll() {
    $("datasetLabel").textContent = state.leads.length
      ? `${state.datasetName} · ${state.leads.length} leads`
      : "Import a CSV to begin (100% private & local)";
    computeFilteredLeads();
    renderKpis();
    renderCharts();
    renderPriorityPills();
    renderActiveChips();
    renderLeads();
  }

  function resetAllFilters() {
    state.filters = {
      search: "",
      priority: "",
      status: "",
      time: "",
      day: "",
      creator: "",
      niche: "",
      hideDevs: false,
      sort: "newest",
    };
    syncFilterInputs();
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("themeIconSun").hidden = theme === "light";
    $("themeIconMoon").hidden = theme === "dark";
    saveJson(STORAGE_KEYS.theme, theme);
  }

  function setChartsHidden(hidden) {
    $("chartsSection").hidden = hidden;
    $("chartsCollapsedBar").hidden = !hidden;
    saveJson(STORAGE_KEYS.chartsHidden, hidden);
  }

  /* -------------------- Initialization -------------------- */
  function initEvents() {
    $("importCsvBtn").addEventListener("click", () => $("csvFileInput").click());
    $("csvFileInput").addEventListener("change", (e) => {
      handleIncomingFile(e.target.files?.[0]);
      e.target.value = "";
    });
    $("exportCsvBtn").addEventListener("click", exportCsv);

    $("closeImportModalBtn").addEventListener("click", () => ($("importModalBackdrop").hidden = true));
    $("cancelImportBtn").addEventListener("click", () => ($("importModalBackdrop").hidden = true));
    $("confirmImportBtn").addEventListener("click", applyPendingImport);

    $("templatesBtn").addEventListener("click", openTemplatesModal);
    $("closeTemplatesModalBtn").addEventListener("click", () => ($("templatesModalBackdrop").hidden = true));
    $("saveTemplatesBtn").addEventListener("click", saveTemplatesFromModal);
    $("resetTemplatesBtn").addEventListener("click", () => {
      state.templates = DEFAULT_TEMPLATES.map((t) => ({ ...t }));
      saveJson(STORAGE_KEYS.templates, state.templates);
      openTemplatesModal();
      showToast("Default templates restored");
    });

    $("themeToggle").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });

    $("toggleChartsBtn").addEventListener("click", () => setChartsHidden(true));
    $("showChartsBtn").addEventListener("click", () => setChartsHidden(false));

    // KPI Quick Filters
    document.querySelectorAll("[data-quick-filter]").forEach((card) => {
      card.addEventListener("click", () => {
        const mode = card.getAttribute("data-quick-filter");
        if (mode === "hot") {
          state.filters.priority = state.filters.priority === "__HOT__" ? "" : "__HOT__";
        } else if (mode === "recent24") {
          state.filters.time = state.filters.time === "24h" ? "" : "24h";
        }
        syncFilterInputs();
        renderAll();
      });
    });

    // Search & filter inputs
    $("searchInput").addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      $("clearSearchBtn").hidden = !state.filters.search;
      renderAll();
    });
    $("clearSearchBtn").addEventListener("click", () => {
      state.filters.search = "";
      syncFilterInputs();
      renderAll();
    });
    $("statusFilter").addEventListener("change", (e) => {
      state.filters.status = e.target.value;
      renderAll();
    });
    $("timeFilter").addEventListener("change", (e) => {
      state.filters.time = e.target.value;
      renderAll();
    });
    $("creatorFilter").addEventListener("change", (e) => {
      state.filters.creator = e.target.value;
      renderAll();
    });
    $("nicheFilter").addEventListener("change", (e) => {
      state.filters.niche = e.target.value;
      renderAll();
    });
    $("sortSelect").addEventListener("change", (e) => {
      state.filters.sort = e.target.value;
      renderAll();
    });
    $("hideDevsToggle").addEventListener("change", (e) => {
      state.filters.hideDevs = e.target.checked;
      renderAll();
    });

    $("resetFiltersBtn").addEventListener("click", () => {
      resetAllFilters();
      renderAll();
    });
    $("emptyResetBtn").addEventListener("click", () => {
      resetAllFilters();
      renderAll();
    });
    $("emptyImportBtn").addEventListener("click", () => $("csvFileInput").click());
    $("emptyDemoBtn").addEventListener("click", () => {
      const parsed = parseCsv(DEMO_LEADS_CSV);
      state.leads = normalizeRecords(parsed.records);
      state.datasetName = "demo_sample_5_leads.csv";
      resetAllFilters();
      populateFilterDropdowns();
      renderAll();
      showToast("5 sample demo leads loaded!", "success");
    });

    // View toggle
    $("viewTableBtn").addEventListener("click", () => {
      state.view = "table";
      $("viewTableBtn").classList.add("active");
      $("viewCardsBtn").classList.remove("active");
      renderLeads();
    });
    $("viewCardsBtn").addEventListener("click", () => {
      state.view = "cards";
      $("viewCardsBtn").classList.add("active");
      $("viewTableBtn").classList.remove("active");
      renderLeads();
    });

    // Drawer controls
    $("drawerBackdrop").addEventListener("click", closeDrawer);
    $("closeDrawerBtn").addEventListener("click", closeDrawer);
    $("prevLeadBtn").addEventListener("click", () => navigateDrawer(-1));
    $("nextLeadBtn").addEventListener("click", () => navigateDrawer(1));

    // Drag & Drop CSV anywhere on page
    let dragDepth = 0;
    window.addEventListener("dragenter", (e) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      dragDepth++;
      $("dropOverlay").hidden = false;
    });
    window.addEventListener("dragover", (e) => {
      if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
    });
    window.addEventListener("dragleave", () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) $("dropOverlay").hidden = true;
    });
    window.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      $("dropOverlay").hidden = true;
      const file = e.dataTransfer?.files?.[0];
      if (file) handleIncomingFile(file);
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "Escape") {
        if (!$("importModalBackdrop").hidden) $("importModalBackdrop").hidden = true;
        else if (!$("templatesModalBackdrop").hidden) $("templatesModalBackdrop").hidden = true;
        else closeDrawer();
        return;
      }
      if (!typing && e.key === "/") {
        e.preventDefault();
        $("searchInput").focus();
        return;
      }
      if (!typing && state.activeLeadKey) {
        if (e.key === "ArrowDown" || e.key === "j" || e.key === "J") {
          e.preventDefault();
          navigateDrawer(1);
        } else if (e.key === "ArrowUp" || e.key === "k" || e.key === "K") {
          e.preventDefault();
          navigateDrawer(-1);
        }
      }
    });
  }

  function bootstrap() {
    applyTheme(loadJson(STORAGE_KEYS.theme, "dark"));
    setChartsHidden(Boolean(loadJson(STORAGE_KEYS.chartsHidden, false)));
    state.metaByKey = loadJson(STORAGE_KEYS.meta, {});
    state.templates = loadJson(STORAGE_KEYS.templates, DEFAULT_TEMPLATES.map((t) => ({ ...t })));

    const savedDataset = loadJson(STORAGE_KEYS.dataset, null);
    if (savedDataset && Array.isArray(savedDataset.leads) && savedDataset.leads.length) {
      state.leads = savedDataset.leads;
      state.datasetName = savedDataset.name || "Imported CSV";
    } else if (typeof window.DEFAULT_LEADS_CSV === "string" && window.DEFAULT_LEADS_CSV.trim()) {
      const parsed = parseCsv(window.DEFAULT_LEADS_CSV);
      state.leads = normalizeRecords(parsed.records);
      state.datasetName = "instagram_website_leads_2026-12-29.csv";
    }

    initEvents();
    populateFilterDropdowns();
    renderAll();
  }

  bootstrap();
})();
