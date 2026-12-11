// Debug mode: open the game with ?debug in the URL.
const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const DEBUG = params.has('debug');
