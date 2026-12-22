/* Mon entreprise, and the page shown when an address does not exist. */
(() => {
  const { head, esc, num, dt } = UI;
  const { db, E, DEMO, PC } = Books;
  const { ui, err, setup } = Parts;

  const copies = () =>
    `<section class="panel"><header><h2>Copies de sécurité</h2><span class="mut">${db.copied ? `Dernière copie le ${dt(db.copied)}` : 'Aucune copie gardée hors de Rassid'}</span></header><div class="cps"><p>${
      PC
        ? 'Rassid fait une copie sur ce PC chaque jour. Gardez-en aussi une sur une autre clé USB.'
        : 'Gardez une copie sur une clé USB, au cas où le PC tombe en panne.'
    }</p><button type="button" class="btn p" data-a="copy">Enregistrer une copie</button><label class="btn">Reprendre une copie<input type="file" id="copy" accept=".json,.rassid"></label>${
      PC ? '<button type="button" class="btn" data-a="copies">Copies automatiques</button>' : ''
    }</div></section>`;

  Screens.entreprise = () =>
    head('Mon entreprise', 'Votre logo remplace celui de Rassid en haut de l’application et ouvre chaque page imprimée.') +
    `<div class="cols"><div><section class="panel"><header><h2>Coordonnées</h2><span class="mut">Enregistré automatiquement</span></header>${ui.err ? err() : ''}${setup.company(db.co)}</section>
  <section class="panel"><header><h2>Comptes</h2></header><table><tbody>${db.accounts
    .map(
      a =>
        `<tr><td>${esc(a.name)}<small>${esc(a.no) || (a.type === 'Caisse' ? 'Espèces' : 'Banque')}</small></td><td class="n b">${num(E.balance(a.id))}</td><td class="n"><a href="#/modifier/${a.id}">Modifier</a></td></tr>`,
    )
    .join(
      '',
    )}</tbody></table><form data-f="acc"><div class="sec"><h2>Ajouter une banque</h2></div><div class="form"><label>Banque<input class="in" name="name"></label><label>Numéro de compte<input class="in" name="no"></label><label>Solde aujourd’hui<input class="in" name="amount" inputmode="decimal" placeholder="0" data-money></label><div style="align-self:end"><button class="btn">Ajouter</button></div></div></form></section>${DEMO ? '' : copies()}</div>
  <aside><div id="sside">${setup.preview(db.co)}</div>${
    DEMO ? '' : '<button class="btn wipe" data-a="wipe">Tout effacer et recommencer</button>'
  }</aside></div>`;

  Screens.none = () =>
    head('Page introuvable', 'Cette fiche n’existe pas ou a été effacée.', '<a class="btn" href="#/">Retour à l’accueil</a>');
})();
