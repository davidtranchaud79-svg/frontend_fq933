/* Fouquet’s Suite — v9.3.3 */
const state = {
  apiBaseUrl: localStorage.getItem('fs_api') || '',
  apiKey: localStorage.getItem('fs_key') || '',
  lang: localStorage.getItem('fs_lang') || (navigator.language||'fr').slice(0,2),
  whoami: null, kpi:null, zones:[], templates:[], recettes:[], recetteCategories:[],
  invLines: []
};

const translations = {
  fr: {
    accueil:"Accueil", pertes:"Pertes", journalier:"Journalier", inventaireMensuel:"Inventaire Mensuel", recettes:"Recettes", rapports:"Rapports",
    config:"Config", pertes7j:"Pertes 7j", valeurStock:"Valeur stock", progressMensuel:"Progression mensuelle", topPerdu:"Top produit perdu",
    declarerPerte:"Déclarer une perte", produit:"Produit", quantite:"Quantité", unite:"Unité", motif:"Motif", zone:"Zone", enregistrer:"Enregistrer",
    mouvementJournalier:"Mouvement journalier", modeleMouvement:"Modèle de mouvement", mois:"Mois", qte:"Qté", prix:"Prix",
    ajouterLigne:"Ajouter la ligne", validerZone:"Valider zone",
    categorie:"Catégorie", rechercher:"Rechercher", recette:"Recette", portions:"Portions", coutPortion:"Coût/portion", prixVente:"Prix vente", tva:"TVA %",
    produire:"Produire", enregistrerPrix:"Enregistrer prix", ingredients:"Ingrédients", langue:"Langue", generer:"Générer"
  },
  en: {
    accueil:"Home", pertes:"Wastage", journalier:"Daily", inventaireMensuel:"Monthly Inventory", recettes:"Recipes", rapports:"Reports",
    config:"Settings", pertes7j:"7‑day waste", valeurStock:"Stock value", progressMensuel:"Monthly progress", topPerdu:"Top wasted item",
    declarerPerte:"Declare a loss", produit:"Product", quantite:"Qty", unite:"Unit", motif:"Reason", zone:"Area", enregistrer:"Save",
    mouvementJournalier:"Daily movement", modeleMouvement:"Movement template", mois:"Month", qte:"Qty", prix:"Price",
    ajouterLigne:"Add line", validerZone:"Validate area",
    categorie:"Category", rechercher:"Search", recette:"Recipe", portions:"Servings", coutPortion:"Cost/portion", prixVente:"Price", tva:"VAT %",
    produire:"Produce", enregistrerPrix:"Save pricing", ingredients:"Ingredients", langue:"Language", generer:"Generate"
  },
  it: {
    accueil:"Home", pertes:"Scarti", journalier:"Giornaliero", inventaireMensuel:"Inventario Mensile", recettes:"Ricette", rapports:"Report",
    config:"Config", pertes7j:"Scarti 7g", valeurStock:"Valore stock", progressMensuel:"Avanzamento", topPerdu:"Prodotto più scartato",
    declarerPerte:"Dichiarare uno scarto", produit:"Prodotto", quantite:"Quantità", unite:"Unità", motif:"Motivo", zone:"Zona", enregistrer:"Salva",
    mouvementJournalier:"Movimento giornaliero", modeleMouvement:"Modello movimento", mois:"Mese", qte:"Qtà", prix:"Prezzo",
    ajouterLigne:"Aggiungi riga", validerZone:"Convalida zona",
    categorie:"Categoria", rechercher:"Cerca", recette:"Ricetta", portions:"Porzioni", coutPortion:"Costo/porzione", prixVente:"Prezzo", tva:"IVA %",
    produire:"Produrre", enregistrerPrix:"Salva prezzo", ingredients:"Ingredienti", langue:"Lingua", generer:"Genera"
  }
};

function t(key){ const d=document.querySelectorAll(`[data-i18n="${key}"]`); d.forEach(n=> n.textContent = (translations[state.lang]||translations.fr)[key] || key); }
function applyAllI18n(){ document.querySelectorAll('[data-i18n]').forEach(el=>{ const k=el.getAttribute('data-i18n'); el.textContent = (translations[state.lang]||translations.fr)[k]||k; }); }

function showToast(msg){ const el = document.getElementById('toast'); el.textContent = msg; el.style.display='block'; setTimeout(()=>el.style.display='none', 2000); }

function setRoute(hash){
  document.querySelectorAll('.nav-link').forEach(a=>a.classList.remove('active'));
  document.querySelectorAll('.route').forEach(s=>s.classList.add('hidden'));
  const name = (hash||'#home').replace('#','');
  const link = document.querySelector(`.nav-left a[href="#${name}"]`);
  const sec = document.getElementById(name);
  if(link) link.classList.add('active');
  if(sec) sec.classList.remove('hidden');
  location.hash = '#'+name;
}

async function apiGET(path, params={}){
  if(!state.apiBaseUrl) throw new Error('No API URL configured');
  const url = new URL(state.apiBaseUrl);
  url.searchParams.set('path', path);
  Object.entries(params).forEach(([k,v])=> url.searchParams.set(k, v));
  const headers = {};
  if(state.apiKey) headers['X-API-Key'] = state.apiKey;
  const res = await fetch(url, { headers });
  if(!res.ok) throw new Error('HTTP '+res.status);
  return res.json();
}

async function loadWhoami(){
  try{ const j = await apiGET('whoami'); state.whoami = j.data || j; document.getElementById('whoami').textContent = (state.whoami.email||'') + (state.whoami.role? ' · '+state.whoami.role : ''); }catch(e){ document.getElementById('whoami').textContent='—'; }
}
async function loadKPI(){
  try{
    const j = await apiGET('kpi');
    state.kpi = j.data || j;
    document.getElementById('kpiPertes7j').textContent = (state.kpi.pertes7j??'—');
    document.getElementById('kpiStock').textContent = (state.kpi.valeurStock??'—');
    document.getElementById('kpiProg').textContent = (state.kpi.progressMensuel??'—') + '%';
    document.getElementById('kpiTop').textContent = (state.kpi.topPerdu||'—');
    if(state.kpi.pertes7jSeries){
      const ctx = document.getElementById('chartPertes');
      new Chart(ctx, { type:'line', data:{ labels: state.kpi.pertes7jSeries.map(x=>x.d), datasets:[{ label:'7j', data: state.kpi.pertes7jSeries.map(x=>x.v) }] }, options:{ plugins:{legend:{display:false}} }});
    }
  }catch(e){ /* ignore */ }
}
async function loadZones(){
  try{ const j = await apiGET('zones'); state.zones = j.data || j; }catch(e){ state.zones = ["Garde manger","Cuisson","Entremet","Economat","CF Poisson","CF Viande"]; }
  const sel = document.getElementById('perteZone'); const sel2 = document.getElementById('invZone');
  [sel, sel2].forEach(s=>{ s.innerHTML=''; state.zones.forEach(z=>{ const o=document.createElement('option'); o.textContent=z; s.appendChild(o); }); });
}
async function loadTemplates(){
  try{ const j = await apiGET('templates'); state.templates = j.data||j; }catch(e){ state.templates=[{code:"LIVRAISON_LAIT",label:"Livraison de lait",flux:"ENTREE",produit:"Lait entier",unite:"l",zone:"Economat"}]; }
  const sel = document.getElementById('tmplSelect'); sel.innerHTML='';
  state.templates.forEach(t=>{ const o=document.createElement('option'); o.value=t.code; o.textContent=t.label; sel.appendChild(o); });
}
async function loadRecettes(){
  try{ const j = await apiGET('recettes'); state.recettes = j.data||j; }catch(e){
    state.recettes = [
      {id:"RCP-001",nom:"Saumon grillé",categorie:"Plat",allergenes:"Poisson",coutPortion:5.2,prixVente:15,tva:10,ingredients:[{nom:"Saumon frais",qte:0.2,unite:"kg"},{nom:"Beurre",qte:0.05,unite:"kg"}]},
      {id:"RCP-002",nom:"Salade Caesar",categorie:"Entrée",allergenes:"Gluten, Lait",coutPortion:2.1,prixVente:8.5,tva:5.5,ingredients:[{nom:"Laitue",qte:0.1,unite:"kg"},{nom:"Parmesan",qte:0.02,unite:"kg"}]}
    ];
  }
  const cats = Array.from(new Set(state.recettes.map(r=>r.categorie))).sort();
  state.recetteCategories = ["Toutes", ...cats];
  const catSel = document.getElementById('recetteCat'); catSel.innerHTML=''; state.recetteCategories.forEach(c=>{ const o=document.createElement('option'); o.textContent=c; catSel.appendChild(o); });
  refreshRecetteSelect();
}
function refreshRecetteSelect(){
  const cat = document.getElementById('recetteCat').value || "Toutes";
  const q = (document.getElementById('recetteSearch').value||'').toLowerCase();
  const list = state.recettes.filter(r => (cat==="Toutes" || r.categorie===cat) && r.nom.toLowerCase().includes(q));
  const sel = document.getElementById('recetteSelect'); sel.innerHTML='';
  list.forEach(r=>{ const o=document.createElement('option'); o.value=r.id; o.textContent=r.nom; sel.appendChild(o); });
  if(list[0]) setRecette(list[0].id);
  else setRecette(null);
}
function setRecette(id){
  const r = state.recettes.find(x=>x.id===id);
  const ing = document.getElementById('rcIngredients');
  const rcCout = document.getElementById('rcCout'), rcPrix=document.getElementById('rcPrix'), rcTVA=document.getElementById('rcTVA');
  if(!r){ ing.textContent='—'; rcCout.value=''; rcPrix.value=''; rcTVA.value=''; return; }
  rcCout.value = r.coutPortion ?? '';
  rcPrix.value = r.prixVente ?? '';
  rcTVA.value = r.tva ?? '';
  ing.innerHTML = '<ul>'+ r.ingredients.map(i=> `<li>${i.nom} — ${i.qte} ${i.unite}</li>`).join('') +'</ul>';
}

async function submitPerte(){
  const payload = {
    type:'PERTE',
    produit: document.getElementById('perteProduit').value,
    qte: Number(document.getElementById('perteQte').value||0),
    unite: document.getElementById('perteUnite').value,
    motif: document.getElementById('perteMotif').value,
    zone: document.getElementById('perteZone').value
  };
  try{ const j = await apiGET('mouvement', payload); if(j.ok!==false){ showToast('✅ Perte enregistrée'); document.getElementById('perteProduit').value=''; document.getElementById('perteQte').value=''; } else { showToast('❌ '+(j.error||'Erreur')); } }catch(e){ showToast('❌ Erreur'); }
}
async function submitJournalier(){
  const code = document.getElementById('tmplSelect').value;
  const t = state.templates.find(x=>x.code===code);
  const qte = Number(document.getElementById('tmplQte').value||0);
  if(!t) return;
  const payload = { type: t.flux || 'ENTREE', produit: t.produit, unite: t.unite, zone: t.zone, qte: qte };
  try{ const j = await apiGET('mouvement', payload); if(j.ok!==false){ showToast('✅ Mouvement enregistré'); document.getElementById('tmplQte').value=''; } else { showToast('❌ '+(j.error||'Erreur')); } }catch(e){ showToast('❌ Erreur'); }
}
function renderInvLines(){
  const wrap = document.getElementById('invLinesWrap');
  if(!state.invLines.length){ wrap.textContent='—'; return; }
  wrap.innerHTML = '<ol>' + state.invLines.map(l=> `<li>${l.zone} · ${l.produit} : ${l.qte} ${l.unite} (${l.prix||0}€)</li>`).join('') + '</ol>';
}
async function addInvLine(){
  const line = {
    mois: document.getElementById('invMois').value,
    zone: document.getElementById('invZone').value,
    produit: document.getElementById('invProduit').value,
    qte: Number(document.getElementById('invQte').value||0),
    unite: document.getElementById('invUnite').value || 'kg',
    prix: Number(document.getElementById('invPrix').value||0)
  };
  try{ const j = await apiGET('inventaire-ligne', line); if(j.ok===false) throw new Error(j.error||''); }catch(e){ /* offline/demo => still add locally */ }
  state.invLines.push(line); renderInvLines(); showToast('✅ Ligne ajoutée');
}
async function validerZone(){
  try{
    const j = await apiGET('inventaire-mensuel', {action:'valider', zone: document.getElementById('invZone').value, mois: document.getElementById('invMois').value});
    if(j.ok!==false) showToast('✅ Zone validée');
    else showToast('❌ '+(j.error||'Erreur'));
  }catch(e){ showToast('❌ Erreur'); }
}
async function produireRecette(){
  const id = document.getElementById('recetteSelect').value;
  const portions = Number(document.getElementById('recettePortions').value||1);
  try{ const j = await apiGET('produire', { id, portions }); if(j.ok!==false) showToast('✅ Produite'); else showToast('❌ '+(j.error||'Erreur')); }catch(e){ showToast('❌ Erreur'); }
}
async function savePricing(){
  const id = document.getElementById('recetteSelect').value;
  const prixVente = Number(document.getElementById('rcPrix').value||0);
  const tva = Number(document.getElementById('rcTVA').value||0);
  try{ const j = await apiGET('recette-pricing-update', { id, prixVente, tva }); if(j.ok!==false) showToast('✓ Prix enregistré'); else showToast('❌ '+(j.error||'Erreur')); }catch(e){ showToast('❌ Erreur'); }
}
async function genRapport(){
  const mois = document.getElementById('rptMois').value;
  const type = document.getElementById('rptType').value;
  try{ const j = await apiGET('rapport', { mois, type }); if(j.ok!==false && j.data && j.data.url){ document.getElementById('rptResult').innerHTML = `<a class="btn" href="${j.data.url}" target="_blank">Ouvrir le rapport</a>`; } else { showToast('❌ Erreur'); } }catch(e){ showToast('❌ Erreur'); }
}

function bind(){
  // routing
  document.querySelectorAll('.nav-left a').forEach(a=> a.addEventListener('click', (e)=> { e.preventDefault(); setRoute(a.getAttribute('href')); }));
  window.addEventListener('hashchange', ()=> setRoute(location.hash));
  // config modal
  const modal = document.getElementById('configModal');
  document.getElementById('btnConfig').onclick = ()=> { modal.style.display='flex'; document.getElementById('cfgApi').value = state.apiBaseUrl; document.getElementById('cfgKey').value = state.apiKey; document.getElementById('cfgLang').value = state.lang; };
  modal.addEventListener('click', (e)=> { if(e.target===modal) modal.style.display='none'; });
  document.getElementById('cfgSave').onclick = ()=> {
    state.apiBaseUrl = document.getElementById('cfgApi').value.trim();
    state.apiKey = document.getElementById('cfgKey').value.trim();
    state.lang = document.getElementById('cfgLang').value;
    localStorage.setItem('fs_api', state.apiBaseUrl);
    localStorage.setItem('fs_key', state.apiKey);
    localStorage.setItem('fs_lang', state.lang);
    applyAllI18n();
    document.getElementById('apiLabel').textContent = state.apiBaseUrl||'—';
    modal.style.display='none';
  };
  document.getElementById('cfgTest').onclick = async ()=> { try{ const j= await apiGET('whoami'); showToast('OK'); } catch(e){ showToast('❌'); } };
  // actions
  document.getElementById('btnPerte').onclick = submitPerte;
  document.getElementById('btnJournalier').onclick = submitJournalier;
  document.getElementById('btnInvAdd').onclick = addInvLine;
  document.getElementById('btnInvValider').onclick = validerZone;
  document.getElementById('recetteCat').onchange = refreshRecetteSelect;
  document.getElementById('recetteSearch').oninput = refreshRecetteSelect;
  document.getElementById('recetteSelect').onchange = (e)=> setRecette(e.target.value);
  document.getElementById('btnProduire').onclick = produireRecette;
  document.getElementById('btnSavePricing').onclick = savePricing;
  document.getElementById('btnRapport').onclick = genRapport;
  document.getElementById('openStandalone').onclick = (e)=>{ e.preventDefault(); window.open('index-standalone.html','_blank'); };
}

async function boot(){
  applyAllI18n();
  setRoute(location.hash||'#home');
  document.getElementById('apiLabel').textContent = state.apiBaseUrl||'—';
  await Promise.all([loadWhoami(), loadKPI(), loadZones(), loadTemplates(), loadRecettes()]);
}

document.addEventListener('DOMContentLoaded', ()=> { bind(); boot(); });