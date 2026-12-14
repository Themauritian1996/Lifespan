/* Traductions anglaises (units). Clé = texte français exact. */
(function (root) {
  const LS = (root.LS = root.LS || {});
  const D = Object.assign((LS.I18N_EN = LS.I18N_EN || {}), {
    'Inclure': 'Include',
    'non renseignée': 'not provided',
    'non renseignée (taille moyenne utilisée)': 'not provided (average height used)',
    'Retirée : le calcul utilise la moyenne de la population, sans levier ni objectif.': 'Removed: the calculation uses the population average, with no lever or goal.',
    "La taille ne peut être retirée que si le poids l'est aussi : sans elle, l'IMC serait faux.": 'Height can only be removed if weight is removed too: without it, BMI would be wrong.',
    "La taille est de nouveau incluse : elle sert au calcul de l'IMC": 'Height is included again: it is needed to compute BMI',
    'La taille doit être comprise entre 120 et 220 cm (3′11″ à 7′3″).': 'Height must be between 120 and 220 cm (3′11″ to 7′3″).',
    "Le sexe et l'âge sont obligatoires. Les autres variables ont des valeurs moyennes par défaut : ajuste ce que tu connais, ou désactive « Inclure » pour une variable que tu ne veux pas renseigner (le calcul utilise alors la moyenne de la population).": 'Sex and age are required. Other variables start at average values: adjust what you know, or switch off “Include” for a variable you would rather not provide (the calculation then uses the population average).',
    'Variable incluse dans le calcul': 'Variable included in the calculation',
    'Variable retirée · moyenne de la population utilisée': 'Variable removed · population average used',
    'Unité de la taille': 'Height unit',
    'Taille : pieds': 'Height: feet',
    'Taille : pouces': 'Height: inches',
    'Rechercher un pays': 'Search for a country',
    'Unités': 'Units',
    'Réglage rapide des unités': 'Quick unit setup',
    'Métrique (g/L)': 'Metric (g/L)',
    'International (mmol/L)': 'International (mmol/L)',
    'États-Unis (lb, pi-po, mg/dL)': 'United States (lb, ft-in, mg/dL)',
    'Unités mises à jour': 'Units updated',
    'Double unité': 'Dual units',
    'Une seule unité': 'One unit only',
    "Afficher aussi l'autre unité": 'Also show the other unit',
    "Exemple : 70 kg (154 lb). Tu peux aussi changer l'unité d'une variable directement à côté de sa valeur.": 'Example: 70 kg (154 lb). You can also change a variable’s unit right next to its value.',
    'Centimètres (cm)': 'Centimeters (cm)',
    'Mètres (m)': 'Meters (m)',
    'Pieds et pouces (5′10″)': 'Feet and inches (5′10″)',
    'Pouces (po)': 'Inches (in)',
    'Grammes par litre (g/L)': 'Grams per liter (g/L)',
    'Milligrammes par décilitre (mg/dL)': 'Milligrams per deciliter (mg/dL)',
    'Millimoles par litre (mmol/L)': 'Millimoles per liter (mmol/L)',
    'Minutes par semaine': 'Minutes per week',
    'Heures par semaine': 'Hours per week',
    'pi-po': 'ft-in',
    'po': 'in',
    'h/sem': 'h/wk'
  });
  const tr = (s) => (D[s] != null ? D[s] : s);
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).unshift(...[
    [/^Diminuer : (.+)$/, (m, a) => 'Decrease: ' + tr(a)],
    [/^Augmenter : (.+)$/, (m, a) => 'Increase: ' + tr(a)],
    [/^Unité : (.+)$/, (m, a) => 'Unit: ' + tr(a)],
    [/\bh\/sem\b/g, 'h/wk'],
    [/(\d) po\b/g, '$1 in']
  ]);
})(window);
