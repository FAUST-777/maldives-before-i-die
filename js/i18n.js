// 多語系：G.t('繁中原文', { 參數 })
//   key 就是繁體中文原文（找不到翻譯就直接顯示原文）；英文在 lang/en.js、簡中由 tools/i18n.js 自動轉出 lang/zh-CN.js
//   參數用 {名稱}，例如 G.t('第 {n} 天', { n: 3 })
window.G = window.G || {};
(function () {
const G = window.G;
G.LANGS = [{ id: 'zh-TW', n: '繁體中文' }, { id: 'zh-CN', n: '简体中文' }, { id: 'en', n: 'English' }, { id: 'ja', n: '日本語' }, { id: 'ko', n: '한국어' }];
G.I18N = G.I18N || {};
function detect() {
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  if (/^zh/i.test(nav)) return /(TW|HK|MO|Hant)/i.test(nav) ? 'zh-TW' : 'zh-CN';
  if (/^ja(?:-|$)/i.test(nav)) return 'ja';
  if (/^ko(?:-|$)/i.test(nav)) return 'ko';
  return 'en';
}
let lang = null;
try { lang = (JSON.parse(localStorage.getItem('maldives-settings')) || {}).lang; } catch (e) { /* 無痕模式 */ }
G.lang = G.LANGS.some(l => l.id === lang) ? lang : detect();
G.t = function (s, p) {
  if (s == null) return '';
  let r = G.lang === 'zh-TW' ? s : (G.I18N[G.lang] || {})[s];
  if (r == null) r = (G.lang === 'ja' || G.lang === 'ko' ? G.I18N.en?.[s] : null) ?? s;
  if (p) r = r.replace(/\{(\w+)\}/g, (m, k) => (p[k] == null ? m : p[k]));
  return r;
};
document.documentElement.lang = G.lang;
})();
