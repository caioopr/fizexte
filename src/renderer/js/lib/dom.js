const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const $ = (selector, root = document) => root.querySelector(selector);

/** Escapes text for safe use inside HTML templates. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Renders `items` with `render` and joins the HTML, or returns `empty` when there are none. */
export const list = (items, render, empty = '') => (items.length ? items.map(render).join('') : empty);
