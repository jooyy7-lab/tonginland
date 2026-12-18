/* 통인부동산중개네트워크 · 홈페이지 (2026-12-18 리뉴얼) */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. 스크롤하면 상단 메뉴 아래에 가는 선 */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* 1-1. Netlify 주소 표시(하단 배지 자리 비우기용) */
  if (/netlify\.app$/.test(location.hostname)) document.documentElement.classList.add('on-netlify');

  /* 1-1-2. 휴대폰 메뉴 열고 닫기 */
  var menuBtn = document.querySelector('.menu-toggle');
  if (header && menuBtn) {
    var setMenu = function (open) {
      header.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    };
    menuBtn.addEventListener('click', function () { setMenu(!header.classList.contains('menu-open')); });
    header.querySelectorAll('.nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    document.addEventListener('click', function (e) { if (!header.contains(e.target)) setMenu(false); });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) setMenu(false); });
  }

  /* 1-2. 로고를 누르면 맨 위로 (같은 페이지 안에서) */
  document.querySelectorAll('a.brand[href="#top"]').forEach(function (logo) {
    logo.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    });
  });

  /* 1-3. 메인 문구 글자 등장 효과 (줄바꿈·강조색은 그대로, 단어는 줄 중간에서 끊기지 않게) */
  var heroTitle = document.querySelector('.hero-title');
  if (heroTitle && !reduceMotion) {
    var charIndex = 0;
    var splitNode = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            var word = document.createElement('span');
            word.className = 'split-word';
            word.setAttribute('aria-hidden', 'true');
            Array.from(part).forEach(function (ch) {
              var c = document.createElement('span');
              c.className = 'split-char';
              c.textContent = ch;
              c.style.animationDelay = (charIndex++ * 0.05) + 's';
              word.appendChild(c);
            });
            frag.appendChild(word);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          splitNode(child);
        }
      });
    };
    heroTitle.setAttribute('aria-label', heroTitle.textContent.replace(/\s+/g, ' ').trim());
    splitNode(heroTitle);
    heroTitle.classList.add('split-on');
    var startSplit = function () { heroTitle.classList.add('split-go'); };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startSplit);
      setTimeout(startSplit, 1200);
    } else {
      startSplit();
    }
  }

  /* 2. 스크롤 등장 (같은 묶음 안에서는 0.08초 간격) */
  var revealEls = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window && revealEls.length) {
    document.documentElement.classList.add('js');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var siblings = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains('reveal'); });
        el.style.transitionDelay = Math.min(siblings.indexOf(el), 5) * 0.08 + 's';
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* 2-2. 아래 화면이 위로 올라오는 효과 + 사진 띠 천천히 움직이기
     바로 위가 흰 화면인 섹션에만 적용합니다 (올라오는 동안 위쪽 틈이 흰색으로 자연스럽게 보이도록) */
  if (!reduceMotion) {
    var panels = Array.prototype.filter.call(document.querySelectorAll('#services, .band, #faq, #quote'), Boolean);
    var bandImgs = document.querySelectorAll('.band-img');
    panels.forEach(function (el) { el.classList.add('panel'); });
    document.documentElement.classList.add('js');
    var ticking = false;
    var update = function () {
      ticking = false;
      var vh = window.innerHeight;
      var lift = window.innerWidth < 640 ? 70 : 140;
      panels.forEach(function (el) {
        if (!el.isConnected) return;
        var top = el.getBoundingClientRect().top;
        var p = Math.min(Math.max((vh - top) / (vh * 0.75), 0), 1);
        var e = 1 - Math.pow(1 - p, 3);
        el.style.transform = p >= 1 ? '' : 'translate3d(0,' + ((1 - e) * lift).toFixed(1) + 'px,0) scale(' + (0.94 + 0.06 * e).toFixed(4) + ')';
      });
      bandImgs.forEach(function (img) {
        if (!img.isConnected) return;
        var r = img.parentNode.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var q = (r.top + r.height / 2 - vh / 2) / vh;
        img.style.transform = 'translate3d(0,' + (q * -12).toFixed(2) + '%,0)';
      });
    };
    var onScrollPanels = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScrollPanels, { passive: true });
    window.addEventListener('resize', onScrollPanels);
    update();
  }

  /* 3. 개인정보 안내: #privacy 로 이동하면 자동으로 펼치기 */
  var privacyBox = document.querySelector('details#privacy');
  function openPrivacy() { if (privacyBox && location.hash === '#privacy') privacyBox.open = true; }
  window.addEventListener('hashchange', openPrivacy);
  openPrivacy();

  /* 4. 상담 신청: 입력값을 구글폼으로 보내고 페이지에서 결과 안내 */
  var quote = document.querySelector('form.quote-form');
  if (quote && window.fetch) {
    var qStatus = quote.querySelector('.form-status');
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
        qStatus.textContent = '상담 신청이 접수되었습니다. 확인 후 연락드리겠습니다.';
      }).catch(function () {
        qStatus.classList.add('is-error');
        qStatus.textContent = '전송에 실패했습니다. 1899-4924나 카카오톡으로 연락 주세요.';
      }).then(function () { qSubmit.disabled = false; });
    });
  }

  /* 5. 고객의 소리(voice.html): Netlify 주소에서는 Netlify Forms로 접수, 다른 주소에서는 전화·카카오톡 안내 */
  var voice = document.querySelector('form[name="voice"]');
  if (voice) {
    var vStatus = voice.querySelector('.form-status');
    var vSubmit = voice.querySelector('button[type="submit"]');
    var onNetlify = /netlify\.app$/.test(location.hostname);
    voice.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!voice.reportValidity()) return;
      vStatus.classList.remove('is-error');
      if (!onNetlify || !window.fetch) {
        vStatus.innerHTML = '온라인 접수를 준비하고 있습니다. <a href="tel:1899-4924">1899-4924</a> 또는 <a href="https://pf.kakao.com/_xkhIxfj/" target="_blank" rel="noopener">카카오톡 채널</a>로 의견을 남겨 주세요.';
        return;
      }
      vSubmit.disabled = true;
      vStatus.textContent = '보내는 중입니다…';
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(voice)).toString() })
        .then(function (res) {
          if (!res.ok) throw new Error(res.status);
          voice.reset();
          vStatus.textContent = '소중한 의견 감사합니다. 잘 전달되었습니다.';
        }).catch(function () {
          vStatus.classList.add('is-error');
          vStatus.textContent = '전송에 실패했습니다. 잠시 후 다시 시도하시거나 1899-4924로 연락 주세요.';
        }).then(function () { vSubmit.disabled = false; });
    });
  }
})();
