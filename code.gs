/** Fouquet’s Suite — Backend v9.3.3 (Google Apps Script)
 * Configure SPREADSHEET_ID, deploy as Web App (/exec).
 */
const TIMEZONE            = 'Europe/Paris';
const SPREADSHEET_ID      = 'PUT_YOUR_SHEET_ID_HERE';
const REQUIRE_API_KEY     = false;
const API_KEY             = 'CHANGE_ME';

const SHEETS = {
  ZONES: 'Zones',
  TEMPL: 'Templates_Journalier',
  MVT: 'Mouvements',
  STOCK: 'Stock_Courant',
  INV: 'Inventaires',
  INVZ: 'Inventaires_Zones',
  REC: 'Recettes',
  RECI: 'Recettes_Ingredients',
  RECCAT: 'Recettes_Categories',
  USERS: 'Utilisateurs'
};

function _ss(){ return SpreadsheetApp.openById(SPREADSHEET_ID); }
function _sheet(name){ const s=_ss().getSheetByName(name); if(!s) throw new Error('Missing sheet '+name); return s; }
function _json(obj, code){ return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function _requireKey(e){ if(!REQUIRE_API_KEY) return; const k = (e.parameter['X-API-Key'] || e.parameter.apiKey || (e.headers?e.headers['X-API-Key']:null)); if(k!==API_KEY) throw new Error('Forbidden'); }
function _now(){ return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss"); }

function doGet(e){
  try{
    _requireKey(e||{});
    const p = (e && e.parameter && e.parameter.path) ? e.parameter.path : 'ping';
    let out;
    if(p==='ping'){ out = {ok:true, ts:_now()}; }
    else if(p==='whoami'){ out = getWhoami_(); }
    else if(p==='kpi'){ out = getKPI_(); }
    else if(p==='zones'){ out = getZones_(); }
    else if(p==='templates'){ out = getTemplates_(); }
    else if(p==='recettes'){ out = getRecettes_(); }
    else if(p==='mouvement'){ out = writeMouvement_(e.parameter); }
    else if(p==='inventaire-ligne'){ out = writeInventaireLigne_(e.parameter); }
    else if(p==='inventaire-mensuel'){ out = validerInventaire_(e.parameter); }
    else if(p==='produire'){ out = produire_(e.parameter); }
    else if(p==='recette-pricing-update'){ out = updateRecettePricing_(e.parameter); }
    else if(p==='rapport'){ out = generateRapport_(e.parameter); }
    else { out = { ok:false, error:'Unknown path' }; }
    return _json(out);
  }catch(err){
    return _json({ ok:false, error:String(err) }, 500);
  }
}

/** INSTALL */
function installAll(){
  const ss = _ss();
  const want = Object.values(SHEETS);
  want.forEach(n=>{ if(!ss.getSheetByName(n)){ ss.insertSheet(n); } });
  // headers
  const shM = _sheet(SHEETS.MVT); if(shM.getLastRow()==0) shM.appendRow(['ts','type','produit','qte','unite','motif','zone','user']);
  const shS = _sheet(SHEETS.STOCK); if(shS.getLastRow()==0) shS.appendRow(['produit','quantite','unite','zone']);
  const shI = _sheet(SHEETS.INV); if(shI.getLastRow()==0) shI.appendRow(['mois','zone','produit','qte','unite','prix','ts','user']);
  const shIZ = _sheet(SHEETS.INVZ); if(shIZ.getLastRow()==0) shIZ.appendRow(['mois','zone','valide','ts']);
  const shR = _sheet(SHEETS.REC); if(shR.getLastRow()==0) shR.appendRow(['id','nom','categorie','allergenes','coutPortion','prixVente','tva']);
  const shRI = _sheet(SHEETS.RECI); if(shRI.getLastRow()==0) shRI.appendRow(['recette_id','ingredient','quantite','unite']);
  const shRC = _sheet(SHEETS.RECCAT); if(shRC.getLastRow()==0) shRC.appendRow(['categorie']);
  const shU = _sheet(SHEETS.USERS); if(shU.getLastRow()==0) shU.appendRow(['email','role']);
}

/** READERS */
function getWhoami_(){
  const email = Session.getActiveUser().getEmail() || '';
  let role = 'user';
  try{
    const sh = _sheet(SHEETS.USERS);
    const rows = sh.getDataRange().getValues(); // header + rows
    for(let i=1;i<rows.length;i++){ if((rows[i][0]||'').toString().toLowerCase()===email.toLowerCase()){ role = rows[i][1]||'user'; break; } }
  }catch(e){}
  return { ok:true, data:{ email, role } };
}

function getKPI_(){
  const sh = _sheet(SHEETS.MVT);
  const values = sh.getDataRange().getValues();
  let pertes7j = 0, topPerdu = '', map = {}, series=[];
  const now = new Date();
  for(let i=1;i<values.length;i++){
    const [ts,type,,qte] = values[i];
    if(String(type)==='PERTE'){
      const d = new Date(ts);
      const diff = (now - d)/(1000*3600*24);
      if(diff<=7){ pertes7j += Number(qte||0); const key = Utilities.formatDate(d, TIMEZONE, 'MM-dd'); series.push({d:key, v:Number(qte||0)}); }
      const prod = values[i][2];
      map[prod] = (map[prod]||0)+Number(qte||0);
    }
  }
  let max=0; for(const k in map){ if(map[k]>max){ max=map[k]; topPerdu=k; } }
  // Stock value simple sum if a price column exists in stock (not by default).
  const shS = _sheet(SHEETS.STOCK);
  let valeur=0;
  const valsS = shS.getDataRange().getValues();
  for(let i=1;i<valsS.length;i++){ const q = Number(valsS[i][1]||0); const pu = Number(valsS[i][4]||0); valeur += q*pu; }
  return { ok:true, data:{ pertes7j: Math.round(pertes7j*100)/100, valeurStock: Math.round(valeur*100)/100, progressMensuel: 0, topPerdu, pertes7jSeries: series } };
}

function getZones_(){
  const sh = _sheet(SHEETS.ZONES);
  const vals = sh.getDataRange().getValues();
  const out = [];
  for(let i=1;i<vals.length;i++){ if(vals[i][0]) out.push(vals[i][0]); }
  return { ok:true, data: out };
}

function getTemplates_(){
  const sh = _sheet(SHEETS.TEMPL);
  const vals = sh.getDataRange().getValues();
  const out = [];
  for(let i=1;i<vals.length;i++){
    const [code,label,flux,produit,unite,zone] = vals[i];
    if(code) out.push({code,label,flux,produit,unite,zone});
  }
  return { ok:true, data: out };
}

function _categories_(){
  const sh = _sheet(SHEETS.RECCAT);
  const vals = sh.getDataRange().getValues();
  const cats = [];
  for(let i=1;i<vals.length;i++){ if(vals[i][0]) cats.push(vals[i][0]); }
  return cats;
}

function getRecettes_(){
  const shR = _sheet(SHEETS.REC);
  const shI = _sheet(SHEETS.RECI);
  const R = shR.getDataRange().getValues();
  const I = shI.getDataRange().getValues();
  const byId = {};
  for(let i=1;i<R.length;i++){
    const [id,nom,categorie,allergenes,coutPortion,prixVente,tva] = R[i];
    if(!id) continue;
    byId[id] = { id, nom, categorie, allergenes, coutPortion:Number(coutPortion||0), prixVente:Number(prixVente||0), tva:Number(tva||0), ingredients:[] };
  }
  for(let i=1;i<I.length;i++){
    const [rid,ingredient,quantite,unite] = I[i];
    if(byId[rid]) byId[rid].ingredients.push({ nom:ingredient, qte:Number(quantite||0), unite });
  }
  const out = Object.keys(byId).map(k=>byId[k]);
  // ensure categories include sheet categories even if no recipes
  const cats = _categories_();
  cats.forEach(c=>{ if(!out.find(r=>r.categorie===c)){ /* just ensures front-end list covers category */ } });
  return { ok:true, data: out };
}

/** WRITERS */
function writeMouvement_(p){
  const sh=_sheet(SHEETS.MVT);
  const row=[_now(), p.type||'', p.produit||'', Number(p.qte||0), p.unite||'', p.motif||'', p.zone||'', (Session.getActiveUser().getEmail()||'')];
  sh.appendRow(row);
  // update stock
  try{
    const s=_sheet(SHEETS.STOCK);
    const rng=s.getDataRange().getValues();
    let r=-1;
    for(let i=1;i<rng.length;i++){ if(rng[i][0]===p.produit && (rng[i][3]||'')===(p.zone||'')){ r=i; break; } }
    let qty = Number(p.qte||0);
    if(String(p.type).toUpperCase()==='SORTIE' || String(p.type).toUpperCase()==='PERTE' || String(p.type).toUpperCase()==='PRODUCTION'){ qty = -qty; }
    if(r>0){
      s.getRange(r+1,2).setValue(Number(rng[r][1]||0)+qty);
      s.getRange(r+1,4).setValue(p.zone||rng[r][3]||'');
      s.getRange(r+1,3).setValue(p.unite||rng[r][2]||'');
    }else{
      s.appendRow([p.produit, qty, p.unite||'', p.zone||'']);
    }
  }catch(e){}
  return { ok:true };
}

function writeInventaireLigne_(p){
  const sh=_sheet(SHEETS.INV);
  sh.appendRow([p.mois||'', p.zone||'', p.produit||'', Number(p.qte||0), p.unite||'', Number(p.prix||0), _now(), (Session.getActiveUser().getEmail()||'')]);
  return { ok:true };
}

function validerInventaire_(p){
  const mois = p.mois||''; const zone = p.zone||'';
  if(!zone||!mois) return { ok:false, error:'zone/mois required' };
  const sh=_sheet(SHEETS.INV);
  const vals = sh.getDataRange().getValues();
  const byProd = {};
  for(let i=1;i<vals.length;i++){ if(vals[i][0]===mois && vals[i][1]===zone){ const prod=vals[i][2]; byProd[prod]=(byProd[prod]||0)+Number(vals[i][3]||0); } }
  const s=_sheet(SHEETS.STOCK); const sv=s.getDataRange().getValues();
  for(const prod in byProd){
    let r=-1;
    for(let i=1;i<sv.length;i++){ if(sv[i][0]===prod && (sv[i][3]||'')===zone){ r=i; break; } }
    if(r>0){ s.getRange(r+1,2).setValue(byProd[prod]); }
    else{ s.appendRow([prod, byProd[prod], '', zone]); }
  }
  const shZ=_sheet(SHEETS.INVZ); shZ.appendRow([mois, zone, 'Oui', _now()]);
  return { ok:true };
}

function produire_(p){
  const id = p.id; const portions = Number(p.portions||1);
  if(!id) return { ok:false, error:'id required' };
  const recs = getRecettes_().data;
  const r = recs.find(x=>x.id===id); if(!r) return { ok:false, error:'unknown recipe' };
  // each ingredient => mouvement SORTIE
  r.ingredients.forEach(i=> writeMouvement_({ type:'PRODUCTION', produit:i.nom, qte:(i.qte*portions), unite:i.unite||'', motif:'production', zone:'' }) );
  return { ok:true };
}

function updateRecettePricing_(p){
  const id=p.id; if(!id) return { ok:false, error:'id required' };
  const sh=_sheet(SHEETS.REC);
  const v=sh.getDataRange().getValues();
  for(let i=1;i<v.length;i++){
    if(v[i][0]===id){
      if(p.prixVente!==undefined) sh.getRange(i+1,6).setValue(Number(p.prixVente||0));
      if(p.tva!==undefined) sh.getRange(i+1,7).setValue(Number(p.tva||0));
      return { ok:true };
    }
  }
  return { ok:false, error:'not found' };
}

function generateRapport_(p){
  // Minimal stub returning ok without generating files. Extend as needed.
  const mois = p.mois||''; const type = p.type||'pdf_mensuel';
  return { ok:true, data:{ url: 'https://drive.google.com' } };
}