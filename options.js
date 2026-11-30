const PREFS = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県',
  '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県',
  '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県',
  '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県',
  '大分県', '宮崎県', '鹿児島県', '沖縄県'];

const SECTIONS = [
  {
    title: '氏名',
    fields: [
      { key: 'lastName', label: '姓', ph: '山田' },
      { key: 'firstName', label: '名', ph: '太郎' },
      { key: 'lastKana', label: 'セイ（カタカナ）', ph: 'ヤマダ', hint: 'ひらがな指定の欄には自動でひらがなに変換して入力します' },
      { key: 'firstKana', label: 'メイ（カタカナ）', ph: 'タロウ' },
      { key: 'lastRoma', label: '姓（ローマ字）', ph: 'YAMADA' },
      { key: 'firstRoma', label: '名（ローマ字）', ph: 'TARO' },
    ],
  },
  {
    title: '基本情報',
    fields: [
      { key: 'birthday', label: '生年月日', type: 'date' },
      { key: 'gender', label: '性別', type: 'select', options: ['', '男性', '女性', 'その他', '回答しない'] },
    ],
  },
  {
    title: '連絡先',
    fields: [
      { key: 'mobile', label: '携帯電話番号', type: 'tel', ph: '090-1234-5678', hint: 'ハイフン区切りで入力すると、3分割の欄にも対応できます' },
      { key: 'tel', label: '自宅電話番号', type: 'tel', ph: '03-1234-5678', hint: '空欄なら携帯番号を使います' },
      { key: 'email', label: 'メールアドレス', type: 'email', ph: 'taro.yamada@example.com', wide: true },
      { key: 'email2', label: 'メールアドレス2（サブ）', type: 'email', ph: 'taro.sub@example.com', wide: true, hint: '「メールアドレス2」「サブメール」「予備メール」などの欄に入力します。空欄なら何も入力しません' },
      { key: 'mobileEmail', label: '携帯メールアドレス', type: 'email', ph: '空欄ならメールアドレスを使います', wide: true },
    ],
  },
  {
    title: '現住所',
    fields: [
      { key: 'zip', label: '郵便番号', ph: '123-4567' },
      { key: 'pref', label: '都道府県', type: 'select', options: ['', ...PREFS] },
      { key: 'city', label: '市区町村', ph: '千代田区', wide: true },
      { key: 'street', label: '町名・番地', ph: '丸の内1-2-3', wide: true },
      { key: 'building', label: '建物名・部屋番号', ph: '〇〇マンション101', wide: true },
    ],
  },
  {
    title: '学歴',
    fields: [
      { key: 'schoolType', label: '学校区分', type: 'select', options: ['', '大学', '大学院', '短期大学', '高等専門学校', '専門学校'] },
      { key: 'establishment', label: '設置区分', type: 'select', options: ['', '国立', '公立', '私立'] },
      { key: 'university', label: '学校名', ph: '〇〇大学', hint: 'プルダウンの選択肢と同じ表記にしてください' },
      { key: 'schoolInitial', label: '学校名の頭文字（よみ）', ph: 'と', hint: '例：東京大学なら「と」。「た行」の選択肢にも対応' },
      { key: 'faculty', label: '学部・研究科', ph: '経済学部' },
      { key: 'department', label: '学科・専攻', ph: '経済学科' },
      { key: 'graduation', label: '卒業予定年月', type: 'month' },
      { key: 'bunri', label: '文理区分', type: 'select', options: ['', '文系', '理系'] },
      { key: 'seminar', label: 'ゼミ・研究室', ph: '〇〇ゼミ（マーケティング）', wide: true },
      { key: 'club', label: 'クラブ・サークル', ph: 'テニスサークル', wide: true },
    ],
  },
  {
    title: '出身高校',
    fields: [
      { key: 'highSchoolPref', label: '卒業高校の都道府県', type: 'select', options: ['', ...PREFS] },
      { key: 'highSchool', label: '高校名（またはその一部）', ph: '〇〇高等学校', hint: '「高校名の一部を入力して検索」の欄にも使われます' },
    ],
  },
];

const $ = (id) => document.getElementById(id);

function buildSections() {
  const root = $('sections');
  for (const sec of SECTIONS) {
    const card = document.createElement('section');
    card.className = 'card';
    card.innerHTML = `<h2>${sec.title}</h2>`;
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const f of sec.fields) {
      const wrap = document.createElement('div');
      wrap.className = 'field' + (f.wide ? ' wide' : '');
      const id = 'f_' + f.key;
      const label = document.createElement('label');
      label.htmlFor = id;
      label.textContent = f.label;
      wrap.appendChild(label);
      let input;
      if (f.type === 'select') {
        input = document.createElement('select');
        for (const o of f.options) {
          const opt = document.createElement('option');
          opt.value = o;
          opt.textContent = o || '（未選択）';
          input.appendChild(opt);
        }
      } else {
        input = document.createElement('input');
        input.type = f.type || 'text';
        if (f.ph) input.placeholder = f.ph;
      }
      input.id = id;
      input.dataset.key = f.key;
      wrap.appendChild(input);
      if (f.hint) {
        const s = document.createElement('small');
        s.textContent = f.hint;
        wrap.appendChild(s);
      }
      grid.appendChild(wrap);
    }
    card.appendChild(grid);
    root.appendChild(card);
  }
}

function addCustomRow(c = {}) {
  const list = $('customList');
  if (!list.children.length) {
    const head = document.createElement('div');
    head.className = 'custom-row custom-head';
    head.innerHTML = '<span>メモ（項目名）</span><span>キーワード</span><span>入力する値</span><span></span>';
    list.appendChild(head);
  }
  const row = document.createElement('div');
  row.className = 'custom-row';
  row.innerHTML = `
    <input type="text" class="c-label" placeholder="TOEIC">
    <input type="text" class="c-kw" placeholder="TOEIC, toeic_score">
    <input type="text" class="c-value" placeholder="800">
    <button type="button" class="del" title="削除">削除</button>`;
  row.querySelector('.c-label').value = c.label || '';
  row.querySelector('.c-kw').value = c.keywords || '';
  row.querySelector('.c-value').value = c.value || '';
  row.querySelector('.del').addEventListener('click', () => {
    row.remove();
    if (list.children.length === 1) list.innerHTML = '';
  });
  list.appendChild(row);
}

function collect() {
  const profile = {};
  document.querySelectorAll('[data-key]').forEach((el) => { profile[el.dataset.key] = el.value.trim(); });
  const custom = [...document.querySelectorAll('#customList .custom-row:not(.custom-head)')]
    .map((r) => ({
      label: r.querySelector('.c-label').value.trim(),
      keywords: r.querySelector('.c-kw').value.trim(),
      value: r.querySelector('.c-value').value.trim(),
    }))
    .filter((c) => c.keywords || c.value || c.label);
  const settings = { overwrite: $('overwrite').checked, highlight: $('highlight').checked };
  return { profile, custom, settings };
}

function apply({ profile = {}, custom = [], settings = {} }) {
  document.querySelectorAll('[data-key]').forEach((el) => { el.value = profile[el.dataset.key] || ''; });
  $('customList').innerHTML = '';
  custom.forEach(addCustomRow);
  $('overwrite').checked = !!settings.overwrite;
  $('highlight').checked = settings.highlight !== false;
}

let statusTimer;
function flash(msg, color, ms) {
  const s = $('status');
  s.textContent = msg;
  s.style.color = color || '';
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { s.textContent = ''; }, ms || 3000);
}

let dirty = false; // 未保存の変更があるか

async function save() {
  try {
    await Store.save(collect());
    dirty = false;
    flash((await Store.isSync()) ? '保存しました（同期されます）' : '保存しました');
  } catch (e) {
    const msg = /QUOTA/i.test(String(e && e.message))
      ? '同期の容量制限を超えたため保存できませんでした。カスタム項目を減らすか、同期をオフにしてください'
      : '保存に失敗しました：' + (e && e.message);
    flash(msg, '#cf222e', 8000);
  }
}

function showSyncState(on) {
  $('useSync').checked = on;
  $('syncState').textContent = on
    ? '現在の保存先：Googleアカウント（同期中）'
    : '現在の保存先：このPCのChromeだけ';
}

// 同期をオンにするとき、他のPCのデータがすでにあれば、どちらを使うか選んでもらう
function askConflict() {
  return new Promise((resolve) => {
    const dlg = $('conflictDialog');
    dlg.onclose = () => resolve(dlg.returnValue || 'cancel');
    dlg.returnValue = '';
    dlg.showModal();
  });
}

async function toggleSync() {
  const sw = $('useSync');
  const on = sw.checked;
  sw.disabled = true;
  try {
    if (on) {
      await chrome.storage.local.set(collect()); // 画面上の未保存分も含めて、このPCのデータを確定
      const local = collect();
      const remote = await chrome.storage.sync.get(DATA_KEYS);
      let preferRemote = true;
      const same = JSON.stringify([local.profile, local.custom]) ===
        JSON.stringify([remote.profile || {}, remote.custom || []]);
      if (Store.hasData(remote) && Store.hasData(local) && !same) {
        const choice = await askConflict();
        if (choice === 'cancel') { showSyncState(false); return; }
        preferRemote = choice === 'remote';
      }
      apply(await Store.enableSync(preferRemote));
      dirty = false;
      flash('同期をオンにしました');
    } else {
      apply(await Store.disableSync());
      dirty = false;
      flash('同期をオフにしました（このPCに保存します）');
    }
    showSyncState(on);
  } catch (e) {
    showSyncState(!on);
    flash('切り替えに失敗しました：' + (e && e.message), '#cf222e', 8000);
  } finally {
    sw.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  buildSections();
  apply(await Store.load());
  showSyncState(await Store.isSync());

  $('form').addEventListener('input', (e) => { if (e.target.id !== 'useSync') dirty = true; });
  $('useSync').addEventListener('change', toggleSync);

  // 他のPCで変更された内容が同期されてきたら、未保存の編集がなければ画面に反映する
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'sync' || !(await Store.isSync())) return;
    if (!DATA_KEYS.some((k) => k in changes)) return;
    const data = await Store.load();
    if (JSON.stringify(data) === JSON.stringify(collect())) return;
    if (dirty) {
      flash('他のPCで内容が更新されました（保存すると、この画面の内容で上書きします）', '#9a6700', 8000);
    } else {
      apply(data);
      flash('他のPCでの変更を反映しました');
    }
  });

  $('addCustom').addEventListener('click', () => addCustomRow());
  $('save').addEventListener('click', save);
  $('form').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); }
  });

  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(collect(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'shukatsu-autofill.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      apply(data);
      await save();
      flash('読み込んで保存しました');
    } catch {
      flash('読み込みに失敗しました（JSONの形式を確認してください）', '#cf222e');
    }
    e.target.value = '';
  });
});
