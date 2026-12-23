// テストページ用：プルダウンの選択肢を用意し、保存済みの設定で fill.js を実行する
(() => {
  const PREFS = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県',
    '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県',
    '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県',
    '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県',
    '大分県', '宮崎県', '鹿児島県', '沖縄県'];
  const add = (sel, list) => list.forEach(([v, t]) => sel.add(new Option(t, v)));
  const q = (s) => document.querySelector(s);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  add(q('[name=birth_y]'), range(1995, 2008).map((y) => [y, `${y}`]));
  add(q('[name=birth_m]'), range(1, 12).map((m) => [String(m).padStart(2, '0'), `${m}`]));
  add(q('[name=birth_d]'), range(1, 31).map((d) => [String(d).padStart(2, '0'), `${d}`]));
  add(q('#prefA'), PREFS.map((p, i) => [i + 1, p]));
  add(q('#d_pref'), PREFS.map((p, i) => [String(i + 1).padStart(2, '0'), p]));
  add(q('#d_hspref'), PREFS.map((p, i) => [String(i + 1).padStart(2, '0'), p]));
  add(q('[name=d_bd_y]'), range(1995, 2008).map((y) => [y, `${y}年`]));
  add(q('[name=d_bd_m]'), range(1, 12).map((m) => [m, `${m}月`]));
  add(q('[name=d_bd_d]'), range(1, 31).map((d) => [d, `${d}日`]));

  // パターンD：区分・頭文字を選ぶと学校一覧が遅れて読み込まれ、学校を選ぶと学部、学部を選ぶと学科が読み込まれる
  const SCHOOLS = { ま: ['〇〇大学', '△△大学'], と: ['東京大学'] };
  const clearOpts = (sel) => { sel.length = 1; };
  const loadSchools = () => {
    const sel = q('#d_school'); clearOpts(sel); clearOpts(q('#d_fac')); clearOpts(q('#d_dep'));
    const ini = q('#d_initial').value;
    if (!q('#d_type').value || !q('#d_estab').value || !ini) return;
    setTimeout(() => add(sel, (SCHOOLS[ini] || []).map((s, i) => [`S${i}`, s])), 700);
  };
  ['#d_type', '#d_estab', '#d_initial'].forEach((s) => q(s).addEventListener('change', loadSchools));
  q('#d_school').addEventListener('change', () => {
    clearOpts(q('#d_fac')); clearOpts(q('#d_dep'));
    setTimeout(() => add(q('#d_fac'), [['F1', '法学部'], ['F2', '経済学部']]), 600);
  });
  q('#d_fac').addEventListener('change', () => {
    clearOpts(q('#d_dep'));
    setTimeout(() => add(q('#d_dep'), [['D1', '経済学科'], ['D2', '経営学科']]), 600);
  });

  const SAMPLE = {
    profile: {
      lastName: '山田', firstName: '太郎', lastKana: 'ヤマダ', firstKana: 'タロウ',
      lastRoma: 'YAMADA', firstRoma: 'TARO', birthday: '2004-04-15', gender: '男性',
      mobile: '090-1234-5678', tel: '', email: 'taro.yamada@example.com', email2: 'taro.sub@example.com', mobileEmail: '',
      zip: '100-0005', pref: '東京都', city: '千代田区', street: '丸の内1-2-3', building: 'サンプルマンション101',
      university: '〇〇大学', faculty: '経済学部', department: '経済学科', graduation: '2027-03', bunri: '文系',
      schoolType: '大学', establishment: '私立', schoolInitial: 'ま', seminar: '〇〇ゼミ', club: 'テニスサークル',
      highSchoolPref: '神奈川県', highSchool: '〇〇高等学校',
    },
    custom: [],
    settings: { overwrite: true, highlight: true },
  };

  async function load() {
    if (window.chrome && chrome.storage && chrome.storage.local && window.Store) {
      const d = await Store.load();
      if (d.profile && Object.values(d.profile).some(Boolean)) {
        return { ...d, settings: { ...(d.settings || {}), overwrite: true } };
      }
    }
    return SAMPLE; // 未設定のときはサンプルデータで試す
  }

  async function run() {
    const d = await load();
    q('#result').textContent = '入力中…';
    const n = await window.__shukatsuFill(d.profile, d.custom, d.settings);
    q('#result').textContent = `${n} 項目を入力しました` + (d === SAMPLE ? '（未設定のためサンプルデータを使用）' : '');
    return n;
  }
  q('#run').addEventListener('click', run);
  q('#reset').addEventListener('click', () => {
    document.querySelectorAll('form').forEach((f) => f.reset());
    q('#result').textContent = '';
  });

  window.__TEST_SAMPLE = SAMPLE;
})();
