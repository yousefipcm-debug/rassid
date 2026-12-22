/* Where things are: the menus, the tabs and reading the address. */
const Nav = (() => {
  const MENU = [
    ['/', 'Accueil', 'home', ['']],
    [
      '/operations',
      'Opérations',
      'operations',
      ['operations', 'saisie', 'paiements', 'recouvrement', 'virement', 'corriger', 'modifier', 'ajouter'],
    ],
    ['/clients', 'Crédit clients', 'clients', ['clients', 'balance/AR', 'liste/AR', 'tiers/AR']],
    ['/fournisseurs', 'Dettes fournisseurs', 'fournisseurs', ['fournisseurs', 'balance/AP', 'liste/AP', 'tiers/AP']],
    ['/cheques', 'Chèques', 'cheques', ['cheques']],
    ['/journal', 'Historique', 'journal', ['journal']],
    ['/rapports', 'Rapports', 'rapports', ['rapport', 'situation', 'flux']],
  ];
  const APPS = [
    [
      'Opérations',
      [
        ['/operations', 'operations', 'Toutes les opérations', 'Choisir ce qui s’est passé'],
        ['/paiements', 'payer', 'Payer plusieurs factures', 'Cocher et payer en une fois'],
        ['/recouvrement', 'appel', 'Appels clients', 'Qui appeler en premier'],
        ['/corriger', 'charge', 'Corriger une erreur', 'Annuler un paiement, changer une facture'],
      ],
    ],
    [
      'Banque et caisse',
      [
        ['/cheques', 'cheques', 'Chèques', 'Reçus et donnés'],
        ['/calendrier', 'calendrier', 'Calendrier', 'Ce qui doit bouger ce mois'],
        ['/journal', 'journal', 'Historique', 'Chaque entrée et sortie d’argent'],
      ],
    ],
    [
      'Crédit clients',
      [
        ['/clients', 'clients', 'Clients', 'Fiches, soldes et plafonds'],
        ['/liste/AR', 'facture', 'Factures clients', 'Toutes vos ventes à crédit'],
        ['/balance/AR', 'balance', 'Retards des clients', 'Qui me doit, depuis quand'],
      ],
    ],
    [
      'Dettes fournisseurs',
      [
        ['/fournisseurs', 'fournisseurs', 'Fournisseurs et charges', 'Fiches et soldes'],
        ['/liste/AP', 'facture', 'Factures à payer', 'Achats et charges'],
        ['/balance/AP', 'balance', 'Mes retards', 'Ce que je dois, depuis quand'],
      ],
    ],
    [
      'Rapports',
      [
        ['/rapports', 'rapports', 'Tous les rapports', 'Général, ou un seul client ou fournisseur'],
        ['/situation', 'situation', 'Ce que j’ai, ce que je dois', 'Le bilan de l’entreprise aujourd’hui'],
        ['/flux', 'flux', 'Mois par mois', 'Entrées et sorties de chaque mois'],
        ['/entreprise', 'home', 'Mon entreprise', 'Logo, comptes et copies de sécurité'],
      ],
    ],
  ];
  const NEW = [
    ['/saisie/encaissement', 'J’ai reçu de l’argent'],
    ['/saisie/paiement', 'J’ai payé'],
    ['/saisie/depense', 'J’ai fait une dépense'],
    ['/virement', 'Entre la banque et la caisse'],
    ['/saisie/facture-client', 'Nouvelle facture client'],
    ['/saisie/facture-fournisseur', 'Nouvelle facture fournisseur'],
    ['/saisie/charge', 'Nouvelle charge'],
    ['/saisie/nouveau-client', 'Nouveau client'],
    ['/saisie/nouveau-fournisseur', 'Nouveau fournisseur'],
  ];
  // Everything the owner can do, by what happened. The other tabs only show the result.
  const OPS = [
    [
      'Argent',
      [
        ['/saisie/encaissement', 'encaisser', 'Encaisser', 'Un client m’a payé'],
        ['/saisie/paiement', 'payer', 'Payer', 'J’ai payé un fournisseur ou une charge'],
        ['/saisie/depense', 'charge', 'Dépense', 'Essence, repas, réparation payés tout de suite'],
        ['/virement', 'flux', 'Banque et caisse', 'J’ai retiré ou déposé de l’argent'],
        ['/operations/cheques', 'cheques', 'Suivre un chèque', 'Déposé, encaissé, refusé ou débité'],
      ],
    ],
    [
      'Crédit',
      [
        ['/saisie/facture-client', 'facture', 'Facture client', 'J’ai vendu, il me paiera plus tard'],
        ['/saisie/facture-fournisseur', 'fournisseurs', 'Facture fournisseur', 'J’ai acheté, je paierai plus tard'],
        ['/saisie/charge', 'charge', 'Charge à payer', 'Salaires, CNAS, loyer, Sonelgaz'],
      ],
    ],
    [
      'Personnes',
      [
        ['/saisie/nouveau-client', 'clients', 'Nouveau client', 'Nom, téléphone, ce qu’il me doit'],
        ['/saisie/nouveau-fournisseur', 'plus', 'Nouveau fournisseur', 'Nom, téléphone, ce que je lui dois'],
        ['/recouvrement', 'appel', 'Noter un appel', 'Un client a promis de payer'],
        ['/ajouter/clients', 'journal', 'Liste de clients', 'Plusieurs à la fois, ou un fichier Excel'],
        ['/ajouter/fournisseurs', 'journal', 'Liste de fournisseurs', 'Plusieurs à la fois, ou un fichier Excel'],
      ],
    ],
  ];
  const TABS = {
    AR: [
      ['clients', 'Clients'],
      ['liste/AR', 'Factures'],
      ['balance/AR', 'Retards'],
    ],
    AP: [
      ['fournisseurs', 'Fournisseurs et charges'],
      ['liste/AP', 'Factures'],
      ['balance/AP', 'Retards'],
    ],
  };
  const path = () => (location.hash.slice(1) || '/').split('?')[0];
  const qs = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const tabs = k =>
    `<nav class="tabs" aria-label="Rubriques">${TABS[k]
      .map(([h, t]) => `<a href="#/${h}" class="${path().slice(1).startsWith(h) ? 'on' : ''}">${t}</a>`)
      .join('')}</nav>`;

  return { MENU, APPS, NEW, OPS, path, qs, tabs };
})();
