
const INITIAL_ROSTER = [
  ["Miguel Ángel", 1, "POR"],
  ["Iker Alejandro", 30, "DEF"],
  ["Juan Delgado", 4, "DEF"],
  ["René", 3, "DEF"],
  ["Pablo", 5, "DEF"],
  ["César", 10, "MC"],
  ["Villa", 7, "MC"],
  ["Iván", 12, "DEF"],
  ["Abel", 11, "MC"],
  ["Miguel Navarrete", 9, "DEL"],
  ["Soria", 19, "DEL"],
  ["Mauricio", 6, "DEF"]
];

const ATTRS = ["RIT", "TIR", "PAS", "REG", "DEF", "FIS"];

const LABELS = {
  RIT: "Ritmo",
  TIR: "Tiro",
  PAS: "Pase",
  REG: "Regate",
  DEF: "Defensa",
  FIS: "Físico"
};

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const SUPABASE_URL = "https://kdthacmuweicmlrslbes.supabase.co";
const SUPABASE_KEY = "sb_publishable_C_hhdbagbFEt7NpuiBGBCw_e2i88OhG";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

function freshPlayer([name, number, pos], i) {
  return {
    id: "p" + (i + 1),
    name,
    number,
    pos,
    photo: "",
    overall: 70,
    marketValue: 7000,
    attrs: {
      RIT: 70,
      TIR: 70,
      PAS: 70,
      REG: 70,
      DEF: 70,
      FIS: 70
    },
    points: 0,
    stats: {
      goals: 0,
      assists: 0,
      mvp: 0,
      clean: 0,
      yellow: 0,
      red: 0,
      appearances: 0,
      saves: 0,
      defensiveActions: 0
    },
    history: [],
    code: ""
  };
}

function defaultState() {
  return {
    season: 1,
    players: INITIAL_ROSTER.map(freshPlayer),
    matches: [],
    adminCode: "NGADMIN",
    admin: false,
    currentUser: null,
    createdAt: new Date().toISOString()
  };
}

let state;

try {
  state = JSON.parse(localStorage.getItem("ngf_state")) || defaultState();
} catch (e) {
  state = defaultState();
}

// Compatibilidad con datos guardados anteriormente.
function normalizePlayer(p, i) {
  const base = freshPlayer(
    [p.name || "Jugador", p.number || i + 1, p.pos || "MC"],
    i
  );

  return {
    ...base,
    ...p,
    attrs: {
      ...base.attrs,
      ...(p.attrs || {})
    },
    stats: {
      ...base.stats,
      ...(p.stats || {})
    },
    history: Array.isArray(p.history) ? p.history : [],
    marketValue: Number(p.marketValue) || 0
  };
}

state.players = (state.players || INITIAL_ROSTER.map(freshPlayer))
  .map(normalizePlayer);

state.matches = Array.isArray(state.matches) ? state.matches : [];

function save() {
  localStorage.setItem("ngf_state", JSON.stringify(state));
  render();
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function category(n) {
  return n >= 90 ? "LEYENDA" :
    n >= 85 ? "ÉLITE" :
    n >= 75 ? "ORO" :
    n >= 65 ? "PLATA" : "BRONCE";
}

function initials(name) {
  return name.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase();
}

function showToast(msg) {
  const t = $("#toast");
  if (!t) return;

  t.textContent = msg;
  t.classList.add("show");

  setTimeout(() => t.classList.remove("show"), 2300);
}

function calculateMarketValue(p) {
  const recent = p.history.slice(-5);

  const average = recent.length
    ? recent.reduce((sum, h) => sum + Number(h.rating || 0), 0) / recent.length
    : 6;

  const regularity = Math.min(10, p.stats.appearances);

  return Math.round(
    p.overall * 100 +
    average * 100 +
    p.stats.mvp * 250 +
    regularity * 50
  );
}

function cardHTML(p) {
  return `
    <article class="player-card" data-player="${p.id}">
      <div class="card-top">
        <div>
          <div class="overall">${p.overall}</div>
          <div class="position">${p.pos}</div>
        </div>
        <div class="position">#${p.number}</div>
      </div>

      <div class="player-photo">
        ${p.photo
          ? `<img src="${p.photo}" alt="Foto de ${escapeHTML(p.name)}">`
          : initials(p.name)}
      </div>

      <div class="player-name">${escapeHTML(p.name)}</div>
      <div class="player-meta">NUEVA GALICIA · ${category(p.overall)}</div>
      <div class="rarity">✦ ${category(p.overall)} ✦</div>

      <div class="mini-attrs">
        ${["RIT", "TIR", "PAS", "DEF", "FIS", "REG"].map(a => `
          <div>
            <b>${p.attrs[a]}</b>
            <span>${a}</span>
          </div>
        `).join("")}
      </div>
    </article>
  `;
}

function render() {
  $("#totalPlayers").textContent = state.players.length;
  $("#totalMatches").textContent = state.matches.length;

  const leader = [...state.players]
    .sort((a, b) => b.points - a.points)[0];

  $("#leaderName").textContent =
    leader && leader.points ? leader.name : "—";

  $("#leaderPoints").textContent =
    (leader?.points || 0) + " puntos";

  $("#featuredCards").innerHTML = [...state.players]
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 4)
    .map(cardHTML)
    .join("");

  $("#playerCount").textContent =
    state.players.length + " JUGADORES";

  const q = ($("#playerSearch")?.value || "").toLowerCase();
  const pos = $("#positionFilter")?.value || "Todos";

  $("#allCards").innerHTML = state.players
    .filter(p =>
      p.name.toLowerCase().includes(q) &&
      (pos === "Todos" || p.pos === pos)
    )
    .map(cardHTML)
    .join("");

  renderRanking();
  renderMatches();
  renderAdmin();
}

function renderRanking() {
  const mode = $(".rank-mode.active")?.dataset.rank || "points";

  const sorted = [...state.players].sort((a, b) => {
    if (mode === "points") return b.points - a.points;
    if (mode === "market") return b.marketValue - a.marketValue;
    return b.overall - a.overall;
  });

  const label = mode === "points"
    ? "PUNTOS"
    : mode === "market"
      ? "VALOR"
      : "MEDIA GRL";

  $("#rankingList").innerHTML = sorted.map((p, i) => {
    const score = mode === "points"
      ? p.points
      : mode === "market"
        ? p.marketValue.toLocaleString("es-MX")
        : p.overall;

    return `
      <div class="rank-row">
        <div class="rank-number">${String(i + 1).padStart(2, "0")}</div>
        <div>
          <div class="rank-name">${escapeHTML(p.name)}</div>
          <div class="rank-sub">
            #${p.number} · ${p.pos} · ${category(p.overall)}
          </div>
        </div>
        <div class="rank-score">
          ${score}
          <small>${label}</small>
        </div>
      </div>
    `;
  }).join("");
}

function renderMatches() {
  $("#noMatches").hidden = state.matches.length > 0;

  $("#matchList").innerHTML = [...state.matches]
    .reverse()
    .map(m => `
      <div class="match-item">
        <div>
          <b>${escapeHTML(m.opponent)}</b>
          <div class="rank-sub">
            ${escapeHTML(m.date)} · ${escapeHTML(m.notes || "Partido oficial")}
          </div>
        </div>
        <div class="match-score">${m.gf} - ${m.ga}</div>
      </div>
    `)
    .join("");
}

function renderAdmin() {
  $("#adminLocked").hidden = !!state.admin;
  $("#adminTools").hidden = !state.admin;

  $("#adminStatus").textContent =
    state.admin ? "SESIÓN ACTIVA" : "SESIÓN CERRADA";

  $("#matchStatsRows").innerHTML = state.players.map(p => `
    <div class="match-stat-row" data-id="${p.id}">
      <b>${escapeHTML(p.name)}</b>

      <label>
        PJ
        <input type="checkbox" data-stat="participated">
      </label>

      ${[
        ["goals", "GOL"],
        ["assists", "ASI"],
        ["clean", "CS"],
        ["cards", "TARJ"]
      ].map(([key, label]) => `
        <label>
          ${label}
          <input
            type="number"
            min="0"
            value="0"
            data-stat="${key}"
            aria-label="${label} ${escapeHTML(p.name)}"
          >
        </label>
      `).join("")}

      ${p.pos === "POR" ? `
        <label>
          PARADAS
          <input type="number" min="0" value="0" data-stat="saves">
        </label>
      ` : ""}

      ${["DEF", "MC"].includes(p.pos) ? `
        <label>
          ACC. DEF.
          <input type="number" min="0" value="0" data-stat="defensiveActions">
        </label>
      ` : ""}
    </div>
  `).join("");

  $("#codeList").innerHTML = state.players
    .filter(p => p.code)
    .map(p => `
      <div class="code-row">
        <span>${escapeHTML(p.name)}</span>
        <code>${escapeHTML(p.code)}</code>
      </div>
    `)
    .join("");
}

function goto(view) {
  $$(".view").forEach(v =>
    v.classList.toggle("active", v.id === "view-" + view)
  );

  $$(".tab").forEach(t =>
    t.classList.toggle("active", t.dataset.view === view)
  );

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function detail(p) {
  $("#playerDetail").innerHTML = `
    <p class="eyebrow gold">CARTA OFICIAL · NUEVA GALICIA</p>

    <div class="detail-head">
      <div class="player-photo">
        ${p.photo
          ? `<img src="${p.photo}" alt="">`
          : initials(p.name)}
      </div>

      <div>
        <div class="detail-overall">${p.overall}</div>
        <div class="position">
          ${category(p.overall)} · ${p.pos} · #${p.number}
        </div>
        <h2>${escapeHTML(p.name)}</h2>
        <div class="rank-sub">
          ${p.points} puntos Fantasy esta temporada
        </div>
        <div class="rank-sub">
          Valor de mercado: ${p.marketValue.toLocaleString("es-MX")} puntos
        </div>
      </div>
    </div>

    <div class="attr-bars">
      ${ATTRS.map(a => `
        <div class="attr-line">
          <div>
            <span>${LABELS[a]}</span>
            <b>${p.attrs[a]}</b>
          </div>
          <div class="bar">
            <i style="width:${p.attrs[a]}%"></i>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="detail-stats">
      ${[
        ["Goles", p.stats.goals],
        ["Asistencias", p.stats.assists],
        ["MVP", p.stats.mvp],
        ["Porterías a cero", p.stats.clean],
        ["Paradas", p.stats.saves],
        ["Acciones defensivas", p.stats.defensiveActions],
        ["Amarillas", p.stats.yellow],
        ["Rojas", p.stats.red],
        ["Participaciones", p.stats.appearances]
      ].map(x => `
        <div>
          <b>${x[1]}</b>
          <span>${x[0]}</span>
        </div>
      `).join("")}
    </div>

    <div class="divider-label" style="margin-top:18px">
      HISTORIAL RECIENTE
    </div>

    <div class="rank-sub" style="margin-top:10px">
      ${p.history.slice(-5).reverse().map(h => `
        ${escapeHTML(h.date)} · ${h.rating}/10 ·
        ${h.delta >= 0 ? "+" : ""}${h.delta} GRL
        ${h.mvp ? " · MVP" : ""}
        <br>
      `).join("") || "Aún no hay partidos registrados."}
    </div>

    ${state.currentUser === p.id || state.admin ? `
      <div style="margin-top:18px">
        <label class="secondary-btn file-label">
          Actualizar fotografía
          <input id="photoUpload" type="file" accept="image/*" hidden>
        </label>
      </div>
    ` : ""}
  `;

  $("#playerDialog").showModal();

  $("#photoUpload")?.addEventListener("change", e => {
    const f = e.target.files[0];
    if (!f) return;

    if (f.size > 1500000) {
      showToast("La foto debe pesar menos de 1.5 MB");
      return;
    }

    const r = new FileReader();

    r.onload = () => {
      p.photo = r.result;
      save();
      detail(p);
      showToast("Fotografía actualizada");
    };

    r.readAsDataURL(f);
  });
}

// Puntuación del rendimiento según posición.
function performanceScore(p, v, win) {
  const common =
    v.goals * 1.2 +
    v.assists * 0.8 +
    v.clean * 1.2 +
    v.defensiveActions * 0.12 +
    (win ? 0.4 : 0) -
    (v.cards === 1 ? 0.8 : v.cards >= 2 ? 2 : 0);

  let score = common;

  if (p.pos === "POR") {
    score += v.saves * 0.18;
    score += v.clean * 0.8;
  } else if (p.pos === "DEF") {
    score += v.defensiveActions * 0.12;
    score += v.clean * 0.4;
  } else if (p.pos === "MC") {
    score += v.assists * 0.3;
    score += v.defensiveActions * 0.05;
  } else if (p.pos === "DEL") {
    score += v.goals * 0.35;
    score += v.assists * 0.2;
  }

  return score;
}

function calculateRating(p, v, win) {
  const score = performanceScore(p, v, win);

  // La nota puede bajar de 6 cuando el rendimiento es malo.
  const rating = 5.5 + Math.min(4.5, score * 0.65);

  return Math.max(1, Math.min(10, Number(rating.toFixed(1))));
}

function updateAttributes(p, rating) {
  const posAttrs = {
    POR: ["DEF", "FIS"],
    DEF: ["DEF", "FIS", "PAS"],
    MC: ["PAS", "REG", "FIS"],
    DEL: ["TIR", "RIT", "REG"]
  }[p.pos] || ["PAS"];

  const old = p.overall;

  const delta = rating >= 9 ? 2 :
    rating >= 8 ? 1 :
    rating < 4 ? -2 :
    rating < 6 ? -1 : 0;

  if (delta !== 0) {
    posAttrs.forEach(a => {
      p.attrs[a] = Math.max(
        40,
        Math.min(99, p.attrs[a] + (delta > 0 ? 1 : -1))
      );
    });
  }

  p.overall = Math.round(
    ATTRS.reduce((sum, a) => sum + p.attrs[a], 0) / ATTRS.length
  );

  return p.overall - old;
}

async function syncCardsToSupabase() {
  for (const p of state.players) {
    if (!p.dbId) continue;

    const { error } = await db
      .from("player_cards")
      .upsert({
        player_id: p.dbId,
        overall: p.overall,
        rit: p.attrs.RIT,
        tir: p.attrs.TIR,
        pas: p.attrs.PAS,
        reg: p.attrs.REG,
        def: p.attrs.DEF,
        fis: p.attrs.FIS
      }, { onConflict: "player_id" });

    if (error) throw error;
  }
}


async function saveMatchToSupabase(match) {
  const { data: season, error: seasonError } = await db
    .from("seasons")
    .select("id")
    .limit(1)
    .single();

  if (seasonError) throw seasonError;

  const { data: savedMatch, error: matchError } = await db
    .from("matches")
    .insert({
      season_id: season.id,
      opponent: match.opponent,
      match_date: match.date,
      goals_for: match.gf,
      goals_against: match.ga
    })
    .select("id")
    .single();

  if (matchError) throw matchError;

  const statsRows = state.players
    .filter(p => p.dbId)
    .map(p => {
      const s = match.stats[p.id] || {};

      return {
        match_id: savedMatch.id,
        player_id: p.dbId,
        participated: !!s.participated,
        goals: s.goals || 0,
        assists: s.assists || 0,
        mvp: !!s.mvp,
        clean_sheet: !!s.clean,
        team_win: match.gf > match.ga,
        yellow_cards: s.cards === 1 ? 1 : 0,
        red_cards: s.cards >= 2 ? 1 : 0,
        saves: s.saves || 0,
        defensive_actions: s.defensiveActions || 0,
        performance_rating: s.rating ?? null
      };
    });

  if (statsRows.length) {
    const { error: statsError } = await db
      .from("match_player_stats")
      .insert(statsRows);

    if (statsError) throw statsError;
  }
}

// Navegación y tarjetas.
document.addEventListener("click", e => {
  const tab = e.target.closest("[data-view]");
  if (tab) goto(tab.dataset.view);

  const go = e.target.closest("[data-goto]");
  if (go) goto(go.dataset.goto);

  const card = e.target.closest("[data-player]");

  if (card) {
    const p = state.players.find(x => x.id === card.dataset.player);
    if (p) detail(p);
  }
});

$("#sessionBtn").onclick = () => {
  if (state.currentUser) {
    const p = state.players.find(x => x.id === state.currentUser);
    showToast("Sesión: " + (p?.name || "jugador"));
  } else {
    $("#loginDialog").showModal();
  }
};

$("#closePlayer").onclick = () => $("#playerDialog").close();

$("#playerSearch").oninput = render;
$("#positionFilter").onchange = render;

$$(".rank-mode").forEach(b => {
  b.onclick = () => {
    $$(".rank-mode").forEach(x =>
      x.classList.toggle("active", x === b)
    );
    renderRanking();
  };
});

// Acceso de administrador.
$("#adminLogin").onsubmit = async e => {
  e.preventDefault();

  const email = $("#adminEmail").value.trim();
  const password = $("#adminCode").value;

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showToast("Correo o contraseña incorrectos");
    return;
  }

  const { data: roleData, error: roleError } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id)
    .single();

  if (roleError || roleData.role !== "admin") {
    await db.auth.signOut();
    showToast("Esta cuenta no es administradora");
    return;
  }

  state.admin = true;
  renderAdmin();
  $("#adminCode").value = "";
  showToast("Acceso de administrador correcto");
};

// Acceso de jugadores.
$("#playerLogin").onsubmit = e => {
  e.preventDefault();

  const code = $("#playerCode").value.trim().toUpperCase();

  const p = state.players.find(
    x => x.code && x.code.toUpperCase() === code
  );

  if (!p) {
    $("#loginFeedback").textContent =
      "Código no válido. Solicita ayuda al administrador.";
    return;
  }

  state.currentUser = p.id;
  $("#loginDialog").close();
  $("#sessionBtn").textContent = p.name;
  $("#playerCode").value = "";

  showToast("Bienvenido, " + p.name);
  detail(p);
};

$("#generateCodes").onclick = () => {
  if (!confirm(
    "¿Generar códigos nuevos para todos los jugadores? Los anteriores dejarán de funcionar."
  )) return;

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  state.players.forEach(p => {
    p.code = Array.from(
      { length: 8 },
      () => chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  });

  save();
  showToast("Códigos generados. Guárdalos y entrégalos individualmente.");
};

$("#logoutAdmin").onclick = async () => {
  await db.auth.signOut();
  state.admin = false;
  save();
  showToast("Sesión cerrada");
};

// Registro de partidos.
$("#matchForm").onsubmit = async e => {
  e.preventDefault();

  if (!state.admin) return;

  const submitButton = e.target.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;

  const f = new FormData(e.target);

  const match = {
    id: "m" + Date.now(),
    opponent: f.get("opponent"),
    date: f.get("date"),
    gf: Number(f.get("gf")) || 0,
    ga: Number(f.get("ga")) || 0,
    notes: f.get("notes") || "",
    stats: {}
  };

  const win = match.gf > match.ga;
  const performances = [];

  // Primero recopilamos las estadísticas de todos.
  $$(".match-stat-row").forEach(row => {
    const p = state.players.find(x => x.id === row.dataset.id);
    if (!p) return;

    const v = {
      goals: 0,
      assists: 0,
      clean: 0,
      cards: 0,
      saves: 0,
      defensiveActions: 0,
      participated: false
    };

    row.querySelectorAll("input").forEach(input => {
      const key = input.dataset.stat;

      if (input.type === "checkbox") {
        v[key] = input.checked;
      } else {
        v[key] = Math.max(0, Number(input.value) || 0);
      }
    });

    const played = v.participated ||
      v.goals > 0 ||
      v.assists > 0 ||
      v.clean > 0 ||
      v.cards > 0 ||
      v.saves > 0 ||
      v.defensiveActions > 0;

    v.participated = played;

    if (!played) return;

    performances.push({
      player: p,
      stats: v,
      score: performanceScore(p, v, win)
    });
  });

  if (!performances.length) {
    showToast("Registra al menos un jugador que haya participado");
    if (submitButton) submitButton.disabled = false;
    return;
  }

  // MVP automático: mejor rendimiento ponderado por posición.
  performances.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;

    const totalA = a.stats.goals + a.stats.assists +
      a.stats.saves + a.stats.defensiveActions;

    const totalB = b.stats.goals + b.stats.assists +
      b.stats.saves + b.stats.defensiveActions;

    return totalB - totalA;
  });

  const mvpPlayer = performances[0].player;

  // Procesamos puntos, notas, atributos e historial.
  const backup = structuredClone(state.players);
  performances.forEach(item => {
    const p = item.player;
    const v = item.stats;

    v.mvp = p.id === mvpPlayer.id;

    const yellow = v.cards === 1 ? 1 : 0;
    const red = v.cards >= 2 ? 1 : 0;

    const savePoints = Math.floor(v.saves / 3);

    const points =
      v.goals * 5 +
      v.assists * 3 +
      v.clean * 5 +
      savePoints +
      (v.mvp ? 4 : 0) +
      (win ? 2 : 0) +
      1 -
      yellow -
      red * 3;

    const rating = calculateRating(p, v, win);
    const delta = updateAttributes(p, rating);

    p.points += points;

    p.stats.goals += v.goals;
    p.stats.assists += v.assists;
    p.stats.mvp += v.mvp ? 1 : 0;
    p.stats.clean += v.clean;
    p.stats.saves += v.saves;
    p.stats.defensiveActions += v.defensiveActions;
    p.stats.appearances += 1;
    p.stats.yellow += yellow;
    p.stats.red += red;

    p.history.push({
      date: match.date,
      rating,
      delta,
      mvp: v.mvp
    });

    p.marketValue = calculateMarketValue(p);

    match.stats[p.id] = {
      ...v,
      points,
      rating
    };
  });

  try {
    // Primero guardamos el partido en la nube.
    await saveMatchToSupabase(match);

    // El partido queda guardado aunque falle una actualización de cartas.
    state.matches.push(match);
    save();

    try {
      await syncCardsToSupabase();
    } catch (syncError) {
      state.players = backup;
render();
      console.error("Error al sincronizar cartas:", syncError);
      showToast("Partido guardado; falta sincronizar algunas cartas");
    }

    await loadFromSupabase();
    
    e.target.reset();

    showToast("Partido guardado. MVP: " + mvpPlayer.name);
  } catch (error) {
    console.error("Error al guardar partido:", error);
    alert(
  "ERROR DE SUPABASE:\n" +
  (error.message || JSON.stringify(error))
);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
};

// Exportar respaldo.
$("#exportData").onclick = () => {
  const blob = new Blob(
    [JSON.stringify({ ...state, admin: false }, null, 2)],
    { type: "application/json" }
  );

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "nueva-galicia-fantasy-respaldo.json";
  a.click();

  URL.revokeObjectURL(a.href);
};

// Importar respaldo.
$("#importData").onchange = e => {
  const file = e.target.files[0];
  if (!file) return;

  const r = new FileReader();

  r.onload = () => {
    try {
      const d = JSON.parse(r.result);

      if (!Array.isArray(d.players) || !Array.isArray(d.matches)) {
        throw Error("Respaldo inválido");
      }

      state = {
        ...d,
        admin: false,
        currentUser: null,
        players: d.players.map(normalizePlayer)
      };

      save();
      showToast("Respaldo importado");
    } catch {
      showToast("Archivo de respaldo no válido");
    }
  };

  r.readAsText(file);
};

// Nueva temporada.
$("#resetSeason").onclick = () => {
  if (!confirm(
    "¿Cerrar esta temporada? Se reiniciarán puntos y estadísticas del torneo, pero se conservarán cartas, atributos e historial."
  )) return;

  state.players.forEach(p => {
    p.points = 0;

    p.stats = {
      goals: 0,
      assists: 0,
      mvp: 0,
      clean: 0,
      yellow: 0,
      red: 0,
      appearances: 0,
      saves: 0,
      defensiveActions: 0
    };
  });

  state.matches = [];
  state.season++;

  state.players.forEach(p => {
    p.marketValue = calculateMarketValue(p);
  });

  save();
  showToast("Temporada " + state.season + " iniciada");
};

// Cargar jugadores desde Supabase.
async function loadFromSupabase() {
  try {
    const [playersRes, cardsRes, matchesRes, statsRes] = await Promise.all([
      db.from("players")
        .select("id,name,shirt_number,position,photo_url"),
      db.from("player_cards")
        .select("player_id,overall,rit,tir,pas,reg,def,fis"),
      db.from("matches")
        .select("id,opponent,match_date,goals_for,goals_against")
        .order("match_date", { ascending: true }),
      db.from("match_player_stats")
        .select("match_id,player_id,participated,goals,assists,mvp,clean_sheet,team_win,yellow_cards,red_cards,saves,defensive_actions,performance_rating")
    ]);

    for (const res of [playersRes, cardsRes, matchesRes, statsRes]) {
      if (res.error) throw res.error;
    }

    const remotePlayers = playersRes.data;
    const cards = cardsRes.data;
    const remoteMatches = matchesRes.data;
    const remoteStats = statsRes.data;

    const matchById = Object.fromEntries(
      remoteMatches.map(m => [m.id, m])
    );

    const previousPlayers = state.players;

    state.players = remotePlayers.map((r, i) => {
      const old = previousPlayers.find(p => p.name === r.name);
      const card = cards.find(c => c.player_id === r.id);

      const base = freshPlayer(
        [r.name, r.shirt_number, r.position],
        i
      );

      const player = normalizePlayer({
        ...base,
        ...old,
        id: old?.id || "p" + (i + 1),
        dbId: r.id,
        name: r.name,
        number: r.shirt_number,
        pos: r.position,
        photo: r.photo_url || old?.photo || "",
        overall: card?.overall ?? old?.overall ?? 70,
        attrs: {
          RIT: card?.rit ?? old?.attrs?.RIT ?? 70,
          TIR: card?.tir ?? old?.attrs?.TIR ?? 70,
          PAS: card?.pas ?? old?.attrs?.PAS ?? 70,
          REG: card?.reg ?? old?.attrs?.REG ?? 70,
          DEF: card?.def ?? old?.attrs?.DEF ?? 70,
          FIS: card?.fis ?? old?.attrs?.FIS ?? 70
        },
        points: 0,
        stats: { ...base.stats },
        history: []
      }, i);

      const rows = remoteStats
        .filter(s =>
          s.player_id === r.id &&
          s.participated &&
          matchById[s.match_id]
        )
        .sort((a, b) =>
          String(matchById[a.match_id].match_date)
            .localeCompare(String(matchById[b.match_id].match_date))
        );

      for (const s of rows) {
        const yellow = s.yellow_cards || 0;
        const red = s.red_cards || 0;

        player.points +=
          (s.goals || 0) * 5 +
          (s.assists || 0) * 3 +
          (s.clean_sheet ? 5 : 0) +
          Math.floor((s.saves || 0) / 3) +
          (s.mvp ? 4 : 0) +
          (s.team_win ? 2 : 0) +
          1 -
          yellow -
          red * 3;

        player.stats.goals += s.goals || 0;
        player.stats.assists += s.assists || 0;
        player.stats.mvp += s.mvp ? 1 : 0;
        player.stats.clean += s.clean_sheet ? 1 : 0;
        player.stats.yellow += yellow;
        player.stats.red += red;
        player.stats.appearances += 1;
        player.stats.saves += s.saves || 0;
        player.stats.defensiveActions += s.defensive_actions || 0;

        player.history.push({
          date: matchById[s.match_id].match_date,
          rating: s.performance_rating ?? 6,
          delta: 0,
          mvp: !!s.mvp
        });
      }

      player.marketValue = calculateMarketValue(player);

      return player;
    });

    state.matches = remoteMatches.map(m => ({
      id: m.id,
      opponent: m.opponent,
      date: m.match_date,
      gf: m.goals_for,
      ga: m.goals_against,
      notes: "",
      stats: {}
    }));

    save();
    showToast("Datos sincronizados con Supabase");
  } catch (error) {
    console.error("Error de Supabase:", error);
    showToast("Error al cargar datos de Supabase");
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => {});
  });
}

render();
loadFromSupabase();
