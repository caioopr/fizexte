export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const clamp01 = (value) => Math.max(0, Math.min(1, value || 0));
