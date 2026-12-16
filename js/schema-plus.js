/* Schéma / dessin du lieu d'échantillonnage : boîte à outils complète.
 * - outils : crayon (lissé, sensible à la pression du stylet), surligneur, trait, flèche, rectangle,
 *   ellipse, texte, symboles de la légende OEG (glisser pour orienter), gomme ;
 * - couleurs, trois épaisseurs, annuler / rétablir (30 étapes, « Effacer tout » compris) ;
 * - modèles de départ (cours d'eau, méandre, confluence, littoral), photo du site en calque,
 *   grille d'aide (non enregistrée), plein écran, export PNG, stylet seul (la paume ne dessine pas).
 * Le schéma reste une image PNG dans state.draw, comme avant : fiche imprimée, brouillon,
 * enregistrement et contrôle qualité sont inchangés. js/app-core.js garde le dimensionnement
 * du canevas et le chargement des fiches ; ce module remplace seulement la saisie au doigt / stylet.
 */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const T='fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const svg=p=>'<svg class="ic" viewBox="0 0 24 24" '+T+' aria-hidden="true">'+p+'</svg>';
  const ICO={
    crayon:'<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM13.5 7l3 3"/>',
    surligneur:'<path d="M9 15l-3 3v2h4l3-3M9 15l7.5-7.5a2.1 2.1 0 0 1 3 3L12 18M9 15l3 3"/><path d="M4 21h16" opacity=".5"/>',
    trait:'<path d="M5 19L19 5"/>',
    fleche:'<path d="M5 19L19 5M10 5h9v9"/>',
    rect:'<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
    ellipse:'<ellipse cx="12" cy="12" rx="8.5" ry="6"/>',
    texte:'<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
    symbole:'<circle cx="7.5" cy="7.5" r="3.5"/><path d="M14 4h6v6h-6zM7.5 14l4 6.5h-8z"/><path d="M14 14l6 6M20 14l-6 6"/>',
    gomme:'<path d="M8.5 19.5 3.8 14.8a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.1 5.1a1.5 1.5 0 0 1 0 2.1L11.5 19.5zM8 9l7 7M8.5 19.5h11"/>',
    annuler:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    retablir:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    modele:'<path d="M3 8c4-2.5 7 2 10 0s5-2 8-.5M3 16c4-2.5 7 2 10 0s5-2 8-.5"/>',
    photo:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>',
    grille:'<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
    agrandir:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    reduire:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    exporter:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    zone:'<path d="M5 8c3-5 11-5 14 0s-1 11-7 11S2 13 5 8z" fill="currentColor" fill-opacity=".25"/>',
    numero:'<circle cx="12" cy="12" r="8.5"/><path d="M10.5 9.5 12.5 8v8"/>',
    tirets:'<path d="M4 12h3M10.5 12h3M17 12h3"/>',
    legende:'<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="8" cy="9.5" r="1.6"/><path d="M11.5 9.5h5.5M8 14.5h.01M11.5 14.5h5.5"/>',
    stylet:'<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12 7l5 5"/>',
    reinit:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 3.5v3.7h3.7"/><path d="M10 10l4 4M14 10l-4 4"/>',
    selection:'<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M12 8.5v7M8.5 12h7M10.5 10 12 8.5l1.5 1.5M10.5 14l1.5 1.5 1.5-1.5"/>',
    semer:'<path d="M3 20c4-.5 6-4 9-6.5s6-3 9-7" stroke-dasharray="1 3.2"/><path d="M4.5 15.5 6.5 10l2 5.5zM10.5 11 12.5 5.5l2 5.5zM16.5 16 18.5 10.5l2 5.5z"/>'
  };
  const ic=n=>svg(ICO[n]||'');

  /* ---------- Symboles du schéma (tracés dans pictos.js : SYMBOLES_DESSIN) ----------
     Dessinés dans un carré 24×24 centré sur le point posé, puis agrandis à la taille choisie. */
  const SYMBOLES=[
    ['prelEau','Point de prélèvement eau'],['prelSed','Point de prélèvement sédiment'],['sens','Écoulement naturel'],
    ['foret','Forêt (grosse végétation)'],['herbes','Herbes'],['branche','Branche'],['arbre','Arbre'],
    ['tronc','Tronc d’arbre'],['plantes','Plantes aquatiques'],['roches','Roches / cailloux'],['sables','Sables'],
    ['boues','Boues'],['bateau','Bateau non motorisé'],['bateauM','Bateau motorisé'],['voiture','Voiture'],
    ['maison','Maison'],['carbet','Carbet'],['village','Village'],['humain','Activité humaine'],
    ['industrie','Activité industrielle'],['pontBois','Pont en bois'],['pontRoute','Pont routier'],['route','Route'],['piste','Piste'],['dechets','Déchets'],['irisation','Irisation']
  ];
  // Tracés partagés avec la légende à l'écran (pictos.js : SYMBOLES_DESSIN, carré 24×24)
  const P2D={};
  function dessinerSymbole(g,nom,x,y,taille,angle,couleur){
    const s=window.SYMBOLES_DESSIN?.[nom];if(!s)return;
    const p=P2D[nom]||(P2D[nom]={d:new Path2D(s.d),f:s.f?new Path2D(s.f):null});
    const st=couleur||s.c[0],fi=couleur?null:s.c[1];
    g.save();g.translate(x,y);g.rotate(angle||0);g.scale(taille/24,taille/24);g.translate(-12,-12);
    g.setLineDash([]);g.lineCap='round';g.lineJoin='round';g.lineWidth=Math.max(1.8,taille/20)*24/taille;
    if(p.f&&fi){g.fillStyle=fi;g.fill(p.f)}
    g.strokeStyle=st;g.stroke(p.d);
    g.restore();
  }

  /* ---------- Modèles de départ ---------- */
  const MODELES=[['droit','Cours d’eau'],['meandre','Méandre'],['confluence','Confluence'],['littoral','Littoral']];
  function dessinerModele(g,nom,W,H){
    const B='#1d6fb8';g.save();g.strokeStyle=B;g.fillStyle=B;g.lineWidth=3;g.lineCap='round';g.lineJoin='round';
    const bz=(a)=>{g.beginPath();g.moveTo(a[0]*W,a[1]*H);g.bezierCurveTo(a[2]*W,a[3]*H,a[4]*W,a[5]*H,a[6]*W,a[7]*H);g.stroke()};
    const lab=(t,x,y)=>{g.font='600 '+Math.max(13,Math.round(W/45))+'px system-ui,sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(t,x*W,y*H)};
    const fl=(x,y,a)=>dessinerSymbole(g,'sens',x*W,y*H,W*.12,a||0,B);
    if(nom==='droit'){bz([0,.3,.3,.25,.62,.35,1,.29]);bz([0,.7,.35,.75,.65,.65,1,.71]);fl(.5,.5);lab('Rive gauche',.03,.2);lab('Rive droite',.03,.8)}
    else if(nom==='meandre'){bz([0,.22,.42,.0,.5,.62,1,.4]);bz([0,.62,.38,.4,.46,1.02,1,.8]);fl(.16,.38,.35);fl(.82,.6,-.3);lab('Rive gauche',.03,.1);lab('Rive droite',.03,.9)}
    else if(nom==='confluence'){
      g.beginPath();g.moveTo(0,.55*H);g.lineTo(.4*W,.55*H);g.quadraticCurveTo(.42*W,.3*H,.33*W,0);g.stroke();
      g.beginPath();g.moveTo(.6*W,0);g.quadraticCurveTo(.56*W,.42*H,.68*W,.55*H);g.lineTo(W,.55*H);g.stroke();
      g.beginPath();g.moveTo(0,.88*H);g.lineTo(W,.88*H);g.stroke();
      fl(.2,.72);fl(.84,.72);fl(.48,.22,Math.PI/2.3);lab('Affluent',.62,.12)}
    else if(nom==='littoral'){bz([0,.42,.3,.3,.62,.58,1,.4]);
      for(let i=0;i<5;i++){const x=.1+i*.19,y=.72+(i%2)*.1;g.beginPath();g.moveTo(x*W,y*H);g.quadraticCurveTo((x+.025)*W,(y-.04)*H,(x+.05)*W,y*H);g.quadraticCurveTo((x+.075)*W,(y+.04)*H,(x+.1)*W,y*H);g.stroke()}
      lab('Terre',.45,.15);lab('Mer',.45,.6)}
    g.restore();
  }

  /* ---------- État ---------- */
  const COULEURS=[['#17212b','Noir'],['#c0392b','Rouge'],['#1d6fb8','Bleu'],['#2e8b3d','Vert'],['#e08e0b','Orange'],['#7a4b24','Brun']];
  const EPAISSEURS=[['fin',2,'Fin'],['moyen',4,'Moyen'],['epais',8,'Épais']];
  const OUTILS=[['selection','Sélection'],['crayon','Crayon'],['gomme','Gomme'],['surligneur','Surligneur'],['trait','Trait'],['fleche','Flèche'],['rect','Rectangle'],['ellipse','Ellipse'],['zone','Zone'],['numero','Numéro'],['texte','Texte'],['symbole','Symbole'],['semer','Semer']];
  let pref={outil:'crayon',couleur:'#17212b',ep:'moyen',symbole:'prelEau',grille:false,styletSeul:false,symOrigine:true,tirets:false};
  try{Object.assign(pref,JSON.parse(localStorage.getItem('oeg_schema_outils')||'{}'))}catch(_){}
  const garder=()=>{try{localStorage.setItem('oeg_schema_outils',JSON.stringify(pref))}catch(_){}};
  let annuler=[],refaire=[],connu,styletVu=false,panneau='',numero=1;const utilises=new Set();
  const coulSym=()=>pref.symOrigine?null:pref.couleur;
  const vibrer=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch(_){}};
  const epPx=()=>(EPAISSEURS.find(e=>e[0]===pref.ep)||EPAISSEURS[1])[1];

  const toile=()=>$('draw');
  // base (image complète d'avant l'ajout) : l'ajout est mémorisé comme objet, reprenable d'un appui (voir « Objets posés »)
  function valider(avant,base,meta,retirer){
    const c=toile();c._hasContent=true;const objAvant=objets;
    try{state.draw=c.toDataURL('image/png')}catch(_){}
    if(avant!==state.draw)empiler(avant,objAvant);
    const o=(base||retirer)?inscrire(base,meta,retirer):null;
    connu=state.draw;if(window.markDraftDirty)window.markDraftDirty();majBoutons();return o;
  }
  function empiler(avant,objAvant){annuler.push(avant||'');annulerObj.push(objAvant||[]);if(annuler.length>30){annuler.shift();annulerObj.shift()}refaire=[];refaireObj=[]}
  function appliquer(data){
    const c=toile();state.draw=data||null;connu=state.draw;c._hasContent=!!data;
    if(typeof setCanvasContent==='function')setCanvasContent(c,data||'');
    if(window.markDraftDirty)window.markDraftDirty();majBoutons();
  }
  function defaire(){finZone();finSel();if(!annuler.length)return;refaire.push(state.draw||'');refaireObj.push(objets);objets=annulerObj.pop()||[];appliquer(annuler.pop())}
  function redo(){finZone();finSel();if(!refaire.length)return;annuler.push(state.draw||'');annulerObj.push(objets);objets=refaireObj.pop()||[];appliquer(refaire.pop())}

  /* ---------- Objets posés : un appui les reprend ----------
     Le schéma reste une image. À chaque ajout (symbole, forme, trait, texte, tracé, numéro…), on mémorise ses
     pixels (différence avec l'image d'avant) et ce qu'il y avait dessous. Un appui avec l'outil Sélection sur un
     objet le détache : un symbole retrouve ses poignées (taille, rotation), le reste devient une sélection à
     déplacer / agrandir ; ce qui était dessous (un trait de rivière sous un symbole…) reste en place.
     Dessin rouvert (objets inconnus) : l'appui reprend la tache de dessin continue sous le doigt. */
  let objets=[],annulerObj=[],refaireObj=[],nObj=0;
  const ecran=()=>{const c=toile();try{return c.getContext('2d').getImageData(0,0,c.width,c.height)}catch(_){return null}};
  function inscrire(base,meta,retirer){
    if(retirer!=null)objets=objets.filter(x=>x.id!==retirer);
    const c=toile(),apres=base&&ecran();if(!apres||base.width!==apres.width||base.height!==apres.height)return null;
    const W=apres.width,H=apres.height,a=new Uint32Array(base.data.buffer),b=new Uint32Array(apres.data.buffer),da=apres.data;
    let x0=W,y0=H,x1=-1,y1=-1;
    for(let y=0;y<H;y++){const r=y*W;for(let x=0;x<W;x++){const i=r+x;if(a[i]!==b[i]&&da[i*4+3]>0){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}}
    if(x1<0)return null;
    const w=x1-x0+1,h=y1-y0+1,img=new ImageData(w,h),des=new ImageData(w,h),pi=new Uint32Array(img.data.buffer),pd=new Uint32Array(des.data.buffer);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y0+y)*W+x0+x,j=y*w+x;pd[j]=a[i];if(a[i]!==b[i])pi[j]=b[i]}
    const o={id:++nObj,X:x0,Y:y0,W:w,H:h,cw:W,ch:H,img,des,...(meta||{})};
    objets=objets.concat(o);
    // mémoire bornée : au plus l'équivalent de 6 schémas entiers d'objets retenus
    let tot=objets.reduce((t,x)=>t+x.W*x.H,0);while(objets.length>1&&tot>6*W*H){tot-=objets[0].W*objets[0].H;objets=objets.slice(1)}
    return o;
  }
  // même pixel, à l'arrondi près (l'image rechargée après « Annuler » peut différer d'une unité sur les bords lissés)
  const proche=(u,v,i)=>Math.abs(u[i]-v[i])<=8&&Math.abs(u[i+1]-v[i+1])<=8&&Math.abs(u[i+2]-v[i+2])<=8&&Math.abs(u[i+3]-v[i+3])<=8;
  // l'objet a-t-il un pixel visible à moins de r pixels (écran) du point X,Y ?
  function touche(o,X,Y,r){
    const d=o.img.data;for(let y=Math.max(0,Y-o.Y-r);y<=Math.min(o.H-1,Y-o.Y+r);y+=2)for(let x=Math.max(0,X-o.X-r);x<=Math.min(o.W-1,X-o.X+r);x+=2)if(d[(y*o.W+x)*4+3]>24)return true;
    return false;
  }
  // appui en p (px CSS) : reprend l'objet le plus récent sous le doigt ; symboles seulement si seulSymboles
  function reprendreObjet(p,seulSymboles){
    const c=toile(),g=c.getContext('2d'),q=c.getBoundingClientRect(),kx=c.width/q.width,ky=c.height/q.height;
    const X=Math.round(p[0]*kx),Y=Math.round(p[1]*ky),r=Math.round((seulSymboles?4:12)*kx);
    if(objets.some(o=>o.cw!==c.width||o.ch!==c.height))objets=[]; // cadre redimensionné : positions périmées
    for(let k=objets.length-1;k>=0;k--){const o=objets[k];
      if(seulSymboles&&!o.sym)continue;
      if(X<o.X-r||X>o.X+o.W+r||Y<o.Y-r||Y>o.Y+o.H+r||!touche(o,X,Y,r))continue;
      let cur;try{cur=g.getImageData(o.X,o.Y,o.W,o.H)}catch(_){return false}
      const dc=cur.data,di=o.img.data,dd=o.des.data;let n=0,ok=0;
      for(let i=0;i<di.length;i+=4)if(di[i+3]){n++;if(proche(dc,di,i))ok++}
      if(!n||ok<n*.6){objets=objets.filter(x=>x!==o);continue} // effacé ou recouvert depuis : oublié
      const flot=new ImageData(o.W,o.H),df=flot.data;
      for(let i=0;i<di.length;i+=4)if(di[i+3]&&proche(dc,di,i)){for(let j=0;j<4;j++){df[i+j]=dc[i+j];dc[i+j]=dd[i+j]}}
      g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(cur,o.X,o.Y);g.restore();vibrer();
      if(o.sym){const z=o.sym;selectionner(z.sym,z.x,z.y,z.t,z.ang,z.coul,ecran());
        if(sel){sel.objId=o.id;sel.reprise={avant:state.draw,objAvant:objets};redessinerSel(false)}return true}
      const fc=document.createElement('canvas');fc.width=o.W;fc.height=o.H;fc.getContext('2d').putImageData(flot,0,0);
      zsel={x:o.X/kx,y:o.Y/ky,w:o.W/kx,h:o.H/ky,flot:fc,base:ecran(),avant:state.draw,objId:o.id};rendreZone();return true;
    }
    return seulSymboles?false:reprendreTache(p);
  }
  // Dessin dont les objets ne sont pas connus : tache continue sous le doigt (petits écarts franchis), sur une grille
  function reprendreTache(p){
    const c=toile(),g=c.getContext('2d'),q=c.getBoundingClientRect(),kx=c.width/q.width,ky=c.height/q.height,im=ecran();if(!im)return false;
    const W=im.width,H=im.height,d=im.data,s=Math.max(2,Math.round(3*kx)),gw=Math.ceil(W/s),gh=Math.ceil(H/s),occ=new Uint8Array(gw*gh);
    for(let y=0;y<H;y++){const ry=((y/s)|0)*gw,r=y*W;for(let x=0;x<W;x++)if(d[(r+x)*4+3]>24)occ[ry+((x/s)|0)]=1}
    const cx=Math.min(gw-1,(p[0]*kx/s)|0),cy=Math.min(gh-1,(p[1]*ky/s)|0);let dep=-1;
    for(let rr=0;rr<=4&&dep<0;rr++)for(let yy=cy-rr;yy<=cy+rr&&dep<0;yy++)for(let xx=cx-rr;xx<=cx+rr;xx++)if(xx>=0&&yy>=0&&xx<gw&&yy<gh&&occ[yy*gw+xx]){dep=yy*gw+xx;break}
    if(dep<0)return false;
    const vu=new Uint8Array(gw*gh),pile=[dep];vu[dep]=1;let a0=gw,b0=gh,a1=-1,b1=-1;
    while(pile.length){const i=pile.pop(),x=i%gw,y=(i/gw)|0;if(x<a0)a0=x;if(x>a1)a1=x;if(y<b0)b0=y;if(y>b1)b1=y;
      for(let yy=Math.max(0,y-2);yy<=Math.min(gh-1,y+2);yy++)for(let xx=Math.max(0,x-2);xx<=Math.min(gw-1,x+2);xx++){const j=yy*gw+xx;if(occ[j]&&!vu[j]){vu[j]=1;pile.push(j)}}}
    if((a1-a0+1)*(b1-b0+1)>.85*gw*gh)return false; // tout le dessin d'un seul tenant : rectangle de sélection plutôt
    const X=a0*s,Y=b0*s,w=Math.min(W,(a1+1)*s)-X,h=Math.min(H,(b1+1)*s)-Y,cur=g.getImageData(X,Y,w,h),flot=new ImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!vu[(((Y+y)/s)|0)*gw+(((X+x)/s)|0)])continue;const i=(y*w+x)*4;for(let j=0;j<4;j++){flot.data[i+j]=cur.data[i+j];cur.data[i+j]=0}}
    g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(cur,X,Y);g.restore();vibrer();
    const fc=document.createElement('canvas');fc.width=w;fc.height=h;fc.getContext('2d').putImageData(flot,0,0);
    zsel={x:X/kx,y:Y/ky,w:w/kx,h:h/ky,flot:fc,base:ecran(),avant:state.draw,objId:null};rendreZone();return true;
  }

  /* ---------- Saisie au doigt / stylet ---------- */
  let geste=null;
  const pos=(c,e)=>{const q=c.getBoundingClientRect();return [e.clientX-q.left,e.clientY-q.top]};
  function styler(g,outil){
    g.globalAlpha=1;g.lineCap='round';g.lineJoin='round';g.setLineDash([]);
    if(outil==='gomme'){g.globalCompositeOperation='destination-out';g.lineWidth=epPx()*5;g.strokeStyle='#000'}
    else{g.globalCompositeOperation='source-over';g.strokeStyle=pref.couleur;g.fillStyle=pref.couleur;g.lineWidth=outil==='surligneur'?epPx()*4:epPx()}
    if(outil==='surligneur')g.globalAlpha=.35;
    if(pref.tirets&&/^(trait|fleche|rect|ellipse|zone)$/.test(outil))g.setLineDash([g.lineWidth*3,g.lineWidth*2.5]);
  }
  function forme(g,o,a,b){
    let [x0,y0]=a,[x1,y1]=b;
    if(o==='trait'||o==='fleche'){ // horizontale / verticale magnétiques (± 6°)
      const ang=Math.atan2(y1-y0,x1-x0),L=Math.hypot(x1-x0,y1-y0),pas=Math.PI/2,k=Math.round(ang/pas)*pas;
      if(Math.abs(ang-k)<.1){x1=x0+Math.cos(k)*L;y1=y0+Math.sin(k)*L}
      g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
      if(o==='fleche'&&L>4){const t=Math.atan2(y1-y0,x1-x0),h=Math.max(12,epPx()*4);
        g.setLineDash([]);g.beginPath();g.moveTo(x1-h*Math.cos(t-.45),y1-h*Math.sin(t-.45));g.lineTo(x1,y1);g.lineTo(x1-h*Math.cos(t+.45),y1-h*Math.sin(t+.45));g.stroke()}
    }else if(o==='rect'){g.strokeRect(Math.min(x0,x1),Math.min(y0,y1),Math.abs(x1-x0),Math.abs(y1-y0))}
    else if(o==='ellipse'){g.beginPath();g.ellipse((x0+x1)/2,(y0+y1)/2,Math.abs(x1-x0)/2||.5,Math.abs(y1-y0)/2||.5,0,0,Math.PI*2);g.stroke()}
  }
  function dessinerNumero(g,n,x,y){
    const r=({fin:11,moyen:14,epais:19})[pref.ep]||14;g.save();g.setLineDash([]);g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=pref.couleur;g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke();
    g.fillStyle='#fff';g.font='800 '+Math.round(r*1.15)+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),x,y+r*.06);g.restore();
  }
  function tracerZone(g,pts){
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.closePath();
    g.save();g.globalAlpha=.22;g.fillStyle=pref.couleur;g.fill();g.restore();g.stroke();
  }
  function poserLegende(){
    if(!utilises.size)return;
    const c=toile();if(typeof fitCanvas==='function')fitCanvas(c);
    const r=c.getBoundingClientRect(),W=r.width,H=r.height,liste=SYMBOLES.filter(([k])=>utilises.has(k));
    const fs=Math.max(11,Math.round(W/60)),ls=fs*2,ss=fs*1.6,g=c.getContext('2d');
    g.save();g.font='600 '+fs+'px system-ui,sans-serif';
    const larg=Math.min(W*.45,Math.max(...liste.map(([,t])=>g.measureText(t).width))+ss+fs*2.2),haut=liste.length*ls+fs*2.6;
    const x0=W-larg-8,y0=H-haut-8,avant=state.draw,b0=ecran();
    g.globalCompositeOperation='source-over';g.globalAlpha=1;g.setLineDash([]);
    g.fillStyle='rgba(255,255,255,.94)';g.strokeStyle='#17212b';g.lineWidth=1.2;g.beginPath();g.roundRect?g.roundRect(x0,y0,larg,haut,6):g.rect(x0,y0,larg,haut);g.fill();g.stroke();
    g.fillStyle='#17212b';g.font='800 '+fs+'px system-ui,sans-serif';g.textBaseline='middle';g.textAlign='left';g.fillText('Légende',x0+fs*.8,y0+fs*1.1);
    g.font='500 '+fs+'px system-ui,sans-serif';
    liste.forEach(([k,t],i)=>{const y=y0+fs*2.4+i*ls+ls/2-fs*.4;dessinerSymbole(g,k,x0+fs*.8+ss/2,y,ss,0,coulSym());g.fillStyle='#17212b';g.fillText(t,x0+fs*1.6+ss,y,larg-ss-fs*2.2)});
    g.restore();valider(avant,b0);
  }
  /* ---------- Symbole posé : redimensionner, déplacer, pivoter, supprimer ----------
     Le dernier symbole posé reste sélectionné (cadre avec poignées) tant qu'on ne fait rien d'autre :
     poignée d'angle = taille, poignée du haut = rotation, glisser le cadre = déplacer. */
  let sel=null,selEl=null;
  function selectionner(sym,x,y,t,ang,coul,base){
    if(!base)return;sel={sym,x,y,t,ang:ang||0,coul,base};afficherSel();
  }
  function versBloc(c){const q=c.getBoundingClientRect();return {sx:c.clientWidth/q.width,sy:c.clientHeight/q.height,ox:c.offsetLeft+c.clientLeft,oy:c.offsetTop+c.clientTop}}
  function afficherSel(){
    const c=toile();if(!sel||!c)return;
    if(!selEl||selEl.parentElement!==c.parentElement){selEl?.remove();selEl=document.createElement('div');selEl.className='guide spSel';
      selEl.innerHTML='<div class="spSelCadre" data-m="move"><span class="spSelRot" data-m="rot" title="Pivoter"></span><span class="spSelTaille" data-m="size" title="Agrandir / réduire"></span></div>'+
        '<div class="spSelOutils"><button type="button" data-s="moins" aria-label="Plus petit">−</button><button type="button" data-s="plus" aria-label="Plus grand">+</button>'+
        '<button type="button" data-s="tourner" aria-label="Pivoter de 45°">⟳</button><button type="button" data-s="dupliquer" aria-label="Dupliquer le symbole" title="Dupliquer">'+svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>')+'</button><button type="button" data-s="suppr" aria-label="Supprimer le symbole">'+svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>')+'</button><button type="button" data-s="ok" class="spSelOk">OK</button></div>';
      c.parentElement.appendChild(selEl);
      selEl.addEventListener('pointerdown',debutSel);
      selEl.querySelector('.spSelOutils').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b||!sel)return;const k=b.dataset.s;
        if(k==='ok')return finSel();
        if(k==='dupliquer'){
          // copie posée à côté (décalée), qui devient le symbole sélectionné ; « Annuler » la retire
          const g=c.getContext('2d'),q=c.getBoundingClientRect(),d=Math.max(24,sel.t*.9);let base=null;try{base=g.getImageData(0,0,c.width,c.height)}catch(_){}
          const n={...sel,x:Math.min(q.width-sel.t/2,sel.x+d),y:Math.min(q.height-sel.t/2,sel.y+d)};const avant=state.draw;
          g.save();g.globalCompositeOperation='source-over';g.globalAlpha=1;g.setLineDash([]);dessinerSymbole(g,n.sym,n.x,n.y,n.t,n.ang,n.coul);g.restore();
          vibrer();const ob=valider(avant,base,{sym:{sym:n.sym,x:n.x,y:n.y,t:n.t,ang:n.ang,coul:n.coul}});selectionner(n.sym,n.x,n.y,n.t,n.ang,n.coul,base);if(sel&&ob)sel.objId=ob.id;return}
        if(k==='suppr'){const g=c.getContext('2d');g.putImageData(sel.base,0,0);enregistrerSel(true);utilises.delete(sel.sym);sel=null;selEl.remove();selEl=null;return}
        if(k==='plus')sel.t=Math.min(300,sel.t*1.2);if(k==='moins')sel.t=Math.max(14,sel.t/1.2);if(k==='tourner')sel.ang+=Math.PI/4;
        redessinerSel(true)});
    }
    const m=versBloc(c),cote=sel.t*1.15*m.sx,cadre=selEl.querySelector('.spSelCadre');
    cadre.style.cssText='left:'+(m.ox+sel.x*m.sx-cote/2)+'px;top:'+(m.oy+sel.y*m.sy-cote/2)+'px;width:'+cote+'px;height:'+cote+'px;transform:rotate('+sel.ang+'rad)';
    const o=selEl.querySelector('.spSelOutils');o.style.left=(m.ox+sel.x*m.sx)+'px';o.style.top=(m.oy+sel.y*m.sy+cote/2+18)+'px';
  }
  // retire : symbole supprimé. Symbole repris d'un appui : sa première modification prend une place dans « Annuler ».
  function enregistrerSel(retire){
    const c=toile();
    if(sel?.reprise&&!sel.reprise.fait){empiler(sel.reprise.avant,sel.reprise.objAvant);sel.reprise.fait=true}
    try{state.draw=c.toDataURL('image/png')}catch(_){}c._hasContent=true;connu=state.draw;
    if(sel&&sel.objId!=null){if(retire)objets=objets.filter(x=>x.id!==sel.objId);
      else{const o=inscrire(sel.base,{sym:{sym:sel.sym,x:sel.x,y:sel.y,t:sel.t,ang:sel.ang,coul:sel.coul}},sel.objId);sel.objId=o?o.id:null}}
    if(window.markDraftDirty)window.markDraftDirty();majBoutons();
  }
  function redessinerSel(final){
    const c=toile(),g=c.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(sel.base,0,0);g.restore();
    g.save();g.globalCompositeOperation='source-over';g.globalAlpha=1;g.setLineDash([]);dessinerSymbole(g,sel.sym,sel.x,sel.y,sel.t,sel.ang,sel.coul);g.restore();
    afficherSel();if(final)enregistrerSel();
  }
  function finSel(){if(selEl){selEl.remove();selEl=null}sel=null}
  let manip=null;
  function debutSel(e){
    const m=e.target.closest('[data-m]');if(!m||!sel)return;e.preventDefault();e.stopPropagation();
    const c=toile(),p=pos(c,e);manip={m:m.dataset.m,id:e.pointerId,p0:p,x0:sel.x,y0:sel.y};
    try{selEl.setPointerCapture(e.pointerId)}catch(_){}
    selEl.onpointermove=ev=>{if(!manip||ev.pointerId!==manip.id)return;const q=pos(c,ev);
      if(manip.m==='move'){sel.x=manip.x0+q[0]-manip.p0[0];sel.y=manip.y0+q[1]-manip.p0[1]}
      else if(manip.m==='size'){sel.t=Math.max(14,Math.min(300,Math.hypot(q[0]-sel.x,q[1]-sel.y)*2/(1.15*Math.SQRT2)))}
      else{let a=Math.atan2(q[1]-sel.y,q[0]-sel.x)+Math.PI/2;const pas=Math.PI/12,k=Math.round(a/pas)*pas;if(Math.abs(a-k)<.06)a=k;sel.ang=a}
      redessinerSel(false)};
    selEl.onpointerup=selEl.onpointercancel=ev=>{if(!manip||ev.pointerId!==manip.id)return;manip=null;selEl.onpointermove=null;redessinerSel(true)};
  }

  /* ---------- Outil Sélection : déplacer / agrandir une partie du dessin ----------
     Le schéma est une image : on entoure d'un rectangle ce qu'on veut reprendre (forme, symbole, texte, trait…),
     la partie découpée flotte au-dessus du reste ; glisser le cadre = déplacer, poignée d'angle = taille.
     « OK », un autre outil ou un appui hors du cadre la pose ; un seul « Annuler » revient à l'état d'avant. */
  let zsel=null,zEl=null,zmanip=null;
  function creerZone(a,b){
    const c=toile(),q=c.getBoundingClientRect(),g=c.getContext('2d');
    const x=Math.max(0,Math.min(a[0],b[0])),y=Math.max(0,Math.min(a[1],b[1])),w=Math.min(q.width,Math.max(a[0],b[0]))-x,h=Math.min(q.height,Math.max(a[1],b[1]))-y;
    if(w<10||h<10)return;
    const kx=c.width/q.width,ky=c.height/q.height,X=Math.round(x*kx),Y=Math.round(y*ky),W=Math.max(1,Math.round(w*kx)),H=Math.max(1,Math.round(h*ky));
    let img;try{img=g.getImageData(X,Y,W,H)}catch(_){return}
    const flot=document.createElement('canvas');flot.width=W;flot.height=H;flot.getContext('2d').putImageData(img,0,0);
    g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(X,Y,W,H);g.restore();
    let base;try{base=g.getImageData(0,0,c.width,c.height)}catch(_){return}
    zsel={x,y,w,h,flot,base,avant:state.draw};vibrer();rendreZone();
  }
  function rendreZone(){
    const c=toile(),g=c.getContext('2d');if(!zsel)return;
    g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(zsel.base,0,0);g.restore();
    g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(zsel.flot,zsel.x,zsel.y,zsel.w,zsel.h);g.restore();afficherZone();
  }
  function afficherZone(){
    const c=toile();if(!zsel||!c)return;
    if(!zEl||zEl.parentElement!==c.parentElement){zEl?.remove();zEl=document.createElement('div');zEl.className='guide spSel spZone';
      zEl.innerHTML='<div class="spSelCadre" data-m="move"><span class="spSelTaille" data-m="size" title="Agrandir / réduire"></span></div>'+
        '<div class="spSelOutils"><button type="button" data-s="moins" aria-label="Plus petit">−</button><button type="button" data-s="plus" aria-label="Plus grand">+</button>'+
        '<button type="button" data-s="suppr" aria-label="Supprimer la sélection">'+svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>')+'</button><button type="button" data-s="ok" class="spSelOk">OK</button></div>';
      c.parentElement.appendChild(zEl);
      zEl.addEventListener('pointerdown',debutZone);
      zEl.querySelector('.spSelOutils').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b||!zsel)return;const k=b.dataset.s;
        if(k==='ok')return finZone();
        if(k==='suppr'){const g=c.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(zsel.base,0,0);g.restore();const av=zsel.avant,id=zsel.objId;zsel=null;zEl.remove();zEl=null;valider(av,null,null,id??-1);return}
        const f=k==='plus'?1.2:1/1.2,cx=zsel.x+zsel.w/2,cy=zsel.y+zsel.h/2;
        if(Math.min(zsel.w,zsel.h)*f<8)return;zsel.w*=f;zsel.h*=f;zsel.x=cx-zsel.w/2;zsel.y=cy-zsel.h/2;rendreZone()});
    }
    const m=versBloc(c),cadre=zEl.querySelector('.spSelCadre');
    cadre.style.cssText='left:'+(m.ox+zsel.x*m.sx)+'px;top:'+(m.oy+zsel.y*m.sy)+'px;width:'+(zsel.w*m.sx)+'px;height:'+(zsel.h*m.sy)+'px';
    const o=zEl.querySelector('.spSelOutils'),bas=zsel.y+zsel.h+56>c.getBoundingClientRect().height;
    o.style.left=(m.ox+(zsel.x+zsel.w/2)*m.sx)+'px';o.style.top=(bas?m.oy+zsel.y*m.sy-56:m.oy+(zsel.y+zsel.h)*m.sy+12)+'px';
  }
  function debutZone(e){
    const t=e.target.closest('[data-m]');if(!t||!zsel)return;e.preventDefault();e.stopPropagation();
    const c=toile(),p=pos(c,e);zmanip={m:t.dataset.m,id:e.pointerId,p0:p,x0:zsel.x,y0:zsel.y,w0:zsel.w,h0:zsel.h};
    try{zEl.setPointerCapture(e.pointerId)}catch(_){}
    zEl.onpointermove=ev=>{if(!zmanip||ev.pointerId!==zmanip.id)return;const q=pos(c,ev),dx=q[0]-zmanip.p0[0],dy=q[1]-zmanip.p0[1];
      if(zmanip.m==='move'){zsel.x=zmanip.x0+dx;zsel.y=zmanip.y0+dy}
      // poignée d'angle : proportions gardées (le symbole ou la forme ne se déforme pas)
      else{const f=Math.max(8/Math.min(zmanip.w0,zmanip.h0),Math.max((zmanip.w0+dx)/zmanip.w0,(zmanip.h0+dy)/zmanip.h0));zsel.w=zmanip.w0*f;zsel.h=zmanip.h0*f}
      rendreZone()};
    zEl.onpointerup=zEl.onpointercancel=ev=>{if(!zmanip||ev.pointerId!==zmanip.id)return;zmanip=null;zEl.onpointermove=null};
  }
  function finZone(){
    if(!zsel)return;const av=zsel.avant,base=zsel.base,id=zsel.objId;rendreZone();zEl?.remove();zEl=null;zsel=null;zmanip=null;valider(av,base,null,id??-1);
  }

  /* ---------- Tracés « pinceau » (pont en bois, pont routier, route, piste) ----------
     Comme les formes de pinceau d'Illustrator : on dessine le parcours au doigt, l'élément suit le tracé
     (bords parallèles, planches, ligne médiane, culées évasées des ponts). L'épaisseur règle la largeur. */
  const BROSSES=new Set(['pontBois','pontRoute','route','piste']);
  const largeurTrace=()=>({fin:10,moyen:16,epais:24})[pref.ep]||16;
  const longueur=P=>{let d=0;for(let i=1;i<(P||[]).length;i++)d+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return d};
  function lisserTrace(P){
    const r=[P[0]];for(let i=1;i<P.length;i++){const a=r[r.length-1];if(Math.hypot(P[i][0]-a[0],P[i][1]-a[1])>=4)r.push(P[i])}
    const z=P[P.length-1];if(r.length>1&&r[r.length-1]!==z)r.push(z);
    return r.map((p,i)=>{if(!i||i===r.length-1)return p;let x=0,y=0,n=0;for(let j=Math.max(0,i-3);j<=Math.min(r.length-1,i+3);j++){x+=r[j][0];y+=r[j][1];n++}return [x/n,y/n]});
  }
  function tracerBrosse(g,nom,P,w){
    const s=window.SYMBOLES_DESSIN?.[nom];if(!s||!P||P.length<2)return;
    const L=lisserTrace(P);if(L.length<2)return;
    const N=L.map((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],tx=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tx,ty)||1;return [-ty/l,tx/l]});
    const dec=d=>L.map((p,i)=>[p[0]+N[i][0]*d,p[1]+N[i][1]*d]),A=dec(w/2),B=dec(-w/2);
    const ligne=(Q,neuf=true)=>{if(neuf)g.moveTo(Q[0][0],Q[0][1]);for(let i=neuf?1:0;i<Q.length;i++)g.lineTo(Q[i][0],Q[i][1])};
    const coul=coulSym()||s.c[0],fond=coulSym()?null:s.c[1],lw=Math.max(1.6,w/9);
    g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.lineCap='round';g.lineJoin='round';g.setLineDash([]);g.lineWidth=lw;g.strokeStyle=coul;
    if(fond){g.beginPath();ligne(A);ligne([...B].reverse(),false);g.closePath();g.fillStyle=fond;g.fill()}
    if(nom==='piste'){g.setLineDash([w*.55,w*.45]);g.lineCap='butt'}
    g.beginPath();ligne(A);g.stroke();g.beginPath();ligne(B);g.stroke();g.setLineDash([]);g.lineCap='round';
    if(nom==='route'){g.lineWidth=lw*.8;g.setLineDash([w*.5,w*.6]);g.lineCap='butt';g.beginPath();ligne(L);g.stroke();g.setLineDash([]);g.lineCap='round'}
    if(nom==='pontBois'){g.lineWidth=lw*.8;const pas=Math.max(5,w*.55);let acc=0;
      const barre=i=>{g.beginPath();g.moveTo(A[i][0],A[i][1]);g.lineTo(B[i][0],B[i][1]);g.stroke()};
      barre(0);for(let i=1;i<L.length;i++){acc+=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);if(acc>=pas){acc=0;barre(i)}}barre(L.length-1)}
    if(nom==='pontRoute'){ // culées : traits évasés aux deux bouts (signe cartographique du pont)
      g.lineWidth=lw;const k=w*.45;
      [[0,-1],[L.length-1,1]].forEach(([i,sens])=>{const T=[N[i][1]*sens,-N[i][0]*sens];
        g.beginPath();g.moveTo(A[i][0],A[i][1]);g.lineTo(A[i][0]+(T[0]+N[i][0])*k,A[i][1]+(T[1]+N[i][1])*k);
        g.moveTo(B[i][0],B[i][1]);g.lineTo(B[i][0]+(T[0]-N[i][0])*k,B[i][1]+(T[1]-N[i][1])*k);g.stroke()})}
    g.restore();
  }

  const tailleSymbole=()=>({fin:28,moyen:42,epais:62})[pref.ep]||42;
  /* ---------- Encre : tracé fluide façon Word / S Pen ----------
     Le trait en cours est dessiné sur un calque à faible latence (canevas « desynchronized ») posé sur le
     schéma : forme pleine à épaisseur variable (pression du stylet lissée), entrée stabilisée, points
     intermédiaires (getCoalescedEvents) et points prédits (getPredictedEvents) pour coller à la pointe.
     Au lever du stylet, le trait final est reporté sur le schéma, en une fois. */
  let calque=null,cg=null;
  function preparerCalque(){
    const c=toile(),bloc=c.parentElement;
    if(!calque||calque.parentElement!==bloc){calque=document.createElement('canvas');calque.className='guide spEncre';bloc.appendChild(calque);
      try{cg=calque.getContext('2d',{desynchronized:true})}catch(_){cg=null}if(!cg)cg=calque.getContext('2d')}
    const dpr=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;
    calque.style.left=(c.offsetLeft+c.clientLeft)+'px';calque.style.top=(c.offsetTop+c.clientTop)+'px';calque.style.width=w+'px';calque.style.height=h+'px';
    if(calque.width!==Math.round(w*dpr)||calque.height!==Math.round(h*dpr)){calque.width=Math.round(w*dpr);calque.height=Math.round(h*dpr)}
    // même correspondance que le schéma (js/app-core.js dimensionne son image sur la boîte bordure comprise)
    const q=c.getBoundingClientRect();cg.setTransform(dpr*w/q.width,0,0,dpr*h/q.height,0,0);effacerCalque();
  }
  function effacerCalque(){if(!cg)return;cg.save();cg.setTransform(1,0,0,1,0,0);cg.clearRect(0,0,calque.width,calque.height);cg.restore()}
  // Point d'encre : position stabilisée et pression lissée
  function ajouterEncre(gst,c,ev){
    const q=c.getBoundingClientRect(),x=ev.clientX-q.left,y=ev.clientY-q.top;
    const brut=ev.pointerType==='pen'&&ev.pressure>0?ev.pressure:.5,pts=gst.pts,der=pts[pts.length-1];
    if(!der){pts.push({x,y,p:brut});return}
    const k=ev.pointerType==='pen'?.62:.5,nx=der.x+(x-der.x)*k,ny=der.y+(y-der.y)*k;
    if(Math.hypot(nx-der.x,ny-der.y)<.4)return;
    pts.push({x:nx,y:ny,p:der.p+(brut-der.p)*.35});
  }
  function contourEncre(g,pts,base,stylet){
    const n=pts.length;if(!n)return;
    const rayon=q=>Math.max(.6,base/2*(stylet?.3+q.p*1.25:1));
    g.beginPath();
    if(n<3){const q=pts[n-1],r=rayon(q);g.arc(q.x,q.y,r,0,Math.PI*2);if(n===2){g.moveTo(pts[0].x+r,pts[0].y);g.arc(pts[0].x,pts[0].y,rayon(pts[0]),0,Math.PI*2)}g.fill();
      if(n===2){g.lineWidth=rayon(pts[1])*2;g.lineCap='round';g.beginPath();g.moveTo(pts[0].x,pts[0].y);g.lineTo(pts[1].x,pts[1].y);g.stroke()}return}
    const G=[],D=[];
    for(let i=0;i<n;i++){
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let tx=b.x-a.x,ty=b.y-a.y;const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;
      // effilement léger au début et à la fin du trait, comme l'encre de Word
      const fin=Math.min(1,(i+1)/4,(n-i)/3),r=rayon(pts[i])*(stylet?.55+.45*fin:1);
      G.push([pts[i].x-ty*r,pts[i].y+tx*r]);D.push([pts[i].x+ty*r,pts[i].y-tx*r]);
    }
    const lisse=L=>{for(let i=1;i<L.length-1;i++){const m=[(L[i][0]+L[i+1][0])/2,(L[i][1]+L[i+1][1])/2];g.quadraticCurveTo(L[i][0],L[i][1],m[0],m[1])}g.lineTo(L[L.length-1][0],L[L.length-1][1])};
    g.moveTo(G[0][0],G[0][1]);lisse(G);
    const z=pts[n-1],az=Math.atan2(G[n-1][1]-z.y,G[n-1][0]-z.x);g.arc(z.x,z.y,Math.hypot(G[n-1][0]-z.x,G[n-1][1]-z.y),az,az-Math.PI,true);
    D.reverse();lisse(D);
    const o=pts[0],ao=Math.atan2(D[n-1][1]-o.y,D[n-1][0]-o.x);g.arc(o.x,o.y,Math.hypot(D[n-1][0]-o.x,D[n-1][1]-o.y),ao,ao-Math.PI,true);
    g.closePath();g.fill('nonzero');
  }
  function rendreEncre(gst,pred){
    effacerCalque();
    cg.fillStyle=gst.coul;cg.strokeStyle=gst.coul;contourEncre(cg,pred&&pred.length?gst.pts.concat(pred):gst.pts,gst.ep,gst.stylet);
  }

  function down(e){
    const c=toile();
    // Doigt : un second doigt posé pendant un trait (main qui se pose, geste à deux doigts) annule le trait en cours
    // au lieu d'en commencer un autre ; le stylet n'est jamais concerné.
    if(e.pointerType==='touch'&&geste&&geste.type==='touch'&&geste.id!==e.pointerId){annulerGeste();return}
    if(sel)finSel();
    if(zsel)finZone();
    if(e.pointerType==='pen'&&!styletVu){styletVu=true;pref.styletSeul=true;garder();dessinerBarre()}
    if(pref.styletSeul&&e.pointerType==='touch')return; // paume ou doigt pendant l'usage du stylet
    // Bouton latéral du S Pen ou bout gomme : gomme le temps du trait
    const gommePen=e.pointerType==='pen'&&((e.buttons&32)||(e.buttons&2)||e.button===5||e.button===2);
    if(e.button>0&&!gommePen)return;
    if(typeof fitCanvas==='function')fitCanvas(c);
    e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(_){}
    const g=c.getContext('2d'),p=pos(c,e);let o=gommePen?'gomme':pref.outil;
    if((o==='symbole'||o==='semer')&&BROSSES.has(pref.symbole))o='trace'; // pont, piste, route : on dessine leur parcours
    if(o==='texte'){geste={o,p,id:e.pointerId,type:e.pointerType};return}
    if(o==='numero'){const avant=state.draw,b0=ecran();dessinerNumero(g,numero,p[0],p[1]);numero++;vibrer();valider(avant,b0);return}
    if(o==='symbole'&&!gommePen&&reprendreObjet(p,true))return; // appui sur un symbole déjà posé : il est repris (pas de doublon)
    let base=null;if(o!=='crayon'&&o!=='gomme'){try{base=g.getImageData(0,0,c.width,c.height)}catch(_){}}
    geste={o,p,pts:[p],base,avant:state.draw,id:e.pointerId,type:e.pointerType};
    if(o==='crayon'){geste.pts=[];geste.coul=pref.couleur;geste.ep=epPx()*1.15;geste.stylet=e.pointerType==='pen';preparerCalque();ajouterEncre(geste,c,e);rendreEncre(geste);return}
    styler(g,o);
    if(o==='gomme'){g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[0]+.01,p[1]+.01);g.stroke()}
    else if(o==='symbole')dessinerSymbole(g,pref.symbole,p[0],p[1],tailleSymbole(),0,coulSym());
    else if(o==='semer'){geste.reste=0;semer(g,p)}
  }
  /* Semer : le symbole choisi est posé à intervalles réguliers le long du doigt (forêt le long d'une berge,
     roches, herbes…), légèrement varié en taille et en angle pour un rendu naturel. Un seul « Annuler » retire tout. */
  function semer(g,p){dessinerSymbole(g,pref.symbole,p[0],p[1],tailleSymbole()*(.88+Math.random()*.24),(Math.random()-.5)*.25,coulSym())}
  function semerLe(g,a,b){
    const pas=tailleSymbole()*1.05,L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)return;
    let d=pas-geste.reste;
    while(d<=L){semer(g,[a[0]+(b[0]-a[0])*d/L,a[1]+(b[1]-a[1])*d/L]);d+=pas}
    geste.reste=L-(d-pas);
  }
  function move(e){
    if(!geste||geste.id!==e.pointerId||geste.o==='texte'||!geste.pts)return;
    const c=toile(),g=c.getContext('2d'),p=pos(c,e),o=geste.o;
    const evts=e.getCoalescedEvents?e.getCoalescedEvents():[e];
    if(o==='crayon'){for(const ev of evts.length?evts:[e])ajouterEncre(geste,c,ev);
      let pred=[];try{const pe=e.getPredictedEvents?e.getPredictedEvents():[];if(pe.length){const t={pts:[geste.pts[geste.pts.length-1]]};pe.slice(0,2).forEach(ev=>ajouterEncre(t,c,ev));pred=t.pts.slice(1)}}catch(_){}
      rendreEncre(geste,pred);return}
    if(o==='gomme'){
      for(const ev of evts.length?evts:[e]){
        const q=pos(c,ev),pts=geste.pts;pts.push(q);styler(g,o);
        const n=pts.length;
        if(n<3){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);g.lineTo(q[0],q[1]);g.stroke()}
        else{const a=pts[n-3],b=pts[n-2],m1=[(a[0]+b[0])/2,(a[1]+b[1])/2],m2=[(b[0]+q[0])/2,(b[1]+q[1])/2];
          g.beginPath();g.moveTo(m1[0],m1[1]);g.quadraticCurveTo(b[0],b[1],m2[0],m2[1]);g.stroke()}
      }
      return;
    }
    if(o==='semer'){for(const ev of evts.length?evts:[e]){const q=pos(c,ev);semerLe(g,geste.pts[geste.pts.length-1],q);geste.pts.push(q)}return}
    if(o==='trace'){for(const ev of evts.length?evts:[e])geste.pts.push(pos(c,ev));
      if(geste.base)g.putImageData(geste.base,0,0);tracerBrosse(g,pref.symbole,geste.pts,largeurTrace());return}
    if(o==='selection'){if(geste.base)g.putImageData(geste.base,0,0);geste.fin=p;
      g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';g.lineWidth=1.5;g.setLineDash([6,5]);g.strokeStyle='#00AC9F';
      g.strokeRect(Math.min(geste.p[0],p[0]),Math.min(geste.p[1],p[1]),Math.abs(p[0]-geste.p[0]),Math.abs(p[1]-geste.p[1]));g.restore();return}
    if(geste.base)g.putImageData(geste.base,0,0);
    styler(g,o);
    if(o==='surligneur'){geste.pts.push(p);const pts=geste.pts;g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length-1;i++){const m=[(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2];g.quadraticCurveTo(pts[i][0],pts[i][1],m[0],m[1])}
      g.lineTo(p[0],p[1]);g.stroke()}
    else if(o==='symbole'){const d=Math.hypot(p[0]-geste.p[0],p[1]-geste.p[1]);geste.ang=d>12?Math.atan2(p[1]-geste.p[1],p[0]-geste.p[0]):0;
      dessinerSymbole(g,pref.symbole,geste.p[0],geste.p[1],tailleSymbole(),geste.ang,coulSym())}
    else if(o==='zone'){geste.pts.push(p);tracerZone(g,geste.pts)}
    else forme(g,o,geste.p,p);
  }
  function annulerGeste(){
    const gst=geste;geste=null;if(!gst)return;
    const c=toile(),g=c.getContext('2d');
    if(gst.o==='crayon')effacerCalque(); // l'encre n'est posée sur le schéma qu'au lever du doigt
    else if(gst.base){g.save();g.setTransform(1,0,0,1,0,0);g.putImageData(gst.base,0,0);g.restore()}
    // la gomme agit directement : ce qui a déjà été gommé reste (« Annuler » le reprend)
    else if(gst.o==='gomme')valider(gst.avant);
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  function up(e){
    if(!geste||geste.id!==e.pointerId)return;
    const gst=geste;geste=null;
    const g=toile().getContext('2d');g.globalAlpha=1;g.globalCompositeOperation='source-over';
    if(gst.o==='texte'){if(e.type==='pointerup')saisirTexte(gst.p);return}
    if(gst.o==='selection'){if(gst.base)g.putImageData(gst.base,0,0);
      if(e.type==='pointerup'){if(gst.fin&&Math.hypot(gst.fin[0]-gst.p[0],gst.fin[1]-gst.p[1])>8)creerZone(gst.p,gst.fin);else reprendreObjet(gst.p)}return}
    if(gst.o==='crayon'){gst.base=ecran();g.save();g.setLineDash([]);g.fillStyle=gst.coul;g.strokeStyle=gst.coul;contourEncre(g,gst.pts,gst.ep,gst.stylet);g.restore();
      effacerCalque()}
    if(gst.o==='trace'&&longueur(gst.pts)<8){if(gst.base)g.putImageData(gst.base,0,0);return} // simple appui : rien
    if(gst.o==='symbole'||gst.o==='semer'||gst.o==='trace'){utilises.add(pref.symbole);vibrer()}
    const meta=gst.o==='symbole'?{sym:{sym:pref.symbole,x:gst.p[0],y:gst.p[1],t:tailleSymbole(),ang:gst.ang||0,coul:coulSym()}}:null;
    const ob=valider(gst.avant,gst.o==='gomme'?null:gst.base,meta);
    if(gst.o==='symbole'&&e.type==='pointerup'){selectionner(pref.symbole,gst.p[0],gst.p[1],tailleSymbole(),gst.ang||0,coulSym(),gst.base);if(sel&&ob)sel.objId=ob.id}
  }
  function saisirTexte(p){
    const c=toile(),bloc=c.parentElement,qb=bloc.getBoundingClientRect(),qc=c.getBoundingClientRect();
    document.querySelector('.spTexte')?.remove();
    const fs=({fin:15,moyen:20,epais:28})[pref.ep]||20;
    const inp=document.createElement('input');inp.className='guide spTexte';inp.placeholder='Texte puis Entrée';
    inp.style.cssText='left:'+(qc.left-qb.left+p[0])+'px;top:'+(qc.top-qb.top+p[1]-fs*.7)+'px;font-size:'+fs+'px;color:'+pref.couleur;
    bloc.appendChild(inp);setTimeout(()=>inp.focus(),0);
    let fait=false;
    const fin=ok=>{if(fait)return;fait=true;const t=inp.value.trim();inp.remove();if(!ok||!t)return;
      const avant=state.draw,b0=ecran(),g=c.getContext('2d');g.save();g.globalCompositeOperation='source-over';g.globalAlpha=1;
      g.font='600 '+fs+'px system-ui,sans-serif';g.textBaseline='middle';g.fillStyle=pref.couleur;
      g.lineWidth=4;g.strokeStyle='rgba(255,255,255,.85)';g.lineJoin='round';g.strokeText(t,p[0],p[1]);g.fillText(t,p[0],p[1]);g.restore();valider(avant,b0)};
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();fin(true)}else if(e.key==='Escape')fin(false)};
    inp.onblur=()=>fin(true);
  }

  /* ---------- Fonds : modèle, photo du site ---------- */
  function sousLeDessin(peindre){
    const c=toile();if(typeof fitCanvas==='function')fitCanvas(c);
    const avant=state.draw,g=c.getContext('2d'),r=c.getBoundingClientRect();
    g.save();g.globalCompositeOperation='destination-over';peindre(g,r.width,r.height);g.restore();valider(avant);objets=[];
  }
  function calquerPhoto(data){
    const im=new Image();im.onload=()=>sousLeDessin((g,W,H)=>{const s=Math.min(W/im.width,H/im.height),w=im.width*s,h=im.height*s;
      g.globalAlpha=.45;g.drawImage(im,(W-w)/2,(H-h)/2,w,h)});im.src=data;
  }
  function exporter(){
    const c=toile();if(!state.draw)return;
    const o=document.createElement('canvas');o.width=c.width;o.height=c.height;const g=o.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,o.width,o.height);g.drawImage(c,0,0);
    const a=document.createElement('a');a.href=o.toDataURL('image/png');
    a.download='schema-'+String(state.station||'station').replace(/[^\w-]+/g,'_')+'.png';document.body.appendChild(a);a.click();a.remove();
  }
  function pleinEcran(on){
    document.body.classList.toggle('schemaPlein',on);
    requestAnimationFrame(()=>{if(typeof fitCanvas==='function')fitCanvas(toile());dessinerBarre()});
  }

  /* ---------- Barre d'outils ---------- */
  let barre;
  const btn=(cls,act,inner,titre,sel)=>'<button type="button" class="spB '+cls+(sel?' sel':'')+'" data-a="'+act+'" title="'+titre+'" aria-label="'+titre+'"'+(sel?' aria-pressed="true"':'')+'>'+inner+'</button>';
  function dessinerBarre(){
    if(!barre)return;
    const plein=document.body.classList.contains('schemaPlein');
    const photos=(state.photos||[]).filter(p=>p&&typeof p==='object'&&p.group!=='Annexe');
    dessinerSurToile();
    let h='<div class="spLigne"><div class="spGroupe" aria-label="Couleur">'+
      COULEURS.map(([v,t])=>'<button type="button" class="spB spCoul'+(pref.couleur===v?' sel':'')+'" data-a="c:'+v+'" title="'+t+'" aria-label="'+t+'" style="--c:'+v+'"></button>').join('')+
      '<label class="spB spCoul spPerso'+(COULEURS.some(c=>c[0]===pref.couleur)?'':' sel')+'" title="Autre couleur" style="--c:'+pref.couleur+'"><input type="color" data-a="cp" value="'+pref.couleur+'" aria-label="Autre couleur"></label>'+
      '</div><div class="spGroupe spEp" aria-label="Épaisseur">'+
      EPAISSEURS.map(([k,px,t])=>btn('spEpB','e:'+k,'<i style="height:'+Math.min(px,10)+'px"></i>',t,pref.ep===k)).join('')+
      btn('spTir','tirets',ic('tirets'),'Pointillés (traits, flèches, formes, zones)',pref.tirets)+'</div>'+
      '<div class="spGroupe spDroite">'+btn('','p:modeles',ic('modele')+'<span>Modèles</span>','Modèles de départ',panneau==='modeles')+
      (photos.length?btn('','p:photos',ic('photo')+'<span>Calquer</span>','Calquer une photo du site',panneau==='photos'):'')+
      btn('','legende',ic('legende')+'<span>Légende</span>','Ajouter la légende des symboles posés')+
      btn('','grille',ic('grille'),'Grille d’aide (non enregistrée)',pref.grille)+
      btn('','export',ic('exporter'),'Télécharger le schéma (PNG)')+
      btn('spPleinB','plein',ic(plein?'reduire':'agrandir')+'<span>'+(plein?'Réduire':'Plein écran')+'</span>',plein?'Quitter le plein écran':'Plein écran')+'</div></div>';
    if(styletVu||pref.styletSeul)h+='<label class="spStylet">'+ic('stylet')+'<input type="checkbox" data-a="stylet"'+(pref.styletSeul?' checked':'')+'> Stylet seul : la main posée sur l’écran ne dessine pas</label>';
    if(pref.outil==='numero')h+='<p class="spAide">Touchez le schéma pour poser le repère n° '+numero+' (numérotation automatique). <button type="button" class="spLien" data-a="num1">Recommencer à 1</button></p>';
    if(pref.outil==='zone')h+='<p class="spAide">Entourez une zone (forêt, dépôt, zone polluée…) : elle est colorée en transparence.</p>';
    if(pref.outil==='selection')h+='<p class="spAide">Touchez un objet déjà posé (symbole, forme, texte, trait…) pour le reprendre, ou entourez d’un rectangle une partie du dessin : glissez le cadre pour déplacer, la poignée d’angle pour agrandir ou réduire, puis « OK ».</p>';
    if(/^(symbole|semer)$/.test(pref.outil)&&BROSSES.has(pref.symbole))h+='<p class="spAide">'+(SYMBOLES.find(x=>x[0]===pref.symbole)||['',''])[1]+' : tracez son parcours au doigt sur le schéma, il suit votre tracé. L’épaisseur règle sa largeur.</p>';
    else if(pref.outil==='semer')h+='<p class="spAide">Choisissez le symbole avec le bouton en haut à droite du dessin (ou dans la bande ci-dessous), puis glissez le doigt le long d’une berge : il est posé à intervalles réguliers. L’épaisseur règle sa taille.</p>';
    if(pref.outil==='symbole'||pref.outil==='semer'||panneau==='symboles'){
      h+='<label class="spStylet"><input type="checkbox" data-a="symo"'+(pref.symOrigine?' checked':'')+'> Symboles dans leurs couleurs d’origine (sinon, couleur choisie)</label><div class="spPanneau spSymboles" aria-label="Symboles de la légende">'+SYMBOLES.map(([k,t])=>'<button type="button" class="spSym'+(pref.symbole===k?' sel':'')+'" data-a="s:'+k+'" data-glisse-sym="'+k+'" title="'+t+' — touchez pour choisir, glissez dans le schéma"><canvas width="44" height="44" data-sym="'+k+'"></canvas><span>'+t+'</span></button>').join('')+
        '</div><p class="spAide">Touchez le schéma pour poser le symbole, ou faites-le glisser depuis la bande ou la légende. Le symbole posé reste encadré : poignée d’angle pour la taille, poignée du haut pour pivoter, glisser pour déplacer.</p>';
    }
    if(panneau==='modeles')h+='<div class="spPanneau spModeles">'+MODELES.map(([k,t])=>'<button type="button" class="spMod" data-a="m:'+k+'"><canvas width="150" height="100" data-mod="'+k+'"></canvas><span>'+t+'</span></button>').join('')+
      '<p class="spAide">Le modèle se place sous votre dessin. « Annuler » le retire.</p></div>';
    if(panneau==='photos')h+='<div class="spPanneau spPhotos">'+photos.map((p,i)=>'<button type="button" class="spMod" data-a="ph:'+i+'"><img src="'+p.data+'" alt=""><span>'+(p.group||'Photo')+'</span></button>').join('')+
      '<p class="spAide">La photo est placée en transparence sous le dessin, pour décalquer les berges.</p></div>';
    const sx=barre.querySelector('.spSymboles')?.scrollLeft||0;
    barre.innerHTML=h;
    const bs=barre.querySelector('.spSymboles');if(bs)bs.scrollLeft=sx;
    barre.querySelectorAll('canvas[data-sym]').forEach(cv=>{const g=cv.getContext('2d');dessinerSymbole(g,cv.dataset.sym,22,22,34,0,coulSym())});
    barre.querySelectorAll('canvas[data-mod]').forEach(cv=>dessinerModele(cv.getContext('2d'),cv.dataset.mod,150,100));
    toile().classList.toggle('spGrille',!!pref.grille);
    toile().dataset.outil=pref.outil;
    majBoutons();
  }
  /* Outils et « Annuler / Rétablir » posés sur le cadre du dessin : boutons compacts (icônes seules),
     colonne à gauche (rangée en bas si le cadre est trop bas), historique en haut à droite. */
  let sur=null,choixOuvert=false;
  function placerSur(){
    const c=toile();if(!sur||!c)return;
    if(sur.parentElement!==c.parentElement)c.parentElement.appendChild(sur);
    sur.style.left=(c.offsetLeft+c.clientLeft)+'px';sur.style.top=(c.offsetTop+c.clientTop)+'px';
    sur.style.width=c.clientWidth+'px';sur.style.height=c.clientHeight+'px';
  }
  /* Les outils ne recouvrent pas le dessin : marge à gauche du cadre, outils sur deux colonnes en haut, annuler /
     rétablir / réinitialiser en bas. Cadre trop petit pour cette marge (téléphone) : deux bandes sous le cadre.
     Décidé d'après la largeur du bloc (stable). */
  const GOUTTIERE=94,HAUT_OUTILS=Math.ceil(OUTILS.length/2)*42+6+8+88;
  function reserverPlace(){
    const c=toile(),b=c?.parentElement;if(!b||!sur)return;
    const cs=getComputedStyle(b),W=b.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);if(W<=0)return; // bloc masqué : on attend qu'il s'affiche
    const plein=document.body.classList.contains('schemaPlein'),hDispo=plein?innerHeight-230:Infinity;
    const ligne=W<600||Math.min((W-GOUTTIERE)/1.5,hDispo)<HAUT_OUTILS;
    b.classList.toggle('spGoutGauche',!ligne);b.classList.toggle('spGoutBas',ligne);b.classList.toggle('spGoutEtroit',ligne);
    sur.classList.toggle('enLigne',ligne);sur.classList.toggle('etroit',ligne);
  }
  function dessinerSurToile(){
    const c=toile();if(!c)return;
    if(!sur){sur=document.createElement('div');sur.className='guide spSurToile';
      sur.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.classList.contains('inactif'))return;action(b.dataset.a,b)});
      if(window.ResizeObserver){new ResizeObserver(placerSur).observe(c);new ResizeObserver(()=>{reserverPlace();placerSur()}).observe(c.parentElement)}
      addEventListener('resize',()=>{reserverPlace();placerSur()})}
    reserverPlace();
    sur.innerHTML='<div class="spPalette" role="toolbar" aria-label="Outils de dessin">'+OUTILS.map(([k,t])=>btn('spMini','o:'+k,ic(k),t,pref.outil===k)).join('')+'</div>'+
      '<div class="spHisto">'+
      (/^(symbole|semer)$/.test(pref.outil)?'<button type="button" class="spB spMini spSymBtn'+(choixOuvert?' sel':'')+'" data-a="choix" title="Choisir le symbole" aria-label="Choisir le symbole" aria-expanded="'+choixOuvert+'"><canvas width="30" height="30" data-sym="'+pref.symbole+'"></canvas><i aria-hidden="true"></i></button>':'')+
      btn('spMini','annuler',ic('annuler'),'Annuler')+btn('spMini','refaire',ic('retablir'),'Rétablir')+btn('spMini spReinit','reinit',ic('reinit'),'Réinitialiser le dessin (tout effacer — « Annuler » le rattrape)')+'</div>'+
      (choixOuvert&&/^(symbole|semer)$/.test(pref.outil)?'<div class="spChoix" role="listbox" aria-label="Symbole à '+(pref.outil==='semer'?'semer':'poser')+'">'+SYMBOLES.map(([k,t])=>'<button type="button" role="option" aria-selected="'+(pref.symbole===k)+'" class="spChoixSym'+(pref.symbole===k?' sel':'')+'" data-a="s:'+k+'" title="'+t+'"><canvas width="36" height="36" data-sym="'+k+'"></canvas><span>'+t+'</span></button>').join('')+'</div>':'');
    sur.querySelectorAll('canvas[data-sym]').forEach(cv=>dessinerSymbole(cv.getContext('2d'),cv.dataset.sym,cv.width/2,cv.height/2,cv.width*.8,0,coulSym()));
    placerSur();
  }
  function majBoutons(){
    if(!barre)return;
    const a=sur?.querySelector('[data-a="annuler"]'),r=sur?.querySelector('[data-a="refaire"]'),x=barre.querySelector('[data-a="export"]');
    sur?.querySelector('[data-a="reinit"]')?.classList.toggle('inactif',!state.draw);
    if(a)a.classList.toggle('inactif',!annuler.length);if(r)r.classList.toggle('inactif',!refaire.length);if(x)x.classList.toggle('inactif',!state.draw);const l=barre.querySelector('[data-a="legende"]');if(l)l.classList.toggle('inactif',!utilises.size);
  }
  function action(a,el){
    if(sel&&!/^(e|c|cp|symo)$/.test(a.split(':')[0]))finSel();
    if(zsel&&!/^(annuler|refaire)$/.test(a))finZone();
    const [k,v]=a.split(/:(.*)/s);
    if(k!=='choix')choixOuvert=false;
    if(k==='choix')choixOuvert=!choixOuvert;
    else if(k==='reinit'){$('clearDraw')?.click();setTimeout(majBoutons,0);return dessinerBarre()}
    else if(k==='o'){pref.outil=v;if(v!=='symbole'&&v!=='semer'&&panneau==='symboles')panneau='';garder()}
    else if(k==='c'){pref.couleur=v;if(pref.outil==='gomme')pref.outil='crayon';if(pref.outil==='symbole')pref.symOrigine=false;garder()}
    else if(k==='e'){pref.ep=v;garder()}
    else if(k==='s'){pref.symbole=v;if(pref.outil!=='semer'||BROSSES.has(v))pref.outil='symbole';garder()}
    else if(k==='annuler')return defaire();
    else if(k==='refaire')return redo();
    else if(k==='p'){panneau=panneau===v?'':v}
    else if(k==='m'){panneau='';sousLeDessin((g,W,H)=>dessinerModele(g,v,W,H))}
    else if(k==='ph'){const photos=(state.photos||[]).filter(p=>p&&typeof p==='object'&&p.group!=='Annexe');panneau='';if(photos[+v])calquerPhoto(photos[+v].data)}
    else if(k==='grille'){pref.grille=!pref.grille;garder()}
    else if(k==='export')return exporter();
    else if(k==='plein')return pleinEcran(!document.body.classList.contains('schemaPlein'));
    else if(k==='stylet'){pref.styletSeul=el.checked;garder()}
    else if(k==='symo'){pref.symOrigine=el.checked;garder()}
    else if(k==='cp'){pref.couleur=el.value;if(pref.outil==='gomme')pref.outil='crayon';if(pref.outil==='symbole')pref.symOrigine=false;garder()}
    else if(k==='tirets'){pref.tirets=!pref.tirets;garder()}
    else if(k==='legende')return poserLegende();
    else if(k==='num1'){numero=1}
    dessinerBarre();
  }

  /* ---------- Glisser un symbole (bande des symboles ou légende sous le schéma) jusque dans le schéma ----------
     Souris / stylet : on glisse directement. Doigt : appui long (¼ s), puis on glisse. */
  const LEG2SYM={};
  let glisse=null;
  function finGlisse(){if(!glisse)return;clearTimeout(glisse.t);glisse.fant?.remove();toile()?.classList.remove('spCible');glisse=null}
  function debutGlisse(){
    if(!glisse||glisse.actif)return;glisse.actif=true;vibrer();
    const f=document.createElement('canvas'),dpr=devicePixelRatio||1,t=Math.max(44,tailleSymbole());
    f.className='guide spFantome';f.width=f.height=Math.round(t*1.4*dpr);f.style.width=f.style.height=Math.round(t*1.4)+'px';
    const g=f.getContext('2d');g.scale(dpr,dpr);dessinerSymbole(g,glisse.sym,t*.7,t*.7,t,0,coulSym());
    document.body.appendChild(f);glisse.fant=f;placerFantome(glisse.x,glisse.y);
  }
  function placerFantome(x,y){
    if(!glisse?.fant)return;glisse.fant.style.transform='translate('+(x-glisse.fant.offsetWidth/2)+'px,'+(y-glisse.fant.offsetHeight/2)+'px)';
    const q=toile().getBoundingClientRect(),dedans=x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom;toile().classList.toggle('spCible',dedans);
    if(y<90)scrollBy(0,-14);else if(y>innerHeight-110)scrollBy(0,14);
  }
  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest('[data-glisse-sym]');if(!el||e.button>0)return;
    finGlisse();glisse={sym:el.dataset.glisseSym,id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,type:e.pointerType,el};
    if(e.pointerType==='touch')glisse.t=setTimeout(debutGlisse,250);
  },true);
  document.addEventListener('pointermove',e=>{
    if(!glisse||e.pointerId!==glisse.id)return;glisse.x=e.clientX;glisse.y=e.clientY;
    const d=Math.hypot(e.clientX-glisse.x0,e.clientY-glisse.y0);
    if(!glisse.actif){if(glisse.type==='touch'){if(d>10)finGlisse()}else if(d>6)debutGlisse();return}
    e.preventDefault();placerFantome(e.clientX,e.clientY);
  },{capture:true,passive:false});
  document.addEventListener('touchmove',e=>{if(glisse&&(glisse.actif||glisse.type==='pen'))e.preventDefault()},{capture:true,passive:false});
  document.addEventListener('pointerup',e=>{
    if(!glisse||e.pointerId!==glisse.id)return;
    const gl=glisse;
    if(gl.actif){
      const c=toile(),q=c.getBoundingClientRect();
      if(e.clientX>=q.left&&e.clientX<=q.right&&e.clientY>=q.top&&e.clientY<=q.bottom){
        if(BROSSES.has(gl.sym)){pref.symbole=gl.sym;pref.outil='symbole';garder();vibrer();dessinerBarre();gl.el.addEventListener('click',ev=>{ev.stopPropagation();ev.preventDefault()},{capture:true,once:true});finGlisse();return}
        if(typeof fitCanvas==='function')fitCanvas(c);
        if(sel)finSel();const g0=c.getContext('2d');let base=null;try{base=g0.getImageData(0,0,c.width,c.height)}catch(_){}
        const avant=state.draw,x=e.clientX-q.left,y=e.clientY-q.top;dessinerSymbole(g0,gl.sym,x,y,tailleSymbole(),0,coulSym());
        utilises.add(gl.sym);pref.symbole=gl.sym;garder();vibrer();valider(avant);selectionner(gl.sym,x,y,tailleSymbole(),0,coulSym(),base);
      }
      gl.el.addEventListener('click',ev=>{ev.stopPropagation();ev.preventDefault()},{capture:true,once:true});
    }
    // simple appui sur pont / piste / route dans la légende sous le schéma : l'outil de tracé est prêt
    else if(BROSSES.has(gl.sym)&&gl.el.closest('.legendeSymboles')&&Math.hypot(e.clientX-gl.x0,e.clientY-gl.y0)<10){
      pref.symbole=gl.sym;pref.outil='symbole';garder();vibrer();dessinerBarre();
      toile()?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'})}
    finGlisse();
  },true);
  document.addEventListener('pointercancel',e=>{if(glisse&&e.pointerId===glisse.id)finGlisse()},true);
  document.addEventListener('contextmenu',e=>{if(glisse)e.preventDefault()},true);
  function brancherLegende(){
    document.querySelectorAll('.legendeSymboles li:not([data-glisse-sym])').forEach((li,i)=>{
      const k=window.LEGENDE_SCHEMA?.[i]?.cle;if(!k)return;const s=LEG2SYM[k]||k;
      if(SYMBOLES.some(x=>x[0]===s)){li.dataset.glisseSym=s;li.title='Glisser dans le schéma';}
    });
  }

  /* ---------- Branchement ---------- */
  function brancher(){
    const c=toile(),tb=document.querySelector('.schemaBlock .drawToolbar');if(!c||!tb)return;
    if(c.onpointerdown!==down){c.onpointerdown=down;c.onpointermove=move;c.onpointerup=up;c.onpointercancel=up;c.onlostpointercapture=up}
    if(!barre){
      tb.classList.add('spPret');barre=document.createElement('div');barre.className='spBarre';tb.appendChild(barre);
      barre.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.tagName==='INPUT')return;if(b.classList.contains('inactif'))return;action(b.dataset.a,b)});
      barre.addEventListener('change',e=>{const b=e.target.closest('[data-a]');if(b)action(b.dataset.a,b)});
      // « Effacer tout le dessin » (js/app-core.js) devient annulable
      document.addEventListener('click',e=>{if(e.target.closest('#clearDraw')&&state.draw){empiler(state.draw,objets);objets=[];setTimeout(()=>{connu=state.draw;majBoutons()},0)}},true);
      document.addEventListener('keydown',e=>{
        if(document.body.classList.contains('schemaPlein')&&e.key==='Escape'){pleinEcran(false);return}
        if(!(e.ctrlKey||e.metaKey)||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
        const q=toile().getBoundingClientRect();if(!q.height||q.bottom<0||q.top>innerHeight)return;
        const z=e.key.toLowerCase();
        if(z==='z'&&!e.shiftKey){e.preventDefault();defaire()}else if(z==='y'||(z==='z'&&e.shiftKey)){e.preventDefault();redo()}
      });
      connu=state.draw;dessinerBarre();
    }
    // Autre fiche ouverte, nouvelle fiche… : l'historique repart de zéro
    if(state.draw!==connu&&!geste&&!manip&&!zsel){finSel();annuler=[];refaire=[];annulerObj=[];refaireObj=[];objets=[];connu=state.draw;if(!state.draw){numero=1;utilises.clear()}majBoutons()}
    brancherLegende();placerSur();
    const np=(state.photos||[]).length;if(np!==brancher.np){brancher.np=np;if(!geste&&!document.querySelector('.spTexte'))dessinerBarre()}
  }
  brancher();
  setInterval(brancher,1200);
  document.addEventListener('change',()=>setTimeout(brancher,0));
  window.schemaPlus={dessinerSymbole,dessinerModele,defaire,refaire:redo,pleinEcran,SYMBOLES};
})();
