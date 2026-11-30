// ページ内のフォーム項目を判定して、登録済みのプロフィールを入力する。
// background.js から全フレームに注入され、window.__shukatsuFill(profile, custom, settings) で呼ばれる。
// 戻り値は入力した項目数。
(() => {
  if (window.__shukatsuFill) return;

  const CONTROL = 'input, select, textarea';
  const SKIP_TYPES = new Set([
    'hidden', 'password', 'file', 'submit', 'button', 'image', 'reset',
    'checkbox', 'range', 'color', 'search',
  ]);

  // ---------- 文字列ユーティリティ ----------
  const clip = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const norm = (s) => (s == null ? '' : String(s)).normalize('NFKC').toLowerCase().replace(/[\s　]+/g, '');
  const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const toFull = (s) => s.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xFEE0)).replace(/ /g, '　');
  const toHalfAscii = (s) => s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');

  const FULL_KANA = 'ァアィイゥウェエォオカキクケコサシスセソタチッツテトナニヌネノハヒフヘホマミムメモャヤュユョヨラリルレロワヲンー・「」。、';
  const HALF_KANA = 'ｧｱｨｲｩｳｪｴｫｵｶｷｸｹｺｻｼｽｾｿﾀﾁｯﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓｬﾔｭﾕｮﾖﾗﾘﾙﾚﾛﾜｦﾝｰ･｢｣｡､';
  function toHalfKana(s) {
    let out = '';
    for (const c of toKata(s).normalize('NFD')) {
      const i = FULL_KANA.indexOf(c);
      if (i >= 0) out += HALF_KANA[i];
      else if (c === '゙') out += 'ﾞ';
      else if (c === '゚') out += 'ﾟ';
      else if (c === '　') out += ' ';
      else out += c;
    }
    return out;
  }

  // ---------- 要素の周辺テキストを集める ----------
  function textOf(node) {
    if (!node) return '';
    const clone = node.cloneNode(true);
    if (clone.querySelectorAll) clone.querySelectorAll('select, option, script, style').forEach((n) => n.remove());
    return clip(clone.textContent);
  }

  // 要素の直前にあるテキスト（例: 「姓 <input>」「名 <input>」）
  function nearText(el) {
    let node = el;
    for (let depth = 0; depth < 2 && node; depth++) {
      let out = '';
      let sib = node.previousSibling;
      while (sib) {
        if (sib.nodeType === 1 && (sib.matches(CONTROL) || sib.querySelector(CONTROL))) break;
        const t = clip(sib.nodeType === 1 ? textOf(sib) : sib.textContent);
        if (t) out = t + ' ' + out;
        if (out.length > 30) break;
        sib = sib.previousSibling;
      }
      out = out.trim();
      if (out) return out.slice(-30);
      const p = node.parentElement;
      if (!p || p.querySelectorAll(CONTROL).length > 1) break;
      node = p;
    }
    return '';
  }

  // 項目見出し（表の th、dl の dt、fieldset の legend、直前の見出し要素など）
  function contextText(start) {
    const parts = [];
    const tr = start.closest('tr');
    if (tr) {
      const th = [...tr.children].find((c) => c.tagName === 'TH' && !c.contains(start));
      if (th) parts.push(textOf(th));
      else if (tr.cells && tr.cells.length > 1 && !tr.cells[0].contains(start)) parts.push(textOf(tr.cells[0]));
    }
    const dd = start.closest('dd');
    if (dd) {
      let p = dd.previousElementSibling;
      while (p && p.tagName !== 'DT') p = p.previousElementSibling;
      if (p) parts.push(textOf(p));
    }
    const fs = start.closest('fieldset');
    if (fs) {
      const lg = fs.querySelector('legend');
      if (lg) parts.push(textOf(lg));
    }
    if (!parts.length) {
      let a = start;
      for (let i = 0; i < 5 && a && a !== document.body; i++) {
        const p = a.previousElementSibling;
        if (p && !p.matches(CONTROL) && !p.querySelector(CONTROL)) {
          const t = textOf(p);
          if (t && t.length <= 40) { parts.push(t); break; }
        }
        a = a.parentElement;
      }
    }
    return parts.join(' ').slice(0, 80);
  }

  function ownText(el) {
    const parts = [];
    if (el.labels) for (const l of el.labels) parts.push(textOf(l));
    const lb = el.getAttribute('aria-labelledby');
    if (lb) lb.split(/\s+/).forEach((id) => parts.push(textOf(document.getElementById(id))));
    parts.push(el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('title'));
    parts.push(nearText(el));
    return parts.filter(Boolean).join(' ');
  }

  function attrList(el) {
    return ['name', 'id', 'autocomplete', 'formcontrolname', 'ng-model', 'v-model', 'data-name', 'data-field']
      .map((a) => el.getAttribute(a))
      .filter(Boolean)
      .map((s) => s.toLowerCase());
  }

  function describe(el, ctxStart) {
    const own = ownText(el);
    const ctx = contextText(ctxStart || el);
    return { own, ctx, nOwn: norm(own), nCtx: norm(ctx), attrs: attrList(el), raw: (own + ' ' + ctx).normalize('NFKC') };
  }

  // ---------- 項目判定ルール ----------
  const KANA_RE = /フリガナ|ふりがな|カナ|かな|ヨミ|よみがな|furigana|kana|^セイ|^メイ|^せい$|^めい$/;
  const KANA_ATTR = /kana|furi|yomi/;
  const ROMA_RE = /ローマ字|英字|アルファベット|英語表記|romaji|alphabet/;
  const ROMA_ATTR = /roma|alpha|english|(^|_)en$/;

  // key:null は「入力しない」ルール（住所カナなど、誤入力しやすいもの）
  const RULES = [
    { key: null,
      label: /(住所|大学|学校|学部|学科|専攻|市区町村|番地|建物|研究科).*(カナ|かな)|(カナ|かな|フリガナ|ふりがな).*(住所|大学|学校|学部|学科|市区町村|番地|建物)/,
      attr: /(addr|city|street|school|univ|college|faculty|gakubu|gakka|dept).*(kana|furi|yomi)|(kana|furi|yomi).*(addr|city|street|school|univ|college|faculty|gakubu|gakka|dept)/ },
    { key: 'highSchoolPref', label: /(高校|高等学校|出身校).*(都道府県|所在地)|(都道府県|所在地).*(高校|高等学校)/,
      attr: /(high|hs|koko).*pref|pref.*(high|hs|koko)/ },
    { key: 'highSchool', label: /高校|高等学校|出身校/, attr: /high_?school|koko(u)?_?(name|mei)|hs_?name/ },
    { key: 'schoolType', label: /学校区分|学校種別|学校種類|学校の種類|学歴区分|在籍区分/,
      attr: /school_?(kbn|kubun|type|kind|syubetsu)|gakko_?(kbn|kubun|type)/ },
    { key: 'establishment', label: /設置区分|設置者|国公私|国立.*私立/, attr: /setti|secchi|establish|kokushi|kokkoushi/ },
    { key: 'schoolInitial', label: /頭文字|イニシャル|五十音|50音|先頭文字|最初の文字/, attr: /initial|kashira|atama|gojuon/ },
    { key: 'seminar', label: /ゼミ|研究室/, attr: /semi|zemi|labo?([^a-z]|$)/ },
    { key: 'club', label: /クラブ|サークル|部活/, attr: /club|circle|bukatsu/ },
    { key: 'mobileEmail', label: /(携帯|モバイル|スマホ|mobile).*(メール|mail)/, attr: /(mobile|keitai|cell)[_-]?mail|mail[_-]?(mobile|keitai)/ },
    { key: 'email2', label: /(メール|mail)(アドレス|address)?[(]?(2|ii)(?!\d)|(メール|mail).*(サブ|予備)|(サブ|予備|第2|第二|2つ目).*(メール|mail)/, not: /配信|マガジン/,
      attr: /e?mail[_-]?0?2$|sub[_-]?e?mail|e?mail[_-]?sub|yobi[_-]?mail/ },
    { key: 'email', label: /メール|e-?mail|mail/, not: /配信|マガジン|受信設定|受け取|希望/,
      attr: /mail/, notAttr: /magazine|merumaga|haishin/ },
    { key: 'gender', label: /性別|gender|^sex/, attr: /gender|(^|[^a-z])sex|seibetsu|seibetu/ },
    { key: 'birthday', label: /生年月日|誕生日|birth|生まれ/, attr: /birth|bday|tanjo|seinengappi|seinen/ },
    { key: 'zip', label: /郵便番号|〒|postal|zip|postcode/, attr: /zip|postal|post_?(code|no|num)|yubin|yuubin|^post\d?$|postcode/ },
    { key: 'pref', label: /都道府県/, attr: /pref|todofuken|todouhuken|address-level1/ },
    { key: 'city', label: /市区町村|市町村|市区郡|区市町村/, attr: /city|shiku|address-level2|addr(ess)?[_-]?1$/ },
    { key: 'street', label: /番地|町名|町域|丁目/, attr: /street|banchi|town|chome|addr(ess)?[_-]?2$|address-line1/ },
    { key: 'building', label: /建物|マンション|ビル|アパート|部屋番号|号室/, attr: /build|tatemono|apart|room|addr(ess)?[_-]?3$|address-line2/ },
    { key: 'address', label: /住所|所在地|address/, not: /メール|mail|大学|学校/, attr: /addr/, notAttr: /mail/ },
    { key: 'mobile', label: /携帯|モバイル|mobile|cell|スマホ/, not: /メール|mail/, attr: /mobile|keitai|cell|(^|[^a-z])mob/, notAttr: /mail/ },
    { key: 'tel', label: /電話|tel|phone/, attr: /tel|phone|denwa/, notAttr: /hotel|intel/ },
    { key: 'kana', label: KANA_RE, not: /学校|大学/, attr: KANA_ATTR },
    { key: 'roma', label: ROMA_RE, attr: ROMA_ATTR },
    { key: 'facultyDept', label: /学部.*(学科|専攻)|研究科.*専攻/ },
    { key: 'graduation', label: /卒業(予定|見込)?(年月|年度|年|時期|月)|卒業予定|卒業見込|graduat/, attr: /grad|sotsugyo|sotugyo/ },
    { key: 'university', label: /大学名|学校名|大学|学校|university|college|school/,
      not: /区分|種別|種類|分類|系統|年|月|所在|学部|学科|専攻|研究科|高校|中学/,
      attr: /school|univ|college|daigaku|gakko|gakkou/,
      notAttr: /kana|furi|yomi|faculty|gakubu|dept|gakka|major|pref|kubun|type|kind|grad|year|month|high/ },
    { key: 'faculty', label: /学部|研究科|faculty/, not: /学科|専攻|区分|系統/, attr: /faculty|gakubu|undergrad/ },
    { key: 'department', label: /学科|専攻|コース|department|major/, not: /区分|系統/, attr: /depart|dept|gakka|major|senko|senkou|course/ },
    { key: 'bunri', label: /文理|文系|理系/, attr: /bunri/ },
    { key: 'name', label: /氏名|姓名|お名前|名前|^姓|^名|^last|^first|^family|^given|name/,
      not: /大学|学校|学部|学科|会社|企業|団体|ユーザ|user|ニックネーム|nick|保護者|ファイル|file/,
      attr: /(^|[^a-z])(full|last|first|family|given|l|f)?[_-]?name([^a-z]|$)|shimei|simei|seimei|onamae|^(sei|mei)([_\-[\d]|$)|[_-](sei|mei)$|family-name|given-name/,
      notAttr: /school|univ|college|faculty|gakubu|gakka|company|corp|kana|furi|yomi|roma|user|login|nick|file|mail|pref|city|zip|dept|major|addr/ },
  ];

  const EMAIL_KEYS = ['email', 'email2', 'mobileEmail'];

  const hitLabel = (r, t) => r.label && t && r.label.test(t) && !(r.not && r.not.test(t));
  const hitAttr = (r, attrs) => r.attr && attrs.some((a) => r.attr.test(a)) && !(r.notAttr && attrs.some((a) => r.notAttr.test(a)));

  function customHit(c, text) {
    return (c.kw || []).some((k) => k && text.includes(k));
  }

  // 1) 項目自身のラベル → 2) name/id 属性 → 3) 行見出し → 4) input の type の順に判定
  function classify(el, d, customs) {
    const attrStr = d.attrs.join(' ');
    const passes = [
      { custom: (c) => customHit(c, d.nOwn), rule: (r) => hitLabel(r, d.nOwn) },
      { custom: (c) => customHit(c, attrStr), rule: (r) => hitAttr(r, d.attrs) },
      { custom: (c) => customHit(c, d.nCtx), rule: (r) => hitLabel(r, d.nCtx) },
    ];
    let key;
    for (const p of passes) {
      const c = customs.find(p.custom);
      if (c) return c.id;
      const r = RULES.find(p.rule);
      if (r) { key = r.key; break; }
    }
    if (key === undefined) {
      if (el.type === 'email') key = 'email';
      else if (el.type === 'tel') key = 'tel';
      else if (el.type === 'date' && /生|birth/.test(d.nCtx)) key = 'birthday';
    }
    // 見出しが「フリガナ」で項目ラベルが「姓」「名」の場合などを補正
    if (key === 'name') {
      if (KANA_RE.test(d.nCtx) || d.attrs.some((a) => KANA_ATTR.test(a))) key = 'kana';
      else if (ROMA_RE.test(d.nCtx) || d.attrs.some((a) => ROMA_ATTR.test(a))) key = 'roma';
    }
    if (['name', 'kana', 'roma'].includes(key)) key = subName(key, d) || key;
    // 「確認用」「再入力」の欄は、直前のメール欄と同じものを入れる（後で決定）
    if (EMAIL_KEYS.includes(key) &&
      (/確認|再入力|再度|もう一度|2回目|confirm/.test(d.nOwn + d.nCtx) ||
        d.attrs.some((a) => /conf|check|again|re[_-]?enter|retype|verify|kakunin/.test(a)))) {
      key = 'emailConfirm';
    }
    return key || null;
  }

  // 氏名系を姓 / 名に振り分け（判定できなければ並び順で振り分ける）
  function subName(key, d) {
    const t = d.nOwn.replace(/氏名|姓名|お名前|名前|フリガナ|ふりがな|カナ|かな|ローマ字|英字/g, '');
    const lastL = /姓|苗字|名字|セイ|せい|last|family|surname/.test(t);
    const firstL = /名|メイ|めい|first|given/.test(t);
    let side = lastL !== firstL ? (lastL ? 'last' : 'first') : null;
    if (!side) {
      const lastA = d.attrs.some((a) => /sei|last|family|myoji|surname|^l_?name|1\]?$/.test(a));
      const firstA = d.attrs.some((a) => /mei|first|given|^f_?name|2\]?$/.test(a));
      if (lastA !== firstA) side = lastA ? 'last' : 'first';
    }
    if (!side) return null;
    const base = { name: 'Name', kana: 'Kana', roma: 'Roma' }[key];
    return side + base;
  }

  // ---------- 値の組み立て ----------
  function splitNum(s, kind) {
    s = (s || '').normalize('NFKC').trim();
    if (!s) return [];
    if (/[-‐−ー―]/.test(s)) return s.split(/[-‐−ー―]/).map((x) => x.trim()).filter(Boolean);
    const d = s.replace(/\D/g, '');
    if (kind === 'zip' && d.length === 7) return [d.slice(0, 3), d.slice(3)];
    if (kind === 'tel' && d.length === 11) return [d.slice(0, 3), d.slice(3, 7), d.slice(7)];
    return [d];
  }

  // 複数欄に分かれる項目（姓/名、電話 3 分割、生年月日 年/月/日 など）
  function composite(key, P) {
    switch (key) {
      case 'name': return { parts: [P.lastName, P.firstName], sep: '　' };
      case 'kana': return { parts: [P.lastKana, P.firstKana], sep: '　' };
      case 'roma': return { parts: [P.lastRoma, P.firstRoma], sep: ' ' };
      case 'birthday': return { parts: (P.birthday || '').split('-'), kind: 'date' };
      case 'graduation': return { parts: (P.graduation || '').split('-'), kind: 'month' };
      case 'zip': return { parts: splitNum(P.zip, 'zip'), kind: 'num' };
      case 'tel': return { parts: splitNum(P.tel || P.mobile, 'tel'), kind: 'num' };
      case 'mobile': return { parts: splitNum(P.mobile || P.tel, 'tel'), kind: 'num' };
      case 'address': return { parts: [P.city, P.street, P.building], kind: 'address' };
      default: return null;
    }
  }

  function joined(comp, el) {
    const p = comp.parts.filter(Boolean);
    if (!p.length) return '';
    switch (comp.kind) {
      case 'date': {
        const [y, m, d] = comp.parts;
        if (!y || !m || !d) return '';
        if (el.type === 'date') return `${y}-${m}-${d}`;
        if (el.maxLength === 8) return `${y}${m}${d}`;
        return `${y}/${m}/${d}`;
      }
      case 'month': {
        const [y, m] = comp.parts;
        if (!y || !m) return '';
        if (el.type === 'month') return `${y}-${m}`;
        return `${y}/${m}`;
      }
      case 'num': {
        const full = p.join('-');
        const ph = el.getAttribute('placeholder') || '';
        const noHyphen = el.type === 'number' ||
          (el.maxLength > 0 && el.maxLength < full.length) ||
          (/\d{3,}/.test(ph) && !/[-‐−ー]/.test(ph));
        return noHyphen ? p.join('') : full;
      }
      case 'address': {
        const [c, s, b] = comp.parts;
        return ((c || '') + (s || '') + (b ? ' ' + b : '')).trim();
      }
      default: return p.join(comp.sep || '');
    }
  }

  // select の候補文字列（年月や性別などは表記ゆれを用意）
  const ROWS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'やゆよ', 'らりるれろ', 'わをん'];
  function initialCands(v) {
    const c = toHira(String(v).normalize('NFKC').trim()).normalize('NFD')[0];
    if (!c) return [v];
    const row = ROWS.find((r) => r.includes(c));
    const head = row ? row[0] : c;
    return [v, c, toKata(c), head + '行', toKata(head) + '行', c.toUpperCase()];
  }

  function selectCands(key, v, P) {
    if (key === 'gender') return genderCands(v);
    if (key === 'schoolInitial') return initialCands(v);
    if (key === 'establishment') {
      if (/国立/.test(v)) return ['国立', '国公立', '国立大学'];
      if (/公立/.test(v)) return ['公立', '国公立', '公立大学'];
      if (/私立/.test(v)) return ['私立', '私立大学'];
    }
    if (key === 'graduation' && P.graduation) {
      const [y, m] = P.graduation.split('-');
      return [`${y}年${+m}月`, `${y}年${m}月`, `${y}/${m}`, `${y}-${m}`, `${y}${m}`, `${y}年`, y];
    }
    if (key === 'birthday' && P.birthday) {
      const [y, m, d] = P.birthday.split('-');
      return [P.birthday, `${y}/${m}/${d}`, `${y}年${+m}月${+d}日`];
    }
    return [v];
  }

  function genderCands(v) {
    const n = norm(v);
    if (/男|male/.test(n) && !/female/.test(n)) return ['男性', '男', 'male', 'man', 'm'];
    if (/女|female/.test(n)) return ['女性', '女', 'female', 'woman', 'f'];
    if (/その他|other/.test(n)) return ['その他', 'other'];
    if (/回答しない|無回答/.test(n)) return ['回答しない', '答えない', '無回答', '回答を控える'];
    return [v];
  }

  function valueOf(key, P, customs) {
    if (key.startsWith('custom:')) {
      const c = customs.find((x) => x.id === key);
      return c ? c.value : '';
    }
    if (key === 'email') return P.email || P.mobileEmail || '';
    if (key === 'mobileEmail') return P.mobileEmail || P.email || '';
    if (key === 'facultyDept') return [P.faculty, P.department].filter(Boolean).join(' ');
    return P[key] || '';
  }

  // ---------- 入力処理 ----------
  function pickOption(options, cands) {
    const opts = options.filter((o) => o.v !== '' && !o.disabled);
    const cs = cands.map(norm).filter(Boolean);
    for (const c of cs) {
      const o = opts.find((x) => x.t === c || x.v === c);
      if (o) return o;
    }
    for (const c of cs) {
      if (!/^\d+$/.test(c)) continue;
      const re = new RegExp(`(^|\\D)0*${+c}(\\D|$)`);
      const o = opts.find((x) => re.test(x.t)) ||
        (c.length >= 4 ? opts.find((x) => /^\d+$/.test(x.v) && +x.v === +c) : null);
      if (o) return o;
    }
    let best = null; let bestScore = 0;
    for (const c of cs) {
      if (/^\d+$/.test(c) || (c.length < 2 && /^[\x00-\x7f]+$/.test(c))) continue;
      for (const o of opts) {
        if (!o.t) continue;
        let s = 0;
        if (o.t.includes(c)) s = 3;
        else if (o.t.length >= 2 && c.startsWith(o.t)) s = 2;
        else if (o.t.length >= 2 && c.includes(o.t)) s = 1;
        if (s > bestScore) { best = o; bestScore = s; }
      }
      if (best) return best;
    }
    return null;
  }

  function fire(el, types) {
    for (const t of types) el.dispatchEvent(new Event(t, { bubbles: t !== 'blur' }));
  }

  function setText(el, v) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, v); // React 等のフレームワークでも値が反映されるようにネイティブ setter を使う
    fire(el, ['input', 'change', 'blur']);
  }

  function setSelect(el, cands) {
    const opts = [...el.options].map((o, i) => ({ i, t: norm(o.text), v: norm(o.value), disabled: o.disabled }));
    const o = pickOption(opts, cands);
    if (!o) return false;
    if (el.selectedIndex === o.i) return true;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(el, el.options[o.i].value);
    el.selectedIndex = o.i;
    fire(el, ['input', 'change']);
    return true;
  }

  function transform(key, v, d) {
    const raw = d.raw;
    const own = d.own.normalize('NFKC');
    if (/^(last|first)?kana$/i.test(key)) {
      if (/半角(カナ|カタカナ)/.test(raw)) return toHalfKana(v);
      if (/カナ|フリガナ|カタカナ|セイ|メイ/.test(raw)) return toKata(v);
      if (/ふりがな|ひらがな|かな|せい|めい/.test(raw)) return toHira(v);
      return v;
    }
    if (['email', 'email2', 'mobileEmail', 'zip', 'tel', 'mobile', 'birthday', 'graduation'].includes(key)) return v;
    if (/全角/.test(own) || (/全角/.test(raw) && !/半角/.test(raw))) return toFull(v);
    if (/半角/.test(own) && /^(city|street|building|address|(last|first)?roma)$/i.test(key)) return toHalfAscii(v);
    return v;
  }

  function isFilled(el) {
    if (el.tagName === 'SELECT') return el.selectedIndex > 0 && el.value !== '';
    return el.value.trim() !== '';
  }

  function isShown(el) {
    if (el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden') return true;
    // カスタムUIで本体が隠されている select / radio は親が見えていれば対象にする
    if (el.tagName === 'SELECT' || el.type === 'radio') {
      const p = el.parentElement;
      return !!p && p.getClientRects().length > 0;
    }
    return false;
  }

  function usable(el) {
    if (el.disabled || el.readOnly) return false;
    if (el.tagName === 'INPUT' && SKIP_TYPES.has((el.type || 'text').toLowerCase())) return false;
    return isShown(el);
  }

  function highlight(el, on) {
    if (!on) return;
    const prev = el.style.outline;
    el.style.outline = '2px solid #f0a500';
    setTimeout(() => { el.style.outline = prev; }, 2500);
  }

  function radioLabel(r) {
    let t = r.labels && r.labels.length ? [...r.labels].map(textOf).join(' ') : '';
    if (!t) {
      let n = r.nextSibling;
      while (n && !t) {
        if (n.nodeType === 1 && (n.matches(CONTROL) || n.querySelector(CONTROL))) break;
        t = clip(n.textContent);
        n = n.nextSibling;
      }
    }
    return t;
  }

  function commonAncestor(nodes) {
    let a = nodes[0].parentElement;
    while (a && !nodes.every((n) => a.contains(n))) a = a.parentElement;
    return a || document.body;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 選択肢が後から読み込まれるプルダウン（学校区分 → 学校名 → 学部 → 学科 など）に対応するため、
  // 入力 → 待機 → 未入力分を再入力 を、ページの変化が止まるまで繰り返す。
  window.__shukatsuFill = async function (P, customRaw, settings) {
    P = P || {};
    settings = settings || {};
    const overwrite = !!settings.overwrite;
    const hl = settings.highlight !== false;
    const customs = (customRaw || [])
      .map((c, i) => ({
        id: 'custom:' + i,
        value: c.value || '',
        kw: String(c.keywords || '').split(/[,、，\n]/).map(norm).filter(Boolean),
      }))
      .filter((c) => c.value && c.kw.length);

    const done = new WeakSet();
    const doneRadio = new Set();

    function pass() {
      let filled = 0;
      let pending = 0;
      const els = [...document.querySelectorAll(CONTROL)].filter(usable);
      const items = [];
      const radios = new Map();
      for (const el of els) {
        if (el.type === 'radio') {
          const k = el.name || el.id;
          if (!k || doneRadio.has(k)) continue;
          if (!radios.has(k)) radios.set(k, []);
          radios.get(k).push(el);
          continue;
        }
        const d = describe(el);
        items.push({ el, d, key: classify(el, d, customs) });
      }

      // 確認用メール欄 → 直前のメール欄と同じ種類にする
      let lastEmail = 'email';
      items.forEach((it) => {
        if (EMAIL_KEYS.includes(it.key)) lastEmail = it.key;
        else if (it.key === 'emailConfirm') it.key = lastEmail;
      });

      // 「姓」だけ判定できて隣の欄が不明…のような場合、隣を「名」とみなす
      const BASE = { name: 'Name', kana: 'Kana', roma: 'Roma' };
      items.forEach((it, i) => {
        const b = BASE[it.key];
        if (!b) return;
        if (items[i - 1] && items[i - 1].key === 'last' + b) it.key = 'first' + b;
        else if (items[i + 1] && items[i + 1].key === 'first' + b) it.key = 'last' + b;
      });

      const fillOne = (it, value, isPart) => {
        const { el, key, d } = it;
        if (!value || done.has(el)) return;
        if (!overwrite && isFilled(el)) { done.add(el); return; }
        if (el.tagName === 'SELECT') {
          if (!setSelect(el, isPart ? [value] : selectCands(key, value, P))) { pending++; return; }
        } else {
          setText(el, transform(key, value, d));
        }
        done.add(el);
        filled++;
        highlight(el, hl);
      };

      // 隣り合う同じ種類の欄はまとめて「分割入力欄」として扱う
      for (let i = 0; i < items.length;) {
        const it = items[i];
        if (!it.key) { i++; continue; }
        const comp = composite(it.key, P);
        if (!comp) {
          fillOne(it, valueOf(it.key, P, customs), false);
          i++;
          continue;
        }
        let j = i + 1;
        while (j < items.length && items[j].key === it.key) j++;
        const run = items.slice(i, j);
        const k = comp.parts.length;
        if (run.length > 1 && k > 1 && run.length % k === 0) {
          run.forEach((r, n) => fillOne(r, comp.parts[n % k], true));
        } else {
          run.forEach((r) => fillOne(r, joined(comp, r.el), false));
        }
        i = j;
      }

      // ラジオボタン（性別・文理・設置区分など）
      for (const [name, group] of radios) {
        const container = group.length > 1 ? commonAncestor(group) : group[0].parentElement || group[0];
        const d = describe(group[0], container);
        d.own = ''; d.nOwn = ''; // 各ボタンのラベル（「男性」など）は項目名ではないので使わない
        d.attrs = [name.toLowerCase()];
        const key = classify(group[0], d, customs);
        if (!key || composite(key, P)) continue;
        if (!overwrite && group.some((r) => r.checked)) { doneRadio.add(name); continue; }
        const v = valueOf(key, P, customs);
        if (!v) continue;
        const opts = group.map((r, i) => ({ i, t: norm(radioLabel(r)), v: norm(r.value) }));
        const o = pickOption(opts, selectCands(key, v, P));
        if (!o) { pending++; continue; }
        const r = group[o.i];
        if (!r.checked) {
          r.click();
          if (!r.checked) { r.checked = true; fire(r, ['input', 'change']); }
        }
        doneRadio.add(name);
        filled++;
        highlight(r.labels && r.labels[0] ? r.labels[0] : r, hl);
      }

      return { filled, pending };
    }

    let total = 0;
    const start = Date.now();
    let lastActivity = start;
    const mo = new MutationObserver(() => { lastActivity = Date.now(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    try {
      for (;;) {
        const { filled, pending } = pass();
        total += filled;
        if (filled) lastActivity = Date.now();
        if (!pending) break; // 全部入った
        if (Date.now() - start > 10000) break; // 最大10秒
        if (Date.now() - lastActivity > 2500) break; // ページに変化がない＝選択肢がもう増えない
        await sleep(400);
      }
    } finally {
      mo.disconnect();
    }
    return total;
  };
})();
