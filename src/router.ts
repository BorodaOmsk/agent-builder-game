import { useEffect, useState } from 'react';

/** Hash-роутинг: GitHub Pages не умеет SPA-fallback, а #/… работает на любом статическом хостинге. */
export type Route = { name: 'map' } | { name: 'level'; id: string } | { name: 'sandbox' } | { name: 'about' } | { name: 'glossary' } | { name: 'cheatsheet' } | { name: 'next' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  const [head, arg] = path.split('/');
  if (head === 'level' && arg) return { name: 'level', id: decodeURIComponent(arg) };
  if (head === 'sandbox') return { name: 'sandbox' };
  if (head === 'about') return { name: 'about' };
  if (head === 'glossary') return { name: 'glossary' };
  if (head === 'cheatsheet') return { name: 'cheatsheet' };
  if (head === 'next') return { name: 'next' };
  return { name: 'map' };
}

export function hrefOf(route: Route): string {
  switch (route.name) {
    case 'level':
      return `#/level/${encodeURIComponent(route.id)}`;
    case 'sandbox':
      return '#/sandbox';
    case 'about':
      return '#/about';
    case 'glossary':
      return '#/glossary';
    case 'cheatsheet':
      return '#/cheatsheet';
    case 'next':
      return '#/next';
    default:
      return '#/';
  }
}

export function navigate(route: Route): void {
  window.location.hash = hrefOf(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
