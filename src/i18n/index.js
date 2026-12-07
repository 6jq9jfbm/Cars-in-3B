import zh from './zh.js?v=0.3.2';
import en from './en.js?v=0.3.2';

const DICTS = { zh, en };

export function createTranslator(getLang) {
  return function t(key, vars = {}) {
    const lang = getLang();
    const dict = DICTS[lang] || DICTS.zh;
    const parts = key.split('.');
    let cur = dict;
    for (const p of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
        cur = cur[p];
      } else {
        cur = null;
        break;
      }
    }
    if (typeof cur !== 'string') return key;
    return cur.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
  };
}
