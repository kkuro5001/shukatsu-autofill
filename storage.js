// 保存場所の切り替え（chrome.storage.local / chrome.storage.sync）をまとめたヘルパー。
// 「どちらを使うか」のフラグ useSync 自体は、常にこのPCの local に保存する。
const DATA_KEYS = ['profile', 'custom', 'settings'];

const Store = {
  async isSync() {
    const { useSync } = await chrome.storage.local.get('useSync');
    return !!useSync;
  },

  async area() {
    return (await this.isSync()) ? chrome.storage.sync : chrome.storage.local;
  },

  async load() {
    return (await this.area()).get(DATA_KEYS);
  },

  async save(data) {
    await (await this.area()).set(data);
  },

  hasData(d) {
    return !!d && (Object.values(d.profile || {}).some((v) => v && String(v).trim()) ||
      (d.custom || []).some((c) => c.value));
  },

  // 同期をオンにする。
  // preferRemote = true なら同期済み（他のPC）のデータを採用、false ならこのPCのデータで上書き。
  async enableSync(preferRemote) {
    const local = await chrome.storage.local.get(DATA_KEYS);
    const remote = await chrome.storage.sync.get(DATA_KEYS);
    const data = preferRemote && this.hasData(remote) ? remote : local;
    await chrome.storage.sync.set(data);
    await chrome.storage.local.set({ useSync: true });
    await chrome.storage.local.remove(DATA_KEYS); // 同期側に移したので、このPC用のコピーは消す
    return data;
  },

  // 同期をオフにする。同期側のデータは他のPCが使っているかもしれないので消さずに、このPCへコピーする。
  async disableSync() {
    const remote = await chrome.storage.sync.get(DATA_KEYS);
    await chrome.storage.local.set({ ...remote, useSync: false });
    return remote;
  },
};
