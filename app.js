 const INITIAL_ROSTER = [["Miguel Ángel", 1, "POR"], ["Iker Alejandro", 30, "DEF"], ["Juan Delgado", 4, "DEF"], ["René", 3, "DEF"], ["Pablo", 5, "DEF"], ["César", 10, "MC"], ["Villa", 7, "MC"], ["Iván", 12, "DEF"], ["Abel", 11, "MC"], ["Miguel Navarrete", 9, "DEL"], ["Soria", 19, "DEL"], ["Mauricio", 6, "DEF"]];
const ATTRS = ["RIT","TIR","PAS","REG","DEF","FIS"];
const LABELS = {RIT:"Ritmo",TIR:"Tiro",PAS:"Pase",REG:"Regate",DEF:"Defensa",FIS:"Físico"};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const SUPABASE_URL = "https://kdthacmuweicmlrslbes.supabase.co";
const SUPABASE_KEY = "sb_publishable_C_hhdbagbFEt7NpuiBGBCw_e2i88OhG";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
const freshPlayer = ([name,number,pos],i) => ({id:"p"+(i+1),name,number,pos,photo:"",overall:70,attrs:{RIT:70,TIR:70,PAS:70,REG:70,DEF:70,FIS:70},points:0,stats:{goals:0,assists:0,mvp:0,clean:0,yellow:0,red:0,appearances:0},history:[],code:""});
const defaultState = () => ({season:1,players:INITIAL_ROSTER.map(freshPlayer),matches:[],adminCode:"NGADMIN",admin:false,currentUser:null,createdAt:new Date().toISOString()});
let state;
try{state=JSON.parse(localStorage.getItem("ngf_state"))||defaultState()}catch(e){state=defaultState()}
function save(){localStorage.setItem("ngf_state",JSON.stringify(state));render()}
async function syncCardsToSupabase() {
  try {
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

    showToast("Cartas sincronizadas con la nube");
  } catch (error) {
    console.error(error);
    showToast("Error al sincronizar las cartas");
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

  const statsRows = state.players.map(p => {
    const s = match.stats[p.id] || {};

    return {
      match_id: savedMatch.id,
      player_id: p.dbId,
      participated: Object.values(s).some(v =>
        typeof v === "number" && v > 0
      ),
      goals: s.goals || 0,
      assists: s.assists || 0,
      mvp: !!s.mvp,
      clean_sheet: !!s.clean,
      team_win: match.gf > match.ga,
      yellow_cards: s.cards === 1 ? 1 : 0,
      red_cards: s.cards >= 2 ? 1 : 0,
      fantasy_points: s.points || 0
    };
  });

  const { error: statsError } = await db
    .from("match_player_stats")
    .insert(statsRows);

  if (statsError) throw statsError;
}

function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function category(n){return n>=90?"LEYENDA":n>=85?"ÉLITE":n>=75?"ORO":n>=65?"PLATA":"BRONCE"}
function initials(name){return name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase()}
function cardHTML(p){return `<article class="player-card" data-player="${p.id}"><div class="card-top"><div><div class="overall">${p.overall}</div><div class="position">${p.pos}</div></div><div class="position">#${p.number}</div></div><div class="player-photo">${p.photo?`<img src="${p.photo}" alt="Foto de ${escapeHTML(p.name)}">`:initials(p.name)}</div><div class="player-name">${escapeHTML(p.name)}</div><div class="player-meta">NUEVA GALICIA · ${category(p.overall)}</div><div class="rarity">✦ ${category(p.overall)} ✦</div><div class="mini-attrs">${["RIT","TIR","PAS","DEF","FIS","REG"].map(a=>`<div><b>${p.attrs[a]}</b><span>${a}</span></div>`).join("")}</div></article>`}
function render(){
  $("#totalPlayers").textContent=state.players.length;$("#totalMatches").textContent=state.matches.length;
  const leader=[...state.players].sort((a,b)=>b.points-a.points)[0];$("#leaderName").textContent=leader&&leader.points?leader.name:"—";$("#leaderPoints").textContent=(leader?.points||0)+" puntos";
  $("#featuredCards").innerHTML=[...state.players].sort((a,b)=>b.overall-a.overall).slice(0,4).map(cardHTML).join("");
  $("#playerCount").textContent=state.players.length+" JUGADORES";
  const q=($("#playerSearch")?.value||"").toLowerCase(),pos=$("#positionFilter")?.value||"Todos";
  $("#allCards").innerHTML=state.players.filter(p=>p.name.toLowerCase().includes(q)&&(pos==="Todos"||p.pos===pos)).map(cardHTML).join("");
  renderRanking();renderMatches();renderAdmin();
}
function renderRanking(){
  const mode=$(".rank-mode.active")?.dataset.rank||"points";
  const sorted=[...state.players].sort((a,b)=>mode==="points"?b.points-a.points:b.overall-a.overall);
  $("#rankingList").innerHTML=sorted.map((p,i)=>`<div class="rank-row"><div class="rank-number">${String(i+1).padStart(2,"0")}</div><div><div class="rank-name">${escapeHTML(p.name)}</div><div class="rank-sub">#${p.number} · ${p.pos} · ${category(p.overall)}</div></div><div class="rank-score">${mode==="points"?p.points:p.overall}<small>${mode==="points"?"PUNTOS":"MEDIA"}</small></div></div>`).join("");
}
function renderMatches(){
  $("#noMatches").hidden=state.matches.length>0;
  $("#matchList").innerHTML=[...state.matches].reverse().map(m=>`<div class="match-item"><div><b>${escapeHTML(m.opponent)}</b><div class="rank-sub">${escapeHTML(m.date)} · ${escapeHTML(m.notes||"Partido oficial")}</div></div><div class="match-score">${m.gf} - ${m.ga}</div></div>`).join("");
}
function renderAdmin(){
  $("#adminLocked").hidden=!!state.admin;$("#adminTools").hidden=!state.admin;
  $("#adminStatus").textContent=state.admin?"SESIÓN ACTIVA":"SESIÓN CERRADA";
  $("#matchStatsRows").innerHTML=state.players.map(p=>`<div class="match-stat-row" data-id="${p.id}"><b>${escapeHTML(p.name)}</b>${["goals","assists","mvp","clean","cards"].map((k,i)=>`<label>${["GOL","ASI","MVP","CS","TARJ"][i]}<input type="number" min="0" value="0" data-stat="${k}" aria-label="${k} ${escapeHTML(p.name)}"></label>`).join("")}</div>`).join("");
  $("#codeList").innerHTML=state.players.filter(p=>p.code).map(p=>`<div class="code-row"><span>${escapeHTML(p.name)}</span><code>${escapeHTML(p.code)}</code></div>`).join("");
}
function showToast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function goto(view){$$(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+view));$$(".tab").forEach(t=>t.classList.toggle("active",t.dataset.view===view));window.scrollTo({top:0,behavior:"smooth"})}
function detail(p){
  $("#playerDetail").innerHTML=`<p class="eyebrow gold">CARTA OFICIAL · NUEVA GALICIA</p><div class="detail-head"><div class="player-photo">${p.photo?`<img src="${p.photo}" alt="">`:initials(p.name)}</div><div><div class="detail-overall">${p.overall}</div><div class="position">${category(p.overall)} · ${p.pos} · #${p.number}</div><h2>${escapeHTML(p.name)}</h2><div class="rank-sub">${p.points} puntos Fantasy esta temporada</div></div></div><div class="attr-bars">${ATTRS.map(a=>`<div class="attr-line"><div><span>${LABELS[a]}</span><b>${p.attrs[a]}</b></div><div class="bar"><i style="width:${p.attrs[a]}%"></i></div></div>`).join("")}</div><div class="detail-stats">${[["Goles",p.stats.goals],["Asistencias",p.stats.assists],["MVP",p.stats.mvp],["Porterías a cero",p.stats.clean],["Amarillas",p.stats.yellow],["Rojas",p.stats.red],["Participaciones",p.stats.appearances]].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join("")}</div><div class="divider-label" style="margin-top:18px">HISTORIAL RECIENTE</div><div class="rank-sub" style="margin-top:10px">${p.history.slice(-5).reverse().map(h=>`${escapeHTML(h.date)} · ${h.rating}/10 · ${h.delta>=0?"+":""}${h.delta} GRL`).join("<br>")||"Aún no hay partidos registrados."}</div>${state.currentUser===p.id||state.admin?`<div style="margin-top:18px"><label class="secondary-btn file-label">Actualizar fotografía<input id="photoUpload" type="file" accept="image/*" hidden></label></div>`:""}`;
  $("#playerDialog").showModal();
  $("#photoUpload")?.addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;if(f.size>1500000){showToast("La foto debe pesar menos de 1.5 MB");return}const r=new FileReader();r.onload=()=>{p.photo=r.result;save();detail(p);showToast("Fotografía actualizada")};r.readAsDataURL(f)});
}
document.addEventListener("click",e=>{
  const tab=e.target.closest("[data-view]");if(tab)goto(tab.dataset.view);
  const go=e.target.closest("[data-goto]");if(go)goto(go.dataset.goto);
  const card=e.target.closest("[data-player]");if(card){const p=state.players.find(x=>x.id===card.dataset.player);if(p)detail(p)}
});
$("#sessionBtn").onclick=()=>{if(state.currentUser){const p=state.players.find(x=>x.id===state.currentUser);showToast("Sesión: "+(p?.name||"jugador"))}else $("#loginDialog").showModal()};
$("#closePlayer").onclick=()=>$("#playerDialog").close();
$("#playerSearch").oninput=render;$("#positionFilter").onchange=render;
$$(".rank-mode").forEach(b=>b.onclick=()=>{$$(".rank-mode").forEach(x=>x.classList.toggle("active",x===b));renderRanking()});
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
$("#playerLogin").onsubmit=e=>{e.preventDefault();const code=$("#playerCode").value.trim().toUpperCase();const p=state.players.find(x=>x.code&&x.code.toUpperCase()===code);if(!p){$("#loginFeedback").textContent="Código no válido. Solicita ayuda al administrador.";return}state.currentUser=p.id;$("#loginDialog").close();$("#sessionBtn").textContent=p.name;$("#playerCode").value="";showToast("Bienvenido, "+p.name);detail(p)};
$("#generateCodes").onclick=()=>{if(!confirm("¿Generar códigos nuevos para todos los jugadores? Los anteriores dejarán de funcionar."))return;const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";state.players.forEach(p=>{p.code=Array.from({length:8},()=>chars[Math.floor(Math.random()*chars.length)]).join("")});save();showToast("Códigos generados. Guárdalos y entrégalos individualmente.")};
$("#logoutAdmin").onclick=()=>{state.admin=false;save();showToast("Sesión cerrada")};
$("#matchForm").onsubmit=async e=>{
 e.preventDefault();if(!state.admin)return;
 const f=new FormData(e.target),match={id:"m"+Date.now(),opponent:f.get("opponent"),date:f.get("date"),gf:+f.get("gf"),ga:+f.get("ga"),notes:f.get("notes"),stats:{}};
 const win=match.gf>match.ga;
 $$(".match-stat-row").forEach(row=>{
  const p=state.players.find(x=>x.id===row.dataset.id),v={};row.querySelectorAll("input").forEach(i=>v[i.dataset.stat]=+i.value||0);
  const played=Object.values(v).some(n=>n>0); // el administrador registra participación mediante estadísticas
  const pts=v.goals*5+v.assists*3+v.mvp*4+v.clean*5+(win&&played?2:0)+(played?1:0);
  const yellow=v.cards===1?1:0,red=v.cards>=2?1:0;
  p.points+=pts-yellow-red*3;p.stats.goals+=v.goals;p.stats.assists+=v.assists;p.stats.mvp+=v.mvp;p.stats.clean+=v.clean;p.stats.appearances+=played?1:0;p.stats.yellow+=yellow;p.stats.red+=red;
  const old=p.overall;
  // Calificación provisional basada en acciones registradas. Se ajustará con el reglamento definitivo.
  let rating=6+Math.min(3,v.goals*1.2+v.assists*.7+v.mvp*.8+v.clean*.5);
  if(!played)rating=6;
  const posAttrs={POR:["DEF","FIS"],DEF:["DEF","FIS","PAS"],MC:["PAS","REG","FIS"],DEL:["TIR","RIT","REG"]}[p.pos]||["PAS"];
  let delta=rating>=9?2:rating>=8?1:rating<4?-2:rating<6?-1:0;
  if(played&&delta!==0){posAttrs.forEach(a=>p.attrs[a]=Math.max(0,Math.min(99,p.attrs[a]+(delta>0?1:-1))))}
  p.overall=Math.round(ATTRS.reduce((s,a)=>s+p.attrs[a],0)/6);
  p.history.push({date:match.date,rating:+rating.toFixed(1),delta:p.overall-old});
  match.stats[p.id]={...v,points:pts,rating:+rating.toFixed(1)};
 });
 state.matches.push(match);
save();

try {
  await saveMatchToSupabase(match);
  await syncCardsToSupabase();
  showToast("Partido y estadísticas guardados en la nube");
} async function saveMatchToSupabase(match) {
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

  const statsRows = state.players.map(p => {
    const s = match.stats[p.id] || {};

    return {
      match_id: savedMatch.id,
      player_id: p.dbId,
      participated: Object.values(s).some(v => typeof v === "number" && v > 0),
      goals: s.goals || 0,
      assists: s.assists || 0,
      mvp: !!s.mvp,
      clean_sheet: !!s.clean,
      team_win: match.gf > match.ga,
      yellow_cards: s.cards === 1 ? 1 : 0,
      red_cards: s.cards >= 2 ? 1 : 0,
      fantasy_points: s.points || 0
    };
  });

  const { error: statsError } = await db
    .from("match_player_stats")
    .insert(statsRows);

  if (statsError) throw statsError;
}catch (error) {
  console.error("Error al guardar partido:", error);
  showToast("Error al guardar en Supabase. Revisa la conexión.");
}
 
};
$("#exportData").onclick=()=>{const blob=new Blob([JSON.stringify({...state,admin:false},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="nueva-galicia-fantasy-respaldo.json";a.click();URL.revokeObjectURL(a.href)};
$("#importData").onchange=e=>{const file=e.target.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.players)||!Array.isArray(d.matches))throw Error();state={...d,admin:false,currentUser:null};save();showToast("Respaldo importado")}catch{showToast("Archivo de respaldo no válido")}};r.readAsText(file)};
$("#resetSeason").onclick=()=>{if(!confirm("¿Cerrar esta temporada? Se reiniciarán puntos y estadísticas del torneo, pero se conservarán cartas, atributos e historial."))return;state.players.forEach(p=>{p.points=0;p.stats={goals:0,assists:0,mvp:0,clean:0,yellow:0,red:0,appearances:0}});state.matches=[];state.season++;save();showToast("Temporada "+state.season+" iniciada")};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();
async function loadFromSupabase() {
  try {
    const { data: remotePlayers, error: playersError } =
      await db.from("players")
        .select("id,name,shirt_number,position,photo_url");

    if (playersError) throw playersError;

    const { data: cards, error: cardsError } =
      await db.from("player_cards")
        .select("player_id,overall,rit,tir,pas,reg,def,fis");

    if (cardsError) throw cardsError;

    const previousPlayers = state.players;

    state.players = remotePlayers.map((r, i) => {
      const old = previousPlayers.find(p => p.name === r.name);
      const card = cards.find(c => c.player_id === r.id);

      return {
        ...freshPlayer(
          [r.name, r.shirt_number, r.position],
          i
        ),
        ...old,
        id: old?.id || "p" + (i + 1),
        dbId: r.id,
        name: r.name,
        number: r.shirt_number,
        pos: r.position,
        photo: r.photo_url || old?.photo || "",
        overall: card?.overall ?? old?.overall ?? 70,
        attrs: {
          RIT: card?.rit ?? 70,
          TIR: card?.tir ?? 70,
          PAS: card?.pas ?? 70,
          REG: card?.reg ?? 70,
          DEF: card?.def ?? 70,
          FIS: card?.fis ?? 70
        }
      };
    });

    save();
    showToast("Jugadores sincronizados con Supabase");
  } catch (error) {
    console.error("Error de Supabase:", error);
    showToast("Error al cargar datos de Supabase");
  }
}

loadFromSupabase();
