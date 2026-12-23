// アイコンクリック / ショートカット / 右クリックメニューから自動入力を実行する
importScripts('storage.js');

const MENU_FILL = 'shukatsu-fill';
const MENU_OPTIONS = 'shukatsu-options';

chrome.runtime.onInstalled.addListener((details) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_FILL, title: 'このページに就活情報を入力', contexts: ['page', 'editable'] });
    chrome.contextMenus.create({ id: MENU_OPTIONS, title: '入力内容の設定を開く', contexts: ['action'] });
  });
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.action.onClicked.addListener((tab) => runFill(tab));

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'fill-form') runFill(tab);
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_FILL) runFill(tab);
  if (info.menuItemId === MENU_OPTIONS) chrome.runtime.openOptionsPage();
});

async function runFill(tab) {
  if (!tab || tab.id == null) return;
  const data = await Store.load();
  const { profile = {}, custom = [], settings = {} } = data;
  if (!Store.hasData(data)) {
    chrome.runtime.openOptionsPage();
    return;
  }

  try {
    const results = await inject(tab.id, true, profile, custom, settings)
      .catch(() => inject(tab.id, false, profile, custom, settings));
    const count = results.reduce((sum, r) => sum + (Number(r.result) || 0), 0);
    showBadge(tab.id, String(count), count > 0 ? '#1a7f37' : '#6e7781');
  } catch (e) {
    // chrome:// のページ、Chrome ウェブストアなどは拡張機能から操作できない
    console.warn('[就活オートフィル] 入力できませんでした:', e);
    showBadge(tab.id, '×', '#cf222e');
  }
}

async function inject(tabId, allFrames, profile, custom, settings) {
  const target = { tabId, allFrames };
  await chrome.scripting.executeScript({ target, files: ['fill.js'] });
  return chrome.scripting.executeScript({
    target,
    func: (p, c, s) => (window.__shukatsuFill ? window.__shukatsuFill(p, c, s) : 0),
    args: [profile, custom, settings],
  });
}

function showBadge(tabId, text, color) {
  chrome.action.setBadgeBackgroundColor({ tabId, color });
  chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }), 4000);
}
