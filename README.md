# Où se montre le cinéma ?

Récit interactif consacré aux 684 festivals de cinéma recensés en France pour l'année 2019. Le projet explore trois questions : où se déroulent les festivals, depuis quand existent-ils et quels genres cinématographiques défendent-ils ?

## Aperçu

Le site principal présente le récit en quatre parties :

- **Carte** : localisation des festivals sur le territoire français ;
- **Frise** : évolution des créations de festivals dans le temps ;
- **Portrait** : genres programmés et combinaisons entre les genres ;
- **Conclusion** : synthèse des principaux résultats.

Deux pages complémentaires présentent la méthodologie de travail et l'équipe du projet.

## Pages du projet

| Page                  | Description                                         |
| --------------------- | --------------------------------------------------- |
| `index.html`          | Accueil, navigation, récit principal et conclusion  |
| `pages/carte.html`    | Carte interactive Leaflet des festivals             |
| `pages/frise.html`    | Frise chronologique interactive réalisée avec p5.js |
| `pages/portrait.html` | Visualisation des genres réalisée avec D3.js        |
| `methodologie.html`   | Sources, démarche, outils et limites du projet      |
| `a-propos.html`       | Présentation du projet et de l'équipe               |

## Données

La source principale est la liste des festivals de cinéma en France publiée par le ministère de la Culture sur data.gouv.fr.

- 684 festivals recensés ;
- 547 festivals avec une année de création connue ;
- 438 festivals avec des genres renseignés ;
- 679 festivals avec des coordonnées exploitables pour la carte ;
- années disponibles de 1959 à 2019 ;
- fichiers disponibles dans `data/` : CSV et JSON.

Les informations absentes ne sont pas complétées automatiquement. Les visualisations peuvent donc afficher des corpus différents selon la donnée disponible.

## Technologies

- HTML5 ;
- CSS3 ;
- JavaScript ;
- Leaflet et Leaflet MarkerCluster pour la carte ;
- p5.js pour la frise ;
- D3.js pour les visualisations des genres ;
- Tailwind CSS chargé par les pages interactives ;
- Google Fonts ;
- données JSON et CSV.

## Lancer le projet

Le projet ne nécessite pas de compilation ni de gestionnaire de paquets.

Il est recommandé de le lancer avec un serveur HTTP local afin que les requêtes vers les fichiers de données fonctionnent correctement.

Depuis la racine du projet, avec Node.js :

```bash
npx serve .
```

Puis ouvrir l'adresse indiquée dans le terminal, généralement `http://localhost:3000`.

Le site peut aussi être ouvert directement avec Live Server dans Visual Studio Code.

## Structure

```text
.
├── index.html
├── methodologie.html
├── a-propos.html
├── css/
│   ├── style.css
│   ├── tokens.css
│   ├── a-propos.css
│   ├── methodologie.css
│   └── pages/
│       ├── carte.css
│       ├── frise.css
│       └── portrait.css
├── js/
│   ├── data-config.js
│   ├── index.js
│   ├── a-propos.js
│   ├── methodologie.js
│   └── pages/
│       ├── carte.js
│       ├── frise.js
│       ├── portrait.js
│       └── portrait-cylinders.js
├── data/
│   ├── festivals_cinema_684.csv
│   └── festivals_cinema_684.json
├── pages/
│   ├── carte.html
│   ├── frise.html
│   └── portrait.html
```

Les portraits de l'équipe sont facultatifs : si les fichiers ne sont pas présents dans `img/`, la page affiche les initiales.

## Fonctionnement

La page d'accueil intègre les trois visualisations dans des éléments `iframe`. Elle ajuste automatiquement leur hauteur lorsqu'elles lui transmettent leur dimension.

Les visualisations chargent leurs données principales depuis GitHub et leurs bibliothèques depuis des CDN. La page des genres utilise `data/festivals_cinema_684.json` comme copie de secours. Une connexion Internet reste nécessaire pour toutes les fonctionnalités des visualisations.

L'URL principale des données est centralisée dans `js/data-config.js` et partagée par la carte, la frise et le portrait.

## Limites

- les festivals disparus ne sont pas renseignés ;
- la fréquentation et les publics ne sont pas disponibles ;
- certaines années et certains genres sont absents ;
- plusieurs variantes d'écriture peuvent exister pour un même genre ;
- un festival peut correspondre à plusieurs genres ;
- les données disponibles s'arrêtent en 2019 ;
- les couleurs décoratives de la carte et de la frise ne représentent pas des catégories.

## Équipe

- Lazare Fagbohoun : coordination, éditorialisation, intégration et développement web ;
- Santana : données et documentation ;
- Jano : données et documentation ;
- Hanieh : UX/UI.

## Licence des données

Les données utilisent la Licence Ouverte du ministère de la Culture. Toute réutilisation doit respecter les conditions de cette licence et conserver les mentions relatives à la source.
