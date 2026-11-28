// =============================================================
//  Cliffle: topp 10-lister. Velg ett svar per liste.
//  Plass 1 gir 1 meter, plass 10 gir 10 meter. Utenfor topp 10 = du faller.
//  Data (base64-JSON): { lists: [ { title, measure, source,
//     top: [{ name, rank, value }],          // topp 10 (delte plasser tillatt)
//     extra: [{ name, rank?, value? }] } ] }  // feller: utenfor topp 10
// =============================================================
window.Games = window.Games || {};

window.Games.cliffle = (function () {
  const decode = (s) => JSON.parse(decodeURIComponent(escape(atob(s))));
  const MAX_PER_LIST = 10;

  function mount(root, puzzle, day, onDone) {
    const data = decode(puzzle.data);
    const lists = data.lists;
    const storeKey = `advent-${day}`;
    let st = { picks: [], step: 0, revealed: false };
    try {
      const s = JSON.parse(localStorage.getItem(storeKey));
      if (s && Array.isArray(s.picks)) st = s;
    } catch (e) { /* ignorer */ }
    const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(st)); } catch (e) { /* ignorer */ } };

    let choice = null;

    const entryOf = (L, name) => L.top.find((t) => t.name === name) || L.extra.find((t) => t.name === name);
    const metersOf = (L, name) => {
      const t = L.top.find((x) => x.name === name);
      return t ? t.rank : 0;
    };
    const total = () => st.picks.reduce((sum, p, i) => sum + metersOf(lists[i], p), 0);
    const maxTotal = lists.length * MAX_PER_LIST;

    root.innerHTML = `
      <div class="cf">
        <div class="cf-cliff" aria-hidden="true">
          <div class="cf-scale"></div>
          <div class="cf-rope"><div class="cf-climber"></div></div>
        </div>
        <div class="cf-top">
          <span class="cf-step"></span>
          <span class="cf-depth"></span>
        </div>
        <div class="cf-body"></div>
      </div>`;
    const body = root.querySelector('.cf-body');
    const stepEl = root.querySelector('.cf-step');
    const depthEl = root.querySelector('.cf-depth');
    const climber = root.querySelector('.cf-climber');
    const scale = root.querySelector('.cf-scale');
    for (let m = 0; m <= maxTotal; m += 10) {
      const t = document.createElement('span');
      t.textContent = `${m} m`;
      t.style.top = `${(m / maxTotal) * 100}%`;
      scale.append(t);
    }

    function updateDepth(d = total()) {
      depthEl.textContent = `Dybde: ${d} m`;
      climber.style.top = `${(d / maxTotal) * 100}%`;
    }

    function render(animate = false) {
      const L0 = lists[st.step];
      updateDepth(animate && L0 ? total() - metersOf(L0, st.picks[st.step]) : total());
      if (st.step >= lists.length) return renderSummary();
      const L = lists[st.step];
      stepEl.textContent = `Liste ${st.step + 1} av ${lists.length}`;
      if (st.revealed) return renderReveal(L, animate);

      const options = [...L.top, ...L.extra].map((x) => x.name)
        .sort((a, b) => a.localeCompare(b, 'nb'));
      body.innerHTML = `
        <div class="cf-card">
          <h3 class="cf-title"></h3>
          <p class="cf-measure"></p>
        </div>
        <p class="cf-hint">Velg ett svar. Jo lenger ned på topp 10, jo dypere kommer du – men bommer du på lista, faller du.</p>
        <div class="cf-options" role="listbox"></div>
        <button type="button" class="cf-lock" disabled>Lås svaret</button>`;
      body.querySelector('.cf-title').textContent = L.title;
      body.querySelector('.cf-measure').textContent = L.measure || '';
      const opts = body.querySelector('.cf-options');
      const lock = body.querySelector('.cf-lock');
      choice = null;
      options.forEach((name) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cf-opt';
        b.textContent = name.replace(/\//g, '/\u200B'); // lov linjeskift etter skråstrek
        b.setAttribute('role', 'option');
        b.addEventListener('click', () => {
          choice = name;
          opts.querySelectorAll('.cf-opt').forEach((x) => x.classList.toggle('on', x === b));
          lock.disabled = false;
        });
        opts.append(b);
      });
      lock.addEventListener('click', () => {
        if (!choice) return;
        st.picks[st.step] = choice;
        st.revealed = true;
        save();
        render(true);
      });
    }

    // Bryggen: ti planker ut over vannet. Mannen går én planke per meter.
    const SCENE = `
      <div class="cf-scene" aria-hidden="true">
        <div class="cf-count">0 m</div>
        <div class="cf-water"></div>
        <div class="cf-pier">${Array.from({ length: 10 }, (_, i) => `<span class="cf-plank"><b>${i + 1}</b></span>`).join('')}</div>
        <div class="cf-splash"><i></i><i></i><i></i></div>
        <svg class="cf-man" viewBox="0 0 20 36">
          <circle cx="10" cy="5" r="4"/>
          <path class="cf-torso" d="M10 9v13"/>
          <path class="cf-arm a1" d="M10 12l-5 7"/><path class="cf-arm a2" d="M10 12l5 7"/>
          <path class="cf-leg l1" d="M10 22l-4 12"/><path class="cf-leg l2" d="M10 22l4 12"/>
        </svg>
      </div>`;
    // plassering i prosent av bredden: 0 = på land, 1–10 = plankene, 11 = utenfor
    const manX = (i) => (i <= 0 ? 3 : 6 + (i - 0.5) * 8);

    function renderReveal(L, animate) {
      const pick = st.picks[st.step];
      const m = metersOf(L, pick);
      const e = entryOf(L, pick) || {};
      body.innerHTML = `
        <div class="cf-card">
          <h3 class="cf-title"></h3>
          <p class="cf-measure"></p>
        </div>
        ${SCENE}
        <div class="cf-after">
          <div class="cf-result ${m ? 'ok' : 'miss'}">
            <span class="cf-meters"></span>
            <span class="cf-verdict"></span>
          </div>
          <ol class="cf-list"></ol>
          <p class="cf-source"></p>
          <button type="button" class="cf-lock cf-next"></button>
        </div>`;
      body.querySelector('.cf-title').textContent = L.title;
      body.querySelector('.cf-measure').textContent = L.measure || '';
      body.querySelector('.cf-meters').textContent = m ? `+${m} m` : '0 m';
      body.querySelector('.cf-verdict').textContent = m
        ? `${pick} er nummer ${m}${m === 10 ? ' – helt på kanten!' : ''}`
        : `${pick} er ikke på topp 10${e.rank ? ` (nr. ${e.rank})` : ''} – du falt utfor!`;
      const ol = body.querySelector('.cf-list');
      L.top.slice().sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'nb')).forEach((t) => {
        const li = document.createElement('li');
        if (t.name === pick) li.className = 'me';
        li.innerHTML = '<span class="r"></span><span class="n"></span><span class="v"></span>';
        li.querySelector('.r').textContent = t.rank;
        li.querySelector('.n').textContent = t.name;
        li.querySelector('.v').textContent = t.value || '';
        ol.append(li);
      });
      body.querySelector('.cf-source').textContent = L.source ? `Kilde: ${L.source}` : '';
      const next = body.querySelector('.cf-next');
      next.textContent = st.step + 1 < lists.length ? 'Neste liste →' : 'Se resultatet';
      next.addEventListener('click', () => {
        st.step += 1;
        st.revealed = false;
        save();
        render();
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      walk(m, animate);
    }

    let timers = [];
    function walk(m, animate) {
      timers.forEach(clearTimeout); timers = [];
      const scene = body.querySelector('.cf-scene');
      const man = scene.querySelector('.cf-man');
      const count = scene.querySelector('.cf-count');
      const planks = scene.querySelectorAll('.cf-plank');
      const after = body.querySelector('.cf-after');
      const target = m || 10;
      const setStep = (i) => {
        man.style.left = `${manX(i)}%`;
        count.textContent = `${Math.min(i, 10)} m`;
        planks.forEach((p, k) => p.classList.toggle('lit', k < i && i <= 10));
      };
      const finish = () => {
        man.classList.remove('walking');
        if (m) { count.classList.add('good'); planks[m - 1].classList.add('stop'); }
        else { count.textContent = 'Plask!'; count.classList.add('bad'); man.classList.add('fallen'); scene.classList.add('splashed'); planks.forEach((p) => p.classList.remove('lit')); }
        after.classList.add('show');
        if (animate) setTimeout(() => after.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 150);
      };
      if (!animate) {
        setStep(target); man.classList.add('instant');
        if (!m) man.style.left = `${manX(11)}%`;
        finish(); after.classList.add('now');
        return;
      }
      setStep(0);
      const STEP = 340;
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      at(250, () => man.classList.add('walking'));
      for (let i = 1; i <= target; i += 1) at(250 + i * STEP, () => setStep(i));
      let t = 250 + target * STEP;
      if (m) {
        at(t + 250, () => updateDepth());
        at(t + 250, finish);
      } else {
        at(t + 300, () => { count.textContent = 'For langt!'; count.classList.add('bad'); man.classList.remove('walking'); });
        at(t + 1000, () => { man.classList.add('walking'); man.style.left = `${manX(11)}%`; });
        at(t + 1400, () => { man.classList.remove('walking'); man.classList.add('falling'); });
        at(t + 2000, () => scene.classList.add('splashed'));
        at(t + 2300, finish);
      }
    }

    function renderSummary() {
      stepEl.textContent = 'Ferdig';
      const d = total();
      body.innerHTML = `
        <div class="cf-card cf-final">
          <p class="cf-final-label">Du kom</p>
          <p class="cf-final-m"></p>
          <p class="cf-final-of"></p>
        </div>
        <ol class="cf-sum"></ol>`;
      body.querySelector('.cf-final-m').textContent = `${d} m`;
      body.querySelector('.cf-final-of').textContent = `ned stupet (maks ${maxTotal} m)`;
      const ol = body.querySelector('.cf-sum');
      lists.forEach((L, i) => {
        const p = st.picks[i];
        const m = metersOf(L, p);
        const li = document.createElement('li');
        li.className = m ? 'ok' : 'miss';
        li.innerHTML = '<span class="t"></span><span class="p"></span><span class="m"></span>';
        li.querySelector('.t').textContent = L.title;
        li.querySelector('.p').textContent = p;
        li.querySelector('.m').textContent = m ? `${m} m` : 'falt';
        ol.append(li);
      });
      if (!st.done) { st.done = true; save(); }
      onDone(true);
    }

    render();
    return () => { timers.forEach(clearTimeout); };
  }

  // Kun for testing: velg det dypeste svaret på hver liste
  const solvedState = (puzzle) => {
    const { lists } = decode(puzzle.data);
    return {
      picks: lists.map((L) => L.top.slice().sort((a, b) => b.rank - a.rank)[0].name),
      step: lists.length, revealed: false, done: true
    };
  };

  return { mount, solvedState };
})();
