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

### Structure après traitement

Le JSON est un tableau de 684 objets, un par festival. Chaque objet contient les 22 champs ci-dessous. Le CSV reprend les mêmes colonnes ; les types indiqués correspondent au JSON, car un CSV ne conserve pas les types de données.

| Champ               | Type JSON         | Description                                                                                                      |
| ------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `id`                | chaîne            | Identifiant du festival.                                                                                         |
| `nom`               | chaîne            | Nom du festival.                                                                                                 |
| `commune`           | chaîne ou `null`  | Commune renseignée.                                                                                              |
| `code_insee`        | chaîne            | Code INSEE de la commune.                                                                                        |
| `departement`       | chaîne ou `null`  | Département renseigné.                                                                                           |
| `region`            | chaîne            | Région renseignée.                                                                                               |
| `outre_mer`         | booléen           | Indique si le festival se trouve en outre-mer.                                                                   |
| `lat`               | nombre ou `null`  | Latitude.                                                                                                        |
| `lon`               | nombre ou `null`  | Longitude.                                                                                                       |
| `annee_creation`    | nombre ou `null`  | Année de création, lorsqu’elle est connue.                                                                       |
| `periode_creation`  | chaîne ou `null`  | Période de création regroupée par tranche.                                                                       |
| `annee_anomalie`    | booléen           | Signale une anomalie associée à l’année de création.                                                             |
| `genres_texte_brut` | chaîne ou `null`  | Genres sous forme de texte.                                                                                      |
| `court_metrage`     | booléen ou `null` | Le festival programme du court métrage.                                                                          |
| `documentaire`      | booléen ou `null` | Le festival programme du documentaire.                                                                           |
| `fiction_long`      | booléen ou `null` | Le festival programme de la fiction longue.                                                                      |
| `animation`         | booléen ou `null` | Le festival programme de l’animation.                                                                            |
| `nb_genres`         | nombre ou `null`  | Nombre de genres renseignés parmi les quatre catégories.                                                         |
| `profil_genres`     | chaîne            | Profil synthétique : « Un seul genre », « Plusieurs genres », « Quatre genres », « Autre » ou « Non renseigné ». |
| `saison`            | chaîne ou `null`  | Période habituelle de déroulement.                                                                               |
| `site_web`          | chaîne ou `null`  | Adresse du site du festival.                                                                                     |
| `doublon_possible`  | booléen           | Signale un doublon potentiel.                                                                                    |

Dans le JSON, `null` signifie que la valeur est absente ou inconnue ; ce n’est pas équivalent à `false`. Pour les quatre indicateurs de genres, `false` signifie que le genre n’est pas déclaré pour un festival dont les genres sont renseignés, tandis que `null` indique que l’information sur les genres manque.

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
