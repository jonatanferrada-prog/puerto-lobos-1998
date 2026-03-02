let currentPage="home";let selectedSpecies=null;let faunaFilter="all";
const PRIOR_SET=new Set(["VU","EN","CR"]);
function setActiveNav(page){
  const ids={home:"navHome",map:"navExplore",fauna:"navFauna",priority:"navFauna",species:"navFauna",tides:"navHome",climate:"navHome",emergency:"navInfo",operative:"navInfo"};
  document.querySelectorAll(".bottom-nav button").forEach(b=>b.classList.remove("active"));
  const el=document.getElementById(ids[page]||"navHome");if(el)el.classList.add("active");
}
function go(page){currentPage=page;render();}
function openSpecies(id){selectedSpecies=id;go("species");}
function loadMode(){
  const v=localStorage.getItem("pl_mode")||"dark";
  document.body.classList.toggle("light",v==="light");
  const btn=document.getElementById("modeBtn");if(btn)btn.textContent=(v==="light")?"☀":"☾";
}

function isOperational(){return localStorage.getItem("pl_operational")==="1";}
function setOperational(v){localStorage.setItem("pl_operational", v?"1":"0");}
function logoutOperational(){setOperational(false);go('home');}

// --- Operativo: investigación / checklist ---
let selectedResearchId=null;

const RESEARCH_SECTORS=[
  "Punta Pórfido","Sendero Puerto Lobos","Sector Loberías","Punta Odriosola (Los Hornitos)","Estuario","Playa La Hormiga",
  "Casco histórico","Desembocadura Arroyo Verde","Médanos vivos"
];
const RESEARCH_OBJECTIVES=["Fauna","Flora","Aves","Mamíferos marinos","Intermareal","Uso del hábitat","Presión antrópica","Otro"];
const RESEARCH_CHECKLIST=["Marea observada","Sustrato dominante","Presión humana visible","Avistaje directo","Huellas / rastros","Evento no habitual"];

function esc(s){return String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");}
function escText(s){return String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");}
function formatTS(ts){ try{ const d=new Date(ts); return d.toLocaleString('es-AR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return ts;} }

function getBirdCounts(){ try{return JSON.parse(localStorage.getItem("pl_bird_counts")||"{}");}catch(e){return {};} }
function setBirdCounts(obj){ localStorage.setItem("pl_bird_counts", JSON.stringify(obj||{})); }
function incBird(id){ const c=getBirdCounts(); c[id]=(c[id]||0)+1; setBirdCounts(c); renderBirdList(document.getElementById("birdSearch")?.value||""); }
function resetBirdCounts(){ if(confirm("¿Reiniciar todos los conteos?")){ setBirdCounts({}); renderBirdList(document.getElementById("birdSearch")?.value||""); } }

function birdRow(sp,count){
  const i=(sp.iucn||"—").toUpperCase();
  const alert = (i==="VU"||i==="EN"||i==="CR");
  return `<div class="row">
    <div class="row-main">
      <div class="row-title">${esc(sp.common)} ${alert?`<span class="tag alert">${esc(i)}</span>`:""}</div>
      <div class="row-sub">${esc(sp.scientific||"")}</div>
    </div>
    <div class="row-actions">
      <span class="count">${count||0}</span>
      <button class="mini" onclick="incBird('${esc(sp.id)}')">＋</button>
    </div>
  </div>`;
}
function renderBirdList(q){
  const list=document.getElementById("birdList");
  if(!list || !window.__birds) return;
  const query=(q||"").trim().toLowerCase();
  const counts=getBirdCounts();
  const items=window.__birds.filter(sp=>{
    if(!query) return true;
    return (sp.common||"").toLowerCase().includes(query) || (sp.scientific||"").toLowerCase().includes(query);
  });
  list.innerHTML = items.length ? items.map(sp=>birdRow(sp, counts[sp.id]||0)).join("") : `<div class="empty">Sin resultados.</div>`;
}

// Investigación
function getResearchLogs(){ try{ return JSON.parse(localStorage.getItem("pl_research_logs")||"[]"); }catch(e){ return []; } }
function setResearchLogs(arr){ localStorage.setItem("pl_research_logs", JSON.stringify(arr||[])); }
function getResearchById(id){ return getResearchLogs().find(x=>x.id===id); }

function researchCard(r){
  const st = r.closed?`<span class="pill">Cerrada</span>`:`<span class="pill ok">Abierta</span>`;
  return `<button class="card-row" onclick="openResearch('${esc(r.id)}')">
    <div class="cr-top"><strong>${esc(r.type)}</strong> · ${esc(r.sector)} ${st}</div>
    <div class="cr-sub">${esc(r.institution)} · ${esc((r.objectives||[]).join(", ")||"—")}</div>
    <div class="cr-sub small">${esc(formatTS(r.ts))}</div>
  </button>`;
}
function openResearch(id){ selectedResearchId=id; go("research_detail"); }
function startNewResearch(){ go("research_new"); }

function toggleOtherInst(){
  const sel=document.getElementById("rInst");
  const wrap=document.getElementById("rInstOtherWrap");
  if(!sel||!wrap) return;
  wrap.style.display = sel.value==="Otro" ? "block" : "none";
}

function grabApproxLocation(fromDetail=false){
  const out=document.getElementById(fromDetail?null:"rLoc");
  if(!navigator.geolocation){ alert("Geolocalización no disponible."); return; }
  navigator.geolocation.getCurrentPosition((pos)=>{
    const loc={lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy};
    if(fromDetail){
      const logs=getResearchLogs();
      const idx=logs.findIndex(x=>x.id===selectedResearchId);
      if(idx>-1 && !logs[idx].closed){ logs[idx].location=loc; setResearchLogs(logs); }
      render();
      return;
    }
    window.__rLoc=loc;
    const label=document.getElementById("rLoc");
    if(label) label.textContent = `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)} (±${Math.round(loc.acc)}m)`;
  }, ()=>{
    alert("No se pudo obtener ubicación.");
  }, {enableHighAccuracy:true, timeout:8000, maximumAge:0});
}

function createResearch(){
  const type=document.getElementById("rType")?.value||"";
  const sector=document.getElementById("rSector")?.value||"";
  let inst=document.getElementById("rInst")?.value||"";
  if(inst==="Otro"){ inst=(document.getElementById("rInstOther")?.value||"").trim()||"Otro"; }
  const objectives=[...document.querySelectorAll(".rObj:checked")].map(x=>x.value);
  const notes=document.getElementById("rNotes")?.value||"";
  if(!type||!sector||!inst){ alert("Completá tipo, sector e institución."); return; }
  const entry={
    id: "r_"+Math.random().toString(36).slice(2,10),
    ts: Date.now(),
    type, sector,
    institution: inst,
    objectives,
    notes,
    location: window.__rLoc||null,
    checks: [],
    closed: false
  };
  const logs=getResearchLogs();
  logs.unshift(entry);
  setResearchLogs(logs);
  selectedResearchId=entry.id;
  go("research_detail");
}

function saveResearchEdits(){
  const logs=getResearchLogs();
  const idx=logs.findIndex(x=>x.id===selectedResearchId);
  if(idx<0) return;
  if(logs[idx].closed){ alert("Actividad cerrada."); return; }
  const notes=document.getElementById("rNotesEdit")?.value||"";
  const checks=[...document.querySelectorAll(".rChk:checked")].map(x=>x.value);
  logs[idx].notes=notes;
  logs[idx].checks=checks;
  setResearchLogs(logs);
  alert("Guardado.");
  render();
}

function closeResearch(){
  if(!confirm("¿Cerrar actividad? Luego no se podrá editar (solo lectura).")) return;
  const logs=getResearchLogs();
  const idx=logs.findIndex(x=>x.id===selectedResearchId);
  if(idx<0) return;
  logs[idx].closed=true;
  setResearchLogs(logs);
  render();
}
function toggleMode(){
  const isLight=document.body.classList.toggle("light");
  localStorage.setItem("pl_mode",isLight?"light":"dark");
  const btn=document.getElementById("modeBtn");if(btn)btn.textContent=isLight?"☀":"☾";
}
async function getSpecies(){ return fetch("data/species.json").then(r=>r.json()); }
function isPriority(sp){
  const i=(sp.iucn||"").trim().toUpperCase();
  const a=(sp.ar_status||sp.sarem||"").trim().toUpperCase();
  return PRIOR_SET.has(i)||PRIOR_SET.has(a);
}
function labelConserv(sp){
  const parts=[];
  if(sp.iucn && sp.iucn!=="—") parts.push(`UICN: ${sp.iucn}`);
  if((sp.ar_status||sp.sarem) && (sp.ar_status||sp.sarem)!=="—") parts.push(`Argentina: ${(sp.ar_status||sp.sarem)}`);
  return parts.length?parts.join(" • "):"Sin estados cargados aún";
}

async function render(){
  setActiveNav(currentPage);
  const app=document.getElementById("app");

  if(currentPage==="home"){
    app.innerHTML=`<section class="hero">
      <div class="hero-top">
        <div class="badge"><span class="dot"></span><span>Estilo NatGeo • Motor estable • Mareas • Mi Puerto Lobos • Feb/2026</span></div>
        <div class="version">v1.21 BETA</div>
      </div>
      <div class="hero-actions">
        <button class="big-btn featured" onclick="go('mi_pl')"><span>Mi Puerto Lobos</span><span class="hint">1 min de lectura · Puerto Lobos no es para correr</span></button>
        <button class="big-btn" onclick="go('fauna')"><span>Fauna y Flora</span><span class="hint">Ver especies</span></button>
        <button class="big-btn secondary" onclick="go('tides')"><span>Tabla de mareas</span><span class="hint">Horarios y datos</span></button>
        <button class="big-btn secondary" onclick="go('climate')"><span>Clima</span><span class="hint">Open‑Meteo</span></button>
        <button class="big-btn secondary" onclick="go('emergency')"><span>Emergencias</span><span class="hint">Números útiles</span></button>
        <button class="big-btn secondary" onclick="go('map')"><span>Mapa</span><span class="hint">Polígono oficial</span></button>
        <button class="big-btn secondary" onclick="go('wildlife')"><span>Animal herido / varado</span><span class="hint">Reporte rápido</span></button>
        <button class="big-btn secondary" onclick="go('checklist')"><span>Checklist de aves</span><span class="hint">Registro simple</span></button>
        <button class="big-btn" onclick="go('operative')"><span>Operativo</span><span class="hint">PIN</span></button>
        <p class="small-note">Nota: sin Service Worker por ahora (menos errores, más estabilidad en campo).</p>
      </div>
    </section>`;
    return;
  }

  if(currentPage==="fauna"){
    const data=await getSpecies();
    app.innerHTML=`<section class="section">
      <div class="card">
        <h2>Fauna y Flora</h2>
        <p>Fichas en pantalla completa (más confiable en móvil).</p>
        <div class="subnav">
          <button class="${faunaFilter==='all'?'primary':''}" onclick="setFaunaFilter('all')">Todas</button>
          <button class="${faunaFilter==='mam'?'primary':''}" onclick="setFaunaFilter('mam')">Mamíferos</button>
          <button class="${faunaFilter==='aves'?'primary':''}" onclick="setFaunaFilter('aves')">Aves</button>
          <button class="${faunaFilter==='flor'?'primary':''}" onclick="setFaunaFilter('flor')">Flora</button>
          <button onclick="go('priority')">Conservación prioritaria</button>
        </div>
        <p class="small-note">“Conservación prioritaria” muestra solo VU/EN/CR cuando estén cargados (UICN/Argentina).</p>
      </div>
    </section>`;

    const filtered=data.filter(sp=>{
      if(faunaFilter==='all') return true;
      if(faunaFilter==='mam') return (sp.group||"").toLowerCase().includes("mam");
      if(faunaFilter==='aves') return (sp.group||"").toLowerCase().includes("ave");
      if(faunaFilter==='flor') return (sp.group||"").toLowerCase().includes("flor");
      return true;
    });

    filtered.forEach(sp=>{
      const wrap=document.createElement("section");
      wrap.className="card list-card";
      wrap.innerHTML=`<div class="thumb">${sp.image?`<img src="${sp.image}" alt="${sp.common}">`:"Sin foto"}</div>
        <div class="meta">
          <h3>${sp.common}</h3>
          <div class="sci"><i>${sp.scientific}</i></div>
          <div class="pills">
            <span class="pill">Grupo: ${sp.group}</span>
            <span class="pill">Frecuencia: ${sp.freq}</span>
          </div>
          <div class="cta"><button onclick="openSpecies('${sp.id}')">Ficha completa</button></div>
        </div>`;
      app.appendChild(wrap);
    });
    return;
  }

  if(currentPage==="priority"){
    const data=await getSpecies();
    const list=data.filter(isPriority);

    app.innerHTML=`<div class="card">
      <h2>Conservación prioritaria</h2>
      <p>Solo especies en <b>VU / EN / CR</b> (UICN o Argentina).</p>
      <p class="small-note">Criterio “A” (solo VU/EN/CR). Estados se completan con tu planilla/plan de manejo para evitar errores.</p>
      <div class="row">
        <button class="big-btn secondary" onclick="go('fauna')">Volver</button>
        <button class="big-btn" onclick="go('home')">Inicio</button>
      </div>
      <hr class="sep" />
      <div id="prioList"></div>
    </div>`;

    const container=document.getElementById("prioList");
    if(!list.length){
      container.innerHTML=`<p class="small-note">Todavía no hay especies marcadas como VU/EN/CR. Cuando carguemos los estados (UICN/Argentina), esta lista se completa sola.</p>`;
      return;
    }
    list.forEach(sp=>{
      const card=document.createElement("div");
      card.className="card";
      card.innerHTML=`<div class="list-card">
        <div class="thumb">${sp.image?`<img src="${sp.image}" alt="${sp.common}">`:"Sin foto"}</div>
        <div class="meta">
          <h3>${sp.common}</h3>
          <div class="sci"><i>${sp.scientific}</i></div>
          <div class="pills">
            <span class="pill">${labelConserv(sp)}</span>
            <span class="pill">Frecuencia: ${sp.freq}</span>${sp.presence?`<span class="pill">Presencia: ${sp.presence}</span>`:""}
          </div>
          <div class="cta"><button onclick="openSpecies('${sp.id}')">Ficha completa</button></div>
        </div>
      </div>`;
      container.appendChild(card);
    });
    return;
  }

  if(currentPage==="species"){
    const data=await getSpecies();
    const sp=data.find(x=>x.id===selectedSpecies);
    if(!sp){
      app.innerHTML=`<div class="card"><h2>Ficha no disponible</h2><button class="big-btn" onclick="go('fauna')">Volver</button></div>`;
      return;
    }
    app.innerHTML=`<div class="card">
      <div class="list-card">
        <div class="thumb">${sp.image?`<img src="${sp.image}" alt="${sp.common}">`:"Sin foto"}</div>
        <div class="meta">
          <h3>${sp.common}</h3>
          <div class="sci"><i>${sp.scientific}</i></div>
          <div class="pills">
            <span class="pill">${sp.group}</span>
            <span class="pill">Frecuencia: ${sp.freq}</span>${sp.presence?`<span class="pill">Presencia: ${sp.presence}</span>`:""}
            ${sp.presence?`<span class="pill">Presencia: ${sp.presence}</span>`:""}
          </div>
          <div class="pills">
            <span class="pill">${labelConserv(sp)}</span>
          </div>
        </div>
      </div>
      <hr class="sep" />
      <p>${sp.text}</p>
      <div class="row">
        <button class="big-btn secondary" onclick="go('fauna')">Volver</button>
        <button class="big-btn" onclick="go('home')">Inicio</button>
      </div>
    </div>`;
    return;
  }

  if(currentPage==="tides"){
    const tides=await fetch("data/tides.json",{cache:"no-store"}).then(r=>r.json());
    const monthKeys=Object.keys(tides.months||{}).sort();
    const today=new Date();
    const todayKey=today.toISOString().slice(0,7); // YYYY-MM
    const defaultMonth=monthKeys.includes(todayKey)?todayKey:(monthKeys[monthKeys.length-1]||"");
    const monthData=(tides.months||{})[defaultMonth]||{events:[]};

    // build unique days
    const days=[...new Set((monthData.events||[]).map(e=>e.date))].sort();
    const defaultDay=days.includes(today.toISOString().slice(0,10))?today.toISOString().slice(0,10):(days[0]||"");

    function fmtEvent(e){
      const label=(e.type==="pleamar"?"Pleamar":(e.type==="bajamar"?"Bajamar":"Marea"));
      return `<div class="row"><span class="chip">${label}</span><span class="time">${e.time}</span><span class="h">${e.height_m.toFixed(2)} m</span></div>`;
    }

    function nextEvent(allEvents){
      const now=new Date();
      const idx=allEvents.findIndex(e=>{
        const d=new Date(`${e.date}T${e.time}:00-03:00`);
        return d>now;
      });
      return idx>=0?allEvents[idx]:null;
    }

    const next=nextEvent(monthData.events||[]);

    app.innerHTML=`<div class="card">
      <h2>Mareas</h2>
      <p class="small-note"><b>Fuente:</b> ${tides.source||"SHN"} · Estación: ${tides.station||"Punta Colorada"} · Huso: ${tides.timezone||"UTC-3"}</p>

      <div class="controls">
        <label class="ctrl">
          <span>Mes</span>
          <select id="tideMonth">${monthKeys.map(k=>`<option value="${k}" ${k===defaultMonth?"selected":""}>${(tides.months[k].label||k)}</option>`).join("")}</select>
        </label>
        <label class="ctrl">
          <span>Día</span>
          <select id="tideDay">${days.map(d=>`<option value="${d}" ${d===defaultDay?"selected":""}>${d.slice(-2)}</option>`).join("")}</select>
        </label>
      </div>

      <div class="mini">
        <div class="mini-title">Próximo evento</div>
        ${next?`<div class="row"><span class="chip ${next.type}">${next.type==="pleamar"?"Pleamar":"Bajamar"}</span><span class="time">${next.date.slice(-2)} · ${next.time}</span><span class="h">${next.height_m.toFixed(2)} m</span></div>`:`<p class="small-note">Sin datos próximos para este mes.</p>`}
      </div>

      <hr class="sep"/>

      <div id="tideList"></div>

      <button class="big-btn secondary" onclick="go('home')">Volver</button>
    </div>`;

    function renderDay(monthKey, day){
      const md=(tides.months||{})[monthKey]||{events:[]};
      const list=(md.events||[]).filter(e=>e.date===day).sort((a,b)=>a.time.localeCompare(b.time));
      const el=document.getElementById("tideList");
      if(!el) return;
      if(!day || list.length===0){
        el.innerHTML=`<p class="small-note">No hay datos para este día.</p>`;
        return;
      }
      el.innerHTML=`<div class="mini-title">Eventos del día ${day.slice(-2)}</div>${list.map(fmtEvent).join("")}<p class="small-note">${tides.note||""}</p>`;
    }

    // initial day render
    renderDay(defaultMonth, defaultDay);

    // listeners
    const monthSel=document.getElementById("tideMonth");
    const daySel=document.getElementById("tideDay");

    if(monthSel){
      monthSel.addEventListener("change", ()=>{
        const mk=monthSel.value;
        const md=(tides.months||{})[mk]||{events:[]};
        const ds=[...new Set((md.events||[]).map(e=>e.date))].sort();
        if(daySel){
          daySel.innerHTML=ds.map(d=>`<option value="${d}">${d.slice(-2)}</option>`).join("");
          const d0=ds[0]||"";
          if(d0) daySel.value=d0;
          renderDay(mk, d0);
        }
      }, {passive:true});
    }
    if(daySel){
      daySel.addEventListener("change", ()=>{
        renderDay(monthSel?monthSel.value:defaultMonth, daySel.value);
      }, {passive:true});
    }

    return;
  }

  if(currentPage==="climate"){
    app.innerHTML=`<div class="card">
      <h2>Clima</h2>
      <p>Pronóstico 7 días + viento (Open‑Meteo, sin API key).</p>
      <p class="small-note">Centro área: lat -41.87778, lon -65.06452.</p>
      <div class="row">
        <button class="big-btn" onclick="loadClimate(false)">Cargar / actualizar</button>
        <button class="big-btn secondary" onclick="loadClimate(true)">Forzar</button>
      </div>
      <p id="climaMeta" class="small-note" style="margin-top:10px;"></p>
      <div id="climaOut" class="small-note" style="margin-top:12px;"></div>
      <button class="big-btn secondary" onclick="go('home')" style="margin-top:12px;">Volver</button>
    </div>`;
    // auto: intenta mostrar cache y luego refrescar
    setTimeout(()=>loadClimate(false), 50);
    return;
  }

  if(currentPage==="wildlife"){
    app.innerHTML=`<div class="card">
      <h2>Animal herido o varado</h2>
      <p>Si ves un animal en riesgo, lo más importante es <strong>no tocarlo</strong> y mantener distancia.</p>
      <ul class="small-note">
        <li>No lo devuelvas al mar.</li>
        <li>No intentes alimentarlo.</li>
        <li>Mantené al público y perros alejados.</li>
        <li>Reportá la ubicación lo antes posible.</li>
      </ul>

      <hr class="sep" />

      <h3 style="margin:0;">Enviar reporte rápido</h3>
      <div class="report-form">
        <div>
          <label>Situación</label>
          <select id="repTipo">
            <option value="Animal vivo en riesgo">Animal vivo en riesgo</option>
            <option value="Animal muerto">Animal muerto</option>
            <option value="No estoy seguro">No estoy seguro</option>
          </select>
        </div>
        <div>
          <label>¿Qué especie parece?</label>
          <input id="repEspecie" placeholder="Ej: lobo marino, delfín..." />
        </div>
        <div>
          <label>Comentario breve</label>
          <textarea id="repNota" placeholder="Ej: está cerca de la orilla, se mueve poco..."></textarea>
        </div>
        <div class="row2">
          <button class="big-btn primary" onclick="sendWildlifeReport()">Enviar por WhatsApp</button>
          <button class="big-btn secondary" onclick="getLocation()">Tomar ubicación</button>
        </div>
        <p id="repLoc" class="small-note"></p>
      </div>

      <button class="big-btn secondary" onclick="go('home')" style="margin-top:12px;">Volver</button>
    </div>`;
    return;
  }

if(currentPage==="emergency"){
    app.innerHTML=`<div class="card">
      <h2>Emergencias</h2>
      <p>Accesos rápidos (offline). Tocás y llama.</p>
      <p class="small-note">Si no hay señal, igual te queda el número a mano.</p>
      <hr class="sep" />
      <div class="call-grid">
        <a class="call-btn primary" href="tel:106">
          <div><strong>Prefectura</strong><br><span>106</span></div><div class="right">📞</div>
        </a>
        <a class="call-btn" href="tel:+542934481154">
          <div><strong>Prefectura (alt.)</strong><br><span>2934 48‑1154</span></div><div class="right">📞</div>
        </a>

        <a class="call-btn primary" href="tel:100">
          <div><strong>Bomberos</strong><br><span>100</span></div><div class="right">📞</div>
        </a>
        <a class="call-btn" href="tel:+542934495063">
          <div><strong>Bomberos (alt.)</strong><br><span>2934 49‑5063</span></div><div class="right">📞</div>
        </a>

        <a class="call-btn primary" href="tel:101">
          <div><strong>Policía</strong><br><span>101</span></div><div class="right">📞</div>
        </a>

        <a class="call-btn primary" href="tel:107">
          <div><strong>Hospital</strong><br><span>107</span></div><div class="right">📞</div>
        </a>
        <a class="call-btn" href="tel:+542920297574">
          <div><strong>Hospital (alt.)</strong><br><span>2920 297574</span></div><div class="right">📞</div>
        </a>
      </div>

      <div class="copy-row">
        <button onclick="copyAllEmergency()">Copiar todo</button>
        <button onclick="go('home')">Volver</button>
      </div>

      <p class="small-note" style="margin-top:10px;">Tip: si estás en modo avión, tocá “Copiar todo” y pegalo en WhatsApp/SMS.</p>
    </div>`;
    return;
  }

  if(currentPage==="mi_pl"){
    app.innerHTML=`<div class="card">
      <div class="hero">
        <img src="assets/mi_puerto_lobos.jpg" alt="Mi Puerto Lobos" />
        <div class="hero-cap">
          <h2>Mi Puerto Lobos</h2>
          <p>Identidad territorial — un minuto de lectura.</p>
        </div>
      </div>
      <div class="article" style="margin-top:12px;">
        <p>Puerto Lobos no es un lugar para pasar rápido.
No es un punto en el mapa, ni una parada más en la costa.</p>
<p>Es un rincón antiguo del Golfo San Matías, donde el mar todavía marca el ritmo y el silencio sigue teniendo valor.
Aquí, el paisaje no grita: <strong>susurra</strong>.</p>
<p>Entre acantilados, médanos vivos, restingas y aguas profundas, este territorio guarda algo que en otros sitios ya se perdió:
la sensación de estar en un espacio auténtico, inmenso, intacto.</p>
<p>Puerto Lobos es refugio de vida marina, de aves costeras, de colonias de lobos marinos que descansan desde hace generaciones en estas mismas rocas.
Pero también es memoria humana: historias de antiguos pobladores, del viejo puerto, del esfuerzo y del aislamiento patagónico.</p>
<p>Este Área Natural Protegida existe para cuidar ese equilibrio delicado:
permitir el encuentro con la naturaleza, sin romper lo que la hace única.</p>
<p>Porque Puerto Lobos no es solo un paisaje hermoso.
Es una identidad territorial.
Un patrimonio vivo de Río Negro.</p>
<p>Y quien llega hasta acá, si se detiene un momento…
entiende algo simple:</p>
<p><strong>Puerto Lobos no es para correr. Es para sentir.</strong></p>
      </div>
      <p class="note-muted">*Por ahora esta portada es temporal. Cuando me pases la foto real elegida (la bahía con el sol entre nubes), la reemplazo por la original.*</p>
      <button class="big-btn secondary" onclick="go('home')" style="margin-top:12px;">Volver</button>
    </div>`;
    return;
  }


  if(currentPage==="checklist"){
    const data=await getSpecies();
    const birds=data.filter(s=>s.group==="Aves").sort((a,b)=>a.common.localeCompare(b.common,'es'));
    app.innerHTML=`<section class="section">
      <div class="card">
        <h2>Checklist de aves</h2>
        <p class="small-note">Sumá registros rápidos en campo. Los conteos se guardan en este dispositivo.</p>
        <div class="field">
          <label for="birdSearch">Buscar por nombre</label>
          <input id="birdSearch" placeholder="Ej: ostrero, cardenal..." oninput="renderBirdList(this.value)" />
        </div>
        <div class="subnav">
          <button onclick="resetBirdCounts()">Reiniciar conteos</button>
          <button class="secondary" onclick="go('home')">Volver</button>
        </div>
        <div id="birdList" class="list"></div>
      </div>
    </section>`;
    window.__birds=birds;
    renderBirdList("");
    return;
  }

  if(currentPage==="research"){
    if(!isOperational()){ go("operative"); return; }
    const logs=getResearchLogs();
    app.innerHTML=`<section class="section">
      <div class="card">
        <h2>Trabajo con investigadores</h2>
        <p class="small-note">Registro operativo para actividades técnicas (intermareal / terrestre). Estructura fija, notas editables.</p>
        <div class="subnav">
          <button class="primary" onclick="startNewResearch()">Nueva actividad técnica</button>
          <button class="secondary" onclick="go('operative')">Volver</button>
        </div>
        <div class="list">
          ${logs.length? logs.map(r=>researchCard(r)).join('') : `<div class="empty">No hay actividades registradas todavía.</div>`}
        </div>
      </div>
    </section>`;
    return;
  }

  if(currentPage==="research_new"){
    if(!isOperational()){ go("operative"); return; }
    app.innerHTML=`<section class="section">
      <div class="card">
        <h2>Nueva actividad técnica</h2>
        <div class="grid2">
          <div class="field">
            <label>Tipo</label>
            <select id="rType">
              <option value="Intermareal">Intermareal</option>
              <option value="Terrestre">Terrestre</option>
            </select>
          </div>
          <div class="field">
            <label>Sector</label>
            <select id="rSector">${RESEARCH_SECTORS.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="grid2">
          <div class="field">
            <label>Institución / equipo</label>
            <select id="rInst" onchange="toggleOtherInst()">
              <option value="WCS">WCS</option>
              <option value="Universidad / Instituto">Universidad / Instituto</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div class="field" id="rInstOtherWrap" style="display:none">
            <label>Nombre (otro)</label>
            <input id="rInstOther" placeholder="Ej: CONICET, UNRN..." />
          </div>
        </div>

        <div class="field">
          <label>Objetivo (marcar)</label>
          <div class="checkgrid">
            ${RESEARCH_OBJECTIVES.map(o=>`<label class="check"><input type="checkbox" value="${esc(o)}" class="rObj"/> ${esc(o)}</label>`).join('')}
          </div>
        </div>

        <div class="field">
          <label>Ubicación aproximada (opcional)</label>
          <div class="subnav">
            <button onclick="grabApproxLocation()">Usar GPS ahora</button>
            <span id="rLoc" class="small-note">Sin ubicación</span>
          </div>
        </div>

        <div class="field">
          <label>Observaciones (editable)</label>
          <textarea id="rNotes" rows="4" placeholder="Contexto, condiciones, hallazgos, logística..."></textarea>
        </div>

        <div class="subnav">
          <button class="primary" onclick="createResearch()">Crear actividad</button>
          <button class="secondary" onclick="go('research')">Cancelar</button>
        </div>
      </div>
    </section>`;
    window.__rLoc=null;
    return;
  }

  if(currentPage==="research_detail"){
    if(!isOperational()){ go("operative"); return; }
    const r=getResearchById(selectedResearchId);
    if(!r){ app.innerHTML=`<div class="card"><p>No encontrada.</p><button onclick="go('research')">Volver</button></div>`; return; }
    const locked = r.closed===true;
    app.innerHTML=`<section class="section">
      <div class="card">
        <h2>Actividad técnica</h2>
        <p class="small-note"><strong>${esc(r.type)}</strong> · ${esc(r.sector)} · ${formatTS(r.ts)} ${locked?`· <span class="pill">Cerrada</span>`:`· <span class="pill ok">Abierta</span>`}</p>

        <div class="kv">
          <div><span>Institución</span><strong>${esc(r.institution)}</strong></div>
          <div><span>Objetivo</span><strong>${esc(r.objectives.join(", ")||"—")}</strong></div>
        </div>

        <div class="field">
          <label>Ubicación aproximada</label>
          <p class="small-note">${r.location? `${r.location.lat.toFixed(5)}, ${r.location.lng.toFixed(5)}` : "—"}</p>
          ${locked? "" : `<button class="secondary" onclick="grabApproxLocation(true)">Actualizar GPS</button>`}
        </div>

        <div class="field">
          <label>Checklist interno (antes de cerrar)</label>
          ${locked? `<p class="small-note">—</p>` : `<div class="checkgrid">
              ${RESEARCH_CHECKLIST.map(o=>`<label class="check"><input type="checkbox" value="${esc(o)}" class="rChk" ${r.checks.includes(o)?"checked":""}/> ${esc(o)}</label>`).join('')}
            </div>`}
        </div>

        <div class="field">
          <label>Observaciones (editable)</label>
          <textarea id="rNotesEdit" rows="5" ${locked?"disabled":""}>${escText(r.notes||"")}</textarea>
        </div>

        <div class="subnav">
          ${locked? "" : `<button class="primary" onclick="saveResearchEdits()">Guardar</button>
                          <button class="danger" onclick="closeResearch()">Cerrar actividad</button>`}
          <button class="secondary" onclick="go('research')">Volver</button>
        </div>

      </div>
    </section>`;
    return;
  }


if(currentPage==="map"){
    app.innerHTML=`<div class="card">
      <h2>Mapa</h2>
      <p class="small-note">Polígono oficial del ANP (referencia). Requiere internet la primera vez para cargar el mapa base.</p>
      <div id="map" class="map-box"></div>
      <div class="copy-row" style="margin-top:10px;">
        <button onclick="centerOnPolygon()">Centrar</button>
        <button onclick="go('home')">Volver</button>
      </div>
      <p id="mapMsg" class="small-note" style="margin-top:10px;"></p>
    </div>`;

    setTimeout(initMap, 50);
    return;
  }

  if(currentPage==="operative"){
    if(!isOperational()){
      app.innerHTML=`<div class="card">
        <h2>Operativo (PIN)</h2>
        <p class="small-note">Acceso interno.</p>
        <div class="field">
          <label for="pin">Ingresar PIN</label>
          <input id="pin" inputmode="numeric" placeholder="PIN" />
        </div>
        <div class="cta"><button onclick="checkPin()">Entrar</button></div>
        <p id="pinMsg" class="small-note"></p>
        <button class="big-btn secondary" onclick="go('home')">Volver</button>
      </div>`;
      return;
    }
    app.innerHTML=`<section class="hero">
      <div class="hero-top">
        <div class="badge"><span class="dot"></span><span>Modo operativo activo</span></div>
        <div class="version">Operativo</div>
      </div>
      <div class="hero-actions">
        <button class="big-btn" onclick="go('research')"><span>Trabajo con investigadores</span><span class="hint">Intermareal / Terrestre</span></button>
        <button class="big-btn secondary" onclick="go('home')"><span>Volver a Inicio</span></button>
        <button class="big-btn danger" onclick="logoutOperational()"><span>Salir de Operativo</span><span class="hint">Cierra acceso</span></button>
      </div>
      <p class="small-note">Consejo: cerrá Operativo al terminar.</p>
    </section>`;
    return;
  }

  app.innerHTML=`<div class="card"><h2>Página no encontrada</h2><button class="big-btn" onclick="go('home')">Inicio</button></div>`;
}

function setFaunaFilter(v){faunaFilter=v;go('fauna');}

function checkPin(){
  const input=document.getElementById("pin");
  const msg=document.getElementById("pinMsg");
  const val=(input?.value||"").trim();
  if(val==="1855"){
    setOperational(true);
    if(msg) msg.textContent="✅ Acceso concedido.";
    go("operative");
  }else{
    if(msg) msg.textContent="❌ PIN incorrecto.";
  }
}

async function loadClimate(force=false){
  const out=document.getElementById("climaOut");
  const meta=document.getElementById("climaMeta");
  const lat=-41.87778, lon=-65.06452;

  // Cache keys
  const CK="pl_climate_cache_v1";
  const TK="pl_climate_cache_time_v1";

  function fmtTime(ts){
    try{
      const d=new Date(ts);
      return d.toLocaleString("es-AR",{hour12:false});
    }catch(e){ return ""; }
  }

  function renderDaily(daily, note){
    if(!daily || !daily.time){ out.textContent="Sin datos por ahora."; return; }
    const n=Math.min(7, daily.time.length);
    let html = `<div class="small-note">${note||""}</div>`;
    html += `<div class="climate-grid">`;
    for(let i=0;i<n;i++){
      const day=daily.time[i];
      const tmin=daily.temperature_2m_min[i];
      const tmax=daily.temperature_2m_max[i];
      const wmax=daily.windspeed_10m_max[i];
      const wdir=(daily.winddirection_10m_dominant && daily.winddirection_10m_dominant[i]!=null) ? daily.winddirection_10m_dominant[i] : null;
      html += `<div class="climate-day">
        <div class="d">${day}</div>
        <div class="m">Mín ${tmin}° • Máx ${tmax}°</div>
        <div class="kv">
          <span>Viento máx: ${wmax} km/h</span>
          ${wdir!==null?`<span>Dirección: ${wdir}°</span>`:""}
        </div>
      </div>`;
    }
    html += `</div>`;
    out.innerHTML = html;
  }

  out.textContent="Cargando…";
  if(meta) meta.textContent="";

  // Serve cache first if present and not forcing
  const cached = localStorage.getItem(CK);
  const cachedTime = localStorage.getItem(TK);
  if(cached && !force){
    try{
      const j=JSON.parse(cached);
      renderDaily(j.daily, "Mostrando último pronóstico guardado (offline posible).");
      if(meta) meta.textContent = cachedTime ? `Última actualización: ${fmtTime(cachedTime)}` : "";
    }catch(e){}
  }

  // Fetch fresh
  try{
    const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,windspeed_10m_max,winddirection_10m_dominant&timezone=America%2FArgentina%2FBuenos_Aires`;
    const j=await fetch(url,{cache:"no-store"}).then(r=>r.json());
    if(j && j.daily && j.daily.time){
      localStorage.setItem(CK, JSON.stringify(j));
      localStorage.setItem(TK, String(Date.now()));
      renderDaily(j.daily, "Pronóstico 7 días (Open‑Meteo).");
      if(meta) meta.textContent = `Actualizado: ${fmtTime(Date.now())}`;
      return;
    }
    // If fetch returns no daily, keep cache
    if(!cached){
      out.textContent="No se pudo obtener pronóstico.";
    }
  }catch(e){
    if(cached){
      if(meta) meta.textContent = cachedTime ? `Sin señal. Último dato: ${fmtTime(cachedTime)}` : "Sin señal. Mostrando último dato guardado.";
    }else{
      out.textContent="Sin señal y sin datos guardados.";
    }
  }
}


function showToast(msg){
  let t=document.getElementById("toast");
  if(!t){
    t=document.createElement("div");
    t.id="toast";
    t.className="toast";
    document.body.appendChild(t);
  }
  t.textContent=msg;
  t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"), 1400);
}

async function copyAllEmergency(){
  const txt = [
    "EMERGENCIAS — Puerto Lobos",
    "Prefectura: 106",
    "Prefectura (alt): 2934 48-1154",
    "Bomberos: 100",
    "Bomberos (alt): 2934 49-5063",
    "Policía: 101",
    "Hospital: 107",
    "Hospital (alt): 2920 297574"
  ].join("\n");
  try{
    await navigator.clipboard.writeText(txt);
    showToast("Copiado ✅");
  }catch(e){
    // fallback
    const ta=document.createElement("textarea");
    ta.value=txt; document.body.appendChild(ta);
    ta.select(); document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("Copiado ✅");
  }
}



let LAST_GPS=null;

function getLocation(){
  const out=document.getElementById("repLoc");
  if(!navigator.geolocation){
    out.textContent="Este teléfono no permite geolocalización.";
    return;
  }
  out.textContent="Buscando ubicación…";
  navigator.geolocation.getCurrentPosition(
    (pos)=>{
      const lat=pos.coords.latitude.toFixed(6);
      const lon=pos.coords.longitude.toFixed(6);
      LAST_GPS={lat,lon};
      out.textContent=`Ubicación tomada: ${lat}, ${lon}`;
    },
    ()=>{
      out.textContent="No se pudo obtener ubicación. Activá GPS o permisos.";
    },
    {enableHighAccuracy:true,timeout:8000}
  );
}

function sendWildlifeReport(){
  const tipo=document.getElementById("repTipo").value;
  const esp=document.getElementById("repEspecie").value||"No especificada";
  const nota=document.getElementById("repNota").value||"";
  const gps=LAST_GPS?`${LAST_GPS.lat}, ${LAST_GPS.lon}`:"(sin GPS aún)";
  const msg =
`REPORTE — Puerto Lobos
Situación: ${tipo}
Especie: ${esp}
Ubicación: ${gps}
Nota: ${nota}`.trim();

  const phone="5492804584870";
  const url=`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  window.open(url,"_blank");
}



let MAP=null;
let USER_MARK=null;
let ANP_LAYER=null;

// Botón "Centrar": ajusta el mapa al polígono oficial (si está cargado).
function centerOnPolygon(){
  if(!MAP) return;
  if(ANP_LAYER){
    MAP.fitBounds(ANP_LAYER.getBounds(), { padding: [24,24], maxZoom: 12 });
  } else {
    // Fallback: vista general (por si el polígono aún no cargó)
    MAP.setView([-41.88,-65.03], 9);
  }
}


function buildPoiLayers(){
  if(!MAP || typeof L==="undefined") return null;

  // --- Íconos simples y sobrios (sin “feria”) ---
  const icon = (color, label) => L.divIcon({
    className: "poi-icon",
    html: `<div class="poi-dot" style="border-color:${color};background:${color}33"><span style="color:${color}">${label}</span></div>`,
    iconSize: [26,26],
    iconAnchor: [13,13],
    popupAnchor: [0,-10]
  });

  const COLORS = {
    hito: "#1f5a3a",        // verde institucional
    mirador: "#6b7f8f",     // azul grisáceo
    ambiente: "#b38a2c",    // ocre
    sensible: "#7a2e3a",    // bordó apagado
    cultural: "#5f5a76"     // gris violáceo
  };

  const layers = {
    hitos: L.layerGroup(),
    miradores: L.layerGroup(),
    ambientes: L.layerGroup(),
    sensibles: L.layerGroup(),
    cultural: L.layerGroup()
  };

  const POIS = [
    {
      key:"punta_porfido",
      name:"Punta Pórfido",
      cat:"hito",
      zmin:7,
      coords:[-41.77083,-64.99945],
      text:"Puerta de entrada. Mirador panorámico para comprender la escala del litoral y el mar abierto."
    },
    {
      key:"mirador_costero",
      name:"Mirador Costero",
      cat:"mirador",
      zmin:10,
      coords:[-41.83313,-65.01800],
      text:"Punto de observación del litoral y del paisaje continental (médanos y estepa) a distancia de áreas sensibles."
    },
    {
      key:"loberia_sur",
      name:"Lobería Sur – uso compartido con aves marinas",
      cat:"sensible",
      zmin:11,
      coords:[-41.83313,-65.01800],
      text:"Área sensible de descanso y reproducción. Observación únicamente desde puntos habilitados y a distancia."
    },
    {
      key:"loberia_norte",
      name:"Lobería Norte – área sensible",
      cat:"sensible",
      zmin:11,
      coords:[-41.82695,-65.01590],
      text:"Área de alta sensibilidad. Acceso directo no permitido. Prioridad de conservación."
    },
    {
      key:"odriosola",
      name:"Cuevas de Odriosola (Los Hornitos)",
      cat:"ambiente",
      zmin:10,
      coords:[-41.83353,-65.02227],
      text:"Formaciones rocosas costeras modeladas por la acción del mar y el viento. Lectura geológica del litoral."
    },
    {
      key:"estuario",
      name:"Estuario",
      cat:"ambiente",
      zmin:10,
      coords:[-41.98749,-65.07278],
      text:"Ambiente de transición mar–continente. Alta productividad biológica y uso frecuente por aves costeras."
    },
    {
      key:"casco",
      name:"Pueblo Histórico Puerto Lobos",
      cat:"cultural",
      zmin:7,
      coords:[-41.99004,-65.07115],
      text:"Vestigios del antiguo asentamiento costero. Memoria del territorio y de la relación histórica con el mar."
    }
  ];

  const addMarker = (poi)=>{
    const catKey = poi.cat==="hito" ? "hitos" :
                   poi.cat==="mirador" ? "miradores" :
                   poi.cat==="ambiente" ? "ambientes" :
                   poi.cat==="sensible" ? "sensibles" : "cultural";
    const label = poi.cat==="hito" ? "⛰" :
                  poi.cat==="mirador" ? "👁" :
                  poi.cat==="ambiente" ? "⧉" :
                  poi.cat==="sensible" ? "!" : "⌂";

    const m = L.marker(poi.coords, { icon: icon(COLORS[poi.cat], label) })
      .bindPopup(`<strong>${poi.name}</strong><br><div style="margin-top:6px;line-height:1.25">${poi.text}</div>`);
    m._zmin = poi.zmin;
    m.addTo(layers[catKey]);
  };

  POIS.forEach(addMarker);

  // --- Sombreado suave para zonas sensibles (sin protagonismo) ---
  const shade = (coords, radius, opacity)=>{
    return L.circle(coords,{
      radius,
      color: COLORS.sensible,
      weight: 1,
      fillColor: COLORS.sensible,
      fillOpacity: opacity
    });
  };

  // Norte más marcado que Sur
  const shadeN = shade([-41.82695,-65.01590], 900, 0.14);
  const shadeS = shade([-41.83313,-65.01800], 800, 0.09);
  shadeN._zmin = 11;
  shadeS._zmin = 11;
  shadeN.addTo(layers.sensibles);
  shadeS.addTo(layers.sensibles);

  // Control de visibilidad por zoom (sin depender de toggles)
  const updateZoomVisibility = ()=>{
    const z = MAP.getZoom();
    Object.values(layers).forEach(g=>{
      g.eachLayer(l=>{
        const need = l._zmin ?? 0;
        const onMap = MAP.hasLayer(l);
        const should = z >= need;
        if(should && !onMap) l.addTo(g);
        if(!should && onMap) g.removeLayer(l);
      });
    });
  };

  // Guardamos para que otros módulos lo usen si hiciera falta
  layers._updateZoomVisibility = updateZoomVisibility;

  MAP.on("zoomend", updateZoomVisibility);
  // primer cálculo
  setTimeout(updateZoomVisibility, 50);

  return { layers, COLORS };
}


function initMap(){
  if(typeof L==="undefined"){ return; }
  if(MAP){ MAP.remove(); MAP=null; }
  // Permitimos más zoom visual (Leaflet) aunque el proveedor tenga menos zoom nativo.
  // Esto evita el cartel “Map data not yet available” al intentar acercar: Leaflet re-escala.
  MAP = L.map('map',{zoomControl:true, maxZoom:22}).setView([-41.88,-65.03],9);

  const tiles = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      // Esri suele tener zoom nativo hasta ~19, pero a veces en zoom alto devuelve
      // tiles con el mensaje “map data not yet available”.
      // Solución: usar zoom nativo 18 y dejar que Leaflet re-escale si el usuario quiere acercar más.
      maxNativeZoom: 18,
      maxZoom: 22,
      attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
    }
  );

  const osm = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxNativeZoom: 19, maxZoom: 22, attribution: '© OpenStreetMap contributors' }
  );

  // Base por defecto: satélite.
  tiles.addTo(MAP);

  const labels = L.tileLayer(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    { maxNativeZoom: 19, maxZoom: 22, opacity: 0.9 }
  ).addTo(MAP);

  // Capas (incluye opción para mostrar/ocultar el polígono)
  const baseLayers = { 'Satélite (Esri)': tiles, 'Mapa (OSM)': osm };
  const overlays = { 'Etiquetas': labels };

  // POI (Puntos de Interés) con jerarquía visual y niveles de zoom
  POI_LAYERS = buildPoiLayers();
  if(POI_LAYERS){
    // Por defecto: puertas de entrada + miradores + patrimonio (mapa “limpio”)
    POI_LAYERS.layers.hitos.addTo(MAP);
    POI_LAYERS.layers.miradores.addTo(MAP);
    POI_LAYERS.layers.cultural.addTo(MAP);

    overlays['Puertas de entrada'] = POI_LAYERS.layers.hitos;
    overlays['Miradores'] = POI_LAYERS.layers.miradores;
    overlays['Ambientes'] = POI_LAYERS.layers.ambientes;
    overlays['Zonas sensibles'] = POI_LAYERS.layers.sensibles;
    overlays['Patrimonio'] = POI_LAYERS.layers.cultural;
  }


  fetch('data/anp_polygon.geojson')
    .then(r=>r.json())
    .then(g=>{
      const polyLayer = L.geoJSON(g,{
        style:{
          weight:3,
          fill:false,        // solo perímetro
          fillOpacity:0,
          opacity:1
        }
      }).addTo(MAP);

      ANP_LAYER = polyLayer;

      overlays['Polígono ANP'] = polyLayer;
      if(LAYER_CONTROL){ MAP.removeControl(LAYER_CONTROL); }
      LAYER_CONTROL = L.control.layers(baseLayers, overlays, { collapsed: true }).addTo(MAP);
      // Vista inicial centrada en el polígono, con margen y sin acercarse de más
      centerOnPolygon();
    })
    .catch(()=>{
      // si falla el geojson, al menos dejamos el mapa operativo
      if(LAYER_CONTROL){ MAP.removeControl(LAYER_CONTROL); }
      LAYER_CONTROL = L.control.layers(baseLayers, overlays, { collapsed: true }).addTo(MAP);
    });

  // try locate once
  centerUser(false);
}

function centerUser(showMsg=true){
  if(!navigator.geolocation || !MAP) return;
  navigator.geolocation.getCurrentPosition(
    (pos)=>{
      const lat=pos.coords.latitude;
      const lon=pos.coords.longitude;
      if(USER_MARK){ USER_MARK.remove(); }
      USER_MARK = L.marker([lat,lon]).addTo(MAP).bindPopup("Estás aquí");
      MAP.setView([lat,lon],12);
    },
    ()=>{},
    {enableHighAccuracy:true,timeout:6000}
  );
}


document.addEventListener("DOMContentLoaded",()=>{
  loadMode();
  const btn=document.getElementById("modeBtn");
  if(btn) btn.addEventListener("click",toggleMode,{passive:true});
  render();
});