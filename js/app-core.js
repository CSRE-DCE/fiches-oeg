const $=id=>document.getElementById(id), val=id=>($(id)?.value||'');

const LS='oeg_field_v7';
const LSC='oeg_custom_v7';
// Préleveurs proposés pour l'Office de l'Eau de Guyane, dans l'ordre d'affichage
const OEG_PRELEVEURS=['PF','SM','ML','AA'];
// Anciens préleveurs OEG : plus proposés, mais toujours reconnus sur les fiches existantes (contrôle qualité)
const OEG_PRELEVEURS_HISTO=[...OEG_PRELEVEURS,'MG','MB'];
const PRELEVEURS_BY_ORG={HYDRECO:['DB','NB','EV','ER','YK','FC','HL','NG','GQ','FCh'],NBC:['ML','FD','FR','JN','RC'],DGTM:['OPC','MM']};
const PRELEVEUR_ORGS=Object.keys(PRELEVEURS_BY_ORG);

function load(key,fallback){
  try{const v=localStorage.getItem(key); return v?JSON.parse(v):fallback}catch(e){return fallback}
}
// ---- Stockage des fiches dans IndexedDB ----
// localStorage est plafonné à ~5 Mo par le navigateur : avec les photos, une tablette saturait
// après 5 à 10 fiches. Les fiches (clé LS) et le brouillon sont donc stockés dans IndexedDB,
// qui dispose de centaines de Mo. localStorage ne sert plus qu'aux petits réglages (référentiel,
// configuration de synchronisation...). Si IndexedDB est indisponible (navigateur très ancien,
// navigation privée restrictive), l'appli continue de fonctionner sur localStorage comme avant.
const OEGStore=(()=>{
  const DB_NAME='oeg-data-db',STORE='kv';
  let dbPromise=null;
  function open(){
    if(dbPromise)return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('no-idb'));return}
      const req=indexedDB.open(DB_NAME,1);
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=null};resolve(db)};
      req.onerror=()=>reject(req.error);
      req.onblocked=()=>reject(new Error('idb-blocked'));
    });
    dbPromise.catch(()=>{dbPromise=null});
    return dbPromise;
  }
  function run(mode,fn){
    return open().then(db=>new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,mode);let result;
      const req=fn(tx.objectStore(STORE));
      req.onsuccess=()=>{result=req.result};
      tx.oncomplete=()=>resolve(result);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error||new Error('idb-abort'));
    }));
  }
  return {
    get:key=>run('readonly',st=>st.get(key)),
    set:(key,value)=>run('readwrite',st=>st.put(value,key)),
    del:key=>run('readwrite',st=>st.delete(key))
  };
})();
window.OEGStore=OEGStore;

// 'pending' : chargement IndexedDB en cours (aucune écriture des fiches tant qu'il n'est pas
// terminé, sinon une liste encore vide écraserait les fiches stockées) ; 'idb' : fiches dans
// IndexedDB ; 'ls' : repli sur localStorage.
let recordsBackend='pending';
let recordsWriteValue=null,recordsWriteQueued=false,recordsWriteChain=Promise.resolve(true);
function persistRecords(valeur){
  recordsWriteValue=valeur;
  if(recordsWriteQueued)return recordsWriteChain; // une écriture est déjà prévue : elle prendra la dernière valeur
  recordsWriteQueued=true;
  recordsWriteChain=recordsWriteChain.then(()=>{
    recordsWriteQueued=false;
    return OEGStore.set(LS,recordsWriteValue).then(()=>true);
  }).catch(()=>{
    recordsWriteQueued=false;
    toast('⚠️ La sauvegarde des fiches sur cet appareil a échoué (stockage plein ou indisponible). Exportez vos fiches en JSON (onglet Données) sans attendre.');
    return false;
  });
  return recordsWriteChain;
}

function saveLS(key,valeur){
  if(key===LS)setTimeout(()=>window.dispatchEvent(new Event('oeg:records-changed')),0);
  if(key===LS&&recordsBackend!=='ls'){
    // Fiches : écriture asynchrone dans IndexedDB (dans l'ordre des appels). Pendant le
    // chargement initial, l'écriture est reportée : la fusion de fin de chargement enregistrera
    // tout (voir recordsReady ci-dessous).
    if(recordsBackend==='idb')persistRecords(valeur);
    if(recordsBackend==='idb'&&window.OEGSync)window.OEGSync.notifyChange();
    return true;
  }
  try{
    localStorage.setItem(key,JSON.stringify(valeur));
    if((key===LS||key===LSC)&&window.OEGSync)window.OEGSync.notifyChange();
    return true;
  }catch(e){
    // Le stockage du navigateur a une limite (souvent 5 à 10 Mo) — les photos, même
    // compressées, peuvent la faire atteindre après plusieurs fiches. Sans ce
    // traitement, l'erreur passait inaperçue et la sauvegarde échouait silencieusement :
    // la fiche (et ses photos) semblait enregistrée alors qu'elle ne l'était pas.
    toast('⚠️ Stockage plein — la sauvegarde a échoué. Exportez vos fiches en JSON (onglet Données) puis supprimez d’anciennes fiches pour libérer de la place.');
    return false;
  }
}
function escapeHTML(v){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;')}
function toast(t){let x=document.createElement('div');x.className='toastOeg';x.setAttribute('role','status');x.textContent=t;x.style.cssText='position:fixed;left:50%;bottom:92px;transform:translateX(-50%);background:#08477e;color:#fff;padding:10px 16px;border-radius:24px;z-index:9999;font-weight:800;font-size:13px';document.body.appendChild(x);setTimeout(()=>x.classList.add('sort'),1950);setTimeout(()=>x.remove(),2200)}

// ---- Impression fidèle de la fiche terrain ----
// Un champ <input>/<select>/<textarea> imprimé est rogné à sa largeur/hauteur visible : une valeur
// longue (nom d'appareil, commentaire, date) ou un champ étroit de tableau peut donc "disparaître"
// à l'impression. Avant d'imprimer, on ajoute à côté de chaque champ un texte brut (.printVal)
// contenant sa valeur complète, et on masque le champ lui-même (CSS @media print : .printHidden).
// Ces textes sont invisibles à l'écran ; ils sont reconstruits à chaque impression (aucun risque
// de valeur périmée), et laissés en place ensuite car l'événement "afterprint" n'est pas fiable
// sur toutes les tablettes (retirer le contenu trop tôt viderait l'aperçu d'impression).
function printType(el){return String(el.type||(el.getAttribute&&el.getAttribute('type'))||'').toLowerCase()}
function printFormatValue(el){
  if(el.tagName==='SELECT'){const o=el.options[el.selectedIndex];return o&&el.value!==''?o.text:''}
  const v=el.value||'';
  if(printType(el)==='date'&&/^\d{4}-\d{2}-\d{2}$/.test(v)){const [y,m,d]=v.split('-');return d+'/'+m+'/'+y}
  if(printType(el)==='datetime-local'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)){const [dt,tm]=v.split('T');const [y,m,d]=dt.split('-');return d+'/'+m+'/'+y+' '+tm.slice(0,5)}
  return v;
}
function preparePrint(){
  /* Certaines cartes de la fiche (prélèvement, site, mesures in situ, observations, signature) sont des enfants directs de <body>, hors de #new : on parcourt donc tout le document, hors onglets non actifs, en-tête et barre d'actions. */
  const root=document.body;if(!root)return;
  root.querySelectorAll('.printVal').forEach(n=>n.remove());
  root.querySelectorAll('.printHidden').forEach(n=>n.classList.remove('printHidden'));
  ['input','select','textarea'].forEach(tag=>root.querySelectorAll(tag).forEach(el=>{
    if(['radio','checkbox','file','hidden','button','submit'].includes(printType(el)))return;
    if(el.closest('.hide,.top,.btnbar,.tabs,#oegErrorBox,.view:not(#new)'))return;
         if(el.style&&el.style.display==='none')return;
    const span=document.createElement('span');
    span.className='printVal';
    span.textContent=printFormatValue(el);
    if(el.parentNode)el.parentNode.insertBefore(span,el.nextSibling||null);
    el.classList.add('printHidden');
  }));
}
window.preparePrint=preparePrint;
window.addEventListener('beforeprint',preparePrint);

// Met en évidence (bordure/fond vert clair) les champs remplis dans la fiche en cours, pour
// repérer d'un coup d'œil ce qui reste à saisir. Fonctionne pour tous les types de champs
// (texte, nombre, date, select, textarea, case à cocher, bouton radio).
function isFieldFilled(field){
  const inputs=[...field.querySelectorAll('input,select,textarea')];
  if(!inputs.length)return false;
  return inputs.some(x=>{
    if(x.type==='file')return false;
    if(x.type==='radio'||x.type==='checkbox')return x.checked;
    return (x.value||'').trim()!=='';
  });
}
/* Les cartes de la fiche (prélèvement, site, mesures in situ, observations, signature) sont des enfants directs de <body>, hors de #new : on considère donc "dans la fiche" tout champ hors des autres onglets. */
function inFiche(f){return !f.closest('.view:not(#new),.top,.btnbar,.tabs,#oegErrorBox')}
// Vide tous les champs de la fiche (y compris les cartes hors de #new), sans toucher à la valeur
// des cases à cocher / boutons radio (on les décoche seulement).
function clearFicheFields(){
  formLoadSeq++; // annule une réapplication différée en attente (fiche précédente)
  document.querySelectorAll('input,textarea,select').forEach(e=>{
    if(!inFiche(e)||e.closest('#endOfDayCard')||e.type==='file')return;
    if(e.type==='radio'||e.type==='checkbox'){e.checked=false;return}
    e.value='';
  });
  if(window.compBio)window.compBio.refresh(); // pastilles de la rubrique 7 et parties des compartiments
}
window.clearFicheFields=clearFicheFields;
// Mémorise la valeur brute de TOUS les champs de la fiche (filet de sécurité enregistré avec la
// fiche dans formValues) : un champ qui n'est pas repris par collectRecord/loadRecord (oubli,
// nom différent, champ ajouté plus tard) n'est ainsi plus perdu quand on modifie la fiche.
let formLoadSeq=0;
const SNAPSHOT_SKIP=new Set(['station','session','activity','bioOperation','org','projection','crtRecord']);
function snapshotForm(){
  const v={},c={};
  document.querySelectorAll('input,select,textarea').forEach(e=>{
    if(!inFiche(e)||e.closest('#endOfDayCard')||e.type==='file'||e.type==='button'||SNAPSHOT_SKIP.has(e.id))return;
    if(e.type==='radio'){if(e.checked&&e.name)c['r:'+e.name]=e.value;return}
    if(e.type==='checkbox'){if(e.checked&&(e.id||e.name))c['c:'+(e.id||(e.name+'='+e.value))]=true;return}
    if(e.id&&e.value!=='')v[e.id]=e.value;
  });
  return {v,c};
}
function applyFormSnapshot(s){
  if(!s||typeof s!=='object')return;
  Object.entries(s.v||{}).forEach(([id,value])=>{
    const e=$(id);if(!e||!inFiche(e)||SNAPSHOT_SKIP.has(id)||e.type==='file'||e.value!=='')return;
    if(e.tagName==='SELECT'){setSelectKeep(e,value);return}
    e.value=value;
  });
  Object.keys(s.c||{}).forEach(k=>{
    if(k.startsWith('r:')){
      const group=[...document.getElementsByName(k.slice(2))].filter(inFiche);
      if(!group.length||group.some(r=>r.checked))return;
      const t=group.find(r=>r.value===s.c[k]);if(t){t.checked=true;t.dispatchEvent(new Event('change',{bubbles:true}))}
    }else if(k.startsWith('c:')){
      const key=k.slice(2);let e=$(key);
      if(!e&&key.includes('=')){const i=key.indexOf('=');e=[...document.getElementsByName(key.slice(0,i))].find(x=>x.value===key.slice(i+1))}
      if(e&&inFiche(e)&&!e.checked){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}
    }
  });
}
window.snapshotForm=snapshotForm;
function markFilledFields(){
  document.querySelectorAll('.field').forEach(f=>{if(inFiche(f))f.classList.toggle('filled',isFieldFilled(f))});
}
const _fillEvt=e=>{const f=e.target.closest?.('.field');if(f&&inFiche(f))f.classList.toggle('filled',isFieldFilled(f))};
document.addEventListener('input',_fillEvt);
document.addEventListener('change',_fillEvt);
// Filet de sécurité : couvre les valeurs posées par du code (chargement d'une fiche, calculs
// automatiques...) qui ne déclenchent pas d'événement "input"/"change".
if(typeof setInterval==='function')setInterval(()=>{const n=$('new');if(n&&n.classList.contains('active')){markFilledFields();fitCanvases()}},1500);
if(typeof MutationObserver==='function'){
  new MutationObserver(()=>markFilledFields()).observe(document.body,{childList:true,subtree:true});
}

let records=load(LS,load('oeg_field_v3',[]));

// Date de dernière modification d'une fiche (création, modification, contrôle, validation...).
function recordStamp(r){return String(r?.lifecycle?.updatedAt||r?.savedAt||'')}

// Chargement des fiches depuis IndexedDB + migration automatique depuis localStorage.
// Au premier lancement de cette version, les fiches encore dans localStorage sont copiées
// dans IndexedDB ; elles ne sont retirées de localStorage qu'après relecture et vérification
// de la copie. Si une même fiche existe des deux côtés, la plus récente est conservée.
const recordsReady=(async()=>{
  let stored;
  try{stored=await OEGStore.get(LS)}
  catch(e){recordsBackend='ls';return false} // IndexedDB indisponible : on reste sur localStorage
  const merged=new Map();
  (Array.isArray(stored)?stored:[]).forEach(r=>{if(r&&r.id)merged.set(r.id,r)});
  // "records" contient ici les fiches lues dans localStorage au démarrage (anciennes données à
  // migrer) et celles éventuellement créées pendant le chargement.
  (Array.isArray(records)?records:[]).forEach(r=>{
    if(!r||!r.id)return;
    const prev=merged.get(r.id);
    if(!prev||recordStamp(r)>=recordStamp(prev))merged.set(r.id,r);
  });
  const all=[...merged.values()];
  all.forEach(r=>{
    if(r.session==='S6 - Mars 2027 (saison des pluies)')r.session='S6 - Mars 2027 (petit été de mars)';
    if(!r.lifecycle)r.lifecycle={status:'À contrôler',version:1,createdAt:r.savedAt||new Date().toISOString(),updatedAt:r.savedAt||new Date().toISOString()};
    if(!r.lifecycle.status)r.lifecycle.status='À contrôler';
    if(!Array.isArray(r.auditRefs))r.auditRefs=[];
  });
  records=all;
  try{
    await OEGStore.set(LS,all);
    const check=await OEGStore.get(LS);
    if(!Array.isArray(check)||check.length!==all.length)throw new Error('verification');
  }catch(e){
    recordsBackend='ls'; // écriture impossible : on garde localStorage, rien n'est supprimé
    toast('⚠️ Stockage étendu indisponible : les fiches restent dans le stockage limité du navigateur.');
    return false;
  }
  recordsBackend='idb';
  // Copie vérifiée : on libère localStorage (les anciennes clés ne sont plus lues).
  try{localStorage.removeItem(LS);localStorage.removeItem('oeg_field_v3')}catch(e){}
  if(typeof updateCount==='function')updateCount();
  if(typeof renderList==='function')renderList();
  if(typeof renderQuality==='function')try{renderQuality()}catch(e){}
  if(typeof renderDashboard==='function'&&$('dashboard')?.classList.contains('active'))try{renderDashboard()}catch(e){}
  if(typeof renderSuivi==='function'&&$('suivi')?.classList.contains('active'))try{renderSuivi()}catch(e){}
  if(window.OEGSync)window.OEGSync.notifyChange();
  window.dispatchEvent(new Event('oeg:records-changed'));
  return true;
})();
window.OEGRecordsReady=recordsReady;
let custom=load(LSC,load('oeg_custom_v3',{preleveurs:[],stations:[],equipements:[]}));
custom.preleveurs=(custom.preleveurs||[]).map(o=>typeof o==='string'?{nom:o,prenom:'',organisme:o==='PF'||o==='AA'||o==='SM'||o==='ML'||o==='MG'||o==='MB'?'Office de l\'Eau de Guyane':'',legacy:true}:o);
custom.stations=custom.stations||[];
// Clé des informations d'accès d'une station : son code, ou son nom quand elle n'a pas de code (« Non défini »
// pour une station ajoutée sans code — toutes partageaient auparavant la même fiche d'accès)
function accessKey(x){const c=x&&x.code;return (c&&c!=='Non défini')?String(c):String(x&&x.nom||'')}
(function(){const a=custom.stationAccess;if(!a||!a['Non défini'])return;const nc=(custom.stations||[]).filter(s=>!s.code||s.code==='Non défini');
  if(nc.length===1&&!a[nc[0].nom]){a[nc[0].nom]=a['Non défini'];delete a['Non défini']}})(); // une seule station sans code : sa fiche d'accès lui est rendue
custom.equipements=custom.equipements||[];

let state={network:null,activity:null,bioOperation:null,session:null,station:null,editing:null,preleveurs:[],photos:[],draw:null,signature:null,signature2:null};

const NETWORKS=[
  ['RCO','RCO'],
  ['BIO','BIO'],
  ['ESO','ESO'],
  ['Chimie','Chimie'],
  ['EL','EL']
];

function netLabel(n){return ({RCO:'RCO',BIO:'BIO',ESO:'ESO',Chimie:'Chimie ESC',EL:'EL — suivi littoral'})[n]||n}
// Nom des documents d'une fiche terrain (fichiers enregistrés dans le dossier / sur Drive, PDF imprimé) :
// FT_Réseau-marché_année_session_station, ex. FT_RCO_2026_S1_Affluent_crique_Ineri
function fichePart(s,max){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,max||50).replace(/_+$/,'')}
function ficheFileBase(r){
  let marche='';try{const st=r?.stationInfo||(typeof stations==='function'?stations().find(x=>x.nom===r?.station):null);marche=st&&typeof meta==='function'?meta(st).m:''}catch(e){}
  const reseau=[fichePart(r?.network,12)||'Reseau',fichePart(marche,30)].filter(Boolean).join('-');
  const annee=(/^\d{4}/.exec(String(r?.date||''))||/^\d{4}/.exec(String(r?.savedAt||''))||['AAAA'])[0];
  const ses=(/^\s*(S\d+)/i.exec(String(r?.session||''))||[])[1];
  const session=ses?ses.toUpperCase():(fichePart(r?.session,16)||'SansSession');
  return ['FT',reseau,annee,session,fichePart(r?.station,60)||'Station'].join('_')+(r?.conflict?'_conflit':'');
}
window.ficheFileBase=ficheFileBase;

/* Icônes des moyens de transport, partagées par la carte, l'itinéraire, l'éditeur d'accès et le CRT. */
const TRANSPORT_ICONS={
  'Voiture':'voiture',
  '4x4':'toutterrain',
  'Véhicule tout-terrain':'toutterrain',
  'À pied':'pied',
  'Bateau motorisé':'bateau',
  'Bateau motorisé / pirogue':'pirogue',
  'Canoë / kayak':'pirogue',
  'Avion':'avion',
  'Autre':'repere'
};
function transportIcon(mode){return icone(TRANSPORT_ICONS[mode]||'repere')}
function transportLabel(mode){return transportIcon(mode)+' '+mode}

const RCO_SESSION_IA = 'S1 - Octobre 2026';
const RCO_COMBINED_ACTIVITY = 'Eau / Sédiments / IA / Diatomées';
const BIO_EAU_ACTIVITY = 'Eau dans le cours d’eau';
const BIO_OPERATIONS = ['PC+IA','PC+IA+ADNe','PC+IA+Phyto'];
const activities=(n,session=state.session)=>{
  if(n==='BIO') return [BIO_EAU_ACTIVITY];
  if(n==='RCO') return [RCO_COMBINED_ACTIVITY];
  return [];
};
const sessions=n=>{
  if(n==='RCO') return ['S1 - Octobre 2026','S2 - Décembre 2026','S3 - Février 2027','S4 - Avril 2027'];
  if(n==='BIO') return ['Campagne biologique 2026'];
  if(n==='ESO') return ['Juillet 2026','Novembre 2026'];
  if(n==='Chimie') return ['S1 - Sept.26','S2 - Déc.26','S3 - Fév.27','S4 - Juin.27'];
  if(n==='EL') return DATA.EL_SESSIONS.map(x=>x.label);
  return [];
};

function uniqueByCode(arr){
  const m=new Map();
  arr.forEach(s=>{
    const k=s.code||s.code_bss||s.nom;
    if(!m.has(k)) m.set(k,{...s});
  });
  return [...m.values()];
}

/* ==================== Import programme de marché (Excel) ==================== */
custom.stationOverrides=custom.stationOverrides||{};
function applyStationOverrides(){
  Object.entries(custom.stationOverrides||{}).forEach(([arrName,rows])=>{
    if(!Array.isArray(DATA[arrName]))return;
    const key=arrName==='ESO'?'code_bss':'code';
    rows.forEach(row=>{
      const idx=DATA[arrName].findIndex(s=>String(s[key])===String(row[key]));
      if(idx>=0)DATA[arrName][idx]=Object.assign({},DATA[arrName][idx],row);
      else DATA[arrName].push(row);
    });
  });
}
applyStationOverrides();

const MI_FIELD_LABELS={code:'Code station',nom:'Nom',x:'X',y:'Y',bv:'Bassin versant',pressions:'Pressions',statut:'Statut',
  reseau:'Réseau',annee:'Année',prestataire:'Prestataire',diat:'Diatomées (Diat)',ia:'Invertébrés aquatiques (IA)',ichtyo:'Ichtyofaune',saDiat:'Substrats artificiels Diat',pezsml:'PEZSML (S.O.S.)'};
// Programme de l'année (compartiments prévus par station) : gardé à part, toutes années confondues
// (custom.programme, une ligne par station et par année) ; il décide des questions proposées sur la fiche.
const MI_PROG_FIELDS=['reseau','annee','prestataire','diat','ia','ichtyo','saDiat','pezsml'];
const MI_HEADER_HINTS={code:['code','cs station','identite'],nom:['nom','station'],x:['x'],y:['y'],bv:['bassin','bv'],pressions:['pression'],statut:['statut']};
function miGuessField(header){
  const h=(header||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  // Colonnes du programme d'abord (« Ichtyo » contient un « y », « Diat » un « ia »…)
  const t=h.trim();
  if(/^(sa|substrats? artificiels?)\b.*diat/.test(t))return 'saDiat';
  if(/pezsml|s\.?o\.?s\b/.test(t))return 'pezsml';
  if(/^reseau/.test(t))return 'reseau';if(/^(annee|campagne)/.test(t))return 'annee';if(/^(prestataire|titulaire)/.test(t))return 'prestataire';
  if(/^diat/.test(t))return 'diat';if(/^(ia|invertebr|pezada)\b/.test(t)||t==='ia')return 'ia';if(/^(ichtyo|poisson|ipg)/.test(t))return 'ichtyo';
  for(const [field,hints] of Object.entries(MI_HEADER_HINTS)) if(hints.some(hint=>h.includes(hint)))return field;
  return '';
}
let miParsedRows=null,miHeaders=null,miMapping={};
// Lecture des fichiers Excel : bibliothèque SheetJS chargée au moment de l'import seulement (elle
// n'était chargée nulle part : « XLSX is not defined » à chaque import). Version figée : 0.20.3
// (failles de sécurité de 0.18.5 corrigées), puis la copie npm 0.18.5 si le premier site ne répond
// pas. Le service worker la garde en cache après un premier chargement en ligne. Un fichier CSV
// s'importe sans elle, même hors connexion.
const XLSX_SOURCES=['https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js','https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'];
let xlsxLoading=null;
function loadXlsx(){
  if(window.XLSX)return Promise.resolve(window.XLSX);
  if(!xlsxLoading)xlsxLoading=XLSX_SOURCES.reduce((prev,url)=>prev.catch(()=>new Promise((res,rej)=>{
    const sc=document.createElement('script');sc.src=url;
    sc.onload=()=>window.XLSX?res(window.XLSX):rej(new Error('bibliothèque Excel invalide'));
    sc.onerror=()=>{sc.remove();rej(new Error('indisponible'))};
    document.head.appendChild(sc);
  })),Promise.reject()).catch(()=>{xlsxLoading=null;throw new Error('lecture des fichiers Excel indisponible (pas de connexion ?). Réessayez avec une connexion, ou enregistrez le fichier au format CSV depuis Excel.')});
  return xlsxLoading;
}
// CSV (séparateur ; , ou tabulation détecté sur la 1re ligne, guillemets gérés)
function parseCsvRows(text){
  text=String(text||'').replace(/^﻿/,'');
  const first=text.split(/\r?\n/)[0]||'',count=c=>first.split(c).length-1;
  const sep=[';',',','\t'].sort((a,b)=>count(b)-count(a))[0];
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch;continue}
    if(ch==='"')q=true;
    else if(ch===sep){row.push(cell);cell=''}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
    else cell+=ch;
  }
  if(cell!==''||row.length){row.push(cell);rows.push(row)}
  return rows;
}
function setupMarketImport(){
  const fileInput=$('miFile');if(!fileInput)return;
  const useRows=rows=>{
    let headerRowIdx=rows.findIndex(r=>r.filter(c=>String(c).trim()).length>=2);
    if(headerRowIdx<0)headerRowIdx=0;
    miHeaders=(rows[headerRowIdx]||[]).map(h=>String(h||'').trim());
    miParsedRows=rows.slice(headerRowIdx+1).filter(r=>r.some(c=>String(c).trim()));
    miMapping={};
    miHeaders.forEach((h,i)=>{const g=miGuessField(h);if(g&&!Object.values(miMapping).includes(i))miMapping[g]=i});
    renderMiMapping();
  };
  fileInput.onchange=(e)=>{
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    if(/\.(csv|txt)$/i.test(file.name)||/csv/i.test(file.type)){
      reader.onload=ev=>{try{useRows(parseCsvRows(ev.target.result))}catch(err){toast('Fichier illisible : '+err.message)}};
      reader.readAsText(file);
      return;
    }
    reader.onload=async(ev)=>{
      try{
        const X=await loadXlsx();
        const wb=X.read(ev.target.result,{type:'array'});
        const ws=wb.Sheets[wb.SheetNames[0]];
        useRows(X.utils.sheet_to_json(ws,{header:1,defval:''}));
      }catch(err){toast('Fichier illisible : '+err.message)}
    };
    reader.readAsArrayBuffer(file);
  };
  function renderMiMapping(){
    const box=$('miMapping');const fields=Object.keys(MI_FIELD_LABELS);
    box.innerHTML='<h3>Correspondance des colonnes</h3><div class="hint">Vérifiez que chaque champ pointe vers la bonne colonne du fichier (Code et Nom sont indispensables).</div><div class="grid2">'+
      fields.map(f=>`<div class="field"><label>${MI_FIELD_LABELS[f]}${f==='code'||f==='nom'?' *':''}</label><select data-mi-field="${f}"><option value="">— ignorer —</option>${miHeaders.map((h,i)=>`<option value="${i}" ${miMapping[f]===i?'selected':''}>${escapeHTML(h||'(colonne '+(i+1)+')')}</option>`).join('')}</select></div>`).join('')+
      '</div><button class="btn ghost small" id="miPreviewBtn">Prévisualiser les différences</button>';
    box.querySelectorAll('[data-mi-field]').forEach(sel=>sel.onchange=()=>{miMapping[sel.dataset.miField]=sel.value===''?undefined:Number(sel.value)});
    $('miPreviewBtn').onclick=renderMiDiff;
  }
  function renderMiDiff(){
    const group=val('miGroup');const key=group==='ESO'?'code_bss':'code';
    if(miMapping.code===undefined||miMapping.nom===undefined){toast('Il faut au moins faire correspondre Code et Nom');return}
    const current=DATA[group]||[];
    const currentByCode=Object.fromEntries(current.map(s=>[String(s[key]||s.code||s.nom),s]));
    const progRows=[],defNet=/^RCO/.test(group)?'RCO':/^BIO/.test(group)?'BIO':group;
    const imported=(miParsedRows||[]).map(r=>{
      const o={};
      Object.entries(miMapping).forEach(([f,i])=>{if(i!==undefined){let v=r[i];if((f==='x'||f==='y')&&v!=='')v=Number(v);o[f]=v}});
      if(MI_PROG_FIELDS.some(f=>o[f]!==undefined)){
        const p={code:String(o.code??'').trim(),annee:String(o.annee??'').trim()||String(new Date().getFullYear()),reseau:String(o.reseau??'').trim()||defNet};
        MI_PROG_FIELDS.slice(2).forEach(f=>{if(o[f]!==undefined)p[f]=String(o[f]??'').trim()});
        if(p.code)progRows.push(p);
      }
      MI_PROG_FIELDS.forEach(f=>delete o[f]);
      if(group==='ESO'){o.code_bss=o.code;delete o.code}
      return o;
    }).filter(o=>o[key]);
    const rowsHtml=imported.map(o=>{
      const cur=currentByCode[String(o[key])];
      let status,diffFields=[];
      if(!cur)status='new';
      else{Object.keys(o).forEach(f=>{if(f!==key&&String(cur[f]??'')!==String(o[f]??''))diffFields.push(f)});status=diffFields.length?'changed':'same'}
      if(status==='same')return '';
      const badge=status==='new'?'<span class="miBadgeNew">Nouvelle</span>':'<span class="miBadgeChanged">Modifiée</span>';
      const detail=status==='changed'?diffFields.map(f=>`${MI_FIELD_LABELS[f]||f} : « ${escapeHTML(String(cur[f]??'—'))} » → « ${escapeHTML(String(o[f]??'—'))} »`).join('<br>'):'Nouvelle station à ajouter au référentiel.';
      return `<div class="miDiffRow"><label class="check"><input type="checkbox" class="miDiffCheck" checked data-code="${escapeHTML(String(o[key]))}"><span><b>${escapeHTML(String(o.nom||o[key]))}</b> (${escapeHTML(String(o[key]))}) ${badge}</span></label><div class="miDiffDetail">${detail}</div></div>`;
    }).join('');
    const missing=current.filter(s=>!imported.some(o=>String(o[key])===String(s[key]||s.code||s.nom)));
    const missingHtml=missing.length?`<div class="banner warn">${icone('alerte')} ${missing.length} station(s) du référentiel actuel absente(s) du fichier importé — elles ne sont pas supprimées automatiquement : ${missing.map(s=>escapeHTML(s.nom)).join(', ')}</div>`:'';
    $('miDiff').innerHTML=(rowsHtml||'<div class="hint">Aucune différence détectée : le fichier correspond déjà au référentiel actuel.</div>')+missingHtml;
    window.__miImportedRows=imported;window.__miGroupKey=key;window.__miProgRows=progRows;
    if(progRows.length){const ans=[...new Set(progRows.map(p=>p.annee))].sort().join(', ');
      $('miDiff').insertAdjacentHTML('afterbegin',`<div class="banner info" id="miProgInfo">${icone('liste')} Programme : ${progRows.length} ligne(s) station × année (${escapeHTML(ans)}) — compartiments prévus (Diat, IA, Ichtyo, substrats artificiels), enregistrés à la validation. Les autres années déjà importées sont conservées.</div>`)}
    $('miApply').disabled=!rowsHtml&&!progRows.length;
  }
  $('miApply').onclick=()=>{
    const group=val('miGroup');const key=window.__miGroupKey||(group==='ESO'?'code_bss':'code');
    const checked=new Set([...document.querySelectorAll('.miDiffCheck:checked')].map(c=>c.dataset.code));
    const toApply=(window.__miImportedRows||[]).filter(o=>checked.has(String(o[key])));
    const prog=window.__miProgRows||[];
    if(prog.length){
      custom.programme=Array.isArray(custom.programme)?custom.programme:[];
      prog.forEach(p=>{const i=custom.programme.findIndex(x=>String(x.code)===p.code&&String(x.annee)===p.annee&&String(x.reseau||'')===p.reseau);if(i>=0)custom.programme[i]=p;else custom.programme.push(p)});
      window.__miProgRows=[];
      if(!toApply.length){saveLS(LSC,custom);toast(prog.length+' ligne(s) de programme enregistrée(s) ✓');$('miDiff').innerHTML='';$('miApply').disabled=true;miParsedRows=null;$('miMapping').innerHTML='';$('miFile').value='';if(state.network&&typeof buildSpecific==='function'&&state.station)buildSpecific();return}
    }
    if(!toApply.length){toast('Aucune ligne sélectionnée');return}
    custom.stationOverrides[group]=custom.stationOverrides[group]||[];
    toApply.forEach(o=>{
      const idx=custom.stationOverrides[group].findIndex(x=>String(x[key])===String(o[key]));
      if(idx>=0)custom.stationOverrides[group][idx]=o;else custom.stationOverrides[group].push(o);
    });
    saveLS(LSC,custom);applyStationOverrides();
    toast(toApply.length+' station(s) mise(s) à jour ✓');
    $('miDiff').innerHTML='';$('miApply').disabled=true;miParsedRows=null;$('miMapping').innerHTML='';$('miFile').value='';
    if(state.network)fillStations();
    if(typeof window.mapStations==='function')try{window.mapStations()}catch(e){}
  };
}
/* ==================== fin import programme de marché ==================== */
function bioStationsForOperation(op){
  const ce=DATA.BIO_CE||[];
  const key=s=>s.code||s.code_bss||s.nom;
  const ceCodes=new Set(ce.map(key));
  const adneCodes=new Set((DATA.BIO_ADNE||[]).map(key));
  const phytoCodes=new Set((DATA.BIO_PHYTO||[]).map(key));
  if(op==='PC+IA'){
    // PC+IA = stations dont l'opération est uniquement PC+IA,
    // donc exclure les stations qui ont également ADNe ou Phytoplancton.
    return uniqueByCode(ce.filter(s=>{
      const k=key(s); return ceCodes.has(k) && !adneCodes.has(k) && !phytoCodes.has(k);
    }));
  }
  const targetCodes=op==='PC+IA+ADNe' ? adneCodes : phytoCodes;
  return uniqueByCode(ce.filter(s=>targetCodes.has(key(s))));
}

function stationsFor(n,a){
  let arr=[];
  if(n==='RCO'){
    // S1 : prélèvement commun Eau + Sédiments + IA + Diatomées = 13 stations Eau/Sédiments + 12 stations IA/Diat.
    // S2-S4 : seules les 13 stations Eau/Sédiments restent disponibles.
    arr = (state.session===RCO_SESSION_IA)
      ? uniqueByCode([...(DATA.RCO13||[]), ...(DATA.RCO_BIO12||[])])
      : (DATA.RCO13||[]);
  }else if(n==='BIO'){
    if(a===BIO_EAU_ACTIVITY) arr=bioStationsForOperation(state.bioOperation);
  }else if(n==='ESO') arr=DATA.ESO.map(s=>({...s,code:s.code_bss,bassin:s.commune}));
  else if(n==='Chimie') arr=DATA.CH_STATIONS
      .filter(s=>s.sessions && state.session && s.sessions[state.session])
      .map(s=>({...s,bassin:s.bv}));
  else if(n==='EL') arr=DATA.EL_STATIONS;
  const customs=(custom.stations||[]).filter(s=>s.network===n);
  return arr.concat(customs);
}
function getStation(){
  return stationsFor(state.network,state.activity).find(s=>(s.nom||'')===state.station);
}
function fill(id,arr){
  const el=$(id); if(!el)return;
  el.innerHTML='<option value="">— sélectionner —</option>';
  arr.forEach(x=>{
    const o=document.createElement('option');
    if(Array.isArray(x)){o.value=x[0];o.textContent='['+x[0]+'] '+x[1]}
    else{o.value=x;o.textContent=x}
    el.appendChild(o);
  });
}
// Changer de réseau (ou ouvrir une autre station) pendant la modification d'une fiche déjà
// enregistrée écrasait cette fiche à l'enregistrement, avec la nouvelle station et le schéma,
// la signature et les photos de l'ancienne. On demande donc confirmation, puis on repart d'une
// fiche vierge. Retourne false si l'agent préfère rester sur la fiche en cours.
function leaveEditedFiche(){
  if(!state.editing)return true;
  if(!confirm('Une fiche enregistrée est en cours de modification.\n\nAbandonner les modifications non enregistrées et commencer une nouvelle fiche ?'))return false;
  if(typeof window.clearFormNoConfirm==='function')window.clearFormNoConfirm({keepDraft:true});
  return true;
}
window.leaveEditedFiche=leaveEditedFiche;
function renderNetworks(){
  const h=$('networks');h.innerHTML='';
  NETWORKS.forEach(([n])=>{
    const c=document.createElement('div');c.className='chip';c.dataset.n=n;c.textContent=netLabel(n);
    c.onclick=()=>{if(!leaveEditedFiche())return;selectNetwork(n)};h.appendChild(c);
  });
}
function refreshSiteFields(){const surf=$('surfaceSandre');if(surf)surf.classList.toggle('hide',state.network==='ESO');document.querySelectorAll('.elHide').forEach(e=>e.classList.toggle('hide',state.network==='EL'))}
function reorderNetworkFields(n){
  const card=$('networks')?.closest('.card');
  if(!card)return;
  const activity=$('activityWrap'), bioOp=$('bioOperationWrap'), session=$('sessionWrap');
  if(!activity||!bioOp||!session)return;
  if(n==='RCO'){
    card.insertBefore(session,activity);
    card.insertBefore(activity,session.nextSibling);
  }else{
    card.insertBefore(activity, session);
    card.insertBefore(bioOp, session);
  }
}
function selectNetwork(n){
  state.network=n;state.activity=null;state.session=null;state.station=null;state.preleveurs=[];
  document.querySelectorAll('#networks .chip').forEach(c=>c.classList.toggle('sel',c.dataset.n===n));
  reorderNetworkFields(n);
  const acts=activities(n,null), sess=sessions(n);
  $('activityWrap').classList.toggle('hide',!acts.length);fill('activity',acts);
  $('bioOperationWrap').classList.add('hide');fill('bioOperation',BIO_OPERATIONS);$('bioOperation').value='';state.bioOperation=null;
  $('sessionWrap').classList.toggle('hide',!sess.length);fill('session',sess);
  const notes={
    RCO:'CCTP RCO 2026-27 : 4 sessions — octobre 2026, décembre 2026, février 2027 et avril 2027. Eau + Sédiments + IA + Diatomées constituent un prélèvement commun ; les 12 stations IA/Diat sont disponibles uniquement en S1.',
    BIO:'Type de suivi / opération : Eau dans le cours d’eau ou Poissons. Pour Eau dans le cours d’eau : PC+IA (stations uniquement PC+IA), PC+IA+ADNe ou PC+IA+Phyto.',
    ESO:'Onglet ESO calé sur la fiche terrain ESO transmise : ouvrage, purge, prélèvement, mesures in situ, filtration et remise.',
    Chimie:'Fiche terrain Chimie transmise : prélèvement, filtration, conservation, caractérisation du site et mesures in situ.'
  };
  $('cctpNote').textContent=notes[n]||'';$('cctpNote').classList.toggle('hide',!notes[n]);
  fillStations();refreshSiteFields();hideForm();
}
function fillStations(){
  const list=stationsFor(state.network,state.activity),el=$('station');el.innerHTML='<option value="">— sélectionner —</option>';
  list.forEach(s=>{
    const o=document.createElement('option');o.value=s.nom||'';
    o.textContent=(s.nom||'')+(s.protocoles&&s.protocoles.length?' — '+s.protocoles.join(' + '):'');
    el.appendChild(o);
  });
  $('stationHint').textContent=list.length?`${list.length} station(s) disponibles.`:'Aucune station programmée pour cette sélection.';
}
$('activity').onchange=()=>{
  state.activity=val('activity');state.station=null;
  const isBioEau=state.network==='BIO' && state.activity===BIO_EAU_ACTIVITY;
  $('bioOperationWrap').classList.toggle('hide',!isBioEau);
  if(isBioEau){fill('bioOperation',BIO_OPERATIONS);$('bioOperation').value=state.bioOperation||'';}
  else {state.bioOperation=null;$('bioOperation').value='';}
  fillStations();hideForm();
};
$('bioOperation').onchange=()=>{
  state.bioOperation=val('bioOperation');state.station=null;fillStations();hideForm();
};
$('session').onchange=()=>{
  state.session=val('session');
  if(state.network==='RCO'){
    // L'activité RCO reste unique : Eau + Sédiments + IA + Diatomées.
    // La restriction porte uniquement sur les stations IA/Diat (disponibles en S1 seulement).
    state.activity=RCO_COMBINED_ACTIVITY;
    fill('activity',activities('RCO',state.session));
  }
  // EL : la liste des stations ne dépend pas de la session — la station déjà choisie (ex. depuis la carte des
  // stations) est gardée au lieu d'être effacée ; seul le rappel de la session (données spécifiques) est mis à jour.
  if(state.network==='EL'&&state.station){fillStations();$('station').value=state.station;if(typeof buildSpecific==='function')buildSpecific();return}
  state.station=null;fillStations();hideForm();
};
// Changer de station reconstruit les tableaux de mesures / prélèvement (buildAll), ce qui effaçait
// les valeurs déjà saisies (ex. corriger une station mal choisie). On les mémorise avant et on les
// remet ensuite dans les champs restés vides (les valeurs propres à la nouvelle station priment).
const KEEP_CARDS=['insituCard','sampleCard','specificCard','siteCard'];
function snapshotFicheValues(){
  const out=[];
  KEEP_CARDS.forEach(c=>$(c)?.querySelectorAll('input,select,textarea').forEach(e=>{
    if(e.type==='file')return;
    if(e.type==='radio'||e.type==='checkbox'){if(e.checked&&(e.name||e.id))out.push({key:(e.name||e.id),v:e.value,check:true});return}
    if(e.id&&e.value!=='')out.push({key:e.id,v:e.value});
  }));
  return out;
}
function restoreFicheValues(list){
  list.forEach(x=>{
    if(x.check){
      const group=[...document.querySelectorAll(`input[name="${CSS.escape(x.key)}"],input#${CSS.escape(x.key)}`)];
      const target=group.find(e=>e.value===x.v);
      if(target&&!(target.type==='radio'&&group.some(e=>e.checked)))target.checked=true;
      return;
    }
    const e=$(x.key);
    // Liste : valeur absente des nouvelles options (ancienne saisie EL, appareil d'une autre tablette) gardée
    // avec sa mention, comme à l'ouverture d'une fiche (auparavant remise à vide sans prévenir)
    if(e&&e.value===''){if(e.tagName==='SELECT')setSelectKeep(e,x.v,/^(insituBoitier|ig_|el_probe_)/.test(x.key)?EQ_KEEP:undefined);else e.value=x.v;e.dispatchEvent(new Event('input',{bubbles:true}))}
  });
  // Nom / n° de série / statut du boîtier et badges métrologiques des sondes remis à jour
  refreshBoitierInfo();refreshProbeBadges();
}
$('station').onchange=()=>{
  state.station=val('station');
  if(!state.station){hideForm();return}
  const kept=snapshotFicheValues();
  renderAuto();refreshSiteFields();showForm();buildAll();
  restoreFicheValues(kept);
  if(!radioValue('prelevementRealise'))radioSet('prelevementRealise','Oui'); // par défaut : prélèvement réalisé
  applyRealise();
};
// « Prélèvement réalisé ? » Non : seules l'identification, la mission (date, préleveurs, coordonnées), les
// photos, le motif (champ observation) et la signature restent à remplir ; les autres rubriques sont masquées
// (CSS body.nonRealise). Les valeurs déjà saisies y sont conservées (rien n'est perdu si on revient à Oui).
function isNonRealise(){return !!state.network&&radioValue('prelevementRealise')==='Non'}
function applyRealise(){
  document.body.classList.toggle('nonRealise',isNonRealise());
  // Heure de passage proposée à partir de l'heure de début déjà saisie
  if(isNonRealise()&&$('passage')&&!$('passage').value&&val('start')){$('passage').value=val('start');$('passage').dispatchEvent(new Event('input',{bubbles:true}))}
}
// Heures affichées d'une fiche : heure de passage si le prélèvement n'a pas été réalisé, sinon début – fin
function recordHours(r){
  if(r?.prelevementRealise==='Non')return 'passage '+(r.heurePassage||r.heureDebut||'—');
  return (r?.heureDebut||'—')+' – '+(r?.heureFin||'—');
}
window.recordHours=recordHours;
window.applyRealise=applyRealise;
document.querySelectorAll('input[name="prelevementRealise"]').forEach(r=>r.addEventListener('change',applyRealise));

function dedupeProgram(v){
  const s=String(v||'').trim().replace(/\s+/g,' ');
  if(!s)return '';
  const m=s.match(/^(.+?)\s+\1(?:\s+\1)*$/);
  return m?m[1]:s;
}
function renderAuto(){
  const s=getStation(); if(!s)return;
  $('autoCard').classList.remove('hide');
  const rows=[];
  if(state.network==='ESO'){
    rows.push(['Code BSS',s.code_bss],['Commune',s.commune],['Type de point',s.type_point],['Aquifère',s.aquifere],['Environnement',s.environnement],['Pression',s.pression],['Année entrée réseau',s.annee]);
  }else if(state.network==='Chimie'){
    rows.push(['Code station',s.code],['Code masse d’eau',s.code_me],['Bassin versant / commune',s.bassin||s.bv||s.commune||''],['Statut',s.statut||''],['Pressions',s.pressions||'']);
  }else{
    rows.push(['Code station',s.code],['Code masse d’eau',s.code_me],['Bassin / commune',s.bassin||s.bv||s.commune||''],['Statut',s.statut||''],['Pressions',s.pressions||'']);
    if(s.operateur)rows.push(['Opérateur / programme',dedupeProgram(s.operateur)]);
  }
  $('auto').innerHTML='';
  rows.forEach(([lab,v])=>{
    const d=document.createElement('div');d.className='field';
    d.innerHTML=`<label>${escapeHTML(lab)}</label><input class="readonly" readonly value="${escapeHTML(v)}">`;
    $('auto').appendChild(d);
  });
  const s22=stationXY22(s);$('xTheo').value=s22?String(Math.round(s22[0]*10)/10):'';
  $('yTheo').value=Number.isFinite(Number(s.y))?s.y:'';
  updateDistance();
}
function showForm(){
  ['missionCard','siteCard','insituCard','sampleCard','specificCard','mediaCard','obsCard','signCard'].forEach(id=>$(id).classList.remove('hide'));
}
function hideForm(){
  $('autoCard').classList.toggle('hide',!state.station);
  ['missionCard','siteCard','insituCard','sampleCard','specificCard','mediaCard','obsCard','signCard'].forEach(id=>$(id).classList.add('hide'));
}

const W=[['1','Ensoleillé'],['2','Faiblement nuageux'],['8','Fortement nuageux'],['3','Temps humide'],['4','Pluie fine'],['5','Pluie forte / orage'],['6','Neige'],['7','Gel'],['9','Conditions crépusculaires'],['10','Temps sec']];
const S={
  seuil:[['0','Inconnu'],['1','Amont d’un seuil'],['2','Aval d’un seuil'],['3','Absence de seuil'],['4','Entre deux seuils'],['5','Sur un seuil'],['6','Un seuil à l’intérieur du point'],['7','Plusieurs seuils à l’intérieur du point']],
  type:[['0','Inconnu'],['1','De la rive'],['2','À pied dans le lit'],['3','Depuis un pont'],['4','Depuis une embarcation']],
  hydro:[['0','Inconnu'],['1','Pas d’eau'],['2','Trous d’eau / flaques / stagnante'],['3','Basses eaux'],['4','Moyennes eaux'],['5','Lit plein ou presque'],['6','Crue débordante']],
  aspect:[['1','Propre'],['2','Sale']],
  yn0:[['0','Inconnu ou non réalisé'],['1','Oui'],['2','Non']],
  yn:[['1','Oui'],['2','Non']],
  teinte:[['1','Incolore'],['2','Bleu'],['3','Bleu-vert'],['4','Vert'],['5','Vert-jaune'],['6','Jaune'],['7','Jaune-marron'],['8','Marron-clair'],['9','Marron-foncé'],['10','Gris'],['11','Noir'],['12','Blanc']],
  coloration:[['0','Inconnu ou non réalisé'],['1','Incolore'],['2','Légèrement coloré'],['3','Très coloré']],
  limpidite:[['0','Inconnu ou non réalisé'],['1','Limpide'],['2','Légèrement trouble'],['3','Trouble']],
  odeur:[['0','Inconnu ou non réalisé'],['1','Sans'],['2','Légère'],['3','Forte']],
  ombre:[['1','Absent'],['2','Faible'],['3','Importante']],
  debit:[['0','Inconnu'],['1','Stable'],['2','En augmentation'],['3','En diminution'],['4','Irrégulier']]
};
function setupSandre(){
  fill('meteo',W);
  [['seuil','seuil'],['typePrelSandre','type'],['hydro','hydro'],['aspect','aspect'],['irisations','yn0'],['mousse','yn0'],['feuilles','yn0'],['boues','yn0'],['autresCorps','yn'],['teinte','teinte'],['coloration','coloration'],['limpidite','limpidite'],['odeur','odeur'],['ombre','ombre'],['debitTendance','debit']].forEach(x=>fill(x[0],S[x[1]]));
}
setupSandre();

function operatorDisplay(o){
  if(typeof o==='string')return o;
  if(o.legacy && o.nom && !o.prenom)return o.nom;
  return [o.prenom,o.nom].filter(Boolean).join(' ')||o.nom||'';
}
function operatorOrg(o){
  if(typeof o==='string')return o;
  return o.organisme||'';
}
function orgOptions(){
  const orgs=["Office de l'Eau de Guyane",...(custom.preleveurs||[]).map(operatorOrg).filter(Boolean)];
  return [...new Set(orgs)];
}
function renderOrgOptions(selected){
  (function renderOrgOptionsCore(selected){
    const h=$('org'); if(!h)return;
    h.innerHTML='';
    orgOptions().forEach(o=>{const op=document.createElement('option');op.value=o;op.textContent=o;h.appendChild(op)});
    if(selected && orgOptions().includes(selected))h.value=selected;
  })(selected);
  /* Rafraîchit les listes signataire / validateur (ancien correctif) */
  if(typeof window.refreshPeople==='function')window.refreshPeople();
  /* Organismes fixes (OEG + HYDRECO/NBC/DGTM) + listes préleveurs dédiées (ancien correctif) */
  const h=$('org');
  if(h && typeof window.orgList==='function'){
    const sel2=selected??h.value;
    h.innerHTML=window.orgList().map(o=>'<option value="'+escapeHTML(o)+'">'+escapeHTML(o)+'</option>').join('');
    if(window.orgList().includes(sel2))h.value=sel2;
  }
  if(typeof window.fillOrgSelect==='function')window.fillOrgSelect('newOpOrg');
  if(typeof window.refreshPreUI==='function')window.refreshPreUI();
}
function allPreForOrg(org){
  const base=org==="Office de l'Eau de Guyane"?OEG_PRELEVEURS:[];
  const extra=(custom.preleveurs||[]).filter(o=>operatorOrg(o)===org).map(operatorDisplay);
  return [...new Set([...base,...extra])];
}
$('org').onchange=()=>{state.preleveurs=[];renderPre()};
function equipmentByGmao(code){return (custom.equipements||[]).find(e=>e.gmao===code)}

function radios(name){
  return `<div class="radioGrid">
    <label class="radio"><input type="radio" name="${name}" value="in-situ"> In situ</label>
    <label class="radio"><input type="radio" name="${name}" value="seau"> Seau / intermédiaire</label>
  </div>`;
}
function yesNo(name){
  return `<div class="radioGrid">
    <label class="radio"><input type="radio" name="${name}" value="Oui"> Oui</label>
    <label class="radio"><input type="radio" name="${name}" value="Non"> Non</label>
  </div>`;
}
function eqSelect(id,type){
  const arr=(custom.equipements||[]).filter(e=>!type||e.type===type);
  return `<select id="${id}"><option value="">— sélectionner le code GMAO —</option>${arr.map(e=>`<option value="${escapeHTML(e.gmao)}">${escapeHTML(e.gmao)}</option>`).join('')}</select>`;
}
function eqInfo(prefix){
  return `<div class="grid2">
    <div class="field"><label>Nom</label><input class="readonly" id="${prefix}_nom" readonly></div>
    <div class="field"><label>N° série</label><input class="readonly" id="${prefix}_serie" readonly></div>
  </div>`;
}
function bindEqSelect(selectId,prefix){
  const el=$(selectId);if(!el)return;
  el.onchange=()=>{
    const e=equipmentByGmao(el.value);
    if($(`${prefix}_nom`))$(`${prefix}_nom`).value=e?.nom||'';
    if($(`${prefix}_serie`))$(`${prefix}_serie`).value=e?.serie||'';
  };
}


function isEL(){return state.network==='EL'}
function elStationType(){return getStation()?.type||'MEC'}
function elSelect(id, options, selected=''){
  const o=document.createElement('select');o.id=id;
  o.innerHTML='<option value="">— sélectionner —</option>'+options.map(x=>`<option value="${escapeHTML(x)}">${escapeHTML(x)}</option>`).join('');
  o.value=selected;return o;
}
// Listes déroulantes reprises du classeur FT_EL_2024-2025_v2 (onglet « Liste paramètres »).
const EL_MER=['Belle','Peu agitée','Agitée'];
const EL_MAREE=['Montante','Descendante','Étal'];
const EL_MOYEN_ECH=['Btle NISKIN ou équivalent','Autre'];
const EL_CONSERVATION=['Glacière réfrigérée','Réfrigérateur','Bloc','Autre'];
const EL_ACTIVITES=['Port maritime','Port de plaisance','Pêche','Dragage'];
const EL_INC=['Oui','Non'];
/* Codes des appareils repris de l’onglet « Liste paramètres » du modèle Excel EL. */
const EL_PROBES={
  temp:['CSRE-02.MIL.V-1','CSRE-02.MIL.V-2','CSRE-02.MIL.V-3','CSRE-02.MIL.V-4','CSRE-02.MIL.V-5'],
  ph:['CSRE-02.SND.PH.VI-7b','CSRE-02.SND.PH.VI-7c','CSRE-02.SND.PH.VI-7d','CSRE-02.SND.PH.VI-7e','CSRE-02.SND.PH.VI-7f'],
  sal:['CSRE-02.SND.COND.VI-1','CSRE-02.SND.COND.VI-5','CSRE-02.SND.COND.V-3'],
  condus:['CSRE-02.SND.COND.VI-1','CSRE-02.SND.COND.VI-5','CSRE-02.SND.COND.V-3'],
  condms:['CSRE-02.SND.COND.VI-1','CSRE-02.SND.COND.VI-5','CSRE-02.SND.COND.V-3'],
  o2mg:['CSRE-02.SND.OXY.V-1','CSRE-02.SND.OXY.VI-6'],
  o2pc:['CSRE-02.SND.OXY.V-1','CSRE-02.SND.OXY.VI-6'],
  turb:['CSRE-02.TUR.I-1','CSRE-02.TUR.I-3','CSRE-02.TUR.II-3','CSRE-02.TUR.','CSRE-02.TUR.III-6','CSRE-02.TUR.III-10']
};
const EL_PARAM_LABELS={temp:'T (°C)',ph:'pH (u.pH)',sal:'Salinité',condus:'Cond. (µS/cm)',condms:'Cond. (mS/cm)',o2mg:'O₂ (mg O₂/L)',o2pc:'O₂ (%)'};
function elProbeSelect(k){
  const fixed=EL_PROBES[k]||[];
  const custom_gmao=(custom.equipements||[]).filter(e=>e.type==='sonde').map(e=>e.gmao).filter(Boolean);
  const opts=[...new Set([...fixed,...custom_gmao])];
  return '<div class="elProbeCell"><div class="elProbeLabel">Code sonde / appareil</div><select class="elProbeSelect" id="el_probe_'+k+'"><option value="">— sélectionner —</option>'+opts.map(x=>'<option value="'+escapeHTML(x)+'">'+escapeHTML(x)+'</option>').join('')+'</select></div>';
}
function buildELInsitu(){
  const h=$('insitu'); if(!h)return;
  const params=[
    ['temp','T (°C)','°C'],['ph','pH (u.pH)','u.pH'],['sal','Salinité',''],['condus','Cond. (µS/cm)','µS/cm'],
    ['condms','Cond. (mS/cm)','mS/cm'],['o2mg','O2 (mg O2/L)','mg O2/L'],['o2pc','O2 (%)','%']
  ];
  h.innerHTML=`<div class="elHead"><div><b>MESURE IN SITU — EL</b><div class="hint" style="color:#fff">Niveaux réels mesurés à chaque profondeur · code appareil associé à chaque paramètre · turbidité sur 3 mesures</div></div><span class="elBadge">${escapeHTML(elStationType())}</span></div>
  <div class="field"><label>Boîtier / appareil multiparamètre</label>${eqSelect('insituBoitier','boitier')}</div>
  <div class="field"><label>Profondeur totale (m)</label><input id="elDepth" type="number" step="any" inputmode="decimal" value="${elStationType()==='MEC'?'10':''}"><div class="hint">Les niveaux de mesure ci-dessous en sont calculés automatiquement : surface 0,5 m · intermédiaire = profondeur totale / 2 · fond = profondeur totale − 1 m.</div></div>
  <table class="elTable"><thead><tr><th>Paramètre</th><th>Surface<br><span class="hint">Niveau (m)</span></th><th>Mesure intermédiaire<br><span class="hint">Niveau (m)</span></th><th>Fond -1 m<br><span class="hint">Niveau (m)</span></th><th>Code sonde / appareil</th></tr></thead><tbody>
  <tr><td><b>Niveaux</b><div class="hint">Calculés depuis la profondeur totale</div></td>${['surf','inter','fond'].map(d=>`<td class="elDepth"><input id="el_depth_${d}" type="number" step="any" placeholder="m" readonly tabindex="-1" aria-label="Niveau calculé (m)"></td>`).join('')}<td class="hint">Chaque valeur est enregistrée séparément.</td></tr>
  ${params.map(p=>`<tr><td>${p[1]}<div class="hint">${p[2]}</div></td>${['surf','inter','fond'].map(d=>`<td><input id="el_${p[0]}_${d}" type="number" step="any" inputmode="decimal"></td>`).join('')}<td>${elProbeSelect(p[0])}</td></tr>`).join('')}
  <tr><td>Turb. (NTU)<div class="hint">3 mesures / profondeur · seule la moyenne est reprise dans le CRT</div></td>${['surf','inter','fond'].map(d=>`<td><div class="elTurbGrid">${[1,2,3].map(n=>`<input id="el_turb_${d}_${n}" type="number" step="any" inputmode="decimal" placeholder="M${n}">`).join('')}</div><div class="elTurbAvg" id="el_turb_avg_${d}">Moyenne : —</div></td>`).join('')}<td>${elProbeSelect('turb')}</td></tr>
  </tbody></table>`;
  ['surf','inter','fond'].forEach(d=>[1,2,3].forEach(n=>$(`el_turb_${d}_${n}`).addEventListener('input',()=>refreshELTurb(d))));
  $('elDepth').addEventListener('input',refreshELDepthLevels);
}
function refreshELTurb(d){
  const vals=[1,2,3].map(n=>numOrNull(val(`el_turb_${d}_${n}`)));
  const a=$(`el_turb_avg_${d}`); const all=vals.every(v=>v!==null);
  if(a)a.textContent='Moyenne des 3 mesures : '+(all?(vals.reduce((x,y)=>x+y,0)/3).toFixed(2)+' NTU':'—');
}
function refreshELDepthLevels(){
  const total=Number(val('elDepth'));
  // Niveaux en lecture seule : sans profondeur totale valable, ils sont vidés plutôt que laissés sur un ancien calcul.
  if(String(val('elDepth')).trim()===''||!Number.isFinite(total)||total<=0){['surf','inter','fond'].forEach(d=>{if($('el_depth_'+d))$('el_depth_'+d).value=''});return}
  if($('el_depth_surf'))$('el_depth_surf').value=0.5;
  if($('el_depth_inter'))$('el_depth_inter').value=(total/2).toFixed(2);
  if($('el_depth_fond'))$('el_depth_fond').value=(total-1).toFixed(2);
}
// La carte « Conditions du site » d'origine (SANDRE, réseaux RCO/BIO/ESO/Chimie) était écrasée par
// la version EL et n'était jamais remise : après une fiche EL, toute fiche d'un autre réseau
// perdait ses conditions du site (et l'enregistrement les effaçait). Le contenu d'origine est
// maintenant mis de côté (nœuds détachés, écouteurs conservés) puis remis pour les autres réseaux.
let SANDRE_SITE=null;
function restoreSandreSite(){
  const c=$('siteCard');if(!c||!SANDRE_SITE)return;
  c.innerHTML='';while(SANDRE_SITE.firstChild)c.appendChild(SANDRE_SITE.firstChild);SANDRE_SITE=null;
}
// Caractérisation du site EL : listes SANDRE officielles (mêmes nomenclatures et codes de paramètre que les
// autres réseaux — W et S ci-dessus), marée et coefficient de marée pour toutes les stations (MEC et MET :
// les estuaires sont soumis à la marée). État de la mer, marée, activités et incidence n'ont pas de liste
// SANDRE dans l'application : listes du modèle EL, sans code.
function buildELSite(){
  const c=$('siteCard');if(!c)return;
  if(!SANDRE_SITE){SANDRE_SITE=document.createElement('div');while(c.firstChild)SANDRE_SITE.appendChild(c.firstChild)}
  const mec=elStationType()==='MEC';
  const sel=(id,label,code)=>`<div class="field"><label>${label}${code?`<span class="sandreCode">SANDRE ${code}</span>`:''}</label><select id="${id}"></select></div>`;
  const plain=(id,label,list,first)=>`<div class="field"><label>${label}</label><select id="${id}"><option value="">${first||''}</option>${list.map(x=>`<option>${x}</option>`).join('')}</select></div>`;
  c.innerHTML=`<h2>${mec?'7 · Conditions du site — MEC':'7 · Conditions du site — MET'}</h2>
  <div class="elSectionTitle">Conditions générales</div>
  <div class="grid2">${sel('meteo','Météo pendant le prélèvement',1425)}
  ${mec?plain('elMer','État de la mer',EL_MER):sel('hydro','Situation hydrologique apparente',1726)}
  ${plain('elMaree','Marée',EL_MAREE)}
  <div class="field"><label>Coefficient de marée</label><input id="elCoefMaree" type="number" step="1" min="20" max="120" inputmode="numeric" placeholder="20 à 120"></div></div>
  ${mec?`<div class="elSectionTitle">Contexte du prélèvement</div><div class="grid2">${plain('elActivites','Activités anthropiques',EL_ACTIVITES,'— sélectionner —')}</div>`:
  `<div class="elSectionTitle">Observations de l'eau et des abords</div><div class="grid2">
  ${sel('limpidite','Limpidité',1422)}${sel('teinte',"Teinte de l'eau",1739)}${sel('elIntensite','Coloration apparente (intensité)',1428)}
  ${sel('irisations','Irisations',1411)}${sel('mousse','Mousse de détergent',1412)}${sel('boues','Boues organiques flottantes',1423)}
  ${sel('feuilles','Produits ligneux/herbacés',1413)}${sel('ombre','Ombrage',1415)}${sel('typePrelSandre','Type de prélèvement',1947)}
  ${sel('aspect','Aspect des abords',1410)}${plain('elIncidence','Incidence activité humaine',EL_INC)}</div>`}
  <div class="field"><label>Observations</label><textarea id="siteObs"></textarea></div>`;
  fill('meteo',W);
  [['hydro','hydro'],['limpidite','limpidite'],['teinte','teinte'],['elIntensite','coloration'],['irisations','yn0'],['mousse','yn0'],['boues','yn0'],['feuilles','yn0'],['ombre','ombre'],['typePrelSandre','type'],['aspect','aspect']].forEach(([id,list])=>{if($(id))fill(id,S[list])});
}
// Anciennes fiches EL (listes du modèle EL, avant les codes SANDRE) : valeur convertie en code SANDRE
// seulement quand l'équivalence est exacte ; sinon (Marron, Couvert, Crachin, Averse, Haute eau…) elle
// est conservée telle quelle (voir setSelectKeep).
const EL_LEGACY_SANDRE={
  meteo:{'Ensoleillé':'1'},
  hydro:{'Basse eau':'3','Moyenne eau':'4','Crue débordante':'6'},
  limpidite:{'Limpide':'1','Peu trouble':'2','Trouble':'3'},
  teinte:{'Bleu':'2','Vert':'4','Jaune':'6','Gris':'10','Noir':'11','Blanc':'12'},
  elIntensite:{'Incolore':'1','Peu colorée':'2','Très colorée':'3'},
  irisations:{'Oui':'1','Non':'2'},mousse:{'Oui':'1','Non':'2'},boues:{'Oui':'1','Non':'2'},feuilles:{'Oui':'1','Non':'2'},
  ombre:{'Absente':'1','Faible':'2','Importante':'3'},
  typePrelSandre:{'Rive':'1','Pont':'3','Embarcation':'4'},
  aspect:{'Propre':'1','Sale':'2'},
  elMaree:{'Etal':'Étal'}
};
function elLegacyValue(k,v){const m=EL_LEGACY_SANDRE[k];return m&&v!=null&&Object.prototype.hasOwnProperty.call(m,v)?m[v]:v}
// Valeur enregistrée remise dans une liste : si elle ne figure plus parmi les choix (ancienne liste), elle
// est ajoutée telle quelle, marquée « ancienne saisie », au lieu d'être effacée sans prévenir.
function setSelectKeep(el,v,note){
  if(!el)return;
  v=v==null?'':String(v);
  if(el.tagName==='SELECT'&&v&&![...el.options].some(o=>o.value===v)){const o=document.createElement('option');o.value=v;o.textContent=v+' ('+(note||'ancienne saisie')+')';el.appendChild(o)}
  el.value=v;
}
// Équipement d'une fiche ouverte sur une autre tablette (liste d'équipements propre à chaque tablette) :
// conservé au lieu d'être effacé, puis perdu au réenregistrement
const EQ_KEEP='non référencé sur cette tablette';
// Bloc « chaîne du froid / traçabilité » : températures au départ et à la réception, transporteur, remise
// (tous les réseaux ; ajouté à la fiche EL qui ne l'avait pas)
function appendSampleTrace(root,title){
  if(!root||$('sampleTraceBlock'))return;
  const box=document.createElement('div');box.id='sampleTraceBlock';box.className='card';box.style.marginTop='10px';
  box.innerHTML=`<h3>${title||'Traçabilité échantillon / chaîne de possession'}</h3><div class="grid2"><div class="field"><label>ID échantillon / code flacon</label><input id="sampleId" placeholder="Identifiant unique"></div><div class="field"><label>Référence flaconnage / lot</label><input id="sampleBottleLot"></div><div class="field"><label>Température au départ (°C)</label><input id="tempDeparture" type="number" step="any"></div><div class="field"><label>Température à réception (°C)</label><input id="tempReception" type="number" step="any"></div><div class="field"><label>Transporteur / agent de remise</label><input id="transportAgent"></div><div class="field"><label>Date / heure de remise</label><input id="custodyDate" type="datetime-local"></div></div><div class="field"><label>Observations chaîne de possession</label><textarea id="custodyObs"></textarea></div>`;
  root.appendChild(box);
}
function buildELSample(){
  const h=$('sample');if(!h)return;const mec=elStationType()==='MEC';
  h.innerHTML=`<div class="elHead"><div><b>ÉCHANTILLONNAGE — EL</b><div class="hint" style="color:#fff">Rubriques reprises du modèle Excel FT_EL</div></div><span class="elBadge">${mec?'MEC':'MET'}</span></div>
  <div class="grid2"><div class="field"><label>Gants nitriles à usage unique</label>${yesNo('gants')}</div>
  <div class="field"><label>Moyen d'échantillonnage</label><select id="elMoyenEchSample"><option value="">— sélectionner —</option>${EL_MOYEN_ECH.map(x=>`<option>${x}</option>`).join('')}</select></div>
  ${mec?`<div class="field"><label>Chlorophylle</label>${yesNo('elChloro')}</div><div class="field"><label>Filtre chlorophylle</label><input id="elFiltreChloro" value="Filtre acétate de cellulose"></div><div class="field"><label>Vf chlorophylle (mL)</label><input id="elVfChloro" type="number" step="any"></div>`:''}
  </div>
  <h3>Transport / remise</h3><div class="grid2"><div class="field"><label>Moyen de refroidissement</label><select id="transportFroid"><option></option><option>Glacières + blocs eutectiques</option><option>Véhicule réfrigéré</option><option>Autre</option></select></div><div class="field"><label>Suivi température</label><select id="transportSuivi"><option></option><option>Pastilles min/max</option><option>Thermomètre flacon</option><option>Enregistreur</option></select></div><div class="field"><label>Organisme récepteur</label><input id="recepteur"></div><div class="field"><label>Date / heure remise</label><input id="remise" type="datetime-local"></div></div>`;
  appendSampleTrace(h,'Chaîne du froid / traçabilité de l’échantillon');
  setTimeout(()=>receivers('recepteur'),0);
}
// Tableau des mesures in situ harmonisé (BIO, RCO, Chimie, ESO) sur la présentation du tableau EL : bandeau,
// cases de saisie visibles, nom / n° de série / échéance de l'appareil affichés, turbidité M1 M2 M3 + moyenne.
function insituHead(){return `<div class="elHead insituHead"><div><b>MESURES IN SITU — ${escapeHTML(netLabel(state.network)||state.network||'')}</b><div class="hint" style="color:#fff">Valeur, mode et sonde pour chaque paramètre · turbidité sur 3 mesures · le code GMAO renseigne le nom, le n° de série et l’échéance</div></div></div>`}
// Badges métrologiques des sondes (lignes du tableau in situ) après un remplissage par programme
function refreshProbeBadges(){document.querySelectorAll('select[id^="ig_"]').forEach(s=>{if(s._renderBadge)s._renderBadge()})}
function refreshBoitierInfo(){
  const sel=$('insituBoitier'),box=$('insituBoitierInfo');if(!sel||!box)return;
  if(!sel.value){box.textContent='';box.className='eqInfoLine';return}
  const e=equipmentByGmao(sel.value),st=equipStatus(e);
  box.className='eqInfoLine';box.innerHTML=e?escapeHTML([e.nom,e.serie?'n° '+e.serie:'',e.echeance?'échéance '+e.echeance.split('-').reverse().join('/'):''].filter(Boolean).join(' · '))+' <span class="metrologyStatus '+st.cls+'">'+escapeHTML(st.label)+'</span>':'<span class="metrologyStatus metrologyBad">Non référencé sur cette tablette</span>';
}
window.refreshBoitierInfo=refreshBoitierInfo;
function buildInsitu(){
  (function buildInsituCore(){
  const h=$('insitu');h.innerHTML='';
  const ps=[
    ['ph','pH','u.pH','sonde','1302'],
    ['temp','Température eau','°C','sonde','1301'],
    ['cond','Conductivité à 25°C','µS/cm','sonde','1303'],
    ['o2mg','Oxygène dissous','mg/L O2','sonde','1311'],
    ['o2pc','Saturation O2','%','sonde','1312'],
    ['turb','Turbidité','NTU','sonde','1295'],
    ['air','Température air','°C','sonde','1409']
  ];
  ps.splice(3,0,['sal','Salinité','','sonde',null]);
  ps.push(['redox','Potentiel redox','mV/ENH','sonde',null]);
  if(state.network==='ESO'){
    h.innerHTML=`${insituHead()}<div class="note">Mode de mesure commun à toutes les sondes.</div>
      <div class="grid2"><div class="field"><label>Mode de mesure</label>${radios('eso_mode')}</div><div class="field"><label>Boîtier / appareil multiparamètre</label>${eqSelect('insituBoitier','boitier')}<div id="insituBoitierInfo" class="eqInfoLine"></div></div></div>
      <table class="table insituTable"><thead><tr><th>Paramètre</th><th>Valeur</th><th>Code GMAO sonde/capteur</th><th>Nom</th><th>N° série</th><th>Étalonnage</th><th>Contrôle</th></tr></thead><tbody id="esoSensorTable"></tbody></table>`;
    const tb=$('esoSensorTable');
    ps.filter(x=>x[0]!=='air').forEach(p=>{
      const tr=document.createElement('tr');
      tr.innerHTML=`<td><b>${escapeHTML(p[1])}</b><br><span class="paramUnit">${escapeHTML(p[2])}</span>${p[4]?`<br><span class="sandreCode">SANDRE ${p[4]}</span>`:''}</td>
        <td><input id="iv_${p[0]}" type="number" step="any"><span id="ivs_${p[0]}"></span></td>
        <td>${eqSelect('ig_'+p[0],'sonde')}</td>
        <td><input class="readonly" id="ign_${p[0]}" readonly></td>
        <td><input class="readonly" id="igs_${p[0]}" readonly></td>
        <td><input id="ic_${p[0]}" type="date"></td>
        <td><select id="iq_${p[0]}"><option></option><option>Oui</option><option>Non</option></select></td>`;
      tb.appendChild(tr);const el=$('ig_'+p[0]); el.onchange=()=>{
        const e=equipmentByGmao(el.value);
        $('ign_'+p[0]).value=e?.nom||'';$('igs_'+p[0]).value=e?.serie||'';
      };
    });
    return;
  }
  let t=`${insituHead()}<div class="grid2"><div class="field"><label>Mode de mesure</label>${radios('global_mode')}</div><div class="field"><label>Boîtier / appareil multiparamètre</label>${eqSelect('insituBoitier','boitier')}<div id="insituBoitierInfo" class="eqInfoLine"></div></div></div><table class="table insituTable"><thead><tr><th>Paramètre</th><th>Valeur</th><th>Code GMAO sonde/capteur</th><th>Nom</th><th>N° série</th><th>Étalonnage</th><th>Contrôle</th></tr></thead><tbody>`;
  ps.filter(p=>p[0]!=='redox').forEach(p=>t+=`<tr><td><b>${escapeHTML(p[1])}</b><br><span class="paramUnit">${escapeHTML(p[2])}</span>${p[4]?`<br><span class="sandreCode">SANDRE ${p[4]}</span>`:''}</td><td><input id="iv_${p[0]}" type="number" step="any"><span id="ivs_${p[0]}"></span></td><td>${eqSelect('ig_'+p[0],'sonde')}</td><td><input class="readonly" id="ign_${p[0]}" readonly></td><td><input class="readonly" id="igs_${p[0]}" readonly></td><td><input id="ic_${p[0]}" type="date"></td><td><select id="iq_${p[0]}"><option></option><option>Oui</option><option>Non</option></select></td></tr>`);
  t+='</tbody></table>';h.innerHTML+=t;
  ps.filter(p=>p[0]!=='redox').forEach(p=>{
    const el=$('ig_'+p[0]);if(el)el.onchange=()=>{const e=equipmentByGmao(el.value);$('ign_'+p[0]).value=e?.nom||'';$('igs_'+p[0]).value=e?.serie||''};
  });
  })();
  if($('insituBoitier')){$('insituBoitier').addEventListener('change',refreshBoitierInfo);refreshBoitierInfo()}
  /* Badge métrologique après sélection GMAO (ancien correctif) */
  document.querySelectorAll('select[id^="ig_"]').forEach(sel=>{
    const p=sel.id.slice(3);let badge=document.getElementById('ims_'+p);if(!badge){badge=document.createElement('div');badge.id='ims_'+p;sel.parentElement.appendChild(badge)}
    // Statut métrologique seulement quand un code est choisi (« Non référencé » s'affichait sur chaque ligne vide)
    const render=()=>{if(!sel.value){badge.className='';badge.textContent='';return}const st=equipStatus(equipmentByGmao(sel.value));badge.className='metrologyStatus '+st.cls;badge.textContent=st.label;};
    sel._renderBadge=render;sel.addEventListener('change',render);render();
  });
  /* Colonne "Mode" (in-situ / seau) par sonde, ajoutée après coup (ancien correctif) */
  /* « non mesuré » : une case vide n'est plus ambiguë (oubli ou paramètre non mesuré). Pas pour la turbidité,
     dont les 3 mesures restent obligatoires à l'enregistrement. */
  setTimeout(()=>{
    document.querySelectorAll('#insitu table').forEach(t=>{const th=t.querySelector('thead tr');if(th&&!th.querySelector('.modeHead')){const x=document.createElement('th');x.className='modeHead';x.textContent='Mode';th.insertBefore(x,th.children[1]);t.querySelectorAll('tbody tr').forEach(tr=>{const ig=tr.querySelector('select[id^="ig_"]');const key=ig?.id.slice(3);if(!key)return;const td=document.createElement('td');td.innerHTML='<select id="imode_'+key+'"><option value="">—</option><option value="in-situ">in-situ</option><option value="seau">seau / intermédiaire</option>'+(key==='turb'?'':'<option value="non mesuré">non mesuré</option>')+'</select>';tr.insertBefore(td,tr.children[1]);const old=state.editing&&records.find(r=>r.id===state.editing)?.insitu?.[key]?.mode;if(old)td.firstElementChild.value=old})}});
  },0);
  /* Turbidité : trois mesures obligatoires par station + moyenne calculée automatiquement */
  (function buildInsituTurbCore(){
    const base=$('iv_turb');
    if(!base)return;
    const cell=base.parentElement;
    if(cell.querySelector('.turbReplicates'))return;
    const oldValue=base.value;
    base.style.display='none';
    const status=$('ivs_turb'); if(status)status.style.display='none';
    const wrap=document.createElement('div');wrap.className='turbReplicates';wrap.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(70px,1fr));gap:6px;margin-top:4px';
    ['1','2','3'].forEach(n=>{const lab=document.createElement('label');lab.className='turbMeas';lab.innerHTML='<input id="iv_turb_'+n+'" type="number" step="any" inputmode="decimal" placeholder="M'+n+'" aria-label="Turbidité mesure '+n+'" required>';wrap.appendChild(lab)});
    cell.insertBefore(wrap,base);
    const avg=document.createElement('div');avg.id='iv_turb_moyenne';avg.className='turbAvg';avg.style.marginTop='4px';avg.textContent='Moyenne : —';
    cell.insertBefore(avg,base);
    function refreshTurbAverage(){
      const vals=[1,2,3].map(n=>numOrNull(val('iv_turb_'+n))).filter(v=>v!==null);
      avg.textContent='Moyenne : '+(vals.length===3?((vals[0]+vals[1]+vals[2])/3).toFixed(2)+' NTU':'—');
    }
    ['1','2','3'].forEach(n=>$('iv_turb_'+n).addEventListener('input',refreshTurbAverage));
    const existing=state.editing&&records.find(r=>r.id===state.editing)?.insitu?.turb;
    const vals=Array.isArray(existing?.mesures)?existing.mesures:[existing?.value,existing?.value,existing?.value];
    vals.slice(0,3).forEach((v,i)=>{if(v!==undefined&&v!==null&&v!==''&&$('iv_turb_'+(i+1)))$('iv_turb_'+(i+1)).value=v});
    if(!existing&&oldValue){['1','2','3'].forEach(x=>$('iv_turb_'+x).value=oldValue)}
    refreshTurbAverage();
  })();
  /* Suppression du champ global "Mode de mesure" + reset des sélecteurs par sonde (ancien correctif) */
  setTimeout(()=>{
    $('insitu')?.querySelectorAll('.field').forEach(f=>{if(f.querySelector('label')?.textContent.trim()==='Mode de mesure')f.remove()});
    $('insitu')?.querySelectorAll('select[id^="imode_"]').forEach(sel=>{if(!sel.value)sel.value=''});
  },0);
}
function filterPanel(prefix=''){ 
  const p=prefix;
  const idk=k=>p+k;
  const col=(key,label)=>`<div class="filterCol">
    <div class="filterHead"><label class="check" style="border:0;padding:0;background:transparent"><input type="checkbox" id="filtreParam_${idk(key)}" value="Oui"><span>${label}${key==='autres'?`: <input id="filtre_${idk(key)}_nom" type="text" placeholder="préciser" style="width:120px;display:inline-block;margin-left:4px">`:''}</span></label></div>
    <div class="filterBody">
    <div class="field"><label>Volume filtré (mL)</label><input id="filtre_${idk(key)}_volume" type="number" step="any" disabled></div>
    <div class="field"><label>Mode de filtration réalisé</label><div class="radioGrid filterModes">
      <label class="radio"><input type="radio" name="filtreMode_${idk(key)}" value="Sous vide à l’aide d’une pompe" disabled> Sous vide à l’aide d’une pompe</label>
      <label class="radio"><input type="radio" name="filtreMode_${idk(key)}" value="À l’aide d’une seringue + filtre" disabled> À l’aide d’une seringue + filtre</label>
    </div></div>
    </div>
  </div>`;
  return `<div class="field"><label>Échantillons filtrés sur site ?</label>${yesNo('filtresSite'+(p||''))}</div>
  <div id="filterDateWrap${p}" class="grid2 hide"><div class="field"><label>Date de filtration</label><input id="filtreDate${p}" type="date"></div><div class="field"><label>Heure de filtration</label><input id="filtreHeure${p}" type="time"></div></div>
  <div class="filterTable"><div class="filterBanner"><div>Paramètre(s) filtré(s)<span class="hint filterHint">Cochez un paramètre pour saisir le volume filtré et le mode de filtration.</span></div>${col('chloro','Chlorophylle')}${col('metaux','Métaux')}${col('autres','Autre')}</div></div>
  <h3>Agents de conservation rajoutés sur site ?</h3>${yesNo('consOui'+(p||''))}
  <div id="consFields${p}" class="hide">
    ${(state.network==='BIO'?['HYDRECO']:['HYDRECO','EUROFINS']).map((lab,i)=>`<div class="labBlock"><div class="labTitle">Flaconnage du laboratoire ${i+1} : <input id="consLab${p}${i}" value="${lab}" class="labInput"></div>
      <div class="labGrid"><div><b>Paramètre(s) concerné(s)</b>${['DCO','NTK','COT','P total','Métaux'].map(x=>`<label class="check labCheck"><input type="checkbox" name="consParams_${p}${i}" value="${x}"><span>${x}</span></label>`).join('')}<label class="check labCheck"><input type="checkbox" name="consParams_${p}${i}" value="Autre"><span>Autre</span></label></div><div><b>Type d’agent de conservation</b>${['H2SO4','H3PO4','HNO3','K2Cr2O7','NaOH'].map(x=>`<label class="check labCheck"><input type="checkbox" name="consAgent_${p}${i}" value="${x}"><span>${x}</span></label>`).join('')}</div>
        <div><b>Conditionnement du conservateur</b><label class="check labCheck"><input type="radio" name="consCond_${p}${i}" value="Déjà présent dans le flacon"><span>Déjà présent dans le flacon</span></label><label class="check labCheck"><input type="radio" name="consCond_${p}${i}" value="Rajouté par le préleveur"><span>Rajouté par le préleveur</span></label><label class="check labCheck"><input type="radio" name="consCond_${p}${i}" value="Autre"><span>Autre</span></label></div>
        <div><b>Observation</b><textarea id="consObs${p}${i}" placeholder="Observation"></textarea></div>
        <div><b>Conservation</b><label class="check labCheck"><input type="checkbox" name="consKeep_${p}${i}" value="Glacière + blocs eutectiques"><span>Glacière + blocs eutectiques</span></label><label class="check labCheck"><input type="checkbox" name="consKeep_${p}${i}" value="Réfrigérateur"><span>Réfrigérateur</span></label><label class="check labCheck"><input type="checkbox" name="consKeep_${p}${i}" value="Autre"><span>Autre</span></label></div>
      </div></div>`).join('')}
  </div>`;
}
function bindFilterPanel(prefix=''){
  const p=prefix;
  const fs=`filtresSite${p}`, c=`consOui${p}`;
  document.querySelectorAll(`input[name="${fs}"]`).forEach(x=>x.onchange=()=>{
    $(`filterDateWrap${p}`)?.classList.toggle('hide',radioValue(fs)!=='Non')
  });
  document.querySelectorAll(`input[name="${c}"]`).forEach(x=>x.onchange=()=>{
    $(`consFields${p}`)?.classList.toggle('hide',radioValue(c)!=='Oui')
  });
  ['chloro','metaux','autres'].forEach(k=>{
    const ck=$(`filtreParam_${p+k}`); if(!ck)return;
    // Case cochée : le volume filtré et le mode de filtration apparaissent (masqués sinon, valeurs gardées)
    ck.onchange=()=>{
      const active=ck.checked;
      ck.closest('.filterCol')?.classList.toggle('on',active);
      const v=$(`filtre_${p+k}_volume`); if(v)v.disabled=!active;
      document.querySelectorAll(`input[name="filtreMode_${p+k}"]`).forEach(i=>i.disabled=!active);
    };
    ck.onchange();
  });
}

function bindRadioShow(name,wrapId,showValues){
  document.querySelectorAll(`input[name="${name}"]`).forEach(x=>x.onchange=()=>{
    const v=radioValue(name);$(wrapId)?.classList.toggle('hide',!showValues.includes(v));
  });
}
function buildSample(){
  (function buildSampleCore(){
  const h=$('sample');
  const common=`<div class="grid2">
    <div class="field"><label>Type d’échantillonnage</label><select id="stype"><option></option><option>Ponctuel</option><option>Composite</option><option>Autre</option></select></div>
    <div class="field"><label>Mode de prélèvement</label><div class="radioGrid"><label class="radio"><input type="radio" name="smode" value="Direct"> Direct</label><label class="radio"><input type="radio" name="smode" value="Seau / intermédiaire"> Seau / intermédiaire</label></div></div>
  </div><div class="field"><label>Gants nitriles à usage unique</label>${yesNo('gants')}</div>`;
  if(state.network==='ESO'){
    h.innerHTML=common+`<h3>Fiche ESO — caractéristiques du prélèvement</h3>
      <div class="grid2">
        <div class="field"><label>Nature du point</label><input id="esoNature" placeholder="AEP, PZ, source…"></div>
        <div class="field"><label>Lieu précis du prélèvement</label><input id="esoLieu" placeholder="Robinet, tête de puits, exutoire…"></div>
        <div class="field"><label>Point de référence choisi</label><input id="esoRef" placeholder="Haut de tubage, dalle, repère…"></div>
        <div class="field"><label>Pompe à demeure</label>${yesNo('pompeDemeureRadio')}</div>
      </div>
      <h3>Purge</h3>
      <div class="grid2">
        <div class="field"><label>Heure début purge</label><input id="purgeStart" type="time"></div>
        <div class="field"><label>Heure fin purge</label><input id="purgeEnd" type="time"></div>
        <div class="field"><label>Débit de purge (m³/h)</label><input id="purgeDebit" type="number" step="any"></div>
        <div class="field"><label>Durée de purge (min)</label><input id="purgeDuree" type="number" step="any"></div>
        <div class="field"><label>Niveau dynamique final (m)</label><input id="purgeNivFinal" type="number" step="any"></div>
        <div class="field"><label>Méthode de purge</label><input id="purgeMethode" placeholder="Pompe, tuyaux, protocole…"></div>
      </div>
      <h3>Échantillonnage ESO</h3>
      <div class="grid2">
        <div class="field"><label>Profondeur d’échantillonnage (m)</label><input id="esoEchProf" type="number" step="any"></div>
        <div class="field"><label>Débit de pompage (m³/h)</label><input id="esoEchDebit" type="number" step="any"></div>
        <div class="field"><label>Heure début prélèvement</label><input id="esoEchStart" type="time"></div>
        <div class="field"><label>Heure fin prélèvement</label><input id="esoEchEnd" type="time"></div>
        <div class="field"><label>Méthode d’échantillonnage</label><input id="esoEchMethode"></div>
        <div class="field"><label>Niveau piézométrique (m)</label><input id="esoNiveau" type="number" step="any"></div>
      </div>
      <h3>Pré-traitement / filtration</h3>${filterPanel('eso')}
      <h3>Remise / transport</h3>
      <div class="grid2">
        <div class="field"><label>Suivi température</label><select id="esoSuivi"><option></option><option>Pastilles min/max</option><option>Thermomètre flacon</option><option>Enregistreur</option></select></div>
        <div class="field"><label>Moyen de refroidissement</label><select id="esoFroid"><option></option><option>Glacière</option><option>Véhicule réfrigéré</option><option>Autre</option></select></div>
        <div class="field"><label>Organisme récepteur</label><input id="esoRecepteur"></div>
        <div class="field"><label>Date et heure de remise</label><input id="esoRemise" type="datetime-local"></div>
      </div>`;
    setTimeout(()=>{bindFilterPanel('eso');receivers('esoRecepteur')},0);
    return;
  }
  const base=common+`<h3>Pré-traitement / filtration / conservation</h3>${filterPanel('')}
    <h3>Transport</h3>
    <div class="grid2">
      <div class="field"><label>Moyen de refroidissement</label><select id="transportFroid"><option></option><option>Glacières + blocs eutectiques</option><option>Véhicule réfrigéré</option><option>Autre</option></select></div>
      <div class="field"><label>Suivi température</label><select id="transportSuivi"><option></option><option>Pastilles min/max</option><option>Thermomètre flacon</option><option>Enregistreur</option></select></div>
      <div class="field"><label>Organisme récepteur</label><input id="recepteur"></div>
      <div class="field"><label>Date / heure remise</label><input id="remise" type="datetime-local"></div>
    </div>`;
  const chimSed=(state.network==='Chimie'&&state.session==='S1 - Sept.26')?sedimentPanel('chimie'):'';
  h.innerHTML=base+chimSed;
  setTimeout(()=>{bindFilterPanel('');if(chimSed)bindSedimentPanel('chimie');receivers('recepteur')},0);
  })();
  const root=$('sample');if(!root)return;
  appendSampleTrace(root);
  /* Corrige l'ordre des champs labo + règles hauteur sédiment (ancien correctif) */
  setTimeout(()=>{
    if(typeof window.sedRules==='function')window.sedRules();
    document.querySelectorAll('.labGrid').forEach(g=>{const ag=[...g.children].find(d=>d.textContent.includes('Type d’agent')),pa=[...g.children].find(d=>d.textContent.includes('Paramètre(s) concerné(s)'));if(ag&&pa){g.insertBefore(pa,g.firstChild);g.insertBefore(ag,pa.nextSibling);ag.querySelectorAll('input').forEach(a=>a.disabled=true);pa.querySelectorAll('input').forEach(p=>p.onchange=()=>ag.querySelectorAll('input').forEach(a=>a.disabled=!g.querySelectorAll('input:checked').length))}});
  },0);
}function bindSampleVisibility(){bindFilterPanel('');bindFilterPanel('eso')}

function sedimentPanel(prefix,title='Échantillonnage de sédiments'){
  const p=prefix;
  return `<div class="sedimentPanel">
    <div class="sedimentTitle">${icone('flacon')} ${title}</div>
    <div class="sedimentRow"><div class="sedimentLabel">Prélèvement de sédiments réalisé ?</div><div class="sedimentValue">${yesNo(p+'Sed')}</div></div>
    <div id="${p}SedDetails" class="hide">
      <div class="sedimentRow"><div class="sedimentLabel">Port de gants nitriles à usage unique ?</div><div class="sedimentValue">${yesNo(p+'SedGants')}</div></div>
      <div class="sedimentRow"><div class="sedimentLabel">Hauteur prélevée</div><div class="sedimentValue"><input id="${p}SedHauteur" type="number" min="0" max="5" step="0.1" placeholder="…… cm" title="Maximum 5 cm"></div></div>
      <div class="sedimentRow"><div class="sedimentLabel">Type d’échantillonnage</div><div class="sedimentValue"><div class="radioGrid"><label class="radio"><input type="radio" name="${p}SedType" value="Ponctuel"> Ponctuel</label><label class="radio"><input type="radio" name="${p}SedType" value="Composite"> Composite</label><label class="radio"><input type="radio" name="${p}SedType" value="Autre"> Autre, préciser</label></div><input id="${p}SedTypeAutre" type="text" placeholder="Préciser" style="margin-top:6px"></div></div>
      <div class="sedimentRow"><div class="sedimentLabel">Mode de prélèvement</div><div class="sedimentValue"><div class="radioGrid"><label class="radio"><input type="radio" name="${p}SedMode" value="Direct"> Direct</label><label class="radio"><input type="radio" name="${p}SedMode" value="Intermédiaire (benne à sédiments, pelle…)" > Intermédiaire (benne à sédiments, pelle…)</label></div></div></div>
      <div class="sedimentRow"><div class="sedimentLabel">Si « intermédiaire », sélectionner l’outil de prélèvement utilisé</div><div class="sedimentValue"><div class="sedimentTools">${['Drague manuelle','Benne de type « Van Veen »','Benne de type « Ekman »','Carottier','Autre'].map((x,i)=>`<label class="check"><input type="checkbox" name="${p}SedOutil" value="${x}"><span>${x}</span></label>`).join('')}</div><input id="${p}SedOutilAutre" type="text" placeholder="Préciser autre outil" style="margin-top:6px"></div></div>
      <div class="sedimentRow"><div class="sedimentLabel">Tamisage des échantillons sur site ?</div><div class="sedimentValue">${yesNo(p+'SedTamis')}</div></div>
      <div id="${p}SedTamisDetails" class="hide">
        <div class="sedimentRow"><div class="sedimentLabel">Si oui, matériaux utilisés pour le tamisage</div><div class="sedimentValue">${yesNo(p+'SedMateriaux')}<input id="${p}SedMat" type="text" placeholder="Préciser les matériaux / équipement" style="margin-top:6px"></div></div>
        <div class="sedimentRow"><div class="sedimentLabel">Granulométrie du tamis</div><div class="sedimentValue"><div class="radioGrid"><label class="radio"><input type="radio" name="${p}SedGran" value="< 2 mm"> &lt; 2 mm</label><label class="radio"><input type="radio" name="${p}SedGran" value="< 0,63 mm"> &lt; 0,63 mm</label><label class="radio"><input type="radio" name="${p}SedGran" value="Autre"> Autre</label></div><input id="${p}SedGranAutre" type="text" placeholder="Préciser autre granulométrie" style="margin-top:6px"></div></div>
      </div>
    </div>
  </div>`;
}
function bindSedimentPanel(prefix){
  const p=prefix;
  document.querySelectorAll(`input[name="${p}Sed"]`).forEach(x=>x.onchange=()=>{
    const on=radioValue(p+'Sed')==='Oui';
    $(`${p}SedDetails`)?.classList.toggle('hide',!on);
    placeRiverFields(); // macrophytes / largeur / profondeur : dans le panneau seulement si « Oui »
  });
  document.querySelectorAll(`input[name="${p}SedTamis"]`).forEach(x=>x.onchange=()=>{
    const on=radioValue(p+'SedTamis')==='Oui';
    $(`${p}SedTamisDetails`)?.classList.toggle('hide',!on);
  });
}

// Rubrique 7 « Compléments pour les compartiments réalisés » : affichée selon les réponses de la rubrique 6
function buildSpecific(){buildSpecificCore();if(window.compBio)window.compBio.sync()}
function buildSpecificCore(){
  const h=$('specific');h.innerHTML='';
  if(state.network==='EL'){
    const s=getStation(),mec=s?.type==='MEC';
    h.innerHTML=`<div class="elHead"><div><b>INFORMATIONS SPÉCIFIQUES EL</b><div class="hint" style="color:#fff">Lecture de la fiche ${mec?'MEC':'MET'} du modèle Excel</div></div><span class="elBadge">${mec?'MEC':'MET'}</span></div>
    <div class="grid2"><div class="field"><label>Session</label><input class="readonly" readonly value="${escapeHTML(state.session||'')}"></div>
    </div>`;
    return;
  }
  if(state.network==='BIO'&&state.activity===BIO_EAU_ACTIVITY){
    const s=getStation();
    const ceModule=`<div class="bioModuleTitle">${icone('vague')} Module Cours d’eau</div>
      <div class="banner info"><b>Fiche BIO par station.</b> Opération sélectionnée : <b>${escapeHTML(state.bioOperation||'—')}</b>.</div>
      <div class="grid2"><div class="field"><label>Référence opération Eau / Cours d’eau</label><input id="bioSemaine"></div><div class="field"><label>Lecture échelle / information hydrométrique (m)</label><input id="bioEchelle"></div>
      ${state.bioOperation==='PC+IA+ADNe'?'<div class="field"><label>Référence prélèvement ADNe</label><input id="adneRef"></div><div class="field"><label>Observation ADNe</label><input id="adneObs"></div>':''}
      ${state.bioOperation==='PC+IA+Phyto'?'<div class="field"><label>Référence prélèvement Phytoplancton</label><input id="phytoRef"></div><div class="field"><label>Observation Phytoplancton</label><input id="phytoObs"></div></div><div class="banner info">'+icone('loupe')+' <b>Consignes ONEMA — fixation et conservation du phytoplancton.</b> Fixation au Lugol alcalin : environ 0,5&nbsp;% dans l’échantillon (≈ 8 gouttes / 100 mL, teinte brun clair « whisky »). Conservation : 3 semaines maximum à l’obscurité à température ambiante, ou 12 mois si maintenu au froid et à l’obscurité (1 à 4&nbsp;°C). Pour une conservation plus longue (2 ans minimum requis), une double fixation au glutaraldéhyde (0,5&nbsp;%) ou au formol (5&nbsp;%) est indispensable. Filtration chlorophylle : privilégier un filtrat exempt de lumière, jusqu’au dosage (norme NF T90-117).</div><div class="grid2"><div class="field"><label>Fixateur utilisé</label><select id="phytoFixateur"><option value="">— sélectionner —</option><option>Lugol alcalin</option><option>Glutaraldéhyde</option><option>Formol</option><option>Lugol + double fixation</option></select></div><div class="field"><label>Volume de fixateur ajouté (mL)</label><input id="phytoFixateurVol" type="number" step="any"></div><div class="field"><label>Volume filtré pour la chlorophylle (mL)</label><input id="phytoChloroVol" type="number" step="any"></div><div class="field"><label>Transparence — disque de Secchi (m)</label><input id="phytoSecchi" type="number" step="any"></div>':''}</div>`;
    // Compartiments Diatomées / IA / Ichtyofaune (module Biote poissons compris) : js/compartiments-bio.js
    h.innerHTML=ceModule+(window.compBio?window.compBio.html({net:'BIO'}):'');
    if(window.compBio)window.compBio.after();
    return;
  }
  if(state.network==='RCO'&&state.activity===RCO_COMBINED_ACTIVITY){
    const s1 = state.session===RCO_SESSION_IA;
    h.innerHTML=`<div class="banner info">CCTP RCO : Eau + Sédiments + IA + Diatomées sont traités ensemble. Les stations supplémentaires IA/Diat sont disponibles uniquement en S1 — Octobre 2026.</div>
      <div class="grid2">
        <div class="field"><label>Eau prélevée ?</label>${yesNo('rcoEau')}</div>
      </div>
      ${sedimentPanel('rco')}
      ${s1&&window.compBio ? window.compBio.html({net:'RCO'}) : ''}
      <div class="field"><label>Notes RCO</label><textarea id="rcoBioObs"></textarea></div>`;
    setTimeout(()=>bindSedimentPanel('rco'),0);
    if(s1&&window.compBio)window.compBio.after();
    return;
  }
  if(state.network==='ESO'){
    h.innerHTML=`<div class="banner info">Structure ESO calée sur la fiche terrain : lieu précis, référence, purge, mesures physico-chimiques, prélèvement, filtration et remise.</div>`;
    return;
  }
  h.innerHTML=`<div class="field"><label>Référence / informations spécifiques</label><input id="specRef"></div>`;
}

function buildAll(){
  homeRiverFields(); // avant toute reconstruction : ces champs ne doivent jamais être détruits avec un panneau
  if(isEL()){
    buildELInsitu();buildELSample();buildSpecific();buildELSite();initCanvases();
    const s=getStation(); if(s&&$('elDepth')){$('elDepth').value=s.type==='MEC'?'10':'';refreshELDepthLevels();}
    return;
  }
  restoreSandreSite();buildInsitu();buildSample();buildSpecific();initCanvases();
  placeRiverFields();
}
// Recouvrement macrophytes, largeur et profondeur moyenne du cours d'eau : dans « Échantillonnage de
// sédiments » quand la fiche en comporte un (RCO, Chimie S1) et que le prélèvement de sédiments est réalisé
// (« Oui » : ils suivent la question, avec le reste du panneau), sinon dans les conditions du site (BIO,
// Chimie S2-S4, sédiments non prélevés…). Mêmes identifiants : rien ne change dans les fiches enregistrées.
const RIVER_FIELDS=['macro','largeur','profMoy'],riverHome={};
function homeRiverFields(){
  RIVER_FIELDS.forEach(id=>{const f=$(id)?.closest('.field');const ph=riverHome[id];if(f&&ph&&ph.parentNode&&f.previousSibling!==ph)ph.after(f)});
  document.querySelectorAll('.riverFields').forEach(b=>{if(!b.querySelector('input'))b.remove()});
}
function placeRiverFields(){
  const panel=document.querySelector('#specific .sedimentPanel,#sample .sedimentPanel');if(!panel){homeRiverFields();return}
  const det=panel.querySelector('[id$="SedDetails"]'),nom=det?det.id.replace(/Details$/,''):'';
  if(!det||radioValue(nom)!=='Oui'){homeRiverFields();return}
  let box=panel.querySelector('.riverFields');
  if(!box){box=document.createElement('div');box.className='riverFields grid2';det.prepend(box)}
  RIVER_FIELDS.forEach(id=>{const f=$(id)?.closest('.field');if(!f)return;if(!riverHome[id]){riverHome[id]=document.createComment('emplacement '+id);f.before(riverHome[id])}box.appendChild(f)});
}

function collectSimple(ids){
  const o={};ids.forEach(id=>{if($(id))o[id]=val(id)});return o;
}
function radioValue(name){return document.querySelector(`input[name="${name}"]:checked`)?.value||''}
function collectInsitu(){
  if(state.network==='EL'){
    const o={type:elStationType(),profondeur:val('elDepth'),profondeurs:{surface:val('el_depth_surf'),intermediaire:val('el_depth_inter'),fond:val('el_depth_fond')},params:{}};
    ['temp','ph','sal','condus','condms','o2mg','o2pc'].forEach(k=>{
      o.params[k]={surface:val(`el_${k}_surf`),intermediaire:val(`el_${k}_inter`),fond:val(`el_${k}_fond`),sonde:val(`el_probe_${k}`)};
    });
    o.turbidite={};
    ['surf','inter','fond'].forEach(d=>{
      const a=[1,2,3].map(n=>numOrNull(val(`el_turb_${d}_${n}`)));
      o.turbidite[d]={mesures:a,moyenne:a.every(v=>v!==null)?a.reduce((x,y)=>x+y,0)/3:null,sonde:val('el_probe_turb')};
    });
    return o;
  }
  const ps=['ph','temp','cond','sal','o2mg','o2pc','turb','air','redox'];
  const o={mode:state.network==='ESO'?radioValue('eso_mode'):radioValue('global_mode')};
  ps.forEach(k=>{
    if($('iv_'+k))o[k]={value:val('iv_'+k),gmao:val('ig_'+k),nom:val('ign_'+k),serie:val('igs_'+k),etalonnage:val('ic_'+k),controle:val('iq_'+k)}
  });
  /* Mode de mesure par sonde (ancien correctif) */
  Object.keys(o).forEach(k=>{if(k==='mode')return;const m=$('imode_'+k);if(m)o[k].mode=m.value});
  o.mode='par appareil';
  /* Turbidité : mesures, nombre valide et moyenne (ancien correctif) */
  if(o.turb){
    const vals=[1,2,3].map(n=>numOrNull(val('iv_turb_'+n)));
    o.turb.mesures=vals;
    const valid=vals.filter(v=>v!==null);
    o.turb.nbMesures=valid.length;
    o.turb.value=valid.length===3?(valid[0]+valid[1]+valid[2])/3:'';
    o.turb.moyenne=o.turb.value;
  }
  return o;
}function collectSample(){
  if(state.network==='EL'){
    const o=collectSimple(['stype','elMoyenEchSample','elConservationSample','elFiltreChloro','elVfChloro','transportFroid','transportSuivi','recepteur','remise']);
    o.smode=radioValue('smode');o.gants=radioValue('gants');o.elChloro=radioValue('elChloro');
    o.recepteurs=$('recepteur')?._receiverRows?.()||[];
    o.recepteur=o.recepteurs.map(x=>x.organisme).filter(Boolean).join(' ; ');
    o.remise=o.recepteurs[0]?.dateHeure||'';
    return o;
  }
  const ids=['stype','filtreDate','filtreHeure','filtre_chloro_volume','filtre_metaux_volume','filtre_autres_volume','filtre_autres_nom','recepteur','remise','transportFroid','transportSuivi','esoNature','esoLieu','esoRef','purgeStart','purgeEnd','purgeDebit','purgeDuree','purgeNivFinal','purgeMethode','esoEchProf','esoEchDebit','esoEchStart','esoEchEnd','esoEchMethode','esoNiveau','esoSuivi','esoFroid','esoRecepteur','esoRemise','filtreDateeso','filtreHeureeso','filtre_esochloro_volume','filtre_esometaux_volume','filtre_esoautres_volume','filtre_esoautres_nom'];
  const o=collectSimple(ids);
  o.smode=radioValue('smode');o.gants=radioValue('gants');o.filtresSite=radioValue('filtresSite');o.filtresSiteEso=radioValue('filtresSiteeso');o.consOui=radioValue('consOui');o.consOuiEso=radioValue('consOuieso');
  o.pompeDemeure=radioValue('pompeDemeureRadio');
  ['chloro','metaux','autres'].forEach(k=>{
    o['filtreParam_'+k]=!!$(`filtreParam_${k}`)?.checked;
    o['filtreMode_'+k]=radioValue('filtreMode_'+k);
    o['filtreParam_eso_'+k]=!!$(`filtreParam_eso${k}`)?.checked;
    o['filtreMode_eso_'+k]=radioValue('filtreMode_eso'+k);
  });
  // ESO-specific radio values
  ['rco','chimie'].forEach(p=>{
    const cap=p==='rco'?'rco':'chimie';
    o[cap+'Sed']=radioValue(cap+'Sed');
    o[cap+'SedGants']=radioValue(cap+'SedGants');
    o[cap+'SedTamis']=radioValue(cap+'SedTamis');
    o[cap+'SedType']=radioValue(cap+'SedType');
    o[cap+'SedTypeAutre']=val(cap+'SedTypeAutre');
    o[cap+'SedHauteur']=val(cap+'SedHauteur');
    o[cap+'SedMode']=radioValue(cap+'SedMode');
    o[cap+'SedGran']=radioValue(cap+'SedGran');
    o[cap+'SedMateriaux']=radioValue(cap+'SedMateriaux');
    o[cap+'SedMat']=val(cap+'SedMat');
    o[cap+'SedGranAutre']=val(cap+'SedGranAutre');
    o[cap+'SedOutilAutre']=val(cap+'SedOutilAutre');
    o[cap+'SedOutils']=[...document.querySelectorAll(`input[name="${cap}SedOutil"]:checked`)].map(x=>x.value);
    o[cap+'SedRecepteur']=val(cap+'SedRecepteur');
    o[cap+'SedRemise']=val(cap+'SedRemise');
  });
  // Conservation blocks
  ['','eso'].forEach(p=>{
    const cons=radioValue('consOui'+p); if(cons){o['consOui'+p]=cons; o['consLabs'+p]=[0,1].map(i=>({lab:val(`consLab${p}${i}`),agents:[...document.querySelectorAll(`input[name="consAgent_${p}${i}"]:checked`)].map(x=>x.value),params:[...document.querySelectorAll(`input[name="consParams_${p}${i}"]:checked`)].map(x=>x.value),conditionnement:radioValue(`consCond_${p}${i}`),observation:val(`consObs${p}${i}`),conservation:[...document.querySelectorAll(`input[name="consKeep_${p}${i}"]:checked`)].map(x=>x.value)}))}
  });
  o.recepteurs=$('recepteur')?._receiverRows?.()||[]; o.esoRecepteurs=$('esoRecepteur')?._receiverRows?.()||[]; o.recepteur=o.recepteurs.map(x=>x.organisme).filter(Boolean).join(' ; '); o.remise=o.recepteurs[0]?.dateHeure||''; o.esoRecepteur=o.esoRecepteurs.map(x=>x.organisme).filter(Boolean).join(' ; '); o.esoRemise=o.esoRecepteurs[0]?.dateHeure||'';
  return o;
}
function collectSpecific(){
  // Boutons radio : la réponse cochée, par nom (auparavant ignorés quand ils n'avaient pas d'id —
  // ex. RCO « Eau prélevée ? », « Invertébrés… », « Diatomées… » — ou enregistrés avec la valeur
  // de leur attribut même non cochés quand ils en avaient un).
  const o={};document.querySelectorAll('#specific input,#specific select,#specific textarea').forEach(e=>{
    if(e.closest('.riverFields'))return; // macrophytes / largeur / profondeur moyenne : enregistrés dans les conditions du site
    if(e.type==='radio'){if(e.checked&&e.name)o[e.name]=e.value;return}
    if(e.id)o[e.id]=e.type==='checkbox'?e.checked:e.value;
  });return o;
}
function collectConditions(){
  if(state.network==='EL'){
    return collectSimple(['meteo','hydro','irisations','mousse','boues','feuilles','aspect','ombre','typePrelSandre','teinte','elIntensite','elIncidence','siteObs','elMer','elMaree','elCoefMaree','elActivites','limpidite']);
  }
  return collectSimple(['meteo','seuil','typePrelSandre','hydro','aspect','irisations','mousse','feuilles','boues','autresCorps','teinte','coloration','limpidite','odeur','ombre','berge','debitTendance','macro','largeur','profMoy','siteObs',...(window.compBio?window.compBio.siteIds:[])]);
}
// Convertit un point terrain (saisi dans la projection choisie par l'agent) vers UTM 22N —
// la projection de référence utilisée pour les coordonnées théoriques des stations — afin que
// l'écart GPS théorique/terrain reste correct même si le relevé terrain a été fait en UTM 21N
// (cas fréquent dans l'ouest de la Guyane, à cheval sur les deux fuseaux).
// Valeur numérique d'un champ, ou null s'il est vide (Number('') vaut 0 : une mesure non faite
// était enregistrée / tracée comme 0 mg/L, 0 NTU…).
function numOrNull(v){if(v===''||v==null)return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null}
// Coordonnées théoriques d'une station ramenées en UTM 22N (une station personnalisée saisie en
// UTM 21N donnait un écart GPS d'environ 665 km).
function stationXY22(s){return s?terrainToZone22(s.x,s.y,s.projection):null}
function terrainToZone22(xRaw,yRaw,projLabel){
  const x=numOrNull(xRaw),y=numOrNull(yRaw); // vide = absent (Number('') valait 0 : faux écart de ~600 km)
  if(x===null||y===null)return null;
  if(/21/.test(String(projLabel||''))){
    if(typeof utmToLatLon!=='function'||typeof latLonToUtm!=='function')return null; // module géo pas encore chargé : pas de conversion silencieuse hasardeuse
    const [lat,lon]=utmToLatLon(x,y,21);
    return latLonToUtm(lat,lon,22);
  }
  return [x,y];
}
function updateDistance(){
  const s=getStation(),s22=stationXY22(s);
  const proj=val('projection'),conv=terrainToZone22(val('xT'),val('yT'),proj);
  const convEl=$('xyTConverted');
  if(s22&&conv&&typeof ecartGPS==='function'){
    const d=ecartGPS(s22[0],s22[1],conv[0],conv[1]);
    $('distance').textContent=d.toFixed(1)+' m';
    if(window.ecartIllustre)window.ecartIllustre(s22,conv,d); // schéma de l'écart (js/fiche-guidage.js, écran seulement)
    if(convEl){
      if(/21/.test(proj))convEl.textContent='Converti en RGFG95 / UTM22N pour le calcul : X='+conv[0].toFixed(2)+' · Y='+conv[1].toFixed(2);
      else convEl.textContent='';
    }
  }else{
    $('distance').textContent='—';
    if(window.ecartIllustre)window.ecartIllustre(null);
    if(convEl)convEl.textContent='';
  }
}
$('xT').oninput=updateDistance;$('yT').oninput=updateDistance;
$('projection')?.addEventListener('change',updateDistance);

/* Canevas (schéma / signature) : le contenu est conservé dans state.draw / state.signature, remis à jour
   après chaque trait. Le canevas n'est dimensionné que lorsqu'il est réellement visible : si la fiche est
   ouverte depuis un autre onglet (modification), il est masqué et mesure 0×0 — il est alors redimensionné
   au premier affichage / au premier trait, et le dessin existant est redessiné (jamais effacé). */
function canvasKey(c){return c.id==='signature'||c.id==='signature2'?c.id:'draw'}
function applyPen(c){
  const ctx=c.getContext('2d'),pen=c._pen||{color:'#17212b',eraser:false};
  ctx.lineCap='round';ctx.lineJoin='round';
  if(pen.eraser){ctx.globalCompositeOperation='destination-out';ctx.lineWidth=16}
  else{ctx.globalCompositeOperation='source-over';ctx.strokeStyle=pen.color;ctx.lineWidth=2}
}
function fitCanvas(c){
  const r=c.getBoundingClientRect();if(!r.width||!r.height)return false;
  const dpr=devicePixelRatio||1,w=Math.round(r.width*dpr),h=Math.round(r.height*dpr);
  if(c.width===w&&c.height===h)return true;
  const key=canvasKey(c);
  // Contenu de référence : state[key] (mis à jour après chaque trait) ; à défaut, le canevas.
  const prev=state[key]||((c.width>0&&c.height>0&&c._hasContent)?c.toDataURL('image/png'):null);
  c.width=w;c.height=h;
  const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);applyPen(c);
  if(prev)restoreCanvas(c,prev);
  return true;
}
function fitCanvases(){['draw','signature','signature2'].forEach(id=>{const c=$(id);if(c)fitCanvas(c)})}
function setupCanvas(c){
  const key=canvasKey(c);
  fitCanvas(c);applyPen(c);
  let active=false;
  const pos=e=>{const q=c.getBoundingClientRect();return [e.clientX-q.left,e.clientY-q.top]};
  c.onpointerdown=e=>{fitCanvas(c);applyPen(c);active=true;c.setPointerCapture(e.pointerId);const ctx=c.getContext('2d'),[x,y]=pos(e);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+0.01,y+0.01);ctx.stroke()};
  c.onpointermove=e=>{if(!active)return;const ctx=c.getContext('2d'),[x,y]=pos(e);ctx.lineTo(x,y);ctx.stroke()};
  // Fin d'un trait : image mémorisée, puis brouillon automatique (le schéma n'était pas sauvegardé en cas d'arrêt)
  const end=()=>{if(!active)return;active=false;c._hasContent=true;try{state[key]=c.toDataURL('image/png')}catch(_){}if(window.markDraftDirty)window.markDraftDirty()};
  c.onpointerup=end;c.onpointercancel=end;return c.getContext('2d')
}
// Palette de couleurs et gomme pour le canvas "Schéma / dessin" : la gomme efface localement
// (transparence, via globalCompositeOperation="destination-out") plutôt que tout le dessin —
// seul l'endroit où l'on repasse est effacé, le reste du schéma reste intact.
function setupDrawTools(canvas){
  if(!canvas||canvas.dataset.toolsReady)return;canvas.dataset.toolsReady='1';
  canvas._pen=canvas._pen||{color:'#17212b',eraser:false};
  const swatches=document.querySelectorAll('#drawColors .swatch');
  swatches.forEach(b=>b.onclick=()=>{
    canvas._pen={color:b.dataset.color,eraser:false};
    swatches.forEach(x=>x.classList.remove('sel'));b.classList.add('sel');
    const eraserBtn=$('drawEraser');if(eraserBtn)eraserBtn.classList.remove('sel');
    applyPen(canvas);
  });
  const eraserBtn=$('drawEraser');
  if(eraserBtn)eraserBtn.onclick=()=>{
    canvas._pen={color:canvas._pen.color,eraser:!canvas._pen.eraser};
    eraserBtn.classList.toggle('sel',canvas._pen.eraser);
    applyPen(canvas);
  };
}
// Remplace le contenu du canevas par l'image "data" (ou le laisse vide si data est vide).
// Le canevas est d'abord effacé, et une image encore en cours de chargement pour une fiche
// précédente est ignorée (jeton) : sans cela, ouvrir une fiche puis une autre superposait les
// schémas et les signatures, et une fiche sans schéma héritait de celui de la fiche précédente.
function setCanvasContent(c,data){
  if(!c)return;
  const token=c._contentToken=(c._contentToken||0)+1;
  const x=c.getContext('2d');
  x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.restore();
  c._hasContent=false;
  if(!data)return;
  const key=canvasKey(c);
  const im=new Image();
  im.onload=()=>{
    if(c._contentToken!==token)return; // une autre image a été demandée entre-temps
    // Dessin en pixels réels (transformation neutre) : le canevas peut ne pas encore avoir été
    // dimensionné (fiche ouverte depuis un autre onglet), sans quoi l'image était réduite dans
    // un coin puis enregistrée ainsi. "destination-over" place l'image SOUS un éventuel trait
    // fait pendant son chargement.
    // Schéma dont les proportions diffèrent de la zone de dessin (dessin fait avant qu'elle soit
    // agrandie, ou sur un écran d'une autre taille) : placé entier et centré, sans être déformé.
    let dx=0,dy=0,dw=c.width,dh=c.height;
    if(key==='draw'&&im.width&&im.height&&c.width&&c.height&&Math.abs(im.width/im.height-c.width/c.height)>0.02*c.width/c.height){
      const s=Math.min(c.width/im.width,c.height/im.height);dw=im.width*s;dh=im.height*s;dx=(c.width-dw)/2;dy=(c.height-dh)/2;
    }
    x.save();x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='destination-over';
    x.drawImage(im,dx,dy,dw,dh);x.restore();
    applyPen(c);
    if(c.width>0&&c.height>0&&isCanvasBlank(c)){
      // Image entièrement transparente (fiche non signée d'une ancienne version, enregistrée
      // comme image blanche) : considérée comme vide, pour que le contrôle qualité le voie.
      c._hasContent=false;if(state[key]===data)state[key]=null;return;
    }
    c._hasContent=true;
    // Un trait a été fait pendant le chargement : la référence doit inclure image + trait.
    if(state[key]&&state[key]!==data){try{state[key]=c.toDataURL('image/png')}catch(_){}}
  };
  im.src=data;
}
function isCanvasBlank(c){
  try{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]!==0)return false;return true}
  catch(e){return false}
}
function restoreCanvas(c,data){setCanvasContent(c,data)}
// Aligne les deux canevas sur la fiche en cours (state.draw / state.signature).
function syncCanvases(){setCanvasContent($('draw'),state.draw);setCanvasContent($('signature'),state.signature);setCanvasContent($('signature2'),state.signature2)}
window.syncCanvases=syncCanvases;
// Contenu à enregistrer : le canevas s'il contient un tracé ou une image chargée, sinon le
// contenu mémorisé, sinon rien. Un canevas vierge n'est plus enregistré comme une image
// blanche — celle-ci faisait passer à tort le contrôle « Signature présente ».
// (state.draw / state.signature sont mis à jour après chaque trait et à chaque effacement : ils
// font foi. Ne pas ré-encoder le canevas évite de déformer et de dégrader un schéma qu'on n'a
// pas touché quand la fiche est modifiée sur un appareil dont l'écran a une autre taille.)
function canvasData(id){const c=$(id),key=canvasKey(c);return state[key]||''}
function initCanvases(){
  const dEl=$('draw'),sEl=$('signature');
  /* Le contenu de référence est state.draw / state.signature (mis à jour après chaque trait) :
     on remplace toujours le canevas par ce contenu, vide compris, sans jamais superposer. */
  setupCanvas(dEl);setupCanvas(sEl);if($('signature2'))setupCanvas($('signature2'));setupDrawTools(dEl);
  syncCanvases();
}
$('clearDraw').onclick=()=>{
  const c=$('draw'),ctx=c.getContext('2d');
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.restore();state.draw=null;c._hasContent=false;
  c._pen={color:'#17212b',eraser:false};applyPen(c);
  document.querySelectorAll('#drawColors .swatch').forEach((b,i)=>b.classList.toggle('sel',i===0));
  $('drawEraser')?.classList.remove('sel');
  if(window.markDraftDirty)window.markDraftDirty();
};
['','2'].forEach(n=>{if($('clearSig'+n))$('clearSig'+n).onclick=()=>{const c=$('signature'+n),x=c.getContext('2d');x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.restore();state['signature'+n]=null;c._hasContent=false;if(window.markDraftDirty)window.markDraftDirty()}});
$('printBtn').onclick=()=>{preparePrint();if(window.printFiche)window.printFiche();else window.print()}; // fiche mise en page : js/fiche-print.js

function compress(file){
  return new Promise(res=>{const fr=new FileReader(),im=new Image();fr.onload=()=>{im.onload=()=>{const max=1280,s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};im.src=fr.result};fr.readAsDataURL(file)})
}
function renderPhotos(){
  const h=$('mediaGrid');h.innerHTML='';
  state.photos.forEach((p,i)=>{const d=document.createElement('div');d.className='thumb';d.innerHTML=`<img src="${p}"><button>×</button>`;d.querySelector('button').onclick=()=>{state.photos.splice(i,1);renderPhotos()};h.appendChild(d)})
}

function collectRecord(){
  const s=getStation();
  const r={
    id:state.editing||Date.now()+'_'+Math.random().toString(36).slice(2,7),
    network:state.network,activity:state.activity,bioOperation:state.bioOperation,session:state.session,station:state.station,stationInfo:s,
    date:val('date'),heureDebut:val('start'),heureFin:val('end'),heurePassage:val('passage'),photoAnnexeObs:val('photoAnnexeObs'),organisme:val('org'),preleveurs:state.preleveurs,
    xTheorique:(stationXY22(s)?.[0]??s?.x)??'',yTheorique:(stationXY22(s)?.[1]??s?.y)??'',xTerrain:val('xT'),yTerrain:val('yT'),ecartM:$('distance').textContent,
    conditions:collectConditions(),insitu:collectInsitu(),sample:collectSample(),specific:collectSpecific(),
    photos:(state.photos||[]).map(p=>typeof p==='string'?{data:p,group:'Amont'}:p),projection:val('projection'),schemaLegend:{ecoulement:!!$('legendeEcoulement')?.checked,prelevement:!!$('legendePrelevement')?.checked,berges:!!$('legendeBerges')?.checked,acces:!!$('legendeAcces')?.checked,autre:val('legendeAutre')},dessin:canvasData('draw'),signature:canvasData('signature'),signName:val('signName'),signature2:$('signature2')?canvasData('signature2'):'',signName2:val('signName2'),
    prelevementRealise:radioValue('prelevementRealise')||'Oui',
    qc:radioValue('qc'),qcType:val('qcType'),obs:val('obs'),comment:val('comment'),insituBoitier:val('insituBoitier'),formValues:snapshotForm(),savedAt:new Date().toISOString(),
    appBuild:window.APP_BUILD||''
  };
  /* --- Champs qualité / traçabilité étendus (ancien correctif) --- */
  r.methodRef=val('methodRef');r.methodVersion=val('methodVersion');
  r.sampleTrace={sampleId:val('sampleId'),bottleLot:val('sampleBottleLot'),tempDeparture:val('tempDeparture'),tempReception:val('tempReception'),transportAgent:val('transportAgent'),custodyDate:val('custodyDate'),custodyObs:val('custodyObs')};
  r.quality={representative:radioValue('representative'),representativeJustification:val('representativeJustification'),qcBlank:radioValue('qc_blank'),qcDuplicate:radioValue('qc_duplicate'),qcMaterial:radioValue('qc_material'),uncertaintySource:val('uncertaintySource')};
  /* --- Légende du schéma étendue + regroupement des photos (ancien correctif) --- */
  r.projection=val('projection');
  const lk=['ecoulement','prelevement','sediment','foret','herbes','branche','arbre','tronc','plantes','voiture','roches','bateauNonMotorise','bateau','carbet','boues','pont','maison','village','activite','sables','route','cale','industrielle'];
  r.schemaLegend={};lk.forEach(k=>{const id='legende'+k.charAt(0).toUpperCase()+k.slice(1);r.schemaLegend[k]=!!$(id)?.checked});
  r.schemaLegend.autre=val('legendeAutre');
  r.photos=(state.photos||[]).map(p=>typeof p==='string'?{data:p,group:'Amont'}:p);
  /* Unités canoniques des mesures in situ (ancien correctif) */
  if(r.insitu)Object.entries(r.insitu).forEach(([k,d])=>{if(d)d.unite=(window.UNITS&&window.UNITS[k])||d.unite||''});
  return r;
}
// « Effacer » : même remise à zéro que après un enregistrement (clearFormNoConfirm). Auparavant
// tous les champs de l'appli étaient vidés, y compris la VALEUR des boutons Oui/Non (les réponses
// cochées étaient ensuite enregistrées vides jusqu'au rechargement) et des réglages d'autres
// onglets (identifiant Google Drive, recherche, validateur...).
function clearForm(){
  if(!confirm('Effacer le formulaire en cours ?'))return;
  if(typeof window.clearFormNoConfirm==='function'){window.clearFormNoConfirm();renderPhotos();return}
  state={network:null,activity:null,bioOperation:null,session:null,station:null,editing:null,preleveurs:[],photos:[],draw:null,signature:null,signature2:null};
  document.querySelectorAll('input,textarea').forEach(e=>{if(e.type!=='file'&&e.type!=='radio'&&e.type!=='checkbox')e.value=''});
  document.querySelectorAll('select').forEach(e=>e.value='');document.querySelectorAll('input[type=radio],input[type=checkbox]').forEach(e=>e.checked=false);
  document.querySelectorAll('#networks .chip').forEach(c=>c.classList.remove('sel'));fill('station',[]);
  $('activityWrap').classList.add('hide');$('sessionWrap').classList.add('hide');hideForm();renderPre();renderPhotos();if(window.drawPhotoGroups)drawPhotoGroups();if(window.clearDraft)window.clearDraft();$('save').textContent='Enregistrer la fiche';
  syncCanvases(); // efface schéma et signature de la fiche précédente
}
$('clearForm').onclick=clearForm;

function updateCount(){$('count').textContent=records.length}
$('search').oninput=()=>{if(typeof window.renderList==='function')window.renderList()};

function loadRecord(id){
  (function loadRecordCore(id){
  const f=records.find(x=>x.id===id);if(!f)return;
  clearFicheFields(); // rien de la fiche précédemment affichée ne doit rester (champs absents de f)
  state.editing=id;state.network=f.network;state.activity=f.activity;state.bioOperation=f.bioOperation||'';state.session=f.session;state.station=f.station;state.preleveurs=[...(f.preleveurs||[])];state.photos=(f.photos||[]).map(p=>p&&typeof p==='object'?{...p}:p);state.draw=f.dessin||null;state.signature=f.signature||null;state.signature2=f.signature2||null;
  selectNetwork(f.network);
  state.activity=f.activity;state.preleveurs=[...(f.preleveurs||[])];state.bioOperation=f.bioOperation||'';
  // Legacy activity names
  if(state.network==='BIO' && ['Eau dans un cours d’eau (CE)','Phytoplancton','ADNe','Eau dans un cours d’eau / ADNe / Phytoplancton','Eaux de surface — stations communes CE + ADNe + Phytoplancton'].includes(f.activity)){
    state.activity=BIO_EAU_ACTIVITY;
    if(!state.bioOperation) state.bioOperation='PC+IA';
  }
  $('activity').value=state.activity||'';
  $('bioOperationWrap').classList.toggle('hide',!(state.network==='BIO'&&state.activity===BIO_EAU_ACTIVITY));
  fill('bioOperation',BIO_OPERATIONS);$('bioOperation').value=state.bioOperation||'';
  fill('session',sessions(state.network));$('session').value=f.session||'';state.session=f.session||null;fillStations();$('station').value=f.station||'';state.station=f.station||null;renderAuto();showForm();buildAll(); setTimeout(()=>{const rs=f.sample||{};receivers('recepteur');receivers('esoRecepteur');$('recepteur')?._renderReceiverRows?.(rs.recepteurs||((rs.recepteur||rs.remise)?[{organisme:rs.recepteur||'',dateHeure:rs.remise||''}]:[]));$('esoRecepteur')?._renderReceiverRows?.(rs.esoRecepteurs||((rs.esoRecepteur||rs.esoRemise)?[{organisme:rs.esoRecepteur||'',dateHeure:rs.esoRemise||''}]:[]))},180);
  if(f.insitu?.mode){const name=state.network==='ESO'?'eso_mode':'global_mode';const q=document.querySelector(`input[name="${name}"][value="${f.insitu.mode}"]`);if(q)q.checked=true}
  if(f.insitu){
    Object.keys(f.insitu).forEach(k=>{
      const d=f.insitu[k];if(d&&typeof d==='object'&&$(`iv_${k}`)){
        $(`iv_${k}`).value=d.value||'';if($(`ig_${k}`)){setSelectKeep($(`ig_${k}`),d.gmao,EQ_KEEP);const e=equipmentByGmao(d.gmao||'');if($(`ign_${k}`))$(`ign_${k}`).value=e?.nom||d.nom||'';if($(`igs_${k}`))$(`igs_${k}`).value=e?.serie||d.serie||''}
        if($(`ic_${k}`))$(`ic_${k}`).value=d.etalonnage||'';if($(`iq_${k}`))$(`iq_${k}`).value=d.controle||'';if($(`imode_${k}`))$(`imode_${k}`).value=d.mode||''
      }
    })
  }
  if(f.insitu?.turb){
    const tm=f.insitu.turb.mesures||[];
    [1,2,3].forEach((n,i)=>{if($('iv_turb_'+n))$('iv_turb_'+n).value=(tm[i]!=null?tm[i]:'')});
    const avg=$('iv_turb_moyenne');
    if(avg){const vals=[1,2,3].map(n=>numOrNull(val('iv_turb_'+n))).filter(v=>v!==null);avg.textContent='Moyenne : '+(vals.length===3?((vals[0]+vals[1]+vals[2])/3).toFixed(2)+' NTU':'—');}
  }
  if(f.network==='EL' && f.insitu?.params){
    const d=f.insitu;
    if($('elDepth')&&d.profondeur!=null&&d.profondeur!=='')$('elDepth').value=d.profondeur; // auparavant remise à 10 / vide
    [['surface','el_depth_surf'],['intermediaire','el_depth_inter'],['fond','el_depth_fond']].forEach(([k,id])=>{if($(id))$(id).value=d.profondeurs?.[k]??''});
    Object.entries(d.params).forEach(([k,v])=>{
      if(!v||typeof v!=='object')return;
      if($(`el_${k}_surf`))$(`el_${k}_surf`).value=v.surface??'';
      if($(`el_${k}_inter`))$(`el_${k}_inter`).value=v.intermediaire??'';
      if($(`el_${k}_fond`))$(`el_${k}_fond`).value=v.fond??'';
      if($(`el_probe_${k}`))setSelectKeep($(`el_probe_${k}`),v.sonde,EQ_KEEP);
    });
    ['surf','inter','fond'].forEach(dn=>{
      const tm=d.turbidite?.[dn]?.mesures||[];
      [1,2,3].forEach((n,i)=>{if($(`el_turb_${dn}_${n}`))$(`el_turb_${dn}_${n}`).value=tm[i]??''});
      if($('el_probe_turb'))setSelectKeep($('el_probe_turb'),d.turbidite?.[dn]?.sonde||d.turbidite?.surf?.sonde||'',EQ_KEEP);
      refreshELTurb(dn);
    });
  }
  const mainMap={date:f.date,start:f.heureDebut,end:f.heureFin,passage:f.heurePassage,photoAnnexeObs:f.photoAnnexeObs,org:f.organisme,xT:f.xTerrain,yT:f.yTerrain,signName:f.signName,qcType:f.qcType,obs:f.obs,comment:f.comment,...(f.conditions||{})}; if($('projection'))$('projection').value=f.projection||'RGFG 95 / UTM 22N'; ['ecoulement','prelevement','sediment','foret','herbes','branche','arbre','tronc','plantes','voiture','roches','bateauNonMotorise','bateau','carbet','boues','pont','maison','village','activite','sables','route','cale','industrielle'].forEach(k=>{const id='legende'+k.charAt(0).toUpperCase()+k.slice(1);if($(id))$(id).checked=!!f.schemaLegend?.[k]}); if($('legendeAutre'))$('legendeAutre').value=f.schemaLegend?.autre||'';
  Object.entries(mainMap).forEach(([k,v])=>{const e=$(k);if(!e)return;if(f.network==='EL')v=elLegacyValue(k,v);if(e.tagName==='SELECT')setSelectKeep(e,v);else e.value=v||''});
  if(f.insituBoitier)setSelectKeep($('insituBoitier'),f.insituBoitier,EQ_KEEP); // boîtier / appareil multiparamètre
  refreshBoitierInfo();refreshProbeBadges(); // sonde à l'étalonnage expiré signalée aussi à la réouverture
  renderOrgOptions(f.organisme);renderPre();
  radioSet('qc',f.qc);
  radioSet('prelevementRealise',f.prelevementRealise||'Oui');applyRealise();
  if(f.sample){
    Object.entries(f.sample).forEach(([k,v])=>{
      if($(k))$(k).value=v||'';
    });
    // [nom du groupe de boutons, clé enregistrée] — certaines clés diffèrent du nom du groupe
    // (pompe à demeure, filtrés sur site ESO) : elles n'étaient jamais restaurées.
    [['smode','smode'],['gants','gants'],['filtresSite','filtresSite'],['consOui','consOui'],['pompeDemeureRadio','pompeDemeure'],['filtresSiteeso','filtresSiteEso'],['consOuieso','consOuieso'],['elChloro','elChloro']].forEach(([name,key])=>{const v=f.sample[key]??f.sample[name];if(v){const q=document.querySelector(`input[name="${name}"][value="${CSS.escape(v)}"]`);if(q){q.checked=true;q.dispatchEvent(new Event('change',{bubbles:true}))}}});
    ['global_mode','eso_mode'].forEach(k=>{if(f.insitu?.mode){const q=document.querySelector(`input[name="${k}"][value="${f.insitu.mode}"]`);if(q)q.checked=true}});
    ['chloro','metaux','autres'].forEach(k=>{
      const q=document.querySelector(`#filtreParam_${k}`); if(q)q.checked=!!f.sample['filtreParam_'+k] || f.sample['filtre_'+k]==='Oui';
      const qe=document.querySelector(`#filtreParam_eso${k}`); if(qe)qe.checked=!!f.sample['filtreParam_eso_'+k];
      if(f.sample['filtreMode_'+k]){const m=document.querySelector(`input[name="filtreMode_${k}"][value="${f.sample['filtreMode_'+k]}"]`);if(m)m.checked=true}
      if(f.sample['filtreMode_eso_'+k]){const me=document.querySelector(`input[name="filtreMode_eso${k}"][value="${f.sample['filtreMode_eso_'+k]}"]`);if(me)me.checked=true}
    });
    // restore conservation blocks
    ['','eso'].forEach(p=>{
      (f.sample['consLabs'+p]||[]).forEach((lab,i)=>{
        if($(`consLab${p}${i}`))$(`consLab${p}${i}`).value=lab.lab||'';
        (lab.agents||[]).forEach(v=>{const q=document.querySelector(`input[name="consAgent_${p}${i}"][value="${v}"]`);if(q)q.checked=true});
        (lab.params||[]).forEach(v=>{const q=document.querySelector(`input[name="consParams_${p}${i}"][value="${v}"]`);if(q)q.checked=true});
        if(lab.conditionnement){const q=document.querySelector(`input[name="consCond_${p}${i}"][value="${lab.conditionnement}"]`);if(q)q.checked=true}
        if($(`consObs${p}${i}`))$(`consObs${p}${i}`).value=lab.observation||'';
        (lab.conservation||[]).forEach(v=>{const q=document.querySelector(`input[name="consKeep_${p}${i}"][value="${v}"]`);if(q)q.checked=true});
      });
    });
    bindSampleVisibility(); ['','eso'].forEach(pp=>[0,1].forEach(ii=>{const wrap=$('consAgentWrap_'+pp+ii);if(!wrap)return;const ps=[...document.querySelectorAll('input[name="consParams_'+pp+ii+'"]')];const sync=()=>{const on=ps.some(x=>x.checked);wrap.querySelectorAll('input').forEach(x=>x.disabled=!on)};ps.forEach(x=>x.addEventListener('change',sync));sync()}));
    document.querySelectorAll('input[name="filtresSite"],input[name="consOui"],input[name="filtresSiteeso"],input[name="consOuieso"]').forEach(q=>q.dispatchEvent(new Event('change')));
    ['chloro','metaux','autres'].forEach(k=>{document.querySelector(`#filtreParam_${k}`)?.dispatchEvent(new Event('change'));document.querySelector(`#filtreParam_eso${k}`)?.dispatchEvent(new Event('change'))});
    ['rco','chimie'].forEach(cap=>{
      if(f.sample[cap+'Sed']){const q=document.querySelector(`input[name="${cap}Sed"][value="${f.sample[cap+'Sed']}"]`);if(q){q.checked=true;q.dispatchEvent(new Event('change'))}}
      ['SedGants','SedMateriaux','SedTamis','SedType','SedMode','SedGran'].forEach(suffix=>{const key=cap+suffix;if(f.sample[key]){const q=document.querySelector(`input[name="${key}"][value="${f.sample[key]}"]`);if(q)q.checked=true}});
      (f.sample[cap+'SedOutils']||[]).forEach(v=>{const q=document.querySelector(`input[name="${cap}SedOutil"][value="${v}"]`);if(q)q.checked=true});
      ['SedHauteur','SedTypeAutre','SedOutilAutre','SedMat','SedGranAutre','SedRecepteur','SedRemise'].forEach(suffix=>{const id=cap+suffix;if($(id)&&f.sample[id]!=null)$(id).value=f.sample[id]||''});
      document.querySelectorAll(`input[name="${cap}Sed"],input[name="${cap}SedTamis"]`).forEach(q=>q.dispatchEvent(new Event('change')));
      // Le panneau est relié un instant plus tard (setTimeout) : on applique tout de suite l'affichage qui découle des réponses
      $(`${cap}SedDetails`)?.classList.toggle('hide',radioValue(cap+'Sed')!=='Oui');
      $(`${cap}SedTamisDetails`)?.classList.toggle('hide',radioValue(cap+'SedTamis')!=='Oui');
    });
    placeRiverFields();
  }
  // Restore dynamically generated specific fields
  Object.entries(f.specific||{}).forEach(([k,v])=>{const e=$(k);if(e){if(e.type==='checkbox')e.checked=!!v;else if(e.type!=='radio')e.value=v||''}else if(v){const q=document.querySelector(`#specific input[type=radio][name="${CSS.escape(k)}"][value="${CSS.escape(String(v))}"]`);if(q){q.checked=true;q.dispatchEvent(new Event('change',{bubbles:true}))}}});
  if(window.compBio){window.compBio.restore(f.specific||{});setTimeout(()=>window.compBio.refresh(),350)} // tableaux à lignes variables, pastilles de la rubrique 7
  // Signataire : la liste est reconstruite d'après l'organisme ; un signataire hors liste
  // (HYDRECO, DGTM, opérateur supprimé…) était effacé, puis perdu à l'enregistrement.
  {const sn=$('signName');if(sn&&f.signName){if(![...sn.options].some(o=>o.value===f.signName))sn.add(new Option(f.signName,f.signName));sn.value=f.signName}}
  renderPhotos();if(window.drawPhotoGroups)drawPhotoGroups();updateDistance();$('save').textContent='Mettre à jour la fiche';window.scrollTo(0,0);
  if(f._archived)toast('⚠️ Fiche allégée : '+(f._archivedPhotoCount||0)+' photo(s) retirée(s) du stockage local (déjà sauvegardés ailleurs). Réimportez le fichier original pour les revoir/modifier.');
  })(id);
  /* Restaure les champs qualité / traçabilité étendus (ancien correctif) */
  const f=records.find(x=>x.id===id);if(!f)return;
  setField('methodRef',f.methodRef);setField('methodVersion',f.methodVersion);
  const st=f.sampleTrace||{};setField('sampleId',st.sampleId);setField('sampleBottleLot',st.bottleLot);setField('tempDeparture',st.tempDeparture);setField('tempReception',st.tempReception);setField('transportAgent',st.transportAgent);setField('custodyDate',st.custodyDate);setField('custodyObs',st.custodyObs);
  const q=f.quality||{};radioSet('representative',q.representative);setField('representativeJustification',q.representativeJustification);radioSet('qc_blank',q.qcBlank);radioSet('qc_duplicate',q.qcDuplicate);radioSet('qc_material',q.qcMaterial);setField('uncertaintySource',q.uncertaintySource);
  // Filet de sécurité : tout champ resté vide reprend la valeur mémorisée à l'enregistrement
  // (aussi pour les champs construits un peu plus tard, d'où le second passage différé).
  const tok=formLoadSeq;applyFormSnapshot(f.formValues);setTimeout(()=>{if(formLoadSeq===tok)applyFormSnapshot(f.formValues)},300);
}
const SUIVI_PARAMS={
  ph:{label:'pH',unit:'u.pH'},
  temp:{label:'Température eau',unit:'°C'},
  cond:{label:'Conductivité à 25°C',unit:'µS/cm'},
  sal:{label:'Salinité',unit:''},
  o2mg:{label:'Oxygène dissous',unit:'mg/L O2'},
  o2pc:{label:'Saturation O2',unit:'%'},
  turb:{label:'Turbidité',unit:'NTU'},
  air:{label:'Température air',unit:'°C'}
};
// Conductivité suivie en µS/cm pour tous les réseaux : une valeur saisie en mS/cm (colonne « Cond. (mS/cm) »
// de la fiche EL) est convertie (× 1000) et reportée sur la même courbe (auparavant une seconde courbe
// mS/cm à part, et une courbe µS/cm vide quand seule la colonne mS/cm était remplie).
// EL mesure chaque paramètre sur 3 profondeurs (surface / intermédiaire / fond) : on ajoute
// une entrée de suivi par profondeur pour ne pas perdre les 2/3 des données mesurées.
['ph','temp','cond','sal','o2mg','o2pc','turb'].forEach(base=>{
  [['surf','surface'],['inter','intermédiaire'],['fond','fond -1 m']].forEach(([suffix,depthLabel])=>{
    SUIVI_PARAMS[base+'_'+suffix]={label:SUIVI_PARAMS[base].label+' ('+depthLabel+')',unit:SUIVI_PARAMS[base].unit};
  });
});
const SUIVI_SESSION_ORDER={
  RCO:['S1 - Octobre 2026','S2 - Décembre 2026','S3 - Février 2027','S4 - Avril 2027'],
  Chimie:['S1 - Sept.26','S2 - Déc.26','S3 - Fév.27','S4 - Juin.27'],
  ESO:['Juillet 2026','Novembre 2026'],
  BIO:['Campagne biologique 2026'],
  EL:(DATA.EL_SESSIONS||[]).map(x=>x.label)
};
/* Valeur in situ representative d'un parametre, quelle que soit la structure du reseau.
   Les reseaux RCO/BIO/Chimie/ESO stockent une seule mesure par parametre (insitu[k].value).
   EL mesure a 3 profondeurs (surface/intermediaire/fond) : la profondeur de surface est
   retenue comme valeur de suivi, coherente avec les autres reseaux ; la turbidite EL utilise
   la moyenne des 3 repetitions de surface, comme dans le CRT. */
function suiviValueFor(record,param){
  const ins=record.insitu; if(!ins||record.prelevementRealise==='Non')return undefined; // prélèvement non réalisé : aucune mesure
  const ms=v=>{const n=numOrNull(v);return n===null?undefined:Math.round(n*1e6)/1e3}; // mS/cm → µS/cm
  if(record.network==='EL'){
    // EL mesure sur 3 profondeurs : on utilise exclusivement les variantes _surf/_inter/_fond
    // (voir extension de SUIVI_PARAMS ci-dessous) pour ne perdre aucune des 3 séries.
    const m=/^(.+)_(surf|inter|fond)$/.exec(param);
    if(!m)return undefined;
    const [,base,depth]=m;
    // Valeurs lues avec numOrNull : une virgule décimale (« 45,2 ») était perdue
    if(base==='turb'){const t=numOrNull(ins.turbidite?.[depth]?.moyenne);return t===null?undefined:t}
    const depthKey=depth==='surf'?'surface':depth==='inter'?'intermediaire':'fond';
    const at=key=>{const d=ins.params?.[key]||{};return depthKey==='intermediaire'?(d.intermediaire??d.inter):d[depthKey]};
    if(base==='cond'){const us=numOrNull(at('condus'));return us!==null?us:ms(at('condms'))}
    const v=numOrNull(at(base));
    return v===null?undefined:v;
  }
  const d=ins[param];
  if(param==='cond'&&d&&/^ms/i.test(String(d.unit||'')))return ms(d.value);
  const v=d?.value;
  return (v===undefined||v===null||v==='')?undefined:v; // mesure non faite : absente (et non 0)
}
function suiviParamsFor(network,station){
  const set=new Set();
  records.filter(r=>r.network===network&&r.station===station).forEach(r=>{
    Object.keys(SUIVI_PARAMS).forEach(k=>{if(numOrNull(suiviValueFor(r,k))!==null)set.add(k)})
  });
  return [...set];
}
// Historique d'une station : à partir des mesures déjà saisies (prélèvements réalisés), plage habituelle
// (moyenne ± 2 écarts-types, ~95 % des mesures) et plage d'alerte (± 3 écarts-types) de chaque paramètre.
// Calculées dès 5 mesures ; en deçà, ce sont les plages générales du paramètre qui s'appliquent.
const STATION_BOUNDS_MIN=5;
let _boundsCache={sig:'',map:new Map()};
function stationBounds(network,station,key,excludeId){
  if(!network||!station||!key)return null;
  const sig=records.length+'|'+(records.length?recordStamp(records[records.length-1]):'');
  if(_boundsCache.sig!==sig)_boundsCache={sig,map:new Map()};
  const ck=network+'|'+station+'|'+key+'|'+(excludeId||'');
  if(_boundsCache.map.has(ck))return _boundsCache.map.get(ck);
  const vals=records.filter(r=>r.network===network&&r.station===station&&r.id!==excludeId&&!r.conflict).map(r=>numOrNull(suiviValueFor(r,key))).filter(v=>v!==null);
  let out=null;
  if(vals.length>=STATION_BOUNDS_MIN){
    const n=vals.length,mean=vals.reduce((a,b)=>a+b,0)/n,sd0=Math.sqrt(vals.reduce((a,b)=>a+(b-mean)**2,0)/(n-1));
    const sd=Math.max(sd0,Math.abs(mean)*0.02,0.05); // jamais nul (mesures identiques)
    out={n,mean,sd,min:Math.min(...vals),max:Math.max(...vals),lo2:mean-2*sd,hi2:mean+2*sd,lo3:mean-3*sd,hi3:mean+3*sd};
  }
  _boundsCache.map.set(ck,out);return out;
}
window.stationBounds=stationBounds;
function suiviStationsFor(network){
  return [...new Set(records.filter(r=>r.network===network&&r.station).map(r=>r.station))].sort((a,b)=>a.localeCompare(b,'fr'));
}
function suiviDateKey(r){return r.session || r.date || r.savedAt?.slice(0,10) || '';}
function suiviSortKey(k,network){
  const a=SUIVI_SESSION_ORDER[network]||[];const i=a.indexOf(k);return i>=0?String(i).padStart(3,'0')+'|'+k:k;
}
function suiviSeries(network,station,param){
  const rows=records.filter(r=>r.network===network&&r.station===station&&numOrNull(suiviValueFor(r,param))!==null);
  if(!rows.length)return [];
  const buckets=new Map();
  rows.forEach(r=>{
    const key=suiviDateKey(r); if(!key)return;
    const v=numOrNull(suiviValueFor(r,param)); if(v===null)return;
    if(!buckets.has(key))buckets.set(key,[]); buckets.get(key).push(v);
  });
  return [...buckets.entries()].map(([period,vals])=>({period,values:vals,mean:vals.reduce((a,b)=>a+b,0)/vals.length,min:Math.min(...vals),max:Math.max(...vals),n:vals.length}))
    .sort((a,b)=>{const ka=suiviSortKey(a.period,network),kb=suiviSortKey(b.period,network);return ka.localeCompare(kb,'fr')});
}
function fillSuiviSelect(id,items,placeholder){
  const el=$(id);if(!el)return;el.innerHTML='';
  const op=document.createElement('option');op.value='';op.textContent=placeholder||'— sélectionner —';el.appendChild(op);
  items.forEach(x=>{const o=document.createElement('option');o.value=x;o.textContent=x;el.appendChild(o)});
}
function drawMiniSuiviChart(canvas,series,label,unit){
  if(!canvas||!series.length)return;
  const rect=canvas.getBoundingClientRect(); const dpr=window.devicePixelRatio||1; const w=Math.max(280,rect.width||420),h=145;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr); const c=canvas.getContext('2d'); c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,w,h);
  const pad={l:38,r:10,t:12,b:30}, pw=w-pad.l-pad.r,ph=h-pad.t-pad.b;
  const ys=series.map(x=>x.mean); let min=Math.min(...ys),max=Math.max(...ys); if(min===max){min-=1;max+=1}else{const e=(max-min)*0.15;min-=e;max+=e}
  const xAt=i=>pad.l+(series.length===1?pw/2:i*(pw/(series.length-1)));
  const yAt=v=>pad.t+(max-v)*(ph/(max-min));
  c.strokeStyle='#d6dfdf';c.lineWidth=1;
  for(let i=0;i<4;i++){const v=min+i*(max-min)/3,y=yAt(v);c.beginPath();c.moveTo(pad.l,y);c.lineTo(w-pad.r,y);c.stroke();c.fillStyle='#6e7b82';c.font='9px Arial';c.textAlign='right';c.fillText(Number(v.toFixed(2)).toString(),pad.l-5,y+3)}
  c.strokeStyle='#003d7a';c.lineWidth=2;c.beginPath();series.forEach((p,i)=>{const x=xAt(i),y=yAt(p.mean);if(i===0)c.moveTo(x,y);else c.lineTo(x,y)});c.stroke();
  series.forEach((p,i)=>{const x=xAt(i),y=yAt(p.mean);c.fillStyle='#00ac97';c.beginPath();c.arc(x,y,3.5,0,Math.PI*2);c.fill();c.fillStyle='#003d7a';c.font='8.5px Arial';c.textAlign='center';const lab=p.period.length>11?p.period.slice(0,10)+'…':p.period;c.fillText(lab,x,h-13)});
  c.fillStyle='#6e7b82';c.font='9px Arial';c.textAlign='left';c.fillText(unit,pad.l,10);
}
function renderSuiviControls(){
  const networks=[...new Set(records.map(r=>r.network).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
  const currentN=val('suiviNetwork'),currentS=val('suiviStation');
  fillSuiviSelect('suiviNetwork',networks,'— réseau —');
  if(networks.includes(currentN))$('suiviNetwork').value=currentN;
  const n=val('suiviNetwork'); const stations=suiviStationsFor(n); fillSuiviSelect('suiviStation',stations,'— station —');
  if(stations.includes(currentS))$('suiviStation').value=currentS;
}
function renderSuivi(){
  renderSuiviControls();
  const n=val('suiviNetwork'),s=val('suiviStation'); const dash=$('suiviDashboard'),empty=$('suiviEmpty'),msg=$('suiviMessage'),grid=$('suiviParamGrid');
  if(!dash||!empty||!grid)return;
  if(!n){dash.classList.add('hide');empty.classList.add('hide');msg.textContent=records.length?'Sélectionnez un réseau puis une station.':'Aucune fiche enregistrée pour le moment.';return}
  if(!s){dash.classList.add('hide');empty.classList.add('hide');msg.textContent='Sélectionnez une station.';return}
  const params=suiviParamsFor(n,s);
  if(!params.length){dash.classList.add('hide');empty.classList.remove('hide');msg.textContent='';return}
  empty.classList.add('hide');dash.classList.remove('hide');
  const nParams=n==='EL'&&typeof EL_SUIVI_DEFS!=='undefined'?EL_SUIVI_DEFS.filter(([b])=>EL_DEPTHS.some(d=>params.includes(b+'_'+d.key))).length:params.length;
  msg.textContent=nParams+' paramètre(s) in situ disponible(s) pour cette station.';
  const sample=records.find(r=>r.network===n&&r.station===s);
  $('suiviStationTitle').textContent=s;
  $('suiviStationMeta').textContent=[sample?.stationInfo?.code_me?'Masse d’eau '+sample.stationInfo.code_me:'',sample?.stationInfo?.bassin||'',sample?.stationInfo?.pressions||''].filter(Boolean).join(' · ')||'Aperçu de la station';
  $('suiviStationBadge').textContent=(sample?.stationInfo?.code||'Station');
  // Vues du suivi (js/suivi-el.js) : EL (évolution par profondeur, profil de profondeur, profil de l'estuaire),
  // RCO / Chimie / BIO (évolution ci-dessous ou profil longitudinal du bassin versant), ESO (évolution seule)
  if(typeof renderSuiviViews==='function'&&renderSuiviViews(n,s,grid))return;
  grid.innerHTML='';
  params.forEach(p=>{
    const series=suiviSeries(n,s,p),all=series.flatMap(x=>x.values); if(!all.length)return;
    const mean=all.reduce((a,b)=>a+b,0)/all.length,min=Math.min(...all),max=Math.max(...all),last=all[all.length-1];
    const card=document.createElement('div');card.className='suiviParamCard';
    card.innerHTML=`<div class="suiviParamHead"><div><div class="suiviParamName">${escapeHTML(SUIVI_PARAMS[p].label)}</div><div class="suiviParamUnit">${escapeHTML(SUIVI_PARAMS[p].unit)}</div></div><div class="suiviParamValue">${last.toFixed(2)}</div></div><div class="suiviParamBody"><div class="suiviMiniStats"><div class="suiviMiniStat"><div class="k">Moyenne</div><div class="v">${mean.toFixed(2)}</div></div><div class="suiviMiniStat"><div class="k">Min</div><div class="v">${min.toFixed(2)}</div></div><div class="suiviMiniStat"><div class="k">Max</div><div class="v">${max.toFixed(2)}</div></div></div><canvas class="suiviMiniChart"></canvas><div style="overflow:auto"><table class="suiviTrendTable"><thead><tr><th>Période</th><th>Moy.</th><th>N</th></tr></thead><tbody>${series.map(x=>`<tr><td>${escapeHTML(x.period)}</td><td>${x.mean.toFixed(3)}</td><td>${x.n}</td></tr>`).join('')}</tbody></table></div></div>`;
    grid.appendChild(card); drawMiniSuiviChart(card.querySelector('canvas'),series,SUIVI_PARAMS[p].label,SUIVI_PARAMS[p].unit);
  });
}
$('suiviNetwork').onchange=()=>{ $('suiviStation').value=''; renderSuivi() };
$('suiviStation').onchange=renderSuivi;
window.addEventListener('resize',()=>{if(document.getElementById('suivi')?.classList.contains('active'))renderSuivi()});

function csv(v){let s=Array.isArray(v)?v.join(' / '):v??'';s=String(s).replaceAll('"','""');return /[";\r\n]/.test(s)?'"'+s+'"':s}
function download(fn,c,m){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([c],{type:m}));a.download=fn;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
const AUTO_BACKUP_INTERVAL_MS=10*60*1000;
function maybeAutoBackup(){
  const last=custom.lastAutoBackup||0;
  if(Date.now()-last<AUTO_BACKUP_INTERVAL_MS){refreshAutoBackupStatus();return}
  custom.lastAutoBackup=Date.now();
  saveLS(LSC,custom);
  download('sauvegarde_auto_OEG_'+Date.now()+'.json',JSON.stringify({records,custom,version:20,exportedAt:new Date().toISOString(),auto:true},null,2),'application/json');
  toast('Sauvegarde automatique téléchargée ✓');
  refreshAutoBackupStatus();
}
function refreshAutoBackupStatus(){
  const el=$('autoBackupStatus');if(!el)return;
  const last=custom.lastAutoBackup;
  if(!last){el.textContent='Sauvegarde automatique : en attente du premier enregistrement de fiche.';return}
  const mins=Math.round((Date.now()-last)/60000);
  el.textContent='Dernière sauvegarde automatique : '+new Date(last).toLocaleString('fr-FR')+(mins<1?' (à l’instant)':' (il y a '+mins+' min)');
}
window.refreshAutoBackupStatus=refreshAutoBackupStatus;
function mergeCustomInto(target,incoming){
  if(!incoming)return;
  ['equipements','preleveurs','stations'].forEach(k=>{
    if(!Array.isArray(incoming[k]))return;
    target[k]=target[k]||[];
    const seen=new Set(target[k].map(x=>JSON.stringify(x)));
    incoming[k].forEach(x=>{const s=JSON.stringify(x);if(!seen.has(s)){target[k].push(x);seen.add(s)}});
  });
  if(incoming.stationAccess)target.stationAccess=Object.assign({},target.stationAccess||{},incoming.stationAccess);
  if(Array.isArray(incoming.receiverOrgs))target.receiverOrgs=[...new Set([...(target.receiverOrgs||[]),...incoming.receiverOrgs])];
  // Non-conformités et journal d'audit : réunis (par identifiant). Auparavant ils étaient ignorés
  // (tableaux déjà créés au démarrage) : une NC critique ouverte importée ne bloquait plus la validation.
  ['nonConformites','auditTrail'].forEach(k=>{
    if(!Array.isArray(incoming[k]))return;
    target[k]=Array.isArray(target[k])?target[k]:[];
    const seen=new Set(target[k].map(x=>x&&x.id!=null?'id:'+x.id:JSON.stringify(x)));
    incoming[k].forEach(x=>{const key=x&&x.id!=null?'id:'+x.id:JSON.stringify(x);if(!seen.has(key)){target[k].push(x);seen.add(key)}});
  });
  if(incoming.qualityConfig&&typeof incoming.qualityConfig==='object'){const appVersion=target.qualityConfig?.appVersion;target.qualityConfig=Object.assign({},target.qualityConfig||{},incoming.qualityConfig);if(appVersion)target.qualityConfig.appVersion=appVersion}
  if(incoming.crtMeta&&typeof incoming.crtMeta==='object')target.crtMeta=Object.assign({},incoming.crtMeta,target.crtMeta||{});
  Object.keys(incoming).forEach(k=>{
    if(['equipements','preleveurs','stations','stationAccess','receiverOrgs','nonConformites','auditTrail','qualityConfig','crtMeta','type','exportedAt','lastAutoBackup'].includes(k))return;
    if(target[k]===undefined)target[k]=incoming[k];
  });
}
// Le gestionnaire du bouton "Importer JSON" est défini dans quality.js (chargé après ce
// fichier), qui gère aussi la traçabilité qualité (audit, lifecycle) — voir plus bas dans
// l'ordre de chargement des scripts. mergeCustomInto() ci-dessus est réutilisée par ce
// gestionnaire pour fusionner intelligemment le référentiel (équipements/opérateurs/stations)
// de plusieurs fichiers importés sans rien écraser par erreur.
// Réinitialisation : efface tout sur CET appareil puis recharge l'appli. Auparavant l'appli restait
// dans un état incomplet (enregistrer une fiche plantait, la fiche n'était pas sauvegardée) et le
// référentiel vide était ensuite envoyé sur Drive / dans le dossier, écrasant celui de l'équipe :
// la connexion Drive et le dossier de sauvegarde sont donc aussi oubliés (rien n'y est effacé).
$('reset').onclick=async()=>{
  if(!confirm('Effacer toutes les fiches et données de CET appareil ?\n\nLes sauvegardes déjà faites (dossier, Google Drive, exports) ne sont pas touchées. La connexion Google Drive et le dossier de sauvegarde devront être reconfigurés.'))return;
  try{
    Object.keys(localStorage).filter(k=>k.startsWith('oeg_')).forEach(k=>localStorage.removeItem(k));
    await OEGStore.del(LS).catch(()=>{});await OEGStore.del('oeg_draft_v1').catch(()=>{});await OEGStore.del('oeg_draft_edit_v1').catch(()=>{}); // brouillons de modification compris
    await new Promise(res=>{try{const rq=indexedDB.deleteDatabase('oeg-sync-db');rq.onsuccess=rq.onerror=rq.onblocked=()=>res()}catch(e){res()}});
  }finally{location.reload()}
};

// Retire les photos (le contenu le plus volumineux ; le schéma et la signature sont toujours conservés) des fiches déjà
// confirmées sauvegardées dans le dossier local et/ou sur Google Drive, pour libérer de la
// place dans le stockage du navigateur (qui a un plafond très bas, souvent quelques Mo). Le
// contenu original reste intact dans les fichiers déjà écrits — en cas de besoin, on le
// retrouve via "Importer JSON" (dossier local) ou "Récupérer l'historique depuis Drive".
async function lightenStorage(){
  if(!window.OEGSync){toast('Synchronisation non disponible.');return}
  const btn=$('lightenStorageBtn');if(btn)btn.disabled=true;
  let count=0,freed=0;
  for(const r of records){
    if(r._archived)continue;
    if(state.editing===r.id)continue; // ne jamais toucher la fiche en cours d'édition
    const heavy=(r.photos&&r.photos.length);
    if(!heavy)continue;
    const backed=await window.OEGSync.isBackedUp(r.id);
    if(!backed)continue;
    const before=JSON.stringify(r).length;
    r._archivedPhotoCount=(r.photos||[]).length;
    r.photos=[]; /* le schéma et la signature sont conservés */
    r._archived=true;r._archivedAt=new Date().toISOString();
    freed+=before-JSON.stringify(r).length;
    count++;
    await window.OEGSync.adoptCurrentHash(r.id);
  }
  if(btn)btn.disabled=false;
  if(count){saveLS(LS,records);updateCount();renderList()}
  toast(count?`Stockage allégé : ${count} fiche(s), ~${Math.round(freed/1024)} Ko libérés ✓`:'Aucune fiche à alléger pour le moment (déjà légères, ou pas encore confirmées sauvegardées ailleurs).');
}
$('lightenStorageBtn')?.addEventListener('click',lightenStorage);
function renderAdmin(){
  renderOperators();renderEquipment();refreshAutoBackupStatus();
  const allStations=stations(); const mk=[...new Set(allStations.map(x=>x.marche||x.market||'').filter(Boolean))]; const bv=[...new Set(allStations.map(x=>x.bassin||x.bassinVersant||'').filter(Boolean))]; const sm=$('customMarche'),sb=$('customBassin'); if(sm){const c=sm.value;sm.innerHTML='<option value="">— sélectionner un marché —</option>'+mk.map(v=>'<option>'+escapeHTML(v)+'</option>').join('');if(mk.includes(c))sm.value=c} if(sb){const c=sb.value;sb.innerHTML='<option value="">— sélectionner un bassin versant —</option>'+bv.map(v=>'<option>'+escapeHTML(v)+'</option>').join('');if(bv.includes(c))sb.value=c}
  const s=$('stationData');s.innerHTML=(custom.stations||[]).map((x,i)=>`<div class="listcard"><b>${escapeHTML(x.network)}</b> — ${escapeHTML(x.nom)} (${escapeHTML(x.code||'sans code')}) <button class="btn danger small" data-i="${i}">Supprimer</button></div>`).join('');
  s.querySelectorAll('button').forEach(b=>b.onclick=()=>{custom.stations.splice(Number(b.dataset.i),1);saveLS(LSC,custom);renderAdmin()});
}
$('addStation').onclick=()=>{
  const x={network:val('customNet')||'RCO',marche:val('customMarche'),nom:val('customStation').trim(),code:val('customCode').trim()||'Non défini',x:val('customX'),y:val('customY'),projection:val('customProjection')||'RGFG 95 / UTM 22N',bassin:val('customBassin'),bassinVersant:val('customBassin'),masseEau:val('customME'),transport:val('customTransport'),custom:true};
  if(!x.nom||x.x===''||x.y===''){toast('Nom de station + X et Y sont obligatoires');return}
  custom.stations.push(x);saveLS(LSC,custom);['customNet','customStation','customCode','customX','customY','customME','customTransport'].forEach(id=>$(id).value='');if($('customMarche'))$('customMarche').value='';if($('customBassin'))$('customBassin').value='';if($('customProjection'))$('customProjection').value='RGFG 95 / UTM 22N';renderAdmin();
};

// Navigation entre onglets — SEUL gestionnaire de clic des onglets. (Auparavant un second
// gestionnaire dans people-stations-core.js remplaçait silencieusement celui-ci, si bien que
// toute correction faite ici était sans effet.) Les modules qui ont besoin de réagir à
// l'ouverture d'un onglet ajoutent un addEventListener('click') sans toucher à .onclick.
const FICHE_CARDS=['autoCard','missionCard','siteCard','insituCard','sampleCard','specificCard','mediaCard','obsCard','signCard'];
function showTab(v){
  const view=$(v);if(!view)return;
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===v));
  // Téléphone : les onglets forment une bande qui défile ; on y garde l'onglet ouvert visible.
  const activeTab=document.querySelector('.tabs .tab.active'),strip=activeTab?.parentElement;
  // (après le rendu de l'onglet : un défilement lancé pendant ce rendu était annulé)
  if(strip)setTimeout(()=>{if(strip.scrollWidth>strip.clientWidth)strip.scrollTo({left:activeTab.offsetLeft-12,behavior:'smooth'})},0);
  document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));view.classList.add('active');
  // Les cartes de la fiche sont hors de #new (enfants directs de <body>) : sans cela, une fiche
  // en cours de saisie restait affichée sous les autres onglets (Données, Qualité...).
  FICHE_CARDS.forEach(id=>$(id)?.classList.toggle('offTab',v!=='new'));
  $('bar').style.display=v==='new'?'flex':'none';
  const run=fn=>{try{fn()}catch(e){console.error(e)}};
  if(v==='new')setTimeout(fitCanvases,0);
  if(v==='dashboard'&&typeof renderDashboard==='function')run(renderDashboard);
  if(v==='list'&&typeof renderList==='function')run(renderList);
  if(v==='suivi'&&typeof renderSuivi==='function')run(renderSuivi);
  if(v==='quality'&&typeof renderQuality==='function')run(renderQuality);
  if(v==='data'&&typeof renderAdmin==='function')run(renderAdmin);
  if(v==='stations'&&typeof window.mapStations==='function')run(window.mapStations);
  if(v==='reglages'&&typeof window.renderReglages==='function')run(window.renderReglages);
}
window.showTab=showTab;
document.querySelectorAll('.tab[data-tab]').forEach(b=>{b.onclick=()=>showTab(b.dataset.tab)});

renderNetworks();renderOrgOptions("Office de l'Eau de Guyane");setupSandre();if(typeof window.renderOperators==='function')window.renderOperators();else setTimeout(()=>window.renderOperators&&window.renderOperators(),0);if(typeof window.renderEquipment==='function')window.renderEquipment();else setTimeout(()=>window.renderEquipment&&window.renderEquipment(),0);if(typeof window.renderPre==='function')window.renderPre();else setTimeout(()=>window.renderPre&&window.renderPre(),0);updateCount();if(typeof window.renderList==='function')window.renderList();else setTimeout(()=>window.renderList&&window.renderList(),0);$('date').valueAsDate=new Date();setupMarketImport();


window.addEventListener('beforeprint',()=>{
  const h=$('printHeaderTitle');if(!h)return;
  const net=state.network||'';const st=state.station||'';const dt=$('date')?.value||'';
  // Libellé complet du réseau (« EL — suivi littoral », « Chimie ESC »…) : les puces réseau ne sont pas imprimées
  const lab=(typeof netLabel==='function'&&netLabel(net))||net;
  h.textContent='Fiche terrain'+(lab?' — '+lab:'')+(st?' — '+st:'')+(dt?' — '+dt.split('-').reverse().join('/'):'');
});