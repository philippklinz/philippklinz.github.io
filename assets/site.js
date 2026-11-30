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
  const menu = document.querySelector('.languages');
  if (!menu) return;
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  const updateLanguageLinks = () => {
    document.querySelectorAll('.language-link').forEach(link => {
      const destination = new URL(link.href);
      const version = destination.searchParams.get('v');
      destination.search = location.search;
      // Preserve the target build, even when the current URL has an older v.
      if (version) destination.searchParams.set('v', version);
      destination.hash = location.hash;
      link.href = destination.href;
    });
  };
  const hero = document.querySelector('.hero');
  const tablist = hero?.querySelector('.hero-tabs');
  const tabs = tablist ? [...tablist.querySelectorAll('[data-slide]')] : [];
  const panels = hero ? [...hero.querySelectorAll('.hero-panel')] : [];
  const slideIds = tabs.map(tab => tab.dataset.slide);
  const solo = document.querySelector('#orbit-only');
  const setSolo = enabled => {
    hero.hidden = enabled;
    document.body.classList.toggle('orbit-view-only', enabled);
    solo.setAttribute('aria-pressed', String(enabled));
  };
  if (hero && solo) {
    solo.hidden = false;
    solo.addEventListener('click', () => setSolo(!hero.hidden));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && hero.hidden && !event.defaultPrevented) {
        setSolo(false);
        solo.focus();
      }
    });
    document.querySelector('.brand').addEventListener('click', () => setSolo(false));
    document.querySelector('.skip-link').addEventListener('click', () => setSolo(false));
  }
  let activeSlide = 'profile';
  function slideFromURL() {
    const url = new URL(location.href);
    const anchor = url.hash.slice(1);
    if (slideIds.includes(anchor)) return anchor;
    const requested = url.searchParams.get('slide');
    return slideIds.includes(requested) ? requested : 'profile';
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
    updateLanguageLinks();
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
      panel.tabIndex = 0;
    });
    selectSlide(slideFromURL());
    hero.classList.add('is-enhanced');
    const restoreSlide = () => {
      if (solo && slideIds.includes(location.hash.slice(1))) setSolo(false);
      selectSlide(slideFromURL());
    };
    window.addEventListener('hashchange', restoreSlide);
    window.addEventListener('popstate', restoreSlide);
  }
  updateLanguageLinks();
  window.addEventListener('hashchange', updateLanguageLinks);
  window.addEventListener('popstate', updateLanguageLinks);
})();
