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

;(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  root.classList.add('motion-ready');
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden','true');
  document.body.append(progress);
  const update = () => {
    const max = root.scrollHeight - innerHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1,scrollY/max) : 0) + ')';
  };
  addEventListener('scroll',update,{passive:true}); addEventListener('resize',update); update();
  if ('IntersectionObserver' in window) {
    const items = document.querySelectorAll('main .section-head, main .project, main .metric, main .section > :not(.section-head):not(.projects)');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if(entry.isIntersecting) {entry.target.classList.add('motion-visible');observer.unobserve(entry.target);} });
    },{threshold:0.05});
    items.forEach((el,i)=>{el.classList.add('motion-reveal');el.style.setProperty('--reveal-delay', (i%3)*65+'ms');observer.observe(el);});
    document.addEventListener('focusin',e=>e.target.closest('.motion-reveal')?.classList.add('motion-visible'));
  }
  document.querySelectorAll('.inkwork path').forEach((path,i)=>{
    if(path.getAttribute('stroke-dasharray') || path.getAttribute('stroke')==='none' || path.hasAttribute('fill')) return;
    const len=path.getTotalLength();
    if(!len) return;
    path.style.setProperty('--ink-length',len);
    path.style.setProperty('--ink-delay', (i%9)*90+'ms');
    path.classList.add('draw-ink');
  });
  if(!fine.matches) return;
  const cursor=document.createElement('div');
  cursor.className='motion-cursor';cursor.setAttribute('aria-hidden','true');document.body.append(cursor);
  let x=0,y=0,cx=0,cy=0,raf=0;
  function frame(){
    cx+=(x-cx)*.22;cy+=(y-cy)*.22;
    cursor.style.transform='translate3d('+cx+'px,'+cy+'px,0) translate(-50%,-50%)';
    if(Math.abs(x-cx)+Math.abs(y-cy)>.15) raf=requestAnimationFrame(frame);else raf=0;
  }
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    if(!cursor.classList.contains('active')){cx=e.clientX;cy=e.clientY;}
    x=e.clientX;y=e.clientY;cursor.classList.add('active');
    cursor.classList.toggle('over-link',!!e.target.closest('a,button'));
    if(!raf)raf=requestAnimationFrame(frame);
  },{passive:true});
  document.addEventListener('pointerleave',()=>cursor.classList.remove('active'));
  const hero=document.querySelector('.hero'),art=document.querySelector('.art');
  if(hero&&art){
    hero.addEventListener('pointermove',e=>{
      const r=hero.getBoundingClientRect();
      art.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*24+'px');
      art.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*24+'px');
    },{passive:true});
    hero.addEventListener('pointerleave',()=>{art.style.setProperty('--mx','0px');art.style.setProperty('--my','0px');});
  }
  document.querySelectorAll('.project').forEach(el=>{
    el.addEventListener('pointermove',e=>{
      const r=el.getBoundingClientRect();
      el.style.setProperty('--spot-x',e.clientX-r.left+'px');
      el.style.setProperty('--spot-y',e.clientY-r.top+'px');
    },{passive:true});
  });
})();
