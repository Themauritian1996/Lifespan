/* Lifespan — écran Science. Partie de LS.app (MASTER.md §8). */
(function () {
  const LS = window.LS, APP = LS.app = LS.app || {};
  const { C, E, I, VARS, esc } = APP;
  const $ = (...a) => APP.$(...a);
  const ctxFor = (...a) => APP.ctxFor(...a);
  const fmtVal = (...a) => APP.fmtVal(...a);
  const sign = (...a) => APP.sign(...a);

  /* =========================================================
     ÉCRAN : SCIENCE
     ========================================================= */
  const sciState = { dom: 'all' };
  function viewScience(view, prof) {
    const EN = LS.i18n.lang === 'en';
    const c = ctxFor(prof), p = c.p;
    const srcIds = Object.keys(LS.SOURCES);
    const okIds = srcIds.filter((k) => !LS.SOURCES[k].verify);
    const num = {}; srcIds.forEach((k, i) => (num[k] = i + 1));
    const refLinks = (ids) => ids.map((k) => { const s = LS.SOURCES[k]; if (!s) return ''; return s.url ? `<a href="${s.url}" target="_blank" rel="noopener">[${num[k]}]${s.verify ? ' ⚠' : ''}</a>` : `<span>[${num[k]}]${s.verify ? ' ⚠' : ''}</span>`; }).join('');
    const bench = benchmarks();
    view.innerHTML = `
      <div class="page-head"><div><h1>Science</h1><p class="sub">Les chiffres cités viennent d'études publiées ; ceux marqués ⚠ restent à confirmer. Voici les formules, les courbes, les tests et les sources.</p></div></div>
      <div class="grid">
        <div class="tile span-2 c3 w6"><h2>Ce que Lifespan calcule</h2><div class="prose small">
          ${EN ? `<p>Lifespan estimates your <strong>life expectancy</strong>, <strong>healthy years</strong>, <strong>risk age</strong> and <strong>disease risks</strong> from ${VARS.filter((v) => v.lhr).length} variables and ${okIds.length} sources.</p>
          <p>Effects mostly come from <strong>observational studies</strong>: they are associations. When randomized trials exist (blood pressure, LDL), the model uses them first. For exercise, trials have not proved that it causes the whole gap: the real gain is probably smaller.</p>
          <p>The "Happiness" and "Stress" figures are <strong>indicative</strong> (grade C): they show a trend, not a measurement.</p></div></div>
        <div class="tile span-2 c3 w6"><h2>What Lifespan is not</h2><div class="prose small">
          <p>It is <strong>not a medical device</strong> nor a diagnosis. Two people with the same values will not live the same life: the model describes averages.</p>
          <p>Without an account, your data stays <strong>on your device</strong>. With an account, it is <strong>end-to-end encrypted</strong> before being saved online. No tracker.</p>` : `<p>Lifespan estime ton <strong>espérance de vie</strong>, tes <strong>années en bonne santé</strong>, ton <strong>âge de risque</strong> et tes <strong>risques de maladie</strong> à partir de ${VARS.filter((v) => v.lhr).length} variables et de ${okIds.length} sources.</p>
          <p>Les effets viennent surtout d'<strong>études observationnelles</strong> : ce sont des associations. Quand des essais randomisés existent (tension, LDL), le modèle les privilégie. Pour l'exercice, les essais n'ont pas prouvé qu'il cause tout l'écart observé : le gain réel est probablement plus petit.</p>
          <p>Les chiffres « Bonheur » et « Stress » sont <strong>indicatifs</strong> (grade C) : ils montrent une tendance, pas une mesure.</p></div></div>
        <div class="tile span-2 c3 w6"><h2>Ce que Lifespan n'est pas</h2><div class="prose small">
          <p>Ce n'est <strong>pas un dispositif médical</strong> ni un diagnostic. Deux personnes avec les mêmes valeurs n'auront pas la même vie : le modèle décrit des moyennes.</p>
          <p>Sans compte, tes données restent <strong>sur ton appareil</strong>. Avec un compte, elles sont <strong>chiffrées de bout en bout</strong> avant d'être sauvegardées en ligne. Aucun traceur.</p>`}
          <p>${EN ? 'In psychological distress: Canada <strong>9-8-8</strong> (call or text), Quebec <strong>1 866 277-3553</strong>, France <strong>3114</strong>. Elsewhere, call your local crisis line.' : 'En cas de détresse psychologique : Canada <strong>9-8-8</strong> (appel ou texto), Québec <strong>1 866 277-3553</strong>, France <strong>3114</strong>. Ailleurs, appelle la ligne d\'aide de ton pays.'}</p></div></div>
      </div>
      <div class="section-title"><h2>Méthode</h2><span class="label">de tes valeurs à tes résultats</span></div>
      <ol class="pipeline" style="padding:0;margin:0">
        <li><div><b>Mortalité de base du pays.</b> <span class="small muted">Loi de Gompertz-Makeham par sexe, calibrée pour retrouver l'espérance de vie à la naissance (${esc((LS.COUNTRIES[prof.country] || LS.COUNTRIES.FR).src)}).</span><div class="formula">h₀(x) = A + B·e^(b·x)    b = ${LS.PARAMS.b.M} (H), ${LS.PARAMS.b.F} (F) ; B résolu par bissection</div></div></li>
        <li><div><b>Effet de chaque variable.</b> <span class="small muted">Courbe dose-réponse non linéaire (interpolation log-linéaire entre les points publiés), par outcome : mortalité, cardio-vasculaire, diabète, démence, cancer, dépression.</span><div class="formula">ln HRᵢ(v) = interpolation des points [v, HR] des méta-analyses ; plat hors des données</div></div></li>
        <li><div><b>Combinaison sans double comptage.</b> <span class="small muted">Somme sur l'échelle log (produit des HR), avec recouvrements traités par domaine et médiation de l'IMC par la tension, le LDL et la glycémie.</span><div class="formula">Aérobie = fort + 0,2 × faible (activité ↔ pas)      Nutrition × ${LS.PARAMS.food}, borné à ±${LS.PARAMS.foodMax}
VO2max connue : écart de forme + 0,3 × écart d'activité avec la moyenne
Esprit = facteur le plus fort + 0,3 × autres, borné à [${LS.PARAMS.mind[0]} ; ${LS.PARAMS.mind[1]}]
IMC × (1 − 0,18 si tension connue − 0,10 si glycémie − 0,02 si LDL)
L = Σ domaines × k  (k = ${LS.PARAMS.k} ; tabac/substances ${LS.PARAMS.kSubst} ; corps ${LS.PARAMS.kBody} ; diagnostics 1)
L plafonné = ${LS.PARAMS.cap} · tanh(L / ${LS.PARAMS.cap})</div></div></li>
        <li><div><b>Comparaison à la population.</b> <span class="small muted">La mortalité nationale contient déjà les fumeurs, les sédentaires… On compare donc ton profil à un mélange de 4 profils types, pondéré par la survie.</span><div class="formula">R(x) = L_toi(x) − ln Σ wᵢ(x)·e^(Lᵢ(x))      wᵢ(x) ∝ wᵢ · exp(−(e^(Lᵢ−L̄) − 1)·H₀(30→x))</div></div></li>
        <li><div><b>Effet de l'âge.</b> <span class="small muted">Les risques relatifs diminuent avec l'âge (IMC, tension, glycémie surtout). Le nadir de l'IMC monte de 22 à 24.</span><div class="formula">corps & clinique : × (1 − 0,5 · rampe(55→85 ans))     autres : × (1 − 0,25 · rampe(60→90))     tabac : × (1 − 0,1 · rampe(60→90))     diagnostics : inchangés
VO2max et préhension : l'écart à la médiane de ton âge est gardé en vieillissant</div></div></li>
        <li><div><b>Table de survie.</b> <span class="small muted">Intégration trimestrielle jusqu'à ${LS.PARAMS.maxAge} ans.</span><div class="formula">h(x) = h₀(x)·e^R(x)     S(x) = exp(−∫ h)     EV = ∫ S(x) dx     décès 10 ans = 1 − S(a+10)
âge de risque = a + R(a) / b</div></div></li>
        <li><div><b>Fourchette.</b> <span class="small muted">Intervalle à 80 % sur la moyenne des personnes comme toi, pas sur ta propre durée de vie. Elle réunit l'intervalle publié de chaque étude, une marge pour les effets peut-être pas causaux (petite pour le grade A, grande pour le C) et les réponses essentielles qui manquent.</span><div class="formula">σ² = Σ (effetᵢ · √(erreurᵢ² + margeᵢ²))² + Σ dispersion des réponses manquantes + ${String(LS.PARAMS.sd0).replace('.', ',')}²
marge : A 0,10 ; B 0,30 ; C 0,50 (choix de l'app)      R ± ${String(LS.PARAMS.z).replace('.', ',')} σ</div></div></li>
        <li><div><b>Années en bonne santé.</b> <span class="small muted">Méthode de Sullivan : prévalence d'incapacité logistique calibrée sur le HALE de l'OMS, décalée selon ton âge de risque. « En bonne santé » veut dire : sans limitation importante au quotidien.</span><div class="formula">EVBS = ∫ S(x)·[1 − π(x + R/b)] dx     π(x) = 1 / (1 + e^(−(x − m)/${LS.PARAMS.haleS}))</div></div></li>
        <li><div><b>Projections.</b> <span class="small muted">Chaque objectif suit une rampe jusqu'à l'échéance ; l'effet biologique suit avec un délai propre à l'habitude.</span><div class="formula">v_eff(t+Δ) = v_eff(t) + (v_rampe(t+Δ) − v_eff(t))·(1 − e^(−Δ/τ))     τ : activité 0,5 an · nutrition 1,5 · alcool 1 · clinique 0,5–1</div></div></li>
      </ol>
      <div class="section-title"><h2>Tests de calibration</h2><span class="label">modèle vs études publiées, calculé en direct</span></div>
      <div class="tile scroll-x"><table class="data-table"><thead><tr><th>Cas</th><th>Publié</th><th>Lifespan</th><th>Source</th></tr></thead><tbody>
        ${bench.map((b) => `<tr><td>${esc(b.label)}</td><td>${esc(b.pub)}</td><td class="num"><b>${sign(b.val)} ans</b></td><td>${refLinks([b.ref])}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="section-title"><h2>Variables</h2><span class="label">${VARS.filter((v) => v.formula).length} documentées</span></div>
      <div class="seg" id="sci-dom" role="group" aria-label="Domaine" style="margin-bottom:12px"><button type="button" data-d="all" aria-pressed="${sciState.dom === 'all'}">Toutes</button>${LS.DOMAINS.map((d) => `<button type="button" data-d="${d.id}" aria-pressed="${sciState.dom === d.id}">${esc(d.label)}</button>`).join('')}</div>
      <div class="var-cards">${VARS.filter((v) => v.formula && (sciState.dom === 'all' || v.dom === sciState.dom)).map((v) => `
        <article class="tile var-card">
          <div class="tile-head"><h3>${esc(v.label)}</h3><span class="chip grade-${v.grade}" title="Grade de preuve">Grade ${v.grade}</span></div>
          <div class="xs muted">${esc(LS.DOMAINS.find((d) => d.id === v.dom).label)}${v.unit ? ' · ' + esc(v.unit) : ''} · ta valeur : <b style="color:var(--text)">${esc(fmtVal(v, p[v.id], p))}</b></div>
          ${v.lhr && !v.kind && v.id !== 'hba1c' ? `<div class="curve">${C.doseCurve(v, p)}</div><div class="xs muted">Risque relatif de mortalité (échelle log) selon la valeur ; point rouge = toi.</div>` : ''}
          <div class="formula">${esc(v.formula)}</div>
          ${v.effects && v.effects.length ? `<div class="scroll-x"><table class="data-table"><thead><tr><th>Seuil</th><th>Outcome</th><th>Effet</th><th></th></tr></thead><tbody>${v.effects.map((e) => `<tr><td>${esc(e[0])}</td><td>${esc(e[1])}</td><td>${esc(e[2])}</td><td>${refLinks([e[3]])}</td></tr>`).join('')}</tbody></table></div>` : ''}
          <div class="refs">${refLinks(v.refs)}</div>
        </article>`).join('')}</div>
      <div class="section-title"><h2>Bibliographie</h2><span class="label">⚠ = attribution à vérifier</span></div>
      <div class="tile"><ol class="biblio" style="padding:0;margin:0">${srcIds.map((k) => { const s = LS.SOURCES[k]; return `<li id="src-${k}"><span class="k">[${num[k]}]${s.m ? ' · M' + s.m : ''}</span><span>${esc(s.t)} <i class="muted">${esc(s.j)}</i>${s.url ? ` <a href="${s.url}" target="_blank" rel="noopener" class="xs">lien</a>` : ''}${s.verify ? ' <span class="chip warn">⚠ à vérifier</span>' : ''}</span></li>`; }).join('')}</ol>
        <p class="xs muted" style="margin-top:10px">« M53 » = référence [53] de la matrice de paramétrage d'origine.</p></div>
      <div class="section-title"><h2>Limites</h2></div>
      <div class="tile prose small">
        ${EN ? `<p>Evidence is almost entirely <strong>observational</strong>: residual confounding, healthy-user bias and reverse causation (especially for well-being, long sleep, light drinking and low LDL).</p>
        <p><strong>High heterogeneity</strong> between studies (I² often > 70%) and varying definitions of "healthy" categories.</p>
        <p>Many psychosocial associations <strong>weaken</strong> after adjusting for depression, health behaviours and socio-economic status.</p>
        <p>Drugs: no true dose-response curve; SMRs come from treatment populations and are <strong>nothing is counted</strong> for occasional use, for lack of a reliable figure, but the overdose risk is real.</p>
        <p>10-year disease incidences are <strong>orders of magnitude</strong> (Western Europe), not validated clinical scores such as SCORE2.</p>
        <p>Life expectancies outside France are recent approximations and may differ from official tables by a few months.</p>` : `<p>Preuves quasi exclusivement <strong>observationnelles</strong> : confusion résiduelle, biais du « healthy user » et causalité inverse (surtout pour le bien-être, le long sommeil, l'alcool faible et le LDL bas).</p>
        <p><strong>Hétérogénéité élevée</strong> entre études (I² souvent &gt; 70 %) et définitions variables des catégories « saines ».</p>
        <p>Beaucoup d'associations psychosociales <strong>s'atténuent</strong> après ajustement sur la dépression, les comportements de santé et le statut socio-économique.</p>
        <p>Drogues : pas de vraie courbe dose-réponse ; SMR issus de populations en traitement, <strong>rien n'est compté</strong> pour l'usage occasionnel, faute de chiffre fiable, mais le risque de surdose existe.</p>
        <p>Les incidences de maladies à 10 ans sont des <strong>ordres de grandeur</strong> (Europe de l'Ouest), pas des scores cliniques validés comme SCORE2.</p>
        <p>Les espérances de vie hors France sont des approximations récentes ; elles peuvent différer des tables officielles de quelques mois.</p>`}
      </div>
      <div data-slot="science-extra"></div>`;
    $('#sci-dom').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { sciState.dom = b.dataset.d; viewScience(view, prof); } });
  }
  let benchCache = null;
  function benchmarks() {
    if (benchCache) return benchCache;
    const mk = (sex, age, v) => {
      const h = sex === 'F' ? 164 : 177;
      const p = Object.assign({}, LS.defaultValues(), LS.BASE_PROFILE, v, { sex, height: h, country: 'FR', _age: age });
      p.weight = (v.bmi || 26) * Math.pow(h / 100, 2);
      VARS.filter((x) => x.opt).forEach((x) => { if (!(x.id in v)) p[x.id] = null; });
      return p;
    };
    const L = (p) => E.core(p, { noHale: true }).leTotal;
    const h5 = { smoke: 'never', bmi: 22, mvpa: 300, alcohol: 5, fv: 5, wg: 3, nuts: 5, meat: 3, ssb: 0, upf: 18, fish: 2 };
    const u5 = { smoke: 'current', cpd: 15, bmi: 31, mvpa: 20, steps: 4000, alcohol: 20, fv: 1.5, wg: 0.5, nuts: 0, meat: 10, ssb: 7, upf: 50, fish: 0 };
    benchCache = [
      { label: '5 facteurs sains vs 0, homme de 50 ans', pub: '+12,2 ans', val: L(mk('M', 50, h5)) - L(mk('M', 50, u5)), ref: 'li2018' },
      { label: '5 facteurs sains vs 0, femme de 50 ans', pub: '+14,0 ans', val: L(mk('F', 50, h5)) - L(mk('F', 50, u5)), ref: 'li2018' },
      { label: 'Ne jamais fumer vs 20 cig/j à vie, homme de 25 ans', pub: '≥ +10 ans', val: L(mk('M', 25, {})) - L(mk('M', 25, { smoke: 'current', cpd: 20 })), ref: 'jha2013' },
      { label: 'Arrêter à 35 ans vs continuer (20 cig/j)', pub: '~ +9 à 10 ans', val: L(mk('M', 35, { smoke: 'former', cpd: 20, quit_years: 0 })) - L(mk('M', 35, { smoke: 'current', cpd: 20 })), ref: 'jha2013' },
      { label: 'Activité 225 min/sem (+ pas) vs inactif, 40 ans', pub: '+3,4 ans', val: L(mk('M', 40, { mvpa: 225, steps: 7500 })) - L(mk('M', 40, { mvpa: 0, steps: 4000 })), ref: 'moore2012' },
      { label: '45 verres/sem vs 5, homme de 40 ans', pub: '−4 à −5 ans', val: L(mk('M', 40, { alcohol: 45 })) - L(mk('M', 40, { alcohol: 5 })), ref: 'wood2018' },
      { label: 'Diabète vs sans, homme de 50 ans', pub: '~ −6 ans', val: L(mk('M', 50, { diabetes: true })) - L(mk('M', 50, {})), ref: 'erfc2011' },
      { label: 'Diabète et infarctus vs aucun, homme de 60 ans', pub: '~ −12 ans', val: L(mk('M', 60, { diabetes: true, cvd_hist: true })) - L(mk('M', 60, {})), ref: 'erfc2015' },
      { label: 'IMC 35 vs 23, homme de 40 ans', pub: '−3 à −7 ans', val: L(mk('M', 40, { bmi: 35 })) - L(mk('M', 40, { bmi: 23 })), ref: 'peeters2003' }
    ];
    return benchCache;
  }

  APP.views.science = viewScience;
  Object.assign(APP, { sciState, viewScience, benchmarks });
})();
