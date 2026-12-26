// One part of the page at a time. The links of a `nav` name the parts, and the address may name anything inside of them.
export const tabs = navs => {
  const groups = [...navs].map(nav => ({ links: [...nav.querySelectorAll('a')].filter(a => !a.hidden) }));
  const partOf = link => document.querySelector(link.hash);
  const open = (links, link) => {
    for (const other of links) {
      partOf(other).hidden = other !== link;
      if (other === link) other.setAttribute('aria-current', 'true'); else other.removeAttribute('aria-current');
    }
  };
  /** Opens every part that the place named by the address is in. */
  const follow = () => {
    const place = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    let found = false;
    for (const { links } of groups) {
      const link = place && links.find(x => partOf(x).contains(place));
      if (link) { open(links, link); found = true; }
    }
    if (found) place.scrollIntoView();
  };
  for (const { links } of groups) {
    open(links, links[0]);
    for (const link of links) link.addEventListener('click', event => {
      event.preventDefault();
      open(links, link);
      window.history.replaceState(null, '', link.hash);
      // what was scrolled away starts at its top
      if (partOf(link).getBoundingClientRect().top < 0) partOf(link).scrollIntoView();
    });
  }
  addEventListener('hashchange', follow);
  follow();
};
