/**
 * Build an internal link that works both at the site root (localhost, own domain)
 * and in a sub-folder (GitHub Pages: https://user.github.io/livezero/).
 * The base comes from `base` in astro.config.mjs.
 */
export function url(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
