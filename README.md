# trident-fr

Ajoute à [Trident Studio](https://github.com/mugenoesis/Trident) (trancheur web auto-hébergé, moteur d'OrcaSlicer) :

- une **traduction française** de l'interface ;
- des **réglages avancés rangés comme dans OrcaSlicer** : mêmes onglets, valeurs du profil affichées, réglages modifiés en orange avec ↺, recherche en français ;
- les **règles d'affichage d'Orca** : les choix et les lignes s'adaptent aux autres réglages (styles de support, jupe, lissage…) ;
- un **avertissement** quand le bloc « Réglages » de Trident remplace les valeurs du profil choisi.

Ni les profils, ni les modèles, ni le moteur ne sont modifiés : seulement 3 fichiers de l'interface web (`index.html`, `sw.js`, `trident-fr.js`).

![Réglages avancés](dist/apercu-reglages.png)

## Installer

Sur la machine où tourne le conteneur Docker de Trident :

```sh
git clone https://github.com/nolhanjarrige-ctrl/trident-fr.git /opt/trident-fr
sh /opt/trident-fr/dist/trident-fr.sh
```

Puis recharger la page deux fois. Node n'est pas nécessaire sur le serveur : `dist/trident-fr.sh` contient tout.

| Besoin | Commande |
|---|---|
| Mettre à jour | `sh /opt/trident-fr/mettre-a-jour.sh` |
| Remettre après une mise à jour de Trident (elle efface l'ajout) | `sh /opt/trident-fr/dist/trident-fr.sh` |
| Revenir à l'anglais | `sh /opt/trident-fr/dist/trident-fr.sh --remove` |
| Conteneur avec un autre nom | `TRIDENT=nom sh /opt/trident-fr/dist/trident-fr.sh` |

## Modifier

| Fichier | Rôle |
|---|---|
| `src/ui.tsv` | la traduction : anglais, tabulation, français (`{}` = partie variable) |
| `src/runtime.js` | applique la traduction dans la page |
| `src/panel.js` | le panneau des réglages avancés |
| `src/regles.modele.js` | règles d'affichage écrites à la main (filament, imprimante) |
| `src/install.sh` | le script d'installation |
| `outils/` | lit le code d'Orca et de Trident, puis assemble le tout |

```sh
npm install
npm run construire   # refait dist/trident-fr.sh
npm test             # copie locale de Trident + Chrome, sans vrai moteur
```

Ne pas modifier `dist/trident-fr.sh` à la main. Pour suivre une nouvelle version d'Orca ou de Trident, changer les commits dans `outils/telecharger.sh`, relancer ce script, puis reconstruire et tester.

## Limites connues

- Les messages d'erreur du serveur et quelques réglages (surtout résine) restent en anglais.
- Les G-codes et réglages de type texte sont en lecture seule dans le panneau : ils se changent dans le profil.
- Les tests utilisent un faux moteur : vérifier l'aperçu du G-code après une mise à jour.

## Licence

AGPL-3.0, comme Trident et OrcaSlicer, dont viennent les libellés français, l'organisation des onglets et les règles d'affichage. Projet non officiel.
