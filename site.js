'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const langButton = $('.lang');
  const menu = $('#navigation');
  const toggle = $('.nav-toggle');
  const header = $('.site-header');
  const study = $('#study');
  const viewer = $('#viewer');
  const imageFrame = $('.image-frame');
  const zoom = $('.magnify');
  let arabic = false;
  let activeFilter = 'all';
  let feedbackTimer;
  const sections = all('#navigation a').map(link => [link, $(link.hash)]);
  const title = document.title;
  const progress = $('.reading-progress');
  $('#year').textContent = Math.max(2027, new Date().getFullYear());

  // Use a short blob URL for the standalone edition. Keep the ordinary PDF
  // links intact in the folder edition and when blob URLs are unavailable.
  const downloads = all('a[download]');
  const pdf = downloads[0]?.getAttribute('href');
  if (pdf?.startsWith('data:application/pdf;base64,') && typeof URL.createObjectURL === 'function') {
    const bytes = Uint8Array.from(atob(pdf.split(',')[1]), ch => ch.charCodeAt(0));
    const link = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
    for (const download of downloads) download.href = link;
  }

  function menuState(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => menuState(!menu.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) menuState(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      menuState(false);
      toggle.focus();
    }
  });
  header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) menuState(false);
  });
  matchMedia('(min-width:941px)').addEventListener('change', () => menuState(false));
  function activeSection() {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1,scrollY/max) : 0) + ')';
    const marker = header.offsetHeight + Math.min(135, window.innerHeight * 0.21);
    let current = sections[0][0];
    for (const [link, area] of sections) {
      if (area.getBoundingClientRect().top <= marker) current = link;
    }
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 5) current = null;
    for (const [link] of sections) {
      if (link === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  let ticking = false;
  function updateNav() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { activeSection(); ticking = false; });
  }
  window.addEventListener('scroll', updateNav, {passive:true});
  window.addEventListener('resize', updateNav);

  // English copy stays in the HTML. Arabic copy lives beside it in data attributes.
  const translations = all('[data-ar]').map(node => [node, node.textContent, node.dataset.ar]);
  const attributes = ['alt','label'].flatMap(key => {
    const attr = key === 'label' ? 'aria-label' : 'alt';
    return all('[data-' + key + '-ar]').map(node => [node, attr, node.getAttribute(attr), node.getAttribute('data-' + key + '-ar')]);
  });
  function setLanguage(isArabic) {
    const anchor = sections.slice().reverse().find(([,section]) => section.getBoundingClientRect().top <= header.offsetHeight+25)?.[1];
    const distance = anchor && anchor.getBoundingClientRect().top;
    const preservePosition = anchor && window.scrollY > header.offsetHeight;
    arabic = isArabic;
    document.documentElement.lang = arabic ? 'ar' : 'en';
    document.documentElement.dir = arabic ? 'rtl' : 'ltr';
    document.title = arabic ? 'عمر هنداوي | متخصص تحسين محركات البحث في الجيزة، مصر' : title;
    for (const [node, en, ar] of translations) node.textContent = arabic ? ar : en;
    for (const [node, attr, en, ar] of attributes) node.setAttribute(attr, arabic ? ar : en);
    for (const button of all('.evidence')) {
      button.setAttribute('aria-label',(arabic ? 'افتح الصورة بالحجم الكامل — ' : 'Enlarge image — ') + $('img',button).alt);
    }
    if (preservePosition) {
      const align = () => window.scrollTo({top:window.scrollY+anchor.getBoundingClientRect().top-distance, behavior:'instant'});
      align();
      document.fonts.ready.then(align);
    }
    $('.feedback').textContent = '';
    updateNav();
  }
  langButton.addEventListener('click', () => {
    setLanguage(!arabic);
    try { localStorage.setItem('omar.portfolio.language',arabic ? 'ar' : 'en'); } catch {}
  });
  let initialArabic = false;
  try { initialArabic = localStorage.getItem('omar.portfolio.language') === 'ar'; } catch {}
  setLanguage(initialArabic);
  document.fonts.ready.then(updateNav);
  if ('ResizeObserver' in window) new ResizeObserver(updateNav).observe(document.body);

  for (const button of all('[data-filter]')) {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter;
      for (const el of all('[data-filter]')) el.setAttribute('aria-pressed', String(el === button));
      for (const project of all('[data-group]')) project.hidden = activeFilter !== 'all' && project.dataset.group !== activeFilter;
      updateNav();
    });
  }
  for (const button of all('[data-study]')) {
    button.addEventListener('click', () => {
      const active = document.getElementById(button.dataset.study);
      for (const page of all('.pages article',study)) page.hidden = page !== active;
      for (const heading of all('.pages h2',study)) heading.removeAttribute('id');
      $('h2',active).id = 'study-title';
      study.showModal();
      study.scrollTop = 0;
    });
  }
  for (const modal of [study,viewer]) {
    $('.x',modal).addEventListener('click', () => modal.close());
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const box = modal.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
    });
  }
  $('.done').addEventListener('click', () => study.close());
  $('.case-end a').addEventListener('click', () => study.close());
  function zoomTo(enlarge) {
    imageFrame.classList.toggle('zoomed',enlarge);
    zoom.setAttribute('aria-pressed', String(enlarge));
    zoom.textContent = arabic ? (enlarge ? 'تصغير' : 'تكبير') : (enlarge ? 'Zoom out' : 'Zoom in');
    imageFrame.scrollTop = 0;
    imageFrame.scrollLeft = 0;
  }
  function switchZoom() { zoomTo(!imageFrame.classList.contains('zoomed')); }
  zoom.addEventListener('click',switchZoom);
  imageFrame.addEventListener('click',switchZoom);
  for (const evidence of all('.evidence')) {
    const cap = $('figcaption',evidence.parentElement);
    cap.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" class="icon"><use href="#zoom"/></svg>');
    evidence.addEventListener('click', () => {
      const source = $('img',evidence);
      const img = $('img',viewer);
      img.src = source.src;
      img.alt = source.alt;
      zoomTo(false);
      viewer.showModal();
    });
  }

  $('.copy').addEventListener('click', async () => {
    const email = $('.email a');
    let copied = false;
    try {
      await navigator.clipboard.writeText(email.textContent);
      copied = true;
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      try { copied = document.execCommand('copy'); } catch {}
      if (copied) selection.removeAllRanges();
    }
    $('.feedback').textContent = copied ? (arabic ? 'تم نسخ البريد' : 'Email copied') : (arabic ? 'حدّد البريد وانسخه' : 'Select the address and copy it');
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => { $('.feedback').textContent = ''; },3000);
  });
})();
