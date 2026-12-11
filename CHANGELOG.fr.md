## 0.2.1 · 2026-12-11

- Maintenance : aucun changement à l’usage.

## 0.2.0 · 2026-12-09

- Panneau repensé : une carte compte ce qui vous attend, et les constats sont rangés en À traiter, Bientôt, Peut attendre et OK, chaque ligne expliquée dans le détail avec son lien vers l’avis, npmjs.com ou endoflife.date.
- Filtrez avec `/`, choisissez la source, triez par gravité ou par nom, et déplacez-vous avec `j` / `k`.
- Sélectionnez des lignes, puis Corriger N avec un agent ouvre Nouvel agent avec celles-là seulement, paquets abandonnés compris quand vous les sélectionnez.
- Le panneau, les notifications et les messages suivent la langue de Squadron.
- Le badge des nouvelles alertes s’affiche sur le bouton du seul projet concerné.
- Les audits lisent les fichiers lock du dernier commit, et non plus le dossier de travail, dans des images Composer et Node épinglées ; rien du projet n’est monté.
- Nécessite Squadron 0.86.

## 0.1.0 · 2026-11-24

- Première version : versions de PHP, Symfony, Drupal, Sylius, Node.js et de la base face à leur fin de vie, et `composer audit` et `npm audit` sur les paquets verrouillés.
- Réanalyse chaque jour, avec une notification pour ce qui est nouveau.
- Corriger avec un agent ouvre Nouvel agent avec la liste des mises à jour ; les agents peuvent lire le rapport avec `stack_report`.
