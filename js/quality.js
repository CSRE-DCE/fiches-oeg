/* ========== V17 : SYSTEME QUALITE / TRAÇABILITE / METROLOGIE ========== */
custom.auditTrail = Array.isArray(custom.auditTrail) ? custom.auditTrail : [];
custom.nonConformites = Array.isArray(custom.nonConformites) ? custom.nonConformites : [];
custom.qualityConfig = custom.qualityConfig || {};
custom.equipements = Array.isArray(custom.equipements) ? custom.equipements : [];
custom.preleveurs = Array.isArray(custom.preleveurs) ? custom.preleveurs : [];
records = Array.isArray(records) ? records : [];
records.forEach(r=>{
  if(!r.lifecycle) r.lifecycle={status:'À contrôler',version:1,createdAt:r.savedAt||new Date().toISOString(),updatedAt:r.savedAt||new Date().toISOString()};
  if(!r.lifecycle.status) r.lifecycle.status='À contrôler';
  if(!Array.isArray(r.auditRefs)) r.auditRefs=[];
});
saveLS(LSC,custom);
saveLS(LS,records);

function qEscape(v){return escapeHTML(v==null?'':String(v))}
function qActor(){
  const sign=val('signName').trim();
  if(sign)return sign;
  if(state.preleveurs?.length)return state.preleveurs.join(' / ');
  return val('org')||'Non renseigné';
}
function stableObj(x){
  if(Array.isArray(x))return x.map(stableObj);
  if(x&&typeof x==='object'){const o={};Object.keys(x).sort().forEach(k=>o[k]=stableObj(x[k]));return o}
  return x;
}
async function sha256(text){
  try{
    if(window.crypto?.subtle){
      const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){}
  let h=2166136261>>>0;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return 'FNV1A-'+(h>>>0).toString(16);
}
function integrityPayload(r){
  const copy=JSON.parse(JSON.stringify(r||{}));
  if(copy.lifecycle)delete copy.lifecycle.integrityHash;
  return JSON.stringify(stableObj(copy));
}
async function audit(event,recordId,details={}){
  const row={id:Date.now()+'_'+Math.random().toString(36).slice(2,7),timestamp:new Date().toISOString(),action:event,recordId:recordId||'',actor:qActor(),details};
  custom.auditTrail.push(row);if(custom.auditTrail.length>5000)custom.auditTrail=custom.auditTrail.slice(-5000);saveLS(LSC,custom);return row.id;
}
function setField(id,v){if($(id))$(id).value=v??''}
// Décoche d'abord le groupe : sinon, en ouvrant une fiche sans réponse après une fiche qui en
// avait une, l'ancienne réponse restait cochée et était enregistrée dans la nouvelle fiche.
function radioSet(name,v){document.querySelectorAll(`input[name="${name}"]`).forEach(r=>{r.checked=false});if(!v)return;const q=document.querySelector(`input[name="${name}"][value="${CSS.escape(v)}"]`);if(q)q.checked=true}

/* --- Métrologie --- */
function equipStatus(e){
  if(!e)return {cls:'metrologyBad',label:'Non référencé'};
  if(e.statut==='Hors service')return {cls:'metrologyBad',label:'Hors service'};
  if(e.echeance){
    const d=new Date(e.echeance+'T23:59:59');
    const now=new Date(); const diff=d-now;
    if(diff<0)return {cls:'metrologyBad',label:'Étalonnage expiré'};
    if(diff<30*864e5)return {cls:'metrologyWarn',label:'Échéance < 30 j'};
  }
  return {cls:'metrologyOK',label:'Statut métrologique OK'};
}
function renderOperators(){
  const h=$('operatorData');if(!h)return;
  h.innerHTML=(custom.preleveurs||[]).map((o,i)=>{
    const hab=o.habilitation||'Non renseignée';const ech=o.habilitationEcheance||'—';
    return `<div class="listcard"><div class="listtop"><div><b>${qEscape(operatorDisplay(o))}</b><div class="meta">${qEscape(operatorOrg(o)||'Organisme non renseigné')} · Habilitation : ${qEscape(hab)} · Échéance : ${qEscape(ech)}</div></div><button class="btn danger small" data-i="${i}">Supprimer</button></div></div>`;
  }).join('');
  h.querySelectorAll('button').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.i);const o=custom.preleveurs[i];custom.preleveurs.splice(i,1);saveLS(LSC,custom);await audit('SUPPRESSION_OPERATEUR','',{operateur:operatorDisplay(o),organisme:operatorOrg(o)});renderOperators();renderOrgOptions();renderPre();renderQuality();});
  /* Rafraîchit les listes signataire / validateur (fusionné depuis l'ancien correctif) */
  if(typeof window.refreshPeople==='function')window.refreshPeople();
}
function renderEquipment(){
  const h=$('equipmentData');if(!h)return;
  h.innerHTML=(custom.equipements||[]).map((x,i)=>{const st=equipStatus(x);return `<div class="listcard"><div class="listtop"><div><b>${qEscape(x.type)}</b> — ${qEscape(x.gmao)} — ${qEscape(x.nom)} — série ${qEscape(x.serie)}<div class="meta">Étalonnage : ${qEscape(x.calDate||'—')} · Échéance : ${qEscape(x.echeance||'—')} · ${qEscape(x.cert||'')}</div><span class="metrologyStatus ${st.cls}">${qEscape(st.label)}</span></div><button class="btn danger small" data-i="${i}">Supprimer</button></div></div>`}).join('');
  h.querySelectorAll('button').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.i);const x=custom.equipements[i];custom.equipements.splice(i,1);saveLS(LSC,custom);await audit('SUPPRESSION_EQUIPEMENT','',{gmao:x.gmao,nom:x.nom});renderEquipment();if(state.station)buildInsitu();renderQuality();});
}
$('addOperator').onclick=async()=>{
  const nom=val('newOpNom').trim(),prenom=val('newOpPrenom').trim(),organisme=val('newOpOrg').trim(),habilitation=val('newOpHabil').trim(),habilitationEcheance=val('newOpHabEch');
  if(!nom||!prenom||!organisme){toast('Nom, prénom et organisme sont requis');return}
  const exists=(custom.preleveurs||[]).some(o=>operatorDisplay(o).toLowerCase()===(`${prenom} ${nom}`).toLowerCase()&&operatorOrg(o).toLowerCase()===organisme.toLowerCase());
  if(exists){toast('Cet opérateur existe déjà pour cet organisme');return}
  custom.preleveurs.push({nom,prenom,organisme,habilitation,habilitationEcheance});saveLS(LSC,custom);await audit('AJOUT_OPERATEUR','',{operateur:`${prenom} ${nom}`,organisme,habilitation});
  ['newOpNom','newOpPrenom','newOpOrg','newOpHabil','newOpHabEch'].forEach(id=>setField(id,''));renderOperators();renderOrgOptions(organisme);if(val('org')===organisme)renderPre();renderQuality();toast('Opérateur validé');
};
$('addEquipment').onclick=async()=>{
  const e={type:val('newEqType'),gmao:val('newEqGmao').trim(),nom:val('newEqNom').trim(),serie:val('newEqSerie').trim(),calDate:val('newEqCalDate'),echeance:val('newEqCalDue'),cert:val('newEqCert'),statut:'En service'};
  if(!e.gmao||!e.nom||!e.serie){toast('Code GMAO, nom et n° série sont requis');return}
  if((custom.equipements||[]).some(x=>x.gmao===e.gmao)){toast('Ce code GMAO existe déjà');return}
  custom.equipements.push(e);saveLS(LSC,custom);await audit('AJOUT_EQUIPEMENT','',{gmao:e.gmao,nom:e.nom,serie:e.serie});['newEqGmao','newEqNom','newEqSerie','newEqCalDate','newEqCalDue','newEqCert'].forEach(id=>setField(id,''));renderEquipment();if(state.station)buildInsitu();renderQuality();toast('Équipement validé');
};





function recordDiff(oldR,newR){
  const keys=['network','activity','bioOperation','session','station','date','heureDebut','heureFin','heurePassage','organisme','preleveurs','xTerrain','yTerrain','ecartM','methodRef','methodVersion','qc','qcType','obs','comment','lifecycle','sampleTrace','quality'];
  return keys.filter(k=>JSON.stringify(oldR?.[k])!==JSON.stringify(newR?.[k]));
}
async function saveQualityRecord(){
  /* Garde-fous hauteur sédiment + turbidité (ancien correctif) */
  const bad=[...document.querySelectorAll('input[id$="SedHauteur"]')].some(h=>h.value!==''&&(Number(h.value)<0||Number(h.value)>5));
  if(bad){toast('Hauteur de prélèvement : maximum 5 cm');return}
  /* Turbidité : le formulaire EL utilise 3 répétitions par profondeur.
     L'ancien contrôle regardait uniquement les champs IV génériques (iv_turb_1..3),
     ce qui provoquait une fausse erreur sur les fiches EL. */
  const nonRealise=typeof isNonRealise==='function'&&isNonRealise(); // prélèvement non réalisé : pas de mesures
  if(nonRealise){/* aucune mesure exigée */}
  else if(state.network==='EL'){
    const depths=['surf','inter','fond'];
    for(const d of depths){
      const vals=[1,2,3].map(n=>val(`el_turb_${d}_${n}`).trim());
      const any=vals.some(v=>v!=='');
      if(any && (vals.length!==3 || vals.some(v=>v==='' || !Number.isFinite(Number(v))))){
        toast('Turbidité : les 3 mesures doivent être renseignées pour chaque profondeur utilisée');
        return;
      }
    }
  }else{
    const turb=[1,2,3].map(n=>val('iv_turb_'+n)).filter(v=>v!=='').map(Number);
    if(turb.length!==3||turb.some(v=>!Number.isFinite(v))){toast('Turbidité : les 3 mesures sont obligatoires');return}
  }
  const wasEditing=!!state.editing;
  /* Audit si modification après validation (ancien correctif) */
  const before=state.editing?records.find(x=>x.id===state.editing):null;
  if(before?.lifecycle?.status==='Validée') await audit('MODIFICATION_APRES_VALIDATION',before.id,{previousStatus:'Validée'});
  const result=await (async function saveQualityRecordCore(){
  if(!state.network||!state.station){toast('Sélectionnez le réseau et la station');return}
  if(state.network==='EL'&&!state.session){toast('Réseau EL : choisissez la campagne / session');return}
  const id=state.editing||Date.now()+'_'+Math.random().toString(36).slice(2,7);
  const previous=records.find(x=>x.id===state.editing);
  const r=collectRecord();r.id=id;
  const now=new Date().toISOString();const actor=qActor();
  const life=previous?.lifecycle||{status:'À contrôler',version:0,createdAt:now,createdBy:actor};
  r.lifecycle={...life,status:'À contrôler',version:(Number(life.version)||0)+(previous?1:0),createdAt:life.createdAt||now,createdBy:life.createdBy||actor,updatedAt:now,updatedBy:actor,modifiedAfterValidation:previous?.lifecycle?.status==='Validée'};
  r.auditRefs=Array.isArray(previous?.auditRefs)?previous.auditRefs.slice():[];
  // Une fiche validée ou rejetée puis modifiée repart « À contrôler » (l'historique reste dans
  // l'audit) : auparavant des données modifiées restaient affichées comme validées.
  if(previous){const ps=previous.lifecycle?.status||'À contrôler';r.lifecycle.status=(ps==='Validée'||ps==='Rejetée')?'À contrôler':ps;records=records.map(x=>x.id===id?r:x)}else records.push(r);
  const auditId=await audit(previous?'MODIFICATION_FICHE':'CREATION_FICHE',id,{station:r.station,network:r.network,session:r.session,changedFields:recordDiff(previous,r),version:r.lifecycle.version});
  r.auditRefs.push(auditId);
  // Empreinte calculée en DERNIER (après l'ajout de la référence d'audit et le statut final) :
  // sinon toute fiche fraîchement enregistrée apparaissait « à contrôler » à la vérification.
  r.lifecycle.integrityHash=await sha256(integrityPayload(r));
  saveLS(LSC,custom);
  if(!saveLS(LS,records)){records=previous?records.map(x=>x.id===id?previous:x):records.filter(x=>x!==r);return}
  if(previous&&window.clearEditDraft)window.clearEditDraft(id); // modifications enregistrées : leur brouillon n'a plus lieu d'être
  state.editing=null;$('save').textContent='Enregistrer la fiche';updateCount();renderList();renderQuality();if($('suivi')?.classList.contains('active'))renderSuivi();toast(previous?'Fiche mise à jour ✓':'Fiche enregistrée ✓');
  if(typeof window.maybeAutoBackup==='function')setTimeout(()=>window.maybeAutoBackup(),1200);
  return true;
  })();
  // Formulaire vidé seulement si l'enregistrement a réussi (auparavant, un enregistrement refusé
  // effaçait toute la saisie), et aussi après une mise à jour (auparavant la fiche restait affichée
  // comme une nouvelle fiche et la suivante héritait de son schéma, sa signature et ses photos).
  // (après une mise à jour, un éventuel brouillon concerne une autre fiche non enregistrée : on le garde)
  if(result===true && typeof window.clearFormNoConfirm==='function'){setTimeout(()=>window.clearFormNoConfirm({keepDraft:wasEditing}),0)}
  return result;
}$('save').onclick=saveQualityRecord;

/* --- Validation --- */
function openNCsFor(id){return (custom.nonConformites||[]).filter(n=>n.recordId===id&&n.status!=='Clôturée')}
function qualityChecksFor(r){
  const checks=[];
  checks.push({label:'Station et réseau renseignés',ok:!!(r?.network&&r?.station)});
  checks.push({label:'Opérateur(s) renseigné(s)',ok:Array.isArray(r?.preleveurs)&&r.preleveurs.length>0});
  checks.push({label:'Date et horaires',ok:!!(r?.date&&(r?.prelevementRealise==='Non'?(r?.heurePassage||r?.heureDebut):(r?.heureDebut&&r?.heureFin)))});
  checks.push({label:'Signature présente',ok:!!(r?.signature&&r.signature.length>100)});
  checks.push({label:'Alerte métrologique bloquante',ok:!metrologyAlertsFor(r).some(x=>x.level==='critical'),warn:metrologyAlertsFor(r).some(x=>x.level==='warning')});
  checks.push({label:'Non-conformité critique ouverte',ok:openNCsFor(r?.id).every(n=>n.severity!=='Critique')});
  checks.push({label:'Empreinte d’intégrité',ok:!!r?.lifecycle?.integrityHash});
  return checks;
}
function metrologyAlertsFor(r){
  const out=[];Object.values(r?.insitu||{}).forEach(d=>{if(!d||!d.gmao)return;const e=equipmentByGmao(d.gmao),st=equipStatus(e);if(st.cls==='metrologyBad')out.push({level:'critical',label:`${d.gmao}: ${st.label}`});else if(st.cls==='metrologyWarn')out.push({level:'warning',label:`${d.gmao}: ${st.label}`})});return out;
}
function fillQualityRecordSelects(){
  const arr=records.slice().sort((a,b)=>(b.savedAt||'').localeCompare(a.savedAt||''));
  ['qualityRecord','ncRecord'].forEach(id=>{const el=$(id);if(!el)return;const cur=el.value;el.innerHTML='<option value="">— sélectionner une fiche —</option>'+arr.map(r=>`<option value="${qEscape(r.id)}">${qEscape(r.station)} · ${qEscape(r.network)} · ${qEscape(r.date||'')} · ${qEscape(r.lifecycle?.status||'À contrôler')}</option>`).join('');if(arr.some(r=>r.id===cur))el.value=cur});
}
function renderQuality(){
  fillQualityRecordSelects();
  const c={draft:0,control:0,valid:0,rejected:0,openNC:0,criticalNC:0,expiredEq:0};records.forEach(r=>{const s=r.lifecycle?.status||'À contrôler';if(s==='Brouillon')c.draft++;else if(s==='À contrôler')c.control++;else if(s==='Validée')c.valid++;else if(s==='Rejetée')c.rejected++});(custom.nonConformites||[]).forEach(n=>{if(n.status!=='Clôturée'){c.openNC++;if(n.severity==='Critique')c.criticalNC++}});(custom.equipements||[]).forEach(e=>{if(equipStatus(e).cls==='metrologyBad')c.expiredEq++});
  $('qualitySummary').innerHTML=[['Fiches à contrôler',c.control],['Fiches validées',c.valid],['NC ouvertes',c.openNC],['NC critiques',c.criticalNC],['Équipements expirés',c.expiredEq]].map(x=>`<div class="qualityStat"><div class="k">${x[0]}</div><div class="v">${x[1]}</div></div>`).join('');
  renderNCList();renderAudit();
}
function renderQualityChecks(){
  const r=records.find(x=>x.id===val('qualityRecord'));const h=$('qualityChecks');if(!r){$('qualityStatus').value='';h.innerHTML='';return}$('qualityStatus').value=r.lifecycle?.status||'À contrôler';const checks=qualityChecksFor(r);h.innerHTML=checks.map(x=>`<div class="qualityCheck ${x.ok?'ok':(x.warn?'warn':'bad')}">${qEscape(x.label)}</div>`).join('');
}
$('qualityRecord').onchange=renderQualityChecks;
$('qualityControl').onclick=async()=>{const id=val('qualityRecord');const r=records.find(x=>x.id===id);if(!r)return toast('Sélectionnez une fiche');const now=new Date().toISOString();r.lifecycle={...(r.lifecycle||{}),status:'À contrôler',updatedAt:now,updatedBy:val('qualityValidator')||qActor(),validationComment:val('qualityValidationComment')||''};r.lifecycle.integrityHash=await sha256(integrityPayload(r));saveLS(LS,records);await audit('RETOUR_A_CONTROLER',id,{comment:r.lifecycle.validationComment});renderQuality();renderQualityChecks();toast('Fiche remise à contrôler');};
$('qualityValidate').onclick=async()=>{const id=val('qualityRecord');const r=records.find(x=>x.id===id);if(!r)return toast('Sélectionnez une fiche');const name=val('qualityValidator').trim();const checks=qualityChecksFor(r);if(!name)return toast('Nom du validateur requis');
  // Seuls les contrôles critiques bloquent. Les avertissements (mesure non réalisée, délai, écart
  // GPS…) doivent être justifiés dans le commentaire de validation. Auparavant tout avertissement
  // bloquait : aucune fiche EL, par exemple, ne pouvait être validée.
  const failed=checks.filter(c=>!c.ok),critical=failed.filter(c=>(c.level||'critical')==='critical'),warn=failed.filter(c=>c.level==='warning');
  if(critical.length){toast('Validation bloquée : '+critical.length+' contrôle(s) critique(s) non satisfait(s)');renderQualityChecks();return}
  if(warn.length&&!val('qualityValidationComment').trim()){toast('Justifiez dans le commentaire de validation les '+warn.length+' point(s) signalé(s) en orange');renderQualityChecks();$('qualityValidationComment')?.focus();return}const now=val('qualityValidationDate')?new Date(val('qualityValidationDate')).toISOString():new Date().toISOString();
  // Date de modification = heure réelle de la validation (et non la date de validation saisie, qui peut être
  // antérieure à la dernière modification : la synchronisation prenait alors la fiche validée pour la plus
  // ancienne et créait une copie de conflit)
  r.lifecycle={...(r.lifecycle||{}),status:'Validée',validatedAt:now,validatedBy:name,validationComment:val('qualityValidationComment'),updatedAt:new Date().toISOString(),updatedBy:name};r.lifecycle.integrityHash=await sha256(integrityPayload(r));saveLS(LS,records);await audit('VALIDATION_FICHE',id,{validator:name,comment:r.lifecycle.validationComment});renderQuality();renderQualityChecks();toast('Fiche validée ✓');};
$('qualityReject').onclick=async()=>{const id=val('qualityRecord');const r=records.find(x=>x.id===id);if(!r)return toast('Sélectionnez une fiche');const name=val('qualityValidator').trim();if(!name)return toast('Nom du validateur requis');const now=new Date().toISOString();r.lifecycle={...(r.lifecycle||{}),status:'Rejetée',validatedAt:now,validatedBy:name,validationComment:val('qualityValidationComment'),updatedAt:now,updatedBy:name};r.lifecycle.integrityHash=await sha256(integrityPayload(r));saveLS(LS,records);await audit('REJET_FICHE',id,{validator:name,comment:r.lifecycle.validationComment});renderQuality();renderQualityChecks();toast('Fiche rejetée');};

/* --- Non-conformités --- */
$('addNC').onclick=async()=>{const recordId=val('ncRecord');const desc=val('ncDescription').trim();if(!recordId||!desc)return toast('Fiche et description de l’écart requis');const n={id:Date.now()+'_'+Math.random().toString(36).slice(2,6),recordId,category:val('ncCategory'),severity:val('ncSeverity'),status:val('ncStatus'),responsible:val('ncResponsible'),dueDate:val('ncDueDate'),description:desc,immediate:val('ncImmediate'),corrective:val('ncCorrective'),createdAt:new Date().toISOString(),createdBy:qActor()};custom.nonConformites.push(n);saveLS(LSC,custom);await audit('CREATION_NON_CONFORMITE',recordId,{id:n.id,severity:n.severity,category:n.category});['ncResponsible','ncDueDate','ncDescription','ncImmediate','ncCorrective'].forEach(id=>setField(id,''));renderQuality();toast('Non-conformité enregistrée');};
function renderNCList(){const h=$('ncList');if(!h)return;const arr=(custom.nonConformites||[]).slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));h.innerHTML=arr.length?arr.map(n=>{const r=records.find(x=>x.id===n.recordId);return `<div class="listcard"><div class="listtop"><div><b>${qEscape(n.severity)} — ${qEscape(n.category)}</b><div class="meta">${qEscape(r?.station||'Fiche supprimée')} · ${qEscape(n.status)} · ${qEscape(n.createdAt?.slice(0,16).replace('T',' '))}</div></div><button class="btn ${n.status==='Clôturée'?'ghost':'primary'} small" data-nc="${qEscape(n.id)}">${n.status==='Clôturée'?'Réouvrir':'Clôturer'}</button></div><div style="margin-top:6px;font-size:12px">${qEscape(n.description)}</div><div class="meta" style="margin-top:4px">Responsable : ${qEscape(n.responsible||'—')} · Échéance : ${qEscape(n.dueDate||'—')}</div></div>`}).join(''):'<div class="suiviEmpty">Aucune non-conformité enregistrée.</div>';h.querySelectorAll('[data-nc]').forEach(b=>b.onclick=async()=>{const n=custom.nonConformites.find(x=>x.id===b.dataset.nc);if(!n)return;n.status=n.status==='Clôturée'?'Ouverte':'Clôturée';n.closedAt=n.status==='Clôturée'?new Date().toISOString():'';n.closedBy=qActor();saveLS(LSC,custom);await audit(n.status==='Clôturée'?'CLOTURE_NON_CONFORMITE':'REOUVERTURE_NON_CONFORMITE',n.recordId,{id:n.id});renderQuality()})}

async function verifyAllIntegrity(){let ok=0,bad=0,light=0;for(const r of records){if(r._archived){light++;continue}const expected=await sha256(integrityPayload(r));if(r.lifecycle?.integrityHash===expected)ok++;else bad++}$('integrityResult').innerHTML=`<div class="banner ${bad?'danger':''}" style="margin:0">Empreintes vérifiées : <b>${ok}</b> OK · <b>${bad}</b> à contrôler`+(light?` · <b>${light}</b> fiche(s) allégée(s), non vérifiable(s) sans leurs photos (« Récupérer l’historique » les leur rend)`:'')+`.</div>`;await audit('VERIFICATION_INTEGRITE','',{ok,bad,allegees:light});renderAudit()}
$('runIntegrity').onclick=verifyAllIntegrity;
$('clearAuditView').onclick=renderQuality;
function renderAudit(){const h=$('auditBody');if(!h)return;const arr=(custom.auditTrail||[]).slice().reverse().slice(0,250);h.innerHTML=arr.length?arr.map(a=>`<tr><td>${qEscape((a.timestamp||'').replace('T',' ').slice(0,19))}</td><td>${qEscape(a.action)}</td><td>${qEscape((records.find(r=>r.id===a.recordId)?.station)||a.recordId||'—')}</td><td>${qEscape(a.actor)}</td><td>${qEscape(JSON.stringify(a.details||{}).slice(0,220))}</td></tr>`).join(''):'<tr><td colspan="5">Aucun évènement d’audit.</td></tr>'}

/* --- Export / import renforcés --- */
$('exportJSON').onclick=async()=>{await audit('EXPORT_JSON','',{records:records.length});saveLS(LSC,custom);download('sauvegarde_OEG_'+Date.now()+'.json',JSON.stringify({records,custom,version:20,exportedAt:new Date().toISOString()},null,2),'application/json')};
// Export CSV « à plat » : une ligne par fiche, avec les mesures in situ, les conditions (codes
// SANDRE), l'échantillonnage, le contrôle qualité, la traçabilité et la validation — auparavant
// 21 colonnes d'identification seulement, sans aucune mesure. Colonnes = union des champs des
// fiches exportées, dans un ordre stable (identification d'abord).
function flatRecordForCsv(r){
  const lc=r.lifecycle||{},si=r.stationInfo||{},i=r.insitu||{},o={};
  const put=(k,v)=>{if(v===undefined||v===null||typeof v==='object'&&!Array.isArray(v))return;o[k]=v===true?'Oui':v===false?'':v};
  const r2=v=>{const n=numOrNull(v);return n===null?(v??''):Math.round(n*100)/100};
  ['id','network','activity','bioOperation','session','station'].forEach(k=>put(k,r[k]??''));
  put('codeStation',si.code||si.code_bss||'');
  put('prelevementRealise',r.prelevementRealise||'Oui');
  ['date','heureDebut','heureFin','heurePassage','organisme','preleveurs','xTheorique','yTheorique','xTerrain','yTerrain','projection'].forEach(k=>put(k,r[k]??''));
  put('ecartM',numOrNull(String(r.ecartM||'').replace(/\s*m\s*$/,''))??''); // nombre (auparavant « 12.3 m »)
  ['methodRef','methodVersion','obs','comment','photoAnnexeObs'].forEach(k=>put(k,r[k]??''));
  put('status',lc.status||'');put('version',lc.version??'');put('validePar',lc.validatedBy||'');put('valideLe',lc.validatedAt||'');put('commentaireValidation',lc.validationComment||'');
  put('signataire',r.signName||'');put('boitier',r.insituBoitier||'');
  put('nonConformitesOuvertes',(custom.nonConformites||[]).filter(n=>String(n.recordId)===String(r.id)&&n.status!=='Clôturée').length);
  if(r.network==='EL'){
    const P=i.profondeurs||{},D=['surface','intermediaire','fond'];
    put('el_profondeurTotale',i.profondeur??'');D.forEach(d=>put('el_niveau_'+d,P[d]??''));
    Object.entries(i.params||{}).forEach(([k,d])=>{D.forEach(dd=>put('el_'+k+'_'+dd,(dd==='intermediaire'?(d?.intermediaire??d?.inter):d?.[dd])??''));put('el_'+k+'_sonde',d?.sonde??'')});
    const t=i.turbidite||{};[['surf','surface'],['inter','intermediaire'],['fond','fond']].forEach(([a,b])=>put('el_turb_'+b,r2(t[a]?.moyenne)));
  }else Object.entries(i).forEach(([k,d])=>{if(!d||typeof d!=='object'||Array.isArray(d))return;put('mes_'+k,k==='turb'?r2(d.moyenne??d.value):(d.value??''));put('mes_'+k+'_gmao',d.gmao??'');if(d.mode)put('mes_'+k+'_mode',d.mode)});
  // EL : anciennes fiches (libellés) exportées avec les codes SANDRE, comme les fiches récentes
  Object.entries(r.conditions||{}).forEach(([k,v])=>put('cond_'+k,r.network==='EL'&&typeof elLegacyValue==='function'?elLegacyValue(k,v):v));
  const s=r.sample||{},recv=list=>(Array.isArray(list)?list:[]).filter(x=>x&&(x.organisme||x.dateHeure)).map(x=>(x.organisme||'?')+(x.dateHeure?' ('+x.dateHeure+')':''));
  Object.entries(s).forEach(([k,v])=>{if(!Array.isArray(v)||v.every(x=>x===null||typeof x!=='object'))put('ech_'+k,v)});
  put('ech_recepteurs',recv(s.recepteurs));put('ech_esoRecepteurs',recv(s.esoRecepteurs));
  Object.entries(r.specific||{}).forEach(([k,v])=>put('spec_'+k,v));
  put('qc',r.qc||'');put('qcType',r.qcType||'');Object.entries(r.quality||{}).forEach(([k,v])=>put('qualite_'+k,v));
  Object.entries(r.sampleTrace||{}).forEach(([k,v])=>put('trace_'+k,v));
  return o;
}
window.flatRecordForCsv=flatRecordForCsv;

/* --- Export Excel : une fiche (onglet lisible Champ / Valeur + tableau d'une ligne) ou toutes les fiches --- */
const XL_LABELS={id:'Identifiant de la fiche',network:'Réseau',activity:'Activité',bioOperation:'Opération BIO',session:'Session / campagne',station:'Station',codeStation:'Code station',
  prelevementRealise:'Prélèvement réalisé',date:'Date',heureDebut:'Heure de début',heureFin:'Heure de fin',heurePassage:'Heure de passage',organisme:'Organisme préleveur',preleveurs:'Préleveur(s)',
  xTheorique:'X théorique',yTheorique:'Y théorique',xTerrain:'X terrain',yTerrain:'Y terrain',projection:'Projection',ecartM:'Écart GPS théorique ↔ terrain (m)',
  methodRef:'Méthode de référence',methodVersion:'Version de la méthode',obs:'Observations / motif du prélèvement non réalisé',comment:'Commentaire',photoAnnexeObs:'Observation inhabituelle (photos annexes)',
  status:'Statut',version:'Version de la fiche',validePar:'Validée par',valideLe:'Validée le',commentaireValidation:'Commentaire de validation',signataire:'Signataire',boitier:'Boîtier multiparamètre',
  nonConformitesOuvertes:'Non-conformités ouvertes',qc:'Contrôle qualité terrain',qcType:'Type de contrôle qualité',el_profondeurTotale:'EL — profondeur totale (m)'};
const XL_PARAMS={ph:'pH',temp:'Température de l’eau (°C)',cond:'Conductivité à 25 °C (µS/cm)',condus:'Conductivité (µS/cm)',condms:'Conductivité (mS/cm)',sal:'Salinité',o2mg:'Oxygène dissous (mg/L)',o2pc:'Saturation O₂ (%)',turb:'Turbidité (NTU)',air:'Température de l’air (°C)',redox:'Potentiel redox (mV)'};
const XL_DEPTH={surface:'surface',intermediaire:'intermédiaire',fond:'fond'};
function xlHuman(k){return String(k).replace(/([a-z])([A-Z0-9])/g,'$1 $2').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())}
function xlLabel(k){
  if(XL_LABELS[k])return XL_LABELS[k];
  const F=window.FIELD_LABELS_FR||{};let m;
  if((m=/^mes_([a-z0-9]+?)(?:_(gmao|mode))?$/.exec(k)))return 'Mesure — '+(XL_PARAMS[m[1]]||m[1])+(m[2]==='gmao'?' — code GMAO':m[2]==='mode'?' — mode':'');
  if((m=/^el_niveau_(\w+)$/.exec(k)))return 'EL — niveau de mesure '+(XL_DEPTH[m[1]]||m[1])+' (m)';
  if((m=/^el_turb_(\w+)$/.exec(k)))return 'EL — turbidité '+(XL_DEPTH[m[1]]||m[1])+' (NTU)';
  if((m=/^el_([a-z0-9]+)_(surface|intermediaire|fond|sonde)$/.exec(k)))return 'EL — '+(XL_PARAMS[m[1]]||m[1])+' — '+(m[2]==='sonde'?'sonde':XL_DEPTH[m[2]]);
  if((m=/^(cond|ech|spec|qualite|trace)_(.+)$/.exec(k))){
    const sect={cond:'Conditions',ech:'Échantillonnage',spec:'Données spécifiques',qualite:'Qualité',trace:'Traçabilité'}[m[1]];
    const lab=F[m[2]]||document.getElementById(m[2])?.closest('.field')?.querySelector(':scope > label')?.textContent?.trim()||xlHuman(m[2]);
    return sect+' — '+lab;
  }
  return xlHuman(k);
}
// Valeurs des mesures en nombres (et non en texte) pour Excel ; codes (station, GMAO, sonde) laissés en texte
function xlValue(k,v){
  if(Array.isArray(v))v=v.join(', ');
  if(typeof v==='string'&&/^(mes_|el_)/.test(k)&&!/_(gmao|sonde|mode)$/.test(k)){const n=numOrNull(v);if(n!==null)return n}
  return v??'';
}
async function exportExcel(list,fileBase){
  const flat=list.map(flatRecordForCsv),cols=[],seen=new Set();flat.forEach(o=>Object.keys(o).forEach(k=>{if(!seen.has(k)){seen.add(k);cols.push(k)}}));
  try{
    const X=await loadXlsx(),wb=X.utils.book_new();
    if(list.length===1){
      // Onglet lisible : une ligne par champ renseigné
      const rows=[['Champ','Valeur']].concat(cols.filter(c=>flat[0][c]!==''&&flat[0][c]!==undefined).map(c=>[xlLabel(c),xlValue(c,flat[0][c])]));
      const ws=X.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:48},{wch:60}];X.utils.book_append_sheet(wb,ws,'Fiche');
    }
    const table=[cols.map(xlLabel)].concat(flat.map(o=>cols.map(c=>xlValue(c,o[c]))));
    const wt=X.utils.aoa_to_sheet(table);wt['!cols']=cols.map(c=>({wch:Math.min(40,Math.max(10,xlLabel(c).length*0.9))}));
    X.utils.book_append_sheet(wb,wt,list.length===1?'Tableau':'Fiches');
    X.writeFile(wb,fileBase+'.xlsx');
    await audit('EXPORT_EXCEL',list.length===1?list[0].id:'',{records:list.length});
  }catch(e){
    // Sans connexion (bibliothèque Excel jamais chargée) : même tableau en CSV, qui s'ouvre dans Excel
    const rows=[cols.map(c=>csv(xlLabel(c))).join(';')];flat.forEach(o=>rows.push(cols.map(c=>csv(xlValue(c,o[c]))).join(';')));
    download(fileBase+'.csv','\ufeff'+rows.join('\r\n'),'text/csv;charset=utf-8');
    toast('Excel indisponible hors connexion : fichier CSV (s’ouvre dans Excel) téléchargé à la place');
  }
}
window.exportExcel=exportExcel;
function exportFicheExcel(f){return exportExcel([f],typeof ficheFileBase==='function'?ficheFileBase(f):'fiche_'+f.id)}
window.exportFicheExcel=exportFicheExcel;
if($('exportXLSX'))$('exportXLSX').onclick=()=>{if(!records.length)return toast('Aucune fiche à exporter');const d=new Date();exportExcel(records.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))),'fiches_OEG_'+d.toISOString().slice(0,10))};
$('exportCSV').onclick=async()=>{await audit('EXPORT_CSV','',{records:records.length});const flat=records.map(flatRecordForCsv),cols=[],seen=new Set();flat.forEach(o=>Object.keys(o).forEach(k=>{if(!seen.has(k)){seen.add(k);cols.push(k)}}));const rows=[cols.join(';')];flat.forEach(o=>rows.push(cols.map(c=>csv(o[c])).join(';')));download('fiches_OEG_'+Date.now()+'.csv','﻿'+rows.join('\n'),'text/csv;charset=utf-8')};

/* Import : conserver un historique et initialiser les nouvelles structures. */
// Gestionnaire unique du bouton "Importer JSON" (seul point d'entrée — ne pas en ajouter un
// second ailleurs, la dernière affectation à .onchange écraserait silencieusement les autres).
// Accepte soit une sauvegarde consolidée ({records:[...],custom:{...}}, export manuel ou
// sauvegarde automatique périodique), soit plusieurs fichiers individuels sélectionnés d'un
// coup (une fiche = un fichier, comme écrits dans le dossier local ou récupérés depuis Drive) —
// utile pour récupérer des fiches d'une ancienne version de l'appli après une mise à jour.
// Les fiches dont l'identifiant existe déjà sont mises à jour, les autres sont ajoutées ; le
// référentiel (équipements/opérateurs/stations) est fusionné via mergeCustomInto() plutôt
// qu'écrasé, pour ne jamais perdre de données déjà présentes sur cet appareil.
function ensureLifecycle(r){
  if(!r.lifecycle)r.lifecycle={status:'À contrôler',version:1,createdAt:r.savedAt||new Date().toISOString(),updatedAt:r.savedAt||new Date().toISOString()};
  return r;
}
$('importJSON').onchange=e=>{
  const files=[...e.target.files];
  if(!files.length)return;
  let imported=0,updated=0,older=0,same=0,fail=0,pending=files.length;
  // Une fiche déjà présente n'est remplacée que par une version PLUS RÉCENTE (date de dernière
  // modification). Auparavant le dernier fichier lu l'emportait : restaurer un dossier contenant
  // plusieurs versions, ou importer une ancienne sauvegarde, écrasait la bonne version.
  const importOne=r=>{
    ensureLifecycle(r);
    const idx=records.findIndex(x=>x.id===r.id);
    if(idx===-1){records.push(r);imported++;return}
    const cur=records[idx];
    if(JSON.stringify(stableObj(cur))===JSON.stringify(stableObj(r))){same++;return}
    if(recordStamp(r)>recordStamp(cur)){records[idx]=r;updated++}else older++;
  };
  const finish=async()=>{
    saveLS(LS,records);saveLS(LSC,custom);
    await audit('IMPORT_JSON','',{nouvelles:imported,misesAJour:updated,echecs:fail});
    renderOperators();renderEquipment();renderOrgOptions();renderPre();updateCount();renderList();renderQuality();
    if($('suivi')?.classList.contains('active'))renderSuivi();
    e.target.value='';
    toast(`Import terminé : ${imported} nouvelle(s) fiche(s), ${updated} mise(s) à jour`+(older?`, ${older} version(s) plus ancienne(s) ignorée(s) (la tablette a plus récent)`:'')+(fail?`, ${fail} fichier(s) non reconnu(s)`:'')+' ✓');
  };
  files.forEach(f=>{
    const fr=new FileReader();
    fr.onload=()=>{
      try{
        const d=JSON.parse(fr.result);
        if(Array.isArray(d.records)){
          d.records.forEach(importOne);
          if(d.custom)mergeCustomInto(custom,d.custom);
        }else if(d&&d.id&&d.network){
          importOne(d);
        }else if(d&&(d.type==='referentiel_operateurs_equipements_stations'||d.type==='qualite_audit_non_conformites')){
          // fichiers « _referentiel… » et « _qualite… » du dossier de sauvegarde / de Drive
          mergeCustomInto(custom,d);
        }else{fail++}
      }catch(err){fail++}
      if(--pending===0)finish();
    };
    fr.onerror=()=>{fail++;if(--pending===0)finish()};
    fr.readAsText(f);
  });
};

/* --- Liste des fiches : statut + métrologie + NC ouvertes --- */
// Dates de création et de dernière modification d'une fiche : elles départagent deux versions d'une même
// fiche venues de deux tablettes (la synchronisation garde la plus récente, l'autre en copie de conflit).
function stampText(iso){if(!iso)return '—';const d=new Date(iso);return isNaN(d)?String(iso):d.toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function recordDatesHtml(f){
  const l=f.lifecycle||{},created=l.createdAt||f.savedAt,updated=recordStamp(f);
  return `<div class="meta recDates">Créée le ${qEscape(stampText(created))}${updated&&updated!==created?` · <b>modifiée le ${qEscape(stampText(updated))}</b>`:''}${l.updatedBy?` par ${qEscape(l.updatedBy)}`:''}</div>`;
}
window.recordDatesHtml=recordDatesHtml;
// Liste des fiches (onglet Fiches) : recherche, carte par fiche et ses actions
function listSearchText(x){return [x.station,x.stationInfo?.code,x.network,x.activity,x.session,x.date,(x.preleveurs||[]).join(' '),x.organisme,x.signName,x.obs,x.comment,x.lifecycle?.status,x.id].join(' ').toLowerCase()}
function listHours(f){return f.prelevementRealise==='Non'?'passage '+(f.heurePassage||f.heureDebut||''):(f.heureDebut||'')+'–'+(f.heureFin||'')}
function listConflictHtml(f){
  if(!f.conflict)return '';
  const o=records.find(x=>x.id===f.conflict.originalId),a=recordStamp(f),b=o?recordStamp(o):'';
  const origine=o?'modifiée le '+qEscape(stampText(b))+(b>a?' (plus récente)':a>b?' (plus ancienne)':''):'introuvable';
  return `<div class="meta" style="margin-top:5px;color:var(--red);font-weight:800">${icone('alerte')} Copie de conflit (version ${qEscape(f.conflict.origine||'')}, détectée le ${qEscape(new Date(f.conflict.detectedAt).toLocaleString('fr-FR'))}) — cette copie : modifiée le ${qEscape(stampText(a))} ; fiche d’origine : ${origine}. Comparez, gardez la bonne et supprimez l’autre.</div>`;
}
function listCardHtml(f){
  const st=f.lifecycle?.status||'À contrôler',nc=openNCsFor(f.id).length;
  return `<div class="listtop"><div><div class="listname">${qEscape(f.station)}</div>`
    +`<div class="meta">${qEscape(f.network)} · ${qEscape(f.activity||'')}${f.network==='BIO'&&f.bioOperation?' · '+qEscape(f.bioOperation):''} · ${qEscape(f.date||'')} · ${qEscape(listHours(f))}</div></div>`
    +`<span class="badge">${qEscape(st)}</span></div>`
    +(f.prelevementRealise==='Non'?'<div class="meta" style="margin-top:5px;color:var(--red);font-weight:800">'+icone('interdit')+' Prélèvement non réalisé</div>':'')
    +`<div class="meta" style="margin-top:5px">${nc?icone('alerte')+` ${nc} NC ouverte(s)`:icone('coche')+' Aucune NC ouverte'} · Version ${qEscape(f.lifecycle?.version||1)}</div>`
    +recordDatesHtml(f)+listConflictHtml(f)
    +'<div class="actions" style="margin-top:8px"><button class="btn ghost small" data-a="edit">'+icone('crayon')+' Modifier</button><button class="btn ghost small" data-a="dup">'+icone('dupliquer')+' Dupliquer</button><button class="btn danger small" data-a="del">'+icone('corbeille')+' Supprimer</button><button class="btn ghost small" data-a="xls">'+icone('tableur')+' Excel</button></div>';
}
const LIST_ACTIONS={
  edit:f=>{loadRecord(f.id);showTab('new');window.scrollTo(0,0)},
  // Dupliquer : même contenu, nouvelle fiche (ni signature ni lien avec la fiche d'origine)
  dup:f=>{LIST_ACTIONS.edit(f);state.editing=null;state.signature=null;state.signature2=null;if(window.syncCanvases)syncCanvases();$('save').textContent='Enregistrer la fiche'},
  del:async f=>{
    if(!confirm('Supprimer cette fiche ?'))return;
    records=records.filter(x=>x.id!==f.id);saveLS(LS,records);
    if(window.clearEditDraft)window.clearEditDraft(f.id);
    await audit('SUPPRESSION_FICHE',f.id,{station:f.station,network:f.network});
    updateCount();renderList();renderQuality();if($('suivi')?.classList.contains('active'))renderSuivi();
  },
  xls:f=>exportFicheExcel(f)
};
function renderList(){
  const q=val('search').toLowerCase(),h=$('records');
  let arr=records.slice().sort((a,b)=>(b.savedAt||'').localeCompare(a.savedAt||''));
  if(q)arr=arr.filter(x=>listSearchText(x).includes(q));
  if(!arr.length){h.innerHTML='<div class="empty">Aucune fiche enregistrée.</div>';return}
  h.innerHTML='';
  arr.forEach(f=>{
    const d=document.createElement('div');d.className='listcard';d.innerHTML=listCardHtml(f);
    d.querySelectorAll('button[data-a]').forEach(b=>b.onclick=()=>LIST_ACTIONS[b.dataset.a](f));
    h.appendChild(d);
  });
}

/* --- Qualité : configuration persistante --- */
['qualityMethodRef','qualityMethodVersion','qualityInterlab','qualityMaterialRef'].forEach(id=>{
  $(id).oninput=()=>{custom.qualityConfig[id]=val(id);saveLS(LSC,custom)};
});
function loadQualityConfig(){Object.entries(custom.qualityConfig||{}).forEach(([k,v])=>{if($(k))$(k).value=v||''})}

/* --- Onglet Qualité --- */
document.querySelector('.tab[data-tab="quality"]').addEventListener('click',()=>{renderQuality();loadQualityConfig();});

/* Initialisation finale */
renderOperators();renderEquipment();renderQuality();loadQualityConfig();