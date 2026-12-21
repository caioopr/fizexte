/** The main-process API exposed by src/preload/preload.js. */
export const api = window.fizexte;

/** Removes Electron's "Error invoking remote method …" prefix from IPC errors. */
export const errorMessage = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
