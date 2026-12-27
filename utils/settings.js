(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceSettings = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function parseRatio(input) {
    const text = String(input).trim();
    if (!/^(?:100(?:\.0)?|\d{1,2}(?:\.\d)?)$/.test(text)) {
      return { ok: false, error: '请输入 0 到 100，最多一位小数' };
    }
    const value = Number(text);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return { ok: false, error: '请输入 0 到 100，最多一位小数' };
    }
    return { ok: true, value };
  }

  return { parseRatio };
});
