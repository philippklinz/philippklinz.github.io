// The atlas owns its page and almanac selection. Navigation instruments do
// not participate in this page list.
export function setupAtlasPager(panel,changed){
  const records=panel.querySelector('[data-records]'),nav=panel.querySelector('.atlas-nav');
  const label=nav.querySelector('[data-page-label]'),scroll=panel.querySelector('.atlas-content');
  const pad=n=>String(n).padStart(2,'0');
  let template,pages=[],facts=[],page=0,fact=0;
  function showFacts(){
    facts.forEach((f,i)=>{f.hidden=i!==fact;});
    records.querySelector('[data-fact-number]').textContent=`${pad(fact+1)} / ${pad(facts.length)}`;
  }
  function showPage(){
    pages.forEach((p,i)=>{p.hidden=i!==page;});
    label.textContent=`${pad(page+1)} / ${pad(pages.length)} · ${pages[page].dataset.title}`;
    scroll.scrollTop=0;
  }
  function step(delta){page=(page+delta+pages.length)%pages.length;showPage();changed();}
  nav.querySelector('[data-prev]').addEventListener('click',()=>step(-1));
  nav.querySelector('[data-next]').addEventListener('click',()=>step(1));
  records.addEventListener('click',e=>{
    if(e.target.closest('[data-next-fact]')){fact=(fact+1)%facts.length;showFacts();changed();}
  });
  return {
    show(on){records.hidden=nav.hidden=!on;},
    route(source,params){
      if(template!==source){
        template=source;records.replaceChildren(source.content.cloneNode(true));
        pages=[...records.querySelectorAll('[data-page]')];facts=[...records.querySelectorAll('[data-fact]')];
      }
      page=Math.max(0,pages.findIndex(p=>p.dataset.page===params.get('atlas')));
      fact=Math.max(0,facts.findIndex(f=>f.dataset.fact===params.get('fact')));
      showFacts();showPage();
    },
    save(params){
      if(page)params.set('atlas',pages[page].dataset.page);
      if(fact)params.set('fact',facts[fact].dataset.fact);
    }
  };
}
