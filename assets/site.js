(() => {
  'use strict';
  // Deter simple address harvesters while retaining a readable no-JS fallback.
  document.querySelectorAll('[data-email]').forEach(element => {
    const address = atob(element.dataset.email);
    const link = document.createElement('a');
    link.href = `mailto:${address}`;
    link.textContent = address;
    element.replaceChildren(link);
  });
  for (const menu of document.querySelectorAll('.footer-menu')) {
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
    document.addEventListener('click', event => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  }
  const updateRouteLinks = () => {
    document.querySelectorAll('.language-link, [data-flight]').forEach(link => {
      const destination = new URL(link.href);
      destination.search = location.search;
      destination.hash = location.hash;
      if (link.dataset.flight) {
        destination.searchParams.set('scene', link.dataset.flight);
        if (!document.body.dataset.orbit || destination.hash.startsWith('#scene-')) destination.hash = `scene-${link.dataset.flight}`;
      }
      link.href = destination.href;
    });
  };
  window.addEventListener('orbitviewchange',updateRouteLinks);
  const hero = document.querySelector('#hud');
  const tablist = hero?.querySelector('.hero-tabs');
  const tabs = tablist ? [...tablist.querySelectorAll('[data-slide]')] : [];
  const panels = hero ? [...hero.querySelectorAll('.hero-panel')] : [];
  const slideIds = tabs.map(tab => tab.dataset.slide);
  const contentToggle = document.querySelector('#content-toggle');
  let activeSlide = 'profile';
  const readingArea = () => panels.find(panel => panel.id === activeSlide)?.querySelector('.file-body');
  function setContentVisible(visible) {
    if (!visible && hero.contains(document.activeElement)) contentToggle.focus({preventScroll:true});
    hero.toggleAttribute('inert', !visible);
    contentToggle.setAttribute('aria-expanded', String(visible));
    contentToggle.querySelector('.control-value').textContent = visible ? contentToggle.dataset.hide : contentToggle.dataset.show;
  }
  function changeVisibility(visible) {
    const url = new URL(location.href);
    if (visible) {
      window.dispatchEvent(new CustomEvent('orbitpanelopen', {detail:'content'}));
      for (const key of ['data','atlas','fact','trajectory']) url.searchParams.delete(key);
    }
    const offset = Math.round(readingArea()?.scrollTop || 0);
    url.searchParams.set('hud', visible ? 'on' : 'off');
    url.searchParams.delete('hud-y');
    if (!visible && offset > 0) url.searchParams.set('hud-y', String(offset));
    setContentVisible(visible);
    try { history.replaceState(history.state, '', url); } catch (_) {}
    updateRouteLinks();
  }
  function restoreVisibility(target) {
    const params = new URLSearchParams(location.search);
    const instrumentOpen = params.get('data') === 'on' || params.get('trajectory') === 'on';
    const visible = !instrumentOpen && (params.has('hud') ? params.get('hud') === 'on' : Boolean(target));
    setContentVisible(visible);
    // A language switch loads a new document; restore the hidden record there too.
    const offset = Number(params.get('hud-y'));
    const body = readingArea();
    if (!visible && body && Number.isSafeInteger(offset) && offset > 0) body.scrollTop = offset;
  }
  if (hero && contentToggle) {
    window.addEventListener('orbitpanelopen', event => {
      if (event.detail === 'instruments' && !hero.hasAttribute('inert')) changeVisibility(false);
    });
    contentToggle.hidden = false;
    contentToggle.addEventListener('click', () => changeVisibility(hero.hasAttribute('inert')));
    document.querySelector('.skip-link')?.addEventListener('click', event => {
      event.preventDefault();
      if (hero.hasAttribute('inert')) changeVisibility(true);
      document.querySelector('#main').focus();
    });
  }
  function selectSlide(id, writeURL = false) {
    activeSlide = slideIds.includes(id) ? id : 'profile';
    panels.forEach(panel => {
      const active = panel.id === activeSlide;
      panel.hidden = !active;
    });
    tabs.forEach(tab => {
      const active = tab.dataset.slide === activeSlide;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    if (writeURL) {
      const url = new URL(location.href);
      if (activeSlide === 'profile') url.searchParams.delete('slide');
      else url.searchParams.set('slide', activeSlide);
      url.hash = activeSlide;
      try { history.replaceState(null, '', url); } catch (_) {}
    }
    updateRouteLinks();
  }
  if (tabs.length && tabs.length === panels.length && slideIds.every(id => panels.some(panel => panel.id === id))) {
    tablist.setAttribute('role', 'tablist');
    const stacked = matchMedia('(max-width: 760px)');
    const orient = () => tablist.setAttribute('aria-orientation', stacked.matches ? 'horizontal' : 'vertical');
    stacked.addEventListener('change', orient);
    orient();
    tabs.forEach(tab => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', tab.dataset.slide);
      tab.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        selectSlide(tab.dataset.slide, true);
      });
      tab.addEventListener('keydown', event => {
        if (event.key === ' ') {
          event.preventDefault();
          selectSlide(tab.dataset.slide, true);
          return;
        }
        let index = tabs.indexOf(tab);
        if (event.key === 'ArrowRight' || (!stacked.matches && event.key === 'ArrowDown')) index = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft' || (!stacked.matches && event.key === 'ArrowUp')) index = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') index = 0;
        else if (event.key === 'End') index = tabs.length - 1;
        else return;
        event.preventDefault();
        selectSlide(tabs[index].dataset.slide, true);
        tabs[index].focus();
      });
    });
    panels.forEach(panel => {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', `tab-${panel.id}`);
      panel.querySelector('.file-body').tabIndex = 0;
    });
    hero.classList.add('is-enhanced');
    // The stacked index and translated footer labels can wrap. Measure the
    // surrounding controls; CSS fits the active record between them.
    const frame = hero.querySelector('.hero-panels');
    const footer = document.querySelector('.footer');
    const measureLayout = () => {
      const lead = frame.getBoundingClientRect().top - hero.getBoundingClientRect().top;
      const footerHeight = footer.getBoundingClientRect().height;
      hero.style.setProperty('--reader-lead', `${lead}px`);
      hero.style.setProperty('--footer-height', `${footerHeight}px`);
    };
    const hudResize = new ResizeObserver(measureLayout);
    hudResize.observe(hero.querySelector('.hud-caption'));
    hudResize.observe(tablist.parentElement);
    hudResize.observe(footer);
    measureLayout();
    const restoreSlide = () => {
      const url = new URL(location.href);
      const target = [url.hash.slice(1), url.searchParams.get('slide')]
        .map(id => id ? document.getElementById(id) : null)
        .find(el => el?.closest('.hero-panel'));
      selectSlide(target?.closest('.hero-panel').id);
      // Subsection links (#books, #interests) open and scroll the same reader.
      if (target && target.id !== activeSlide) {
        const body = readingArea();
        body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - parseFloat(getComputedStyle(body).paddingTop);
      }
      if (contentToggle) restoreVisibility(target);
    };
    restoreSlide();
    window.addEventListener('hashchange', restoreSlide);
    window.addEventListener('popstate', restoreSlide);
  } else {
    updateRouteLinks();
    window.addEventListener('hashchange', updateRouteLinks);
    window.addEventListener('popstate', updateRouteLinks);
  }
})();
