// Supabase: public URL + publishable key. Admin access is protected by Supabase Auth + RLS.
const SUPABASE_URL = "https://vesslkjztxhidftcuvrr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_JWq8KeqizQz_gba6O97qIw_rnT7NMtm";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const STORAGE_KEY = "ffa-tierlist-players-v9";
const UPDATE_KEY = "ffa-tierlist-updated-v1";
const TIERS = ["HT1", "LT1", "HT2", "LT2", "HT3", "LT3", "HT4", "LT4", "HT5", "LT5"];
const KIT_TIER_OPTIONS = [...TIERS, "Retired"];
const KITS = ["Sword","NSword","Axe","Gapple","Npot","Mace","UHC","Dpot","Cart","Dsmp","SMP","Vanilla","OP"];
const KIT_TIER_RE = /(NSword|Sword|Gapple|Npot|Axe|Mace|UHC|Dpot|Cart|Dsmp|SMP|Vanilla|OP)\s*:\s*(HT[1-5]|LT[1-5]|Retired)/gi;
function parseKitTiers(note){
  const result = [];
  const text = String(note || "");
  let match;
  while ((match = KIT_TIER_RE.exec(text)) !== null) result.push({kit:match[1], tier:match[2].toLowerCase() === "retired" ? "Retired" : match[2].toUpperCase()});
  KIT_TIER_RE.lastIndex = 0;
  return result;
}
function extraNote(note){
  return String(note || "").replace(KIT_TIER_RE, "").replace(/[•|,;]+/g, " ").replace(/\s+/g, " ").trim();
}
function kitNoteFromRows(){
  const rows = [...$("kitTierRows").querySelectorAll(".kit-tier-row")];
  const entries = rows.map(row => ({kit:row.querySelector(".kit-choice").value, tier:row.querySelector(".tier-choice").value}))
    .filter(entry => entry.kit && entry.tier);
  const seen = new Set();
  const unique = entries.filter(entry => { if(seen.has(entry.kit)) return false; seen.add(entry.kit); return true; });
  const note = unique.map(entry => `${entry.kit}: ${entry.tier}`).join(" • ");
  const extra = $("playerNote").value.trim();
  return {note:[note,extra].filter(Boolean).join(" • "), entries:unique};
}
function addKitTierRow(kit="", tier="LT5"){
  const container = $("kitTierRows");
  const row = document.createElement("div"); row.className = "kit-tier-row";
  const kitSelect = document.createElement("select"); kitSelect.className = "kit-choice"; kitSelect.setAttribute("aria-label","Кит");
  const kitPlaceholder=document.createElement("option"); kitPlaceholder.value=""; kitPlaceholder.textContent="Выбрать кит"; kitSelect.append(kitPlaceholder);
  KITS.forEach(name => { const option=document.createElement("option"); option.value=name; option.textContent=name; kitSelect.append(option); });
  const tierSelect = document.createElement("select"); tierSelect.className = "tier-choice"; tierSelect.setAttribute("aria-label","Тир");
  const tierPlaceholder=document.createElement("option"); tierPlaceholder.value=""; tierPlaceholder.textContent="Выбрать тир"; tierSelect.append(tierPlaceholder);
  KIT_TIER_OPTIONS.forEach(name => { const option=document.createElement("option"); option.value=name; option.textContent=name; tierSelect.append(option); });
  const remove = document.createElement("button"); remove.type="button"; remove.className="btn btn-ghost"; remove.textContent="×"; remove.title="Убрать кит";
  remove.onclick=()=>row.remove();
  kitSelect.value = KITS.includes(kit) ? kit : ""; tierSelect.value = KIT_TIER_OPTIONS.includes(tier) ? tier : "";
  row.append(kitSelect,tierSelect,remove); container.append(row);
}
function fillKitTierEditor(player){
  $("kitTierRows").innerHTML="";
  const parsed=parseKitTiers(player.note || "");
  parsed.forEach(entry=>addKitTierRow(entry.kit,entry.tier));
  if(!parsed.length) addKitTierRow();
  $("playerNote").value=extraNote(player.note || "");
  $("playerGroup").value=player.group || "old";
  const region = regionFor(player);
  $("playerRegion").value = ["EU","AS","AU","NA","SA","AF","ME"].includes(region) ? region : "";
  const avatar = player.avatar || "skin";
  const knownAvatar = [...$("playerAvatar").options].some(option => option.value === avatar);
  $("playerAvatar").value = knownAvatar ? avatar : "skin";
  $("playerAvatarUrl").value = !knownAvatar && avatar !== "skin" ? avatar : "";
  updateAvatarPreview();
}
function resetPlayerEditor(){
  $("playerName").value=""; $("playerNote").value="";
  $("playerGroup").value=selectedEra;
  $("playerRegion").value="";
  $("playerAvatar").value="skin";
  $("playerAvatarUrl").value="";
  if($("avatarFile")) $("avatarFile").value="";
  updateAvatarPreview();
  $("kitTierRows").innerHTML=""; addKitTierRow();
  delete $("savePlayer").dataset.editIndex;
  $("savePlayer").textContent="＋ Добавить игрока";
}

const TIER_POINTS = {HT1:60, LT1:45, HT2:30, LT2:20, HT3:10, LT3:6, HT4:4, LT4:3, HT5:2, LT5:1};
function pointsForTier(tier){ return TIER_POINTS[tier] || 0; }
function combatRank(points){
  if(points < 20) return "Combat Rookie";
  if(points < 30) return "Combat Cadet";
  if(points < 50) return "Combat Specialist";
  if(points < 70) return "Combat Elite";
  if(points < 80) return "Combat Ace";
  if(points < 100) return "Combat Master";
  return "Combat GrandMaster";
}
function combatRankClass(rank){
  return "rank-" + rank.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-+$/g, "");
}
function totalPoints(player){
  // Add points for every tier mentioned in the player's combat note.
  const tiers = (player.note || player.tier || "").match(/\b(?:HT|LT)[1-5]\b/g) || [];
  return tiers.reduce((sum, tier) => sum + pointsForTier(tier), 0);
}
const OLD_TIER_MAP = {S:"HT1", A:"LT1", B:"HT2", C:"LT2", D:"HT3"};
const PLAYER_REGIONS = {
  "VeykAbsolute":"EU",
  "Sigma9109":"AS",
  "DarknessBloods":"AS",
  "Neray_4009":"EU",
  "EloGOAT":"EU",
  "ItzMalvus":"AS",
  "Mspo228":"AS",
  "CatastrophesMC":"AU",
  "Debard 12345":"EU",
  "ItsaAndyMc":"AS",
  "SnadySoda7924":"AS",
  "DieZombie32":"AS",
  "Drivilp_2306":"AS",
  "barsikpvp12":"EU",
  "SociV2":"AS",
  "AHreA48":"AS",
  "RyzeR1x":"EU",
  "Firefox817563":"AS",
  "KiviWho":"AS", "Minato3136405":"AS", "ERDOX4000":"AS", "Plaxxq2":"EU", "Akzhan02":"AS", "Aarrss8749":"AS"
};
function regionFor(player){
  // An explicitly saved region (including blank) overrides the legacy name map.
  if (Object.prototype.hasOwnProperty.call(player, "region")) return player.region || "—";
  const key = Object.keys(PLAYER_REGIONS).find(name => name.toLowerCase() === player.name.toLowerCase());
  return key ? PLAYER_REGIONS[key] : "—";
}

const starterPlayers = [
  {name:"Sigma9109", tier:"HT4", rank:1, avatar:"sigma9109.png", note:"Sword: HT4 • Axe: HT4 • Gapple: LT3 • Npot: HT4 • UHC: HT4 • OP: LT3 • SMP: LT4", group:"old"},
  {name:"Sigma9109", tier:"LT3", rank:1, avatar:"sigma9109.png", note:"UHC: LT3 • Sword: LT3", group:"now"},
  {name:"Neray_4009", tier:"HT3", rank:1, avatar:"neray_4009.png", note:"Sword: HT3 • Npot: LT3 • UHC: LT3"},
  {name:"VeykAbsolute", tier:"LT3", rank:3, avatar:"veykabsolute.png", note:"Gapple: LT3 • Sword: LT3 • Npot: LT3 • Axe: LT3 • UHC: LT3"},
  {name:"ItzMalvus", tier:"HT4", rank:4, avatar:"itzmalvus.png", note:"Mace: HT4 • Sword: LT3 • Npot: LT3"},
  {name:"Mspo228", tier:"HT4", rank:5, avatar:"mspo228.png", note:"UHC: HT4 • Sword: LT3 • Gapple: HT5 • Npot: HT4 • Axe: LT5", group:"old"},
  {name:"Mspo228", tier:"LT3", rank:5, avatar:"mspo228.png", note:"UHC: LT3 • OP: LT3", group:"now"},
  {name:"CatastrophesMC", tier:"LT3", rank:6, avatar:"catastrophesmc.png", note:"Sword: LT3 • UHC: LT3"},
  {name:"Debard 12345", tier:"LT3", rank:6, avatar:"debard_12345.png", note:"Sword: LT3 • Npot: LT3"},
  {name:"SnadySoda7924", tier:"LT3", rank:6, avatar:"snadysoda7924.png", note:"Sword: LT3 • Axe: LT3"},
  {name:"DarknessBloods", tier:"HT4", rank:6, avatar:"darknessbloods.png", note:"Sword: HT4 • Gapple: LT3 • UHC: LT3 • Axe: LT4"},
  {name:"ItsaAndyMc", tier:"LT3", rank:7, avatar:"itsaandymc.png", note:"Npot: LT3 • Mace: LT3"},
  {name:"Drivilp_2306", tier:"LT5", rank:19, avatar:"drivilp_2306.png", note:"Sword: LT3 • UHC: LT3 • Axe: LT3 • Npot: LT5 • Gapple: LT5 • Mace: LT5"},
  {name:"AHreA48", tier:"LT3", rank:5, avatar:"ahrea480.png", note:"Sword: LT3 • Gapple: LT3"},
  {name:"DieZombie32", tier:"HT4", rank:10, avatar:"diezombie32.png", note:"Sword: HT4 • Gapple: HT4"},
  {name:"Firefox817563", tier:"LT4", rank:11, avatar:"firefox817563.png", note:"Sword: LT4"},
  {name:"kiviWho", tier:"LT4", rank:12, avatar:"kiviwho.png", note:"Npot: LT4"},
  {name:"RyzeR1x", tier:"HT4", rank:10, avatar:"ryzer1x.png", note:"Sword: HT4"},
  {name:"EloGOAT", tier:"LT3", rank:16, avatar:"elogoat.png", note:"Npot: LT3 • Sword: LT3 • Gapple: LT3"},
  {name:"Barsikpvp12", tier:"LT3", rank:17, avatar:"barsikpvp12.png", note:"Sword: LT3"},
  {name:"SociV2", tier:"LT3", rank:18, avatar:"sociv2.png", note:"UHC: LT3 • Gapple: HT3 • Sword: LT3"},
  {name:"Deadly1e", tier:"LT4", region:"EU", rank:20, avatar:"ahrea480.png", note:"Sword: LT4 • Gapple: LT3"},
  {name:"Minato3136405", tier:"LT3", region:"AS", rank:21, avatar:"ahrea480.png", note:"Gapple: LT3 • Sword: LT3"},
  {name:"ERDOX4000", tier:"HT4", region:"AS", rank:22, avatar:"erdox4000.png", note:"SMP: HT5 • Sword: LT4 • UHC: HT4"},
  {name:"VILIVIN78", tier:"HT4", region:"AS", rank:23, avatar:"vilivin78.png", note:"Gapple: LT4 • Sword: HT4 • Axe: LT5"},
  {name:"Sh1zukii", tier:"LT3", region:"AS", rank:24, avatar:"sh1zukii.png", note:"UHC: LT3"},
  {name:"mafiiiooo", tier:"HT4", avatar:"mafiiiooo.png", note:"Sword: HT5 • Dsmp: HT4", group:"now"}
  ,{name:"Plaxxq2", tier:"LT4", region:"EU", rank:25, avatar:"plaxxq2.png", note:"UHC: LT4 • Npot: LT4", group:"now"}
  ,{name:"Akzhan02", tier:"HT4", region:"AS", rank:26, avatar:"akzhan02.png", note:"UHC: HT4 • Sword: HT5", group:"now"}
  ,{name:"Aarrss8749", tier:"HT4", region:"AS", rank:27, avatar:"aarrss8749.png", note:"Sword: HT4", group:"now"}
];
let players = loadPlayers();
let isAdmin = false;
let selectedKit = "all";
let selectedEra = "now";
const $ = id => document.getElementById(id);

function loadPlayers(){
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const data = saved ? JSON.parse(saved) : starterPlayers.slice();
    const merged = data.map(p => ({...p, tier: OLD_TIER_MAP[p.tier] || p.tier, group: p.group || "old", region: regionFor(p)}));
    starterPlayers.forEach(sp => {
      const existing = merged.find(p => p.name.toLowerCase() === sp.name.toLowerCase() && (p.group || "old") === (sp.group || "old"));
      if (!existing) merged.push({...sp});
      else {
        // Apply this update's corrected kit data while retaining existing avatar and other fields.
        if (["DieZombie32","DarknessBloods","ItsaAndyMc","VeykAbsolute","Drivilp_2306","SociV2","Sigma9109","Mspo228","Sh1zukii"].includes(sp.name)) existing.note = sp.note;
        if (sp.name === "Drivilp_2306") existing.avatar = sp.avatar;
        if (!existing.avatar && sp.avatar) existing.avatar = sp.avatar;
        if (sp.group === "now") { existing.group = "now"; existing.note = sp.note; existing.tier = sp.tier; }
      }
    });
    return merged.filter(p => TIERS.includes(p.tier)).map(p => ({...p, group: p.group || "old", region: regionFor(p)}));
  } catch {
    return starterPlayers.map(p => ({...p, tier: OLD_TIER_MAP[p.tier] || "HT1", group: p.group || "old"}));
  }
}
async function savePlayers(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
  const updatedAt = new Date().toISOString();
  localStorage.setItem(UPDATE_KEY, updatedAt);
  render();
  if (!isAdmin) return;
  const { error } = await supabaseClient.from("tierlist_data")
    .update({ players: players })
    .eq("id", 1);
  if (error) {
    $("loginError").textContent = "Не удалось сохранить в Supabase: " + error.message;
    return;
  }
  localStorage.setItem(UPDATE_KEY, updatedAt);
  $("loginError").textContent = "Изменения сохранены для всех посетителей.";
}

function skinUrl(name){ return `https://minotar.net/helm/${encodeURIComponent(name)}/64.png`; }
function avatarUrl(player){ return !player.avatar || player.avatar === "skin" ? skinUrl(player.name) : player.avatar; }
function renderLeaderboard(){
  const board = $("leaderboard");
  if (!board) return;
  board.innerHTML = "";
  players.slice().sort((a,b) => totalPoints(b)-totalPoints(a) || a.name.localeCompare(b.name)).slice(0,4).forEach((p, index) => {
    const card = document.createElement("article"); card.className = "leader-card";
    const rank = document.createElement("div"); rank.className = `leader-rank rank-${p.rank}`; rank.textContent = `#${index+1}`;
    const img = document.createElement("img"); img.className = "leader-avatar"; img.alt = `Фото ${p.name}`; img.src = avatarUrl(p);
    const body = document.createElement("div"); body.className = "leader-body";
    const name = document.createElement("h3"); name.textContent = p.name;
    const modes = document.createElement("p"); modes.className = "leader-modes"; modes.textContent = (p.note || `${p.tier}`) + ` • ${totalPoints(p)} pts`;
    const tier = document.createElement("span"); tier.className = `leader-tier tier-pill-${p.tier}`; tier.textContent = p.tier;
    body.append(name, modes); card.append(rank, img, body, tier); board.append(card);
  });
}
function getPlayerKitTier(player, kit){
  const entries = (player.note || "").match(/(NSword|Sword|Gapple|Npot|Axe|Mace|UHC|Dpot|Cart|Dsmp|SMP|Vanilla|OP)\s*:\s*(HT[1-5]|LT[1-5]|Retired)/gi) || [];
  for (const entry of entries) {
    const bits = entry.split(":");
    if (bits[0].trim().toLowerCase() === kit.toLowerCase()) return bits[1].trim().toLowerCase() === "retired" ? "Retired" : bits[1].trim().toUpperCase();
  }
  return null;
}
function render(){
  const query = $("search").value.trim().toLowerCase();
  const sort = $("sort").value;
  const list = $("tierList"); list.innerHTML = "";
  let visible = players.filter(p => (p.group || "old") === selectedEra && p.name.toLowerCase().includes(query));
  if (selectedKit !== "all") visible = visible.filter(p => getPlayerKitTier(p, selectedKit));
  visible.sort((a,b) => {
    if (selectedKit !== "all") {
      const tierDiff = pointsForTier(getPlayerKitTier(b, selectedKit)) - pointsForTier(getPlayerKitTier(a, selectedKit));
      if (tierDiff) return tierDiff;
    }
    return sort === "name" ? a.name.localeCompare(b.name) : totalPoints(b)-totalPoints(a) || a.name.localeCompare(b.name);
  });
  $("kitViewLabel").textContent = `${selectedEra === "old" ? "Old" : "Now"} • ` + (selectedKit === "all" ? "Общий рейтинг по сумме очков" : `Рейтинг режима ${selectedKit} — от сильнейшего тира к слабейшему`);
  document.querySelectorAll(".era-tab").forEach(btn => btn.classList.toggle("active", btn.dataset.era === selectedEra));
  document.querySelectorAll(".kit-tab").forEach(btn => btn.classList.toggle("active", btn.dataset.kit === selectedKit));
  visible.forEach((p, index) => {
    const row = document.createElement("article"); row.className = `ranking-row row-${Math.min(index+1,3)}`;
    const rank = document.createElement("div"); rank.className = "ranking-number"; rank.textContent = `${index+1}.`;
    const portrait = document.createElement("div"); portrait.className = "portrait-panel";
    const img = document.createElement("img"); img.className = "ranking-avatar"; img.alt = `Скин ${p.name}`; img.src = avatarUrl(p);
    img.onerror = () => { img.onerror = null; img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect width='64' height='64' fill='%2325293a'/%3E%3Ctext x='50%25' y='57%25' text-anchor='middle' font-size='32' fill='%23a78bfa'%3E%E2%98%BA%3C/text%3E%3C/svg%3E"; };
    portrait.append(img);
    const info = document.createElement("div"); info.className = "ranking-info";
    const name = document.createElement("h3"); name.textContent = p.name;
    const subtitle = document.createElement("p"); const rankName = combatRank(totalPoints(p));
    subtitle.className = `ranking-points ${combatRankClass(rankName)}`;
    subtitle.textContent = `✦ ${rankName} • ${totalPoints(p)} points`;
    info.append(name, subtitle);
    const total = document.createElement("div"); total.className = "total-badge"; total.textContent = selectedKit === "all" ? `${totalPoints(p)} pts` : getPlayerKitTier(p, selectedKit);
    if (selectedKit !== "all") total.classList.add("tier-badge");
    const region = document.createElement("span"); region.className = `region-badge region-${regionFor(p).toLowerCase()}`; region.textContent = regionFor(p);
    const modes = document.createElement("div"); modes.className = "mode-list";
    const matches = (p.note || `${p.tier}`).match(/(NSword|Sword|Gapple|Npot|Axe|Mace|UHC|Dpot|Cart|Dsmp|SMP|Vanilla|OP)\s*:\s*(HT[1-5]|LT[1-5]|Retired)/gi) || [];
    matches.forEach(entry => {
      const bits = entry.split(":"); const mode = bits[0].trim(); const tier = bits[1].trim().toLowerCase() === "retired" ? "Retired" : bits[1].trim().toUpperCase();
      if (selectedKit !== "all" && mode.toLowerCase() !== selectedKit.toLowerCase()) return;
      const item = document.createElement("div"); item.className = "mode-item";
      const icon = document.createElement("span"); icon.className = `mode-icon mode-${mode.toLowerCase()}`; const iconImg = document.createElement("img"); iconImg.src = mode === "SMP" ? "SMP.png" : (mode === "NSword" ? "NSword.png" : `${mode}.jpg`); iconImg.alt = mode; icon.append(iconImg);
      const label = document.createElement("span"); label.className = `mode-tier tier-${tier === "Retired" ? "retired" : tier}`; label.textContent = tier;
      item.append(icon,label); item.title = `${mode}: ${tier}`; modes.append(item);
    });
    row.append(rank, portrait, info, total, region, modes); list.append(row);
    row.classList.add("player-clickable"); row.tabIndex = 0; row.setAttribute("role", "button"); row.setAttribute("aria-label", `Открыть профиль ${p.name}`);
    row.addEventListener("click", () => openProfile(p));
    row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openProfile(p); } });
  });
  $("playerCount") && ($("playerCount").textContent = players.length);
  const last = localStorage.getItem(UPDATE_KEY);
  $("updated") && ($("updated").textContent = "Обновлено: " + (last ? new Date(last).toLocaleDateString("ru-RU") : "демо-данные"));
  $("empty").classList.toggle("hidden", visible.length > 0);
  if (isAdmin) renderManageList();
}

const KIT_ORDER = ["Npot", "Mace", "UHC", "Sword", "NSword", "Axe", "Gapple", "Dpot", "Cart", "Dsmp", "SMP", "Vanilla", "OP"];
const KIT_SYMBOLS = {Npot:"⛑", Mace:"🔨", UHC:"♥", Sword:"⚔", Axe:"🪓", Gapple:"🍎", Dpot:"⚗"};
function openProfile(player){
  const sorted = players.filter(p => (p.group || "old") === (player.group || "old")).sort((a,b) => totalPoints(b)-totalPoints(a) || a.name.localeCompare(b.name));
  const place = sorted.findIndex(p => p.name.toLowerCase() === player.name.toLowerCase()) + 1;
  $("profileAvatar").src = avatarUrl(player);
  $("profileAvatar").onerror = () => { $("profileAvatar").onerror = null; $("profileAvatar").src = skinUrl(player.name); };
  $("profileName").textContent = player.name;
  const profileRankName = combatRank(totalPoints(player));
  $("profileRank").className = `profile-rank ${combatRankClass(profileRankName)}`;
  $("profileRank").textContent = `◆ ${profileRankName}`;
  $("profilePlace").textContent = `${place}.`;
  $("profilePoints").textContent = totalPoints(player);
  $("profileRegion").textContent = regionFor(player);
  const grid = $("profileKits"); grid.innerHTML = "";
  KIT_ORDER.forEach(kit => {
    const tier = getPlayerKitTier(player, kit);
    const item = document.createElement("div"); item.className = "profile-kit";
    const icon = document.createElement("span"); icon.className = `profile-kit-icon mode-${kit.toLowerCase()}`; const iconImg = document.createElement("img"); iconImg.src = kit === "SMP" ? "SMP.png" : (kit === "NSword" ? "NSword.png" : `${kit}.jpg`); iconImg.alt = kit; icon.append(iconImg);
    const name = document.createElement("span"); name.className = "profile-kit-name"; name.textContent = kit;
    const value = document.createElement("strong"); value.className = tier ? `tier-${tier === "Retired" ? "retired" : tier}` : "profile-no-tier"; value.textContent = tier || "—";
    item.append(icon, name, value); grid.append(item);
  });
  $("profileModal").classList.remove("hidden");
}
function closeProfile(){ $("profileModal").classList.add("hidden"); }
$("profileClose").onclick = closeProfile;
document.querySelector("[data-profile-close]").onclick = closeProfile;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeProfile(); });

const AVATAR_FILES = ["aarrss8749.png","ahrea480.png","akzhan02.png","barsikpvp12.png","catastrophesmc.png","darknessbloods.png","debard_12345.png","diezombie32.png","drivilp_2306.png","elogoat.png","erdox4000.png","firefox817563.png","itsaandymc.png","itzmalvus.png","kiviwho.png","mafiiiooo.png","mspo228.png","neray_4009.png","plaxxq2.png","ryzer1x.png","sh1zukii.png","snadysoda7924.png","sociv2.png","sigma9109.png","veykabsolute.png","vilivin78.png"];
function initAvatarPicker(){
  const select=$("playerAvatar");
  AVATAR_FILES.forEach(file=>{const option=document.createElement("option");option.value=file;option.textContent=file.replace(/\.png$/i,"").replace(/_/g," ");select.append(option);});
  select.addEventListener("change",()=>{ $("playerAvatarUrl").value=""; updateAvatarPreview(); });
  $("playerAvatarUrl").addEventListener("input",()=>{ $("avatarFile").value=""; updateAvatarPreview(); });
  $("playerName").addEventListener("input",updateAvatarPreview);
  $("avatarFile").addEventListener("change", async event=>{
    const file=event.target.files && event.target.files[0];
    if(!file) return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)){ alert("Выбери PNG, JPG или WebP."); event.target.value=""; return; }
    if(file.size>8*1024*1024){ alert("Файл слишком большой. Максимум 8 МБ."); event.target.value=""; return; }
    try{
      const dataUrl=await compressAvatar(file);
      $("playerAvatarUrl").value=dataUrl;
      $("playerAvatar").value="skin";
      updateAvatarPreview();
    }catch(error){ alert("Не удалось обработать изображение. Попробуй другой файл."); event.target.value=""; }
  });
}
function compressAvatar(file){
  return new Promise((resolve,reject)=>{
    const objectUrl=URL.createObjectURL(file); const img=new Image();
    img.onload=()=>{
      const canvas=document.createElement("canvas"); canvas.width=256; canvas.height=256;
      const ctx=canvas.getContext("2d"); const scale=Math.max(256/img.width,256/img.height);
      const w=img.width*scale,h=img.height*scale;
      ctx.drawImage(img,(256-w)/2,(256-h)/2,w,h);
      URL.revokeObjectURL(objectUrl); resolve(canvas.toDataURL("image/webp",0.78));
    };
    img.onerror=()=>{URL.revokeObjectURL(objectUrl);reject(new Error("invalid image"));}; img.src=objectUrl;
  });
}
function updateAvatarPreview(){
  if(!$('avatarPreview')) return;
  const name=$('playerName').value.trim() || "Steve";
  const custom=$('playerAvatarUrl').value.trim();
  const chosen=$('playerAvatar').value;
  $('avatarPreview').src=custom || (chosen && chosen!=="skin" ? chosen : skinUrl(name));
  $('avatarPreview').onerror=()=>{$('avatarPreview').onerror=null;$('avatarPreview').src=skinUrl(name);};
}
function renderManageList(){
  const list = $("manageList"); list.innerHTML = "";
  const query=($("manageSearch").value || "").trim().toLowerCase();
  const section=$("manageSection").value;
  const filtered=players.map((p,index)=>({p,index})).filter(({p})=>
    (!query || p.name.toLowerCase().includes(query)) && (section==="all" || (p.group||"old")===section)
  );
  $("manageCount").textContent=`Показано ${filtered.length} из ${players.length} записей`;
  filtered.forEach(({p,index})=>{
    const item=document.createElement("article");item.className="manage-item";
    const img=document.createElement("img");img.className="manage-avatar";img.alt="";img.src=avatarUrl(p);img.onerror=()=>{img.onerror=null;img.src=skinUrl(p.name);};
    const info=document.createElement("div");info.className="manage-player-info";
    const title=document.createElement("div");title.className="manage-player-title";
    const name=document.createElement("strong");name.textContent=p.name;
    const group=document.createElement("span");group.className="manage-group";group.textContent=(p.group||"old").toUpperCase();
    const region=document.createElement("span");region.className="manage-region";region.textContent=regionFor(p);
    title.append(name,group,region);
    const detail=document.createElement("p");detail.className="manage-player-detail";detail.textContent=p.note||p.tier||"Без китов";
    info.append(title,detail);
    const controls=document.createElement("div");controls.className="manage-controls";
    const edit=document.createElement("button");edit.type="button";edit.textContent="Изменить";edit.onclick=()=>{
      $("playerName").value=p.name;fillKitTierEditor(p);
      $("savePlayer").textContent="Сохранить изменения";$("savePlayer").dataset.editIndex=index;
      $("playerName").scrollIntoView({behavior:"smooth",block:"center"});
    };
    const remove=document.createElement("button");remove.type="button";remove.textContent="Удалить";remove.onclick=()=>{
      if(confirm(`Удалить игрока ${p.name} (${(p.group||"old").toUpperCase()})?`)){players.splice(index,1);savePlayers();}
    };
    controls.append(edit,remove);item.append(img,info,controls);list.append(item);
  });
  if(!filtered.length){const empty=document.createElement("p");empty.className="manage-empty";empty.textContent="Игроки не найдены. Попробуй изменить поиск или фильтр.";list.append(empty);}
}

function openModal(){ $("adminModal").classList.remove("hidden"); }
function closeModal(){ $("adminModal").classList.add("hidden"); }
$("adminOpen").onclick = openModal;
$("adminClose").onclick = closeModal;
document.querySelector(".modal-backdrop").onclick = closeModal;
$("search").addEventListener("input", render);
$("sort").addEventListener("change", render);
document.querySelectorAll(".kit-tab").forEach(btn => btn.addEventListener("click", () => { selectedKit = btn.dataset.kit; render(); }));
document.querySelectorAll(".era-tab").forEach(btn => btn.addEventListener("click", () => { selectedEra = btn.dataset.era; render(); }));
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginError").textContent = "Выполняется вход...";
  const email = $("adminEmail").value.trim();
  const password = $("adminPassword").value;
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    $("loginError").textContent = "Ошибка входа: " + error.message;
    return;
  }
  isAdmin = true;
  $("loginError").textContent = "";
  $("loginForm").classList.add("hidden");
  $("editor").classList.remove("hidden");
  resetPlayerEditor();
  // If the shared table is empty, seed it from the existing local site data.
  const { data: row, error: readError } = await supabaseClient.from("tierlist_data").select("players").eq("id", 1).maybeSingle();
  if (readError) {
    $("loginError").textContent = "Не удалось прочитать базу: " + readError.message;
  } else if (!row || !Array.isArray(row.players) || row.players.length === 0) {
    const { error: seedError } = await supabaseClient.from("tierlist_data").update({ players }).eq("id", 1);
    if (seedError) $("loginError").textContent = "Не удалось перенести список в базу: " + seedError.message;
  } else {
    players = row.players.map(p => ({...p, group: p.group || "old", region: regionFor(p)}));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
    render();
  }
  renderManageList();
});
$("addKitRow").onclick = () => addKitTierRow();
initAvatarPicker();
$("manageSearch").addEventListener("input",renderManageList);
$("manageSection").addEventListener("change",renderManageList);
$("savePlayer").onclick = e => {
  e.preventDefault();
  const name = $("playerName").value.trim();
  const group = $("playerGroup").value;
  const region = $("playerRegion").value;
  const customAvatar = $("playerAvatarUrl").value.trim();
  const selectedAvatar = $("playerAvatar").value;
  const avatar = customAvatar || (selectedAvatar && selectedAvatar !== "skin" ? selectedAvatar : "skin");
  const {note, entries} = kitNoteFromRows();
  if (!name || !/^[A-Za-z0-9_]{1,16}$/.test(name)) { alert("Введите ник из 1–16 латинских букв, цифр или подчёркиваний."); return; }
  if (!entries.length) { alert("Добавь хотя бы один кит и выбери ему тир."); return; }
  if (customAvatar && !(/^https?:\/\//i.test(customAvatar) || /^data:image\/webp;base64,/i.test(customAvatar))) { alert("Вставь прямую ссылку или загрузи PNG/JPG/WebP через кнопку загрузки."); return; }
  const editIndex = $("savePlayer").dataset.editIndex;
  const existing = players.findIndex((p,i) => p.name.toLowerCase() === name.toLowerCase() && p.group === group && String(i) !== editIndex);
  if (existing !== -1) { alert("Игрок с таким ником уже есть в этом разделе."); return; }
  const bestTier = entries.filter(entry => entry.tier !== "Retired").slice().sort((a,b)=>pointsForTier(b.tier)-pointsForTier(a.tier))[0]?.tier || "LT5";
  if (editIndex !== undefined) {
    const oldPlayer = players[Number(editIndex)];
    players[Number(editIndex)] = {...oldPlayer, name, tier:bestTier, note, group, region, avatar};
  } else {
    players.push({name,tier:bestTier,note,group,region,avatar});
  }
  resetPlayerEditor();
  savePlayers();
};
$("logout").onclick = async () => {
  await supabaseClient.auth.signOut();
  isAdmin = false;
  $("editor").classList.add("hidden");
  $("loginForm").classList.remove("hidden");
  $("adminPassword").value = "";
};
$("exportData").onclick = () => {
  const blob = new Blob([JSON.stringify(players,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href=url; a.download="ffa-tierlist.json"; a.click(); URL.revokeObjectURL(url);
};
$("importData").onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(data) || data.some(p => !p.name || !TIERS.includes(p.tier))) throw new Error();
    players = data.map(p => ({...p, name:String(p.name), tier:OLD_TIER_MAP[p.tier] || p.tier, note:String(p.note||"")})); if (players.some(p => !TIERS.includes(p.tier))) throw new Error();
    savePlayers(); alert("Список импортирован.");
  } catch { alert("Не удалось импортировать. Проверь JSON: нужен массив объектов name/tier/note."); }
  e.target.value = "";
};
render();
resetPlayerEditor();

// Load the shared public tier list from Supabase. Keep the local copy as a fallback.
(async function loadSharedTierList(){
  const { data, error } = await supabaseClient.from("tierlist_data").select("players").eq("id", 1).maybeSingle();
  if (!error && data && Array.isArray(data.players) && data.players.length > 0) {
    players = data.players.map(p => ({...p, group: p.group || "old", region: regionFor(p)}));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
    localStorage.setItem(UPDATE_KEY, new Date().toISOString());
    render();
  } else if (error) {
    console.warn("Supabase read failed; showing cached data:", error.message);
  }
})();
