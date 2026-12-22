/* Traductions anglaises du héros. */
(function () {
  const LS = (window.LS = window.LS || {});
  LS.I18N_EN = Object.assign(LS.I18N_EN || {}, {
    'Mon héros': 'My hero', 'Personnage': 'Character', 'Féminin': 'Female', 'Masculin': 'Male', 'Neutre': 'Neutral', 'féminin': 'female', 'masculin': 'male', 'neutre': 'neutral', 'Silhouette': 'Body shape', 'Teinte de peau': 'Skin tone', 'Coiffure': 'Hairstyle',
    'Couleur des cheveux': 'Hair colour', 'Couleur principale': 'Main colour', 'Pose de l\'aperçu': 'Preview pose',
    'Repos': 'Rest', 'Marche': 'Walk', 'Joie': 'Cheer', 'Victoire': 'Victory',
    'Fine': 'Slim', 'Moyenne': 'Medium', 'Large': 'Broad',
    'Aucune': 'None', 'Courte': 'Short', 'Longue': 'Long', 'Bouclée': 'Curly', 'Chignon': 'Bun', 'Tresse': 'Braid',
    'Noir': 'Black', 'Brun': 'Brown', 'Châtain': 'Chestnut', 'Blond': 'Blond', 'Roux': 'Red', 'Gris': 'Grey', 'Bleu': 'Blue', 'Rose': 'Pink',
    'Rouge': 'Red', 'Vert': 'Green', 'Violet': 'Purple', 'Orange': 'Orange', 'Anthracite': 'Charcoal', 'Jaune': 'Yellow', 'Turquoise': 'Teal',
    'Aucun': 'None', 'aucun': 'none', 'Annuler': 'Cancel', 'Enregistrer': 'Save', 'Héros enregistré': 'Hero saved',
    'Crée d\'abord un profil': 'Create a profile first', 'tenue': 'outfit', 'couleur': 'colour', 'Les accessoires se débloquent au fil de ta progression, grâce à tes habitudes.': 'Accessories unlock as you progress, thanks to your habits.',
    'silhouette': 'body', 'teinte de peau': 'skin tone', 'sans cheveux': 'no hair', 'coiffure': 'hairstyle', 'accessoire': 'accessory', 'Débloqué au': 'Unlocked at',
    'blouse de labo': 'lab coat', 'armure et casque': 'armour and helmet', 'chapeau et poncho': 'hat and poncho', 'combinaison spatiale': 'space suit', 'kimono': 'kimono',
    'Carnet': 'Notebook', 'Microscope': 'Microscope', 'Médaille': 'Medal', 'Couronne de laurier': 'Laurel wreath',
    'Épée': 'Sword', 'Bouclier': 'Shield', 'Cape': 'Cape', 'Couronne': 'Crown',
    'Lasso': 'Lasso', 'Éperons': 'Spurs', 'Étoile de shérif': 'Sheriff star', 'Cheval': 'Horse',
    'Jetpack': 'Jetpack', 'Drone': 'Drone', 'Drapeau': 'Flag', "Anneau d'orbite": 'Orbit ring',
    'Râteau': 'Rake', 'Lanterne': 'Lantern', 'Bonsaï': 'Bonsai', 'Grue en papier': 'Paper crane'
  });
  (LS.I18N_EN_PATTERNS = LS.I18N_EN_PATTERNS || []).push(
    [/^Teinte (\d)$/, 'Tone $1'],
    [/^Accessoire · /, 'Accessory · '],
    [/^Débloqué au (.+?) (\d+)/, 'Unlocked at $1 $2']
  );
})();
