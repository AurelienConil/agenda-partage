# Exemple d'événement à créer dans Nextcloud

Cet exemple montre **chaque champ** à remplir dans l'app Agenda. Le texte du
bloc « Description » se copie-colle tel quel.

## Les champs

| Champ Nextcloud | À mettre                                   | Effet sur le site                     |
|-----------------|--------------------------------------------|---------------------------------------|
| **Titre**       | `Nocturne audiovisuelle : Signal/Bruit`    | Titre de la carte                     |
| **Début / Fin** | `18/10/2026 20:30` → `18/10/2026 23:00`    | Date et heure (ou « Toute la journée » si la case est cochée) |
| **Lieu**        | `ARCAN` (ou `Le Ciel, 2 rue…`)             | Lien vers la fiche du lieu si elle existe |
| **Description** | voir ci-dessous                            | Texte, genres, photos, bouton « En savoir plus » (dernier lien) |

## La description (à copier-coller)

```
#Public #Concert #Performance

IMAGE=https://www.exemple.fr/images/affiche-signal-bruit.jpg

**Signal/Bruit** est une soirée consacrée aux *paysages sonores génératifs*
et à la vidéo en temps réel.

**Au programme**

- 20h30 : ouverture, installation immersive
- 21h30 : concert audiovisuel
- 22h30 : discussion avec les artistes

Une deuxième image, au milieu du texte :

IMAGE=https://www.exemple.fr/images/salle.webp

---

Plus d'informations sur [le site de l'artiste](https://www.exemple.fr/artiste).

Tarifs : **8 €** plein tarif, *gratuit* pour les moins de 12 ans.

https://www.exemple.fr/signal-bruit
```

Résultat :
- `#Public` **publie** l'événement (sans lui, il reste privé) ;
- `#Concert #Performance` servent de **genres** (tri et filtres) ; les
  hashtags ne sont pas affichés dans le texte ;
- la **première** image devient la vignette de la carte ;
- chaque image s'affiche **à sa place** dans la fenêtre de détail, en pleine
  largeur.

---

# Aide-mémoire

## Image

Une ligne seule dans la description :

```
IMAGE=https://site-du-lieu.fr/photo.jpg
```

- Sur le site source : clic droit sur l'image → **Copier l'adresse de l'image**.
- Une ligne par image, autant qu'on veut. La première sert de vignette.
- L'adresse doit commencer par `http://` ou `https://`.
- Si l'image ne charge pas, elle est simplement masquée.
- Il n'y a pas de téléversement : l'image reste hébergée sur le site d'origine.

## Lien « En savoir plus »

Dans la description, le **dernier** lien posé **seul sur sa ligne** devient
le bouton « En savoir plus » (et est retiré du texte). Seuls `http://` et
`https://` sont acceptés. Le champ **URL** de Nextcloud n'est plus utilisé.

Les autres liens du texte (`[texte](https://…)` ou adresse collée) restent de
simples liens cliquables.

## Genres (hashtags)

Dans la description, n'importe où. Liste des genres :

`#Théatre #Concert #Performance #Expo #Festival #Conference #Atelier #Multiprise`

- Un hashtag = un genre. Plusieurs possibles.
- Les hashtags sont retirés de l'affichage.
- Écrivez-les exactement comme dans la liste (`#Concert`, pas `#Concerts`)
  pour ne pas créer des genres en double.

## Publier : `#Public`

Un événement est **privé / brouillon par défaut** : il n'apparaît pas sur le
site. Pour le publier, ajouter `#Public` (ou `#public`) dans la description.
Ce hashtag n'est pas affiché. Retirer `#Public` pour le remettre hors ligne.

## Lieu

Champ **Lieu** : le nom de la fiche dans le dossier `Lieux` de Nextcloud,
sans `.md`. Casse, accents, tirets et article initial sont ignorés (« ciel »,
« Le Ciel », « le-ciel » désignent le même lieu). Une adresse après une
virgule est ignorée : `Le Ciel, 2 rue Général Marchand`.

## Mise en forme autorisée

| Pour obtenir     | Écrire                    |
|------------------|---------------------------|
| **gras**         | `**gras**`                |
| *italique*       | `*italique*`              |
| Lien             | `[texte](https://…)`      |
| Liste à puces    | `- un` / `- deux`         |
| Séparateur       | `---` sur une ligne seule |
| Image            | `IMAGE=https://…`         |

Astuces :
- Un **simple retour à la ligne** suffit pour passer à la ligne.
- Laisser une **ligne vide** avant une liste ou un séparateur.
- Rien d'autre n'est prévu : pas de titres, citations ni code.
