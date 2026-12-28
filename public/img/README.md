Icons organised as `<class>/<tree>/<skill>.png` (e.g. `warrior/weapon-and-shield/shield-wall.png`),
plus `<class>/<tree>/logo.png` for each tree.

Skill icons sit on a 144×144 transparent canvas: actives are already rotated into a diamond that fills it,
passives are circles 120px wide, centred. The app shows them as they are, without rotating or clipping.
Upgrades reuse their ability's icon. If a file is missing, the app shows the skill's initials instead.
