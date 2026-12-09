/* Icônes de l'interface (écran) : pictogrammes au trait, même épaisseur et même grille 24 × 24 que les
 * icônes du kit charte OEG. Elles remplacent les emojis, qui changeaient d'aspect d'une tablette à l'autre.
 *   - en HTML :  <svg class="ic" aria-hidden="true"><use href="#i-photo"/></svg>
 *   - en JS   :  icone('photo')  → la même balise, à insérer dans un innerHTML
 * La couleur suit le texte (currentColor). La fiche imprimée et le CRT gardent leurs propres pictogrammes.
 */
(function(){
  const T='fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const I={
    repere:'<path d="M12 21s-6.5-5.8-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>',
    photo:'<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3v11H4z"/><circle cx="12" cy="13.5" r="3.3"/>',
    image:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>',
    gomme:'<path d="M8.5 19.5 3.8 14.8a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.1 5.1a1.5 1.5 0 0 1 0 2.1L11.5 19.5zM8 9l7 7M8.5 19.5h11"/>',
    imprimer:'<path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17"/><path d="M7 14h10v6.5H7z"/>',
    document:'<path d="M13.5 3.5h-7v17h11V7.5zM13.5 3.5v4h4M9 12h6M9 15.5h6"/>',
    trombone:'<path d="M15.5 7.5 9 14a2 2 0 0 0 2.8 2.8l7-7a4 4 0 0 0-5.6-5.6l-7 7a6 6 0 0 0 8.5 8.5L20 14"/>',
    coche:'<path d="M5 12.5 10 17.5 19.5 7"/>',
    croix:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    alerte:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17v.1"/>',
    interdit:'<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    sablier:'<path d="M7 3.5h10M7 20.5h10M8 3.5c0 4.5 8 4.5 8 8.5s-8 4-8 8.5M16 3.5c0 4.5-8 4.5-8 8.5s8 4 8 8.5"/>',
    tableur:'<rect x="4" y="4.5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M4 14.5h16M10 9.5v10"/>',
    dossier:'<path d="M3.5 6.5v12h17v-10h-8.5l-2-2.5h-6.5zM3.5 10h17"/>',
    lien:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    importer:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15"/>',
    enregistrer:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    actualiser:'<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.5H15"/>',
    voiture:'<path d="M5 16.5V12l2-5h10l2 5v4.5M5 12h14M3.5 16.5h17"/><circle cx="8" cy="17.5" r="1.6"/><circle cx="16" cy="17.5" r="1.6"/>',
    toutterrain:'<path d="M4 15.5V10l2.5-4.5h9L18 10h2v5.5M4 10h16M3 15.5h18"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>',
    pied:'<path d="M8 4.5h4v7l5.5 2.5a2.5 2.5 0 0 1 1.5 2.3V18H6.5z"/><path d="M6.5 15.5H19M12 8h-2M12 11h-2"/>',
    bateau:'<path d="M3 14h18l-3 5.5H6z"/><path d="M6.5 14v-4h9l2.5 4M11 10V4.5"/>',
    pirogue:'<path d="M2.5 13h19l-2.5 4H5z"/><path d="M16.5 4 13 13M11.5 17l-1 3"/>',
    avion:'<path d="M21 15.5v-2l-7.5-4.5V4.5a1.5 1.5 0 0 0-3 0V9L3 13.5v2l7.5-2v4l-2.5 2v1.5l4-1 4 1V19.5l-2.5-2v-4z"/>',
    flacon:'<path d="M9.5 3.5h5M10.5 3.5v5L6 18a2 2 0 0 0 1.8 2.5h8.4A2 2 0 0 0 18 18l-4.5-9.5v-5"/><path d="M7.5 15h9"/>',
    vague:'<path d="M3 15c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M3 10c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/>',
    loupe:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    poisson:'<path d="M3 12c3-4.5 9-6 13.5-2.5L20.5 6v12l-4-3.5C12 18 6 16.5 3 12z"/><path d="M8 11v.1"/>',
    crayon:'<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM13.5 7l3 3"/>',
    corbeille:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/>',
    lune:'<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z"/>',
    courbe:'<path d="M4 19.5h16M4 19.5v-15"/><path d="m7 15 4-5 3 3 5-6.5"/>',
    profondeur:'<path d="M12 4v15M7 14.5l5 5 5-5M5 4h14"/>',
    profil:'<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>',
    dupliquer:'<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
    nouvelle:'<path d="M13.5 3.5h-7v17h11V7.5zM13.5 3.5v4h4M12 11v6M9 14h6"/>',
    liste:'<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1"/><circle cx="4.8" cy="12" r="1"/><circle cx="4.8" cy="17.5" r="1"/>',
    bouclier:'<path d="M12 3.5 19 6v5.5c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    donnees:'<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>',
    reglages:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    synthese:'<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M8 16.5v-4M12 16.5v-8M16 16.5v-6"/>',
    note:'<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5zM14 3.5v5h5M8.5 13h7M8.5 16.5h5"/>',
    suivant:'<path d="M5 12h14M13 6l6 6-6 6"/>',
    precedent:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
    effacerCar:'<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="m12 9.5 5 5M17 9.5l-5 5"/>',
    clavier:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h1M10 10h1M13.5 10h1M17 10h.5M6.5 14h11"/>',
    pave:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7M8.5 11h1M11.5 11h1M14.5 11h1M8.5 14.5h1M11.5 14.5h1M14.5 14.5h1M8.5 18h1M11.5 18h1M14.5 18h1"/>',
    etapes:'<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.5h16M9 14.5h6"/>',
    pageEntiere:'<path d="M6 3.5h12v17H6zM9 8h6M9 11.5h6M9 15h6"/>',
    tournee:'<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8"/>'
  };
  const sprite='<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">'+
    Object.keys(I).map(k=>'<symbol id="i-'+k+'" viewBox="0 0 24 24"><g '+T+'>'+I[k]+'</g></symbol>').join('')+'</svg>';
  function poser(){if(!document.getElementById('i-repere'))document.body.insertAdjacentHTML('afterbegin',sprite)}
  if(document.body)poser();else document.addEventListener('DOMContentLoaded',poser);
  window.icone=function(nom){return '<svg class="ic" aria-hidden="true"><use href="#i-'+nom+'"/></svg>'};
})();
