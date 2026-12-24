(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const p2 = (i) => String(i).padStart(2, '0');

  // ── 언어: 한국어는 화면에 적힌 글을 원본으로 읽어 두고, 다른 언어는 lang.js 에서 가져온다 ──
  const root = document.documentElement;
  const TEXT = window.PAGE_TEXT || {}, LEVEL = window.PAGE_LEVEL || {};
  let lang = TEXT[window.PAGE_LANG] ? window.PAGE_LANG : 'ko';
  const ATTRS = [['data-t-alt', 'alt'], ['data-t-aria', 'aria-label'], ['data-t-href', 'href'], ['data-t-src', 'src']];
  const KO = { title: document.title, desc: $('#mDesc').content };
  for (const el of $$('[data-t]')) KO[el.dataset.t] ??= el.innerHTML;
  for (const [da, at] of ATTRS) for (const el of $$('[' + da + ']')) KO[el.getAttribute(da)] ??= el.getAttribute(at);
  const tr = (k) => (lang !== 'ko' && TEXT[lang][k]) || KO[k];

  // ── 받기 버튼: 주소가 있으면 모든 버튼을 그 주소로 연결한다 ──
  // 화면 언어에 맞는 나라의 스토어로 보낸다(한국어 → 한국, 일본어 → 일본, 번체 → 대만). 영어는 나라 표시 없이 방문자 쪽 스토어로.
  const url = (window.APP_STORE_URL || '').trim();
  const STORE_CC = { ko: 'kr', ja: 'jp', 'zh-Hant': 'tw' };
  const storeUrl = () => (STORE_CC[lang] ? url.replace('://apps.apple.com/app/', '://apps.apple.com/' + STORE_CC[lang] + '/app/') : url);
  if (url) {
    root.classList.add('has-store');
    for (const a of $$('[data-store]')) {
      a.href = storeUrl();
      a.classList.remove('is-soon');
      a.removeAttribute('aria-disabled');
      $('.store-t', a).dataset.t = 'get';
    }
  }

  // ── 스크롤하면 나타나기 ──
  const rv = $$('.rv');
  if ('IntersectionObserver' in window && !calm) {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add('in'));

  // ── 장면 묶음: 그림 여러 장을 미리 불러 둔다 ──
  const frames = (name, n) => {
    const list = new Array(n);
    let started = false, got = 0;
    return {
      load(done) {
        if (started) return; started = true;
        for (let i = 0; i < n; i++) {
          const im = new Image(); im.decoding = 'async';
          im.onload = () => { list[i] = im; if (++got === n) done(); };
          im.src = `img/${name}-${p2(i)}.webp`;
        }
      },
      ready: () => got === n,
      get: (i) => list[i],
    };
  };

  // ── 시간표: [초, 값]을 차례로 적는다. 사이는 천천히 출발해 천천히 멈추고, 끝나면 처음으로 돌아간다 ──
  const timeline = (keys) => {
    const total = keys[keys.length - 1][0];
    return (t) => {
      t %= total;
      for (let i = 1; i < keys.length; i++) {
        if (t > keys[i][0]) continue;
        const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
        const k = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
        return v0 + (v1 - v0) * k * k * (3 - 2 * k);
      }
      return keys[0][1];
    };
  };

  // ── 첫 장면: 콧대 높이기 막대가 올라갔다 내려온다 ──
  // 막대 값마다 앱이 보여 주는 글자(앱 화면에서 그대로 읽어 온 값)
  // [막대 값, 단계(0 안 함 · 1 살짝 · 2 보통 · 3 많이 · 4 최대), mm]. mm 이 '<' 이면 «0.5mm 이하»
  const LEVELS = [[0, 0, ''], [1, 1, '<'], [5, 1, '0.5'], [13, 1, '1'], [21, 1, '1.5'], [30, 2, '2'], [38, 2, '2.5'], [47, 2, '3'], [55, 2, '3.5'], [60, 3, '3.5'], [63, 3, '4'], [72, 3, '4.5'], [80, 3, '5'], [89, 3, '5.5'], [90, 4, '5.5'], [97, 4, '6']];
  const levelText = (v) => {
    let w = 0, mm = '';
    for (const [from, word, m] of LEVELS) if (v >= from) { w = word; mm = m; }
    const lv = LEVEL[lang] || LEVEL.ko;
    return w ? lv.words[w] + ' · ' + lv.about.replace('{x}', mm === '<' ? lv.less : mm + 'mm') : lv.words[0];
  };

  const noseCv = $('#noseCv'), nctx = noseCv.getContext('2d');
  const op = $('#opNose'), level = $('#barLevel'), tabN = $('#tabN');
  const nose = frames('nose', 21);
  let noseV = 55;                        // 지금 막대 값(처음 화면은 보통 · 약 3.5mm)
  const setNose = (v) => {              // v: 막대 값 0~100
    noseV = v;
    const r = Math.round(v);
    op.style.setProperty('--pn', (v / 100).toFixed(4));
    const text = levelText(r);
    if (level.textContent !== text) level.textContent = text;
    level.classList.toggle('on', r > 0);
    tabN.textContent = r > 0 ? '1' : '';
    const pos = v / 5, a = Math.min(20, Math.floor(pos)), f = pos - a;
    nctx.globalAlpha = 1; nctx.drawImage(nose.get(a), 0, 0, 716, 777);
    if (f > 0.01 && a < 20) { nctx.globalAlpha = f; nctx.drawImage(nose.get(a + 1), 0, 0, 716, 777); nctx.globalAlpha = 1; }  // 두 장 사이는 겹쳐서 부드럽게
    noseCv.classList.add('on');
  };
  // 안 함에서 잠깐 멈췄다가 → 보통(약 3.5mm) → 최대(약 6mm) → 다시 안 함
  const noseAt = timeline([[0, 0], [1.0, 0], [2.6, 55], [3.7, 55], [5.0, 100], [6.5, 100], [7.6, 0]]);

  // ── 둘째 장면: 얼굴이 옆으로 돌았다가 반대쪽으로 돌아온다 ──
  const spinCv = $('#spinCv'), sctx = spinCv.getContext('2d'), ruler = $('#ruler');
  const spin = frames('spin', 61);
  let spinDrawn = -1;
  const setSpin = (x) => {              // x: 장면 번호 0~60 (30이 정면)
    ruler.style.setProperty('--pn', (x / 60).toFixed(4));
    const i = Math.round(x);
    if (i === spinDrawn) return;
    spinDrawn = i;
    sctx.drawImage(spin.get(i), 0, 0, 720, 781);
    spinCv.classList.add('on');
  };
  const spinAt = timeline([[0, 30], [0.7, 30], [2.4, 0], [3.0, 0], [6.0, 60], [6.6, 60], [8.3, 30]]);

  // ── 재생: 화면에 보이는 장면만, 그림을 다 불러온 뒤부터 돌린다 ──
  const clips = [
    { el: $('#clipNose'), set: nose, draw: (t) => setNose(noseAt(t)), still: () => setNose(55), t: 0, seen: false },
    { el: $('#clipSpin'), set: spin, draw: (t) => setSpin(spinAt(t)), still: () => setSpin(14), t: 0, seen: false },
  ];
  let raf = 0, prev = 0;
  const step = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    let playing = false;
    for (const c of clips) {
      if (!c.seen || !c.set.ready()) continue;
      c.t += dt; c.draw(c.t); playing = true;
    }
    if (playing) raf = requestAnimationFrame(step);
  };
  const play = () => { if (!raf && !calm && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(step); } };
  document.addEventListener('visibilitychange', play);

  // 그림을 다 불러오면 첫 장면을 그려 두고 재생한다. 움직임을 줄여 둔 기기에서는 한 장면만 보여 준다
  const start = (c) => c.set.load(() => { if (calm) c.still(); else { c.draw(c.t); play(); } });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver((es) => {                     // 가까워지면 그림을 불러오기 시작
      for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); start(clips.find((c) => c.el === e.target)); }
    }, { rootMargin: '1200px 0px' });
    const seen = new IntersectionObserver((es) => {                     // 보이는 동안만 재생
      for (const e of es) clips.find((c) => c.el === e.target).seen = e.isIntersecting;
      play();
    }, { threshold: 0.15 });
    for (const c of clips) { near.observe(c.el); seen.observe(c.el); }
  } else for (const c of clips) { c.seen = true; start(c); }

  // ── 고른 언어로 화면 글자를 바꾼다 ──
  const sel = $('#lang');
  const apply = () => {
    root.lang = lang;
    document.title = tr('title'); $('#mOgTitle').content = tr('title');
    $('#mDesc').content = tr('desc'); $('#mOgDesc').content = tr('desc');
    for (const el of $$('[data-t]')) { const v = tr(el.dataset.t); if (el.innerHTML !== v) el.innerHTML = v; }
    for (const [da, at] of ATTRS) for (const el of $$('[' + da + ']')) { const v = tr(el.getAttribute(da)); if (el.getAttribute(at) !== v) el.setAttribute(at, v); }
    if (url) for (const a of $$('[data-store]')) a.href = storeUrl();
    level.textContent = levelText(Math.round(noseV));
    sel.value = lang;
    root.classList.remove('i18n-wait');
  };
  sel.addEventListener('change', () => {
    lang = sel.value === 'ko' || TEXT[sel.value] ? sel.value : 'ko';
    try { localStorage.setItem('page_lang', lang); } catch { /* 저장을 못 해도 이번 화면은 바뀐다 */ }
    try { const u = new URL(location.href); u.searchParams.set('lang', lang); history.replaceState(null, '', u); } catch { /* 파일로 바로 연 화면에서는 주소를 못 바꾼다 */ }
    apply();
  });
  apply();

  // ── 휴대폰 아래 받기 버튼: 위·아래 받기 버튼이 둘 다 안 보일 때만 ──
  const dock = $('#dock');
  if (url && 'IntersectionObserver' in window) {
    const vis = new Set();
    const io = new IntersectionObserver((es) => {
      for (const e of es) e.isIntersecting ? vis.add(e.target) : vis.delete(e.target);
      dock.classList.toggle('on', vis.size === 0 && window.scrollY > 200);
    });
    io.observe($('#ctaHero')); io.observe($('#ctaLast'));
  }
})();
