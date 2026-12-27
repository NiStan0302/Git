(function initWebStorage(root) {
  function createBrowserAdapter(
    storage = root.localStorage,
    key = 'attendance-helper:v1'
  ) {
    return {
      get() {
        const value = storage.getItem(key);
        return value === null ? '' : value;
      },
      set(value) {
        storage.setItem(key, JSON.stringify(value));
      }
    };
  }

  const api = { createBrowserAdapter };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AttendanceWebStorage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
