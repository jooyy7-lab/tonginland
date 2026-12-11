/* 통인부동산중개네트워크 · 부동산 안내 페이지 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. 사진이 없으면 같은 자리에 '사진 자리' 틀 보여 주기
        (images 폴더에 같은 이름의 파일을 넣고 새로고침하면 자동으로 사진이 나옵니다) */
  var cameraIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  function showPlaceholder(img) {
    var name = img.getAttribute('data-ph') || img.getAttribute('src').split('/').pop();
    var box = document.createElement('div');
    box.className = 'ph';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', img.alt || '사진 자리');
    box.innerHTML = cameraIcon + '<span>사진 자리 · ' + name + '</span>';
    img.replaceWith(box);
  }
  document.querySelectorAll('img[data-ph]').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) { showPlaceholder(img); return; }
    img.addEventListener('error', function () { showPlaceholder(img); }, { once: true });
  });

  /* 1-1. 메인 문구 글자 등장 (SplitText 'rise' 효과를 CSS로 옮김)
          글자마다 감싸되 단어 단위로 묶어서 줄바꿈 위치가 바뀌지 않게 합니다. */
  var title = document.querySelector('.split-title');
  if (title && !reduceMotion) {
    var STAGGER = 0.05, DURATION = 1.25, count = 0;
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    var splitNode = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) { splitNode(child); return; }          // <br>, <span class="mark"> 안쪽도 처리
        if (child.nodeType !== 3 || !child.nodeValue) return;
        var frag = document.createDocumentFragment();
        child.nodeValue.split(/(\s+)/).forEach(function (token) {
          if (!token) return;
          if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(token)); return; }
          var word = document.createElement('span');
          word.className = 'split-word';
          word.setAttribute('aria-hidden', 'true');
          Array.from(token).forEach(function (ch) {
            var c = document.createElement('span');
            c.className = 'split-char';
            c.textContent = ch;
            c.style.setProperty('--d', (count++ * STAGGER).toFixed(2) + 's');
            word.appendChild(c);
          });
          frag.appendChild(word);
        });
        node.replaceChild(frag, child);
      });
    };
    splitNode(title);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { title.classList.add('is-split-in'); });
    });
    setTimeout(function () { title.classList.add('is-split-done'); }, (count * STAGGER + DURATION) * 1000 + 100);
  }

  /* 1-3. 모든 버튼: 마우스를 올리면 글자가 아래로 빠지고 위에서 새 글자가 내려오는 효과
          (붙여 주신 버튼 효과를 옮김 · 버튼 색은 그대로) */
  var ROLL_STEP = 0.03;   // 글자 사이 간격(초). 원본은 0.1초인데 한글 버튼 문구가 길어 줄였습니다
  document.querySelectorAll('.btn, .mobile-bar a').forEach(function (btn) {
    var textNodes = Array.prototype.filter.call(btn.childNodes, function (n) {
      return n.nodeType === 3 && n.nodeValue.trim();
    });
    if (!textNodes.length) return;
    btn.setAttribute('aria-label', btn.textContent.replace(/\s+/g, ' ').trim());
    textNodes.forEach(function (node) {
      var text = node.nodeValue.trim();
      var roll = document.createElement('span');
      roll.className = 'roll';
      roll.setAttribute('aria-hidden', 'true');
      ['roll-a', 'roll-b'].forEach(function (cls) {
        var layer = document.createElement('span');
        layer.className = cls;
        Array.from(text).forEach(function (ch, i) {
          var c = document.createElement('span');
          c.textContent = ch === ' ' ? ' ' : ch;
          c.style.transitionDelay = (i * ROLL_STEP).toFixed(2) + 's';
          layer.appendChild(c);
        });
        roll.appendChild(layer);
      });
      btn.replaceChild(roll, node);
    });
  });

  /* 1-2. 첫 화면 Grainient 배경 (흰색 → 로고 오렌지, 글자 쪽은 밝게) */
  if (window.TonginGrainient) {
    window.TonginGrainient.mount(document.getElementById('hero-grain'), {
      colors: ['#ffffff', '#fff3ec', '#ffd6c0', '#ff9a66', '#e8541c'],
      type: 'linear',
      angle: 70,
      speed: 1,
      flow: 0.8,
      softness: 1,
      silk: 0.35,
      grainAmount: 0.06,
      grainSize: 1.2,
      interactive: true,
      stir: 1,
      clickSwirl: true,
      intro: true
    });
  }

  /* 2. 첫 화면: 사진이 불러와지면 hero--media, 그리고 차례 등장 */
  var hero = document.getElementById('hero');
  var heroImg = hero && hero.querySelector('.hero-img');
  if (heroImg) {
    var markMedia = function () { hero.classList.add('hero--media'); };
    if (heroImg.complete && heroImg.naturalWidth > 0) markMedia();
    else heroImg.addEventListener('load', markMedia, { once: true });
  }
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { if (hero) hero.classList.add('is-ready'); });
  });

  /* 3. 스크롤하면 상단 메뉴를 흐린 유리 배경으로 */
  var header = document.querySelector('.site-header');
  function onScrollHeader() { header.classList.toggle('is-scrolled', window.scrollY > 24); }
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  /* 4. 스크롤 등장 (같은 묶음 안에서는 0.08초 간격) */
  var revealEls = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var siblings = Array.prototype.filter.call(el.parentElement.children, function (c) {
          return c.classList.contains('reveal');
        });
        var idx = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = Math.min(idx * 0.08, 0.4) + 's';
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* 5. 큰 사진 띠: 스크롤할 때 사진이 천천히 다르게 움직임 (데스크톱만) */
  var bandImg = document.querySelector('.band-media img');
  var band = document.querySelector('.band');
  if (bandImg && band && !reduceMotion && window.matchMedia('(min-width: 761px)').matches) {
    var ticking = false;
    var updateParallax = function () {
      var rect = band.getBoundingClientRect();
      var vh = window.innerHeight;
      if (rect.bottom > 0 && rect.top < vh) {
        var progress = (rect.top + rect.height / 2 - vh / 2) / vh; // -1 ~ 1
        bandImg.style.transform = 'translate3d(0,' + (progress * -40).toFixed(1) + 'px,0)';
      }
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(updateParallax); ticking = true; }
    }, { passive: true });
    updateParallax();
  }

  /* 6. 현장 사진 크게 보기 (좌우로 넘기기) */
  var lightbox = document.getElementById('lightbox');
  var items = Array.prototype.slice.call(document.querySelectorAll('.gallery-item'));
  if (lightbox && items.length && typeof lightbox.showModal === 'function') {
    var lbImg = lightbox.querySelector('img');
    var current = 0;
    var show = function (i) {
      current = (i + items.length) % items.length;
      var src = items[current].querySelector('img');
      if (!src) return; // 사진 자리 틀이면 넘김
      lbImg.src = src.currentSrc || src.src;
      lbImg.alt = src.alt;
    };
    items.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        if (!btn.querySelector('img')) return;
        show(i);
        lightbox.showModal();
      });
    });
    lightbox.querySelector('.lb-close').addEventListener('click', function () { lightbox.close(); });
    lightbox.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
    lightbox.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
    lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(current - 1);
      if (e.key === 'ArrowRight') show(current + 1);
    });
    // 손가락으로 좌우 밀어서 넘기기
    var startX = null;
    lightbox.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }

  /* 8. 개인정보 안내: #privacy 로 이동하면 자동으로 펼치기 */
  var privacyBox = document.querySelector('#privacy details');
  function openPrivacy() {
    if (privacyBox && location.hash === '#privacy') privacyBox.open = true;
  }
  document.querySelectorAll('a[href="#privacy"]').forEach(function (a) {
    a.addEventListener('click', function () { if (privacyBox) privacyBox.open = true; });
  });
  window.addEventListener('hashchange', openPrivacy);
  openPrivacy();

  /* 고객의 소리: Netlify Forms로 보내고 페이지 이동 없이 결과 안내 */
  var voice = document.querySelector('form[name="voice"]');
  if (voice && window.fetch) {
    var status = voice.querySelector('.voice-status');
    var submit = voice.querySelector('button[type="submit"]');
    voice.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!voice.reportValidity()) return;
      submit.disabled = true;
      status.classList.remove('is-error');
      status.textContent = '보내는 중입니다…';
      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(voice)).toString()
      }).then(function (res) {
        if (!res.ok) throw new Error(res.status);
        voice.reset();
        status.textContent = '소중한 의견 감사합니다. 잘 전달되었습니다.';
      }).catch(function () {
        status.classList.add('is-error');
        status.textContent = '전송에 실패했습니다. 잠시 후 다시 시도하시거나 1899-4924로 연락 주세요.';
      }).then(function () { submit.disabled = false; });
    });
  }

  /* 견적 문의: 입력값을 구글폼으로 보내고 페이지에서 결과 안내 */
  var quote = document.querySelector('form.quote-form');
  if (quote && window.fetch) {
    var qStatus = quote.querySelector('.voice-status');
    var qSubmit = quote.querySelector('button[type="submit"]');
    quote.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!quote.reportValidity()) return;
      qSubmit.disabled = true;
      qStatus.classList.remove('is-error');
      qStatus.textContent = '보내는 중입니다…';
      // 구글폼은 다른 사이트라 응답 내용을 읽을 수 없어(no-cors), 전송이 끝나면 접수된 것으로 안내합니다.
      fetch(quote.action, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(quote)).toString()
      }).then(function () {
        quote.reset();
        qStatus.textContent = '문의가 접수되었습니다. 확인 후 연락드리겠습니다.';
      }).catch(function () {
        qStatus.classList.add('is-error');
        qStatus.textContent = '전송에 실패했습니다. 1899-4924나 카카오톡으로 연락 주세요.';
      }).then(function () { qSubmit.disabled = false; });
    });
  }
})();
