const { createStore } = require('../../utils/storage');
const { parseRatio } = require('../../utils/settings');

Page({
  data: {
    ratioText: '30',
    error: '',
    storageError: ''
  },

  onLoad() {
    const result = createStore().load();
    if (!result.ok) {
      this.setData({ storageError: result.error });
      return;
    }
    this.state = result.state;
    this.setData({ ratioText: String(result.state.settings.targetRatio) });
  },

  onRatioInput(event) {
    this.setData({ ratioText: event.detail.value, error: '' });
  },

  saveRatio() {
    if (!this.state) return;
    const parsed = parseRatio(this.data.ratioText);
    if (!parsed.ok) {
      this.setData({ error: parsed.error });
      return;
    }
    const nextState = {
      ...this.state,
      settings: { ...this.state.settings, targetRatio: parsed.value }
    };
    const saved = createStore().save(nextState);
    if (!saved.ok) {
      this.setData({ storageError: saved.error });
      return;
    }
    this.state = nextState;
    wx.showToast({ title: '已保存', icon: 'success' });
    const pages = getCurrentPages();
    const previousPage = pages[pages.length - 2];
    if (previousPage && previousPage.route === 'pages/index/index') previousPage.loadAndRender();
    wx.navigateBack();
  },

  resetRatio() {
    this.setData({ ratioText: '30', error: '' });
  }
});
