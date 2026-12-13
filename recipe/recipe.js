'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const language = navigator.language.split('-')[0];
  const en = language === 'en', ja = language === 'ja';
  const tr = (zh, english, japanese) => en ? english : ja ? japanese : zh;
  const utf8 = new TextEncoder();
  const validText = (text, length) => typeof text === 'string' && text.length > 0 &&
    text === text.trim() && utf8.encode(text).length <= length &&
    !/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(text);
  const groups = {
    f: tr('布料', 'Fabric', '生地'),
    s: tr('辅料', 'Supplies', '副資材'),
    t: tr('工具', 'Tools', '道具')
  };
  const units = {
    米:'m', 厘米:'cm', 平方米:'m²', 平方厘米:'cm²', 码:'yd', 平方码:'yd²',
    英寸:'in', 平方英寸:'in²', 克:'g', 盎司:'oz', 个:ja ? '個' : 'pc', 卷:ja ? '巻' : 'roll'
  };
  const unit = u => (en || ja) && Object.hasOwn(units, u) ? units[u] : u;
  const squareMeters = {
    平方米:1, '㎡':1, 'm²':1, m2:1, 平方厘米:1e-4, 'cm²':1e-4, cm2:1e-4,
    平方英寸:0.00064516, 'in²':0.00064516, in2:0.00064516,
    平方码:0.83612736, 'yd²':0.83612736, yd2:0.83612736
  };
  function validLayout(row) {
    if (!Object.hasOwn(row, 'd')) return Object.keys(row).length === 5;
    const d = row.d;
    if (row.k !== 'f' || !d || Object.keys(row).length !== 6 || Object.keys(d).length !== 4 ||
        ![d.l,d.w].every(x => Number.isFinite(x) && x >= 0.001 && x <= 1e6) ||
        typeof d.f !== 'boolean' || !Number.isInteger(d.p) || d.p < 1 || d.p > 999 ||
        (d.f && d.p !== 1) || !Object.hasOwn(squareMeters, row.u.toLowerCase())) return false;
    const amount = d.l * d.w * d.p / 10000 / squareMeters[row.u.toLowerCase()];
    return Math.abs(amount - row.q) <= amount * 1e-12;
  }
  const validItem = row => row && validText(row.n, 128) && validText(row.u, 32) &&
    typeof row.k === 'string' && Object.hasOwn(groups, row.k) && typeof row.w === 'boolean' &&
    !(row.k === 't' && row.w) && Number.isFinite(row.q) && row.q >= 1e-9 && row.q <= 1e9 && validLayout(row);

  function read(hash) {
    if (!/^#v1\.[a-zA-Z0-9_-]{1,2160}$/.test(hash)) return;
    const bytes = atob(hash.slice(4).replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(
      Uint8Array.from(bytes, ch => ch.charCodeAt(0))));
    if (!data || !validText(data.t, 160) || !validText(data.a, 96) || !validText(data.u, 512) ||
        !/^https:\/\/(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}(?:[/?#][^\s\\]*)?$/.test(data.u) ||
        /[^\x21-\x7e]|%(?![A-Fa-f\d]{2})/.test(data.u) || !Array.isArray(data.i) ||
        data.i.length > 40 || !data.i.every(validItem) || !data.i.some(row => row.k !== 't')) return;
    // Do not forward hidden fields in a modified link to the clipboard or app.
    if (Object.keys(data).length !== 4) return;
    new URL(data.u);
    return data;
  }

  let resetLastCopy;
  function enableCopy(button, field, status, link, copied, guide = '') {
    button.onclick = async () => {
      resetLastCopy?.();
      const reset = () => {
        field.hidden = true;
        status.textContent = guide;
      };
      resetLastCopy = reset;
      try {
        await navigator.clipboard.writeText(link);
        if (resetLastCopy !== reset) return;
        status.textContent = copied + guide;
      } catch {
        if (resetLastCopy !== reset) return;
        field.value = link;
        field.hidden = false;
        field.focus();
        field.select();
        status.textContent = tr('请长按复制完整链接。', 'Select and copy the full link.', '長押ししてリンクをコピーしてください。') + guide;
      }
    };
  }

  function show(recipe) {
    const checks = [];
    const list = $('#supply');
    let count = 1;
    const number = new Intl.NumberFormat(navigator.language, {maximumSignificantDigits: 15});
    const progress = () => {
      const checked = checks.filter(({box}) => box.checked).length;
      $('#progress').textContent = tr('已备齐 ', 'Ready ', '準備済み ') + checked + ' / ' + checks.length;
    };
    const resize = change => {
      count = Math.min(99, Math.max(1, count + change));
      $('#less').disabled = count === 1;
      $('#more').disabled = count === 99;
      $('#count').textContent = count;
      for (const {box, item, amount} of checks) {
        if (item.k !== 't' && change) box.checked = false;
        amount.textContent = number.format(item.q * (item.k === 't' ? 1 : count)) + ' ' + unit(item.u);
      }
      progress();
    };
    $('#title').textContent = recipe.t;
    $('#author').textContent = tr('教程作者 · ', 'By ', '作者 · ') + recipe.a;
    $('#course').href = recipe.u;
    $('#course b').textContent = tr('查看原教程 ↗', 'Original tutorial ↗', '元の講座を見る ↗');
    $('#course span').textContent = new URL(recipe.u).hostname;
    $('#copyCourse').textContent = tr('复制教程链接', 'Copy tutorial link', '講座リンクをコピー');
    $('#courseFallback').ariaLabel = tr('教程链接', 'Tutorial link', '講座のリンク');
    enableCopy($('#copyCourse'), $('#courseFallback'), $('#courseStatus'), recipe.u,
      tr('已复制教程链接', 'Tutorial link copied', '講座リンクをコピーしました'));
    $('#countText').textContent = tr('准备做几件？', 'How many?', '何個作る？');
    $('#less').ariaLabel = tr('减少一件', 'Make one less', '1つ減らす');
    $('#more').ariaLabel = tr('增加一件', 'Make one more', '1つ増やす');
    $('#less').onclick = () => resize(-1);
    $('#more').onclick = () => resize(1);
    for (const [kind, title] of Object.entries(groups)) {
      const items = recipe.i.filter(x => x.k === kind);
      if (!items.length) continue;
      const heading = document.createElement('h2');
      heading.textContent = title;
      list.append(heading);
      for (const item of items) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.onchange = progress;
        const name = document.createElement('span');
        name.textContent = item.n;
        if (item.d) {
          const {l, w, p, f} = item.d;
          const layout = document.createElement('small');
          layout.className = 'layout';
          layout.textContent = tr('单件排料 ', 'Layout per item ', '1個あたりの配置 ') +
            number.format(l) + ' × ' + number.format(w) + ' cm' +
            (p === 1 ? '' : ' × ' + p) +
            (f ? tr(' · 整幅不可旋转', ' · Full width, no turning', ' · 全幅、回転不可') : '');
          name.append(layout);
        }
        if (item.w) {
          const note = document.createElement('small');
          note.textContent = tr('每件需同一批次', 'One batch per piece', '1個ごとに同じロット') +
            ' · ' + number.format(item.q) + ' ' + unit(item.u);
          name.append(note);
        }
        const amount = document.createElement('b');
        label.append(box, name, amount);
        list.append(label);
        checks.push({box, item, amount});
      }
    }
    resize(0);
    $('#tip').textContent = tr('点按勾选已备物品。修改件数会重置耗材勾选，工具不随件数增加。',
      'Check off what you have. Changing the count resets supplies. Tools are reusable.',
      '用意した物にチェック。個数を変えると材料のチェックが外れます。道具は繰り返し使えます。');
    if (recipe.i.some(item => item.k === 'f')) {
      $('#tip').textContent += tr('裁剪前请核对整版尺寸、布纹和余布形状，总面积够也可能放不下。',
        ' Check the layout, grain and remnant shape before cutting. Area alone cannot guarantee a fit.',
        '面積が足りても入らないことがあります。裁断前に配置の寸法、布目、はぎれの形を確認してください。');
    }
    $('.install h2').textContent = tr('拿自己的库存比一比', 'Check your own stock', '手持ちの在庫と照合');
    $('.install p').textContent = tr('匹配材料、补齐缺口，用自己的进价算成本和售价。完成后再扣料，留下作品记录。',
      'See what to buy and price each piece using your costs. Deduct materials when you finish.',
      '不足量を確認し、仕入れ値で原価と販売価格を試算。完成時に在庫を減らして作品を記録できます。');
    $('#open').textContent = tr('用裁小帮打开清单', 'Open in CraftKeep', 'てしごと帖で開く');
    $('#open').href = 'caixiaobang://recipe/' + location.hash;
    $('#copy').textContent = tr('复制清单链接', 'Copy list link', 'リストのリンクをコピー');
    $('#store').textContent = tr('下载裁小帮 ↗', 'Get CraftKeep ↗', 'ダウンロード ↗');
    if (en || ja) $('#store').href = 'https://apps.apple.com/app/id6779973530';
    const guide = tr('导入需要裁小帮 1.4.1 或更高版本。可以先复制链接，更新后在「作品 → 导入教程」粘贴。导入的是单件配方。',
      'Import requires CraftKeep 1.4.1 or later. Copy the link now and paste it in Works → Import tutorial after updating. Imports one piece.',
      '読み込みにはてしごと帖 1.4.1 以降が必要です。リンクをコピーし、更新後に「作品 → 講座を読み込む」で貼り付けてください。1個分のレシピを読み込みます。');
    const link = location.origin + location.pathname + location.hash;
    $('#fallback').ariaLabel = tr('清单链接', 'List link', 'リストのリンク');
    $('#help').textContent = guide;
    enableCopy($('#copy'), $('#fallback'), $('#help'), link,
      tr('已复制清单链接。', 'List link copied. ', 'リストのリンクをコピーしました。'), guide);
    const help = document.createElement('details');
    const question = document.createElement('summary');
    question.textContent = tr('打不开 App，或一直在同步？', 'Can’t open the app or still syncing?', 'アプリが開かない、同期が終わらないとき');
    const browserHelp = document.createElement('p');
    browserHelp.textContent = tr(
      '可以留在本页勾选材料。若应用内浏览器无法跳转，请复制清单链接，用 Safari 打开。',
      'You can keep checking off supplies here. If the link won’t open the app, copy the list link and open it in Safari.',
      'このページで引き続き材料を確認できます。アプリに切り替わらない場合は、リストのリンクをコピーして Safari で開いてください。');
    const syncHelp = document.createElement('p');
    syncHelp.textContent = tr(
      '若停在同步页，请检查网络、iCloud 登录状态和 iCloud 云盘。已有账本请等待同步完成，别选「全新开始」。看到首页后再打开清单链接。',
      'If syncing stalls, check your connection, iCloud sign-in and iCloud Drive. If you already have a ledger, wait for it to sync and avoid Start Fresh. Reopen the list link once you see Home.',
      '同期が進まないときは、通信状況、iCloud へのサインイン、iCloud Drive を確認してください。既存の台帳がある場合は新しく始めず、同期を待ってください。ホームが表示されたらリストのリンクをもう一度開いてください。');
    help.append(question, browserHelp, syncHelp);
    $('.install').append(help);
    $('footer').textContent = tr('清单和署名由分享者提供，打开教程前请核对域名。纸样与课程内容请向原作者获取。',
      'List and credit supplied by the sender. Check the domain before visiting. Contact the creator for patterns and lessons.',
      'リストと作者名は共有者の入力です。リンク先を確認してください。型紙や教材は作者から入手してください。');
    $('#empty').hidden = true;
    $('article').hidden = false;
  }

  document.documentElement.lang = tr('zh-Hans', 'en', 'ja');
  $('.brand b').textContent = tr('裁小帮', 'CraftKeep', 'てしごと帖');
  $('#label').textContent = tr('教程材料清单', 'Tutorial supplies', '講座の材料リスト');
  document.title = $('#label').textContent + ' · ' + $('.brand b').textContent;
  $('#empty h1').textContent = tr('请扫描完整的教程码', 'Scan the full code', '講座のコードを読み取ってください');
  $('#empty p').textContent = tr('链接中没有可用的清单。请重新扫码，或请作者发送完整链接。',
    'This list is missing or invalid. Ask the creator for the full link.',
    'リストが無効です。もう一度読み取るか、作者にリンクを確認してください。');
  window.addEventListener('hashchange', () => location.reload());
  try {
    const recipe = read(location.hash);
    if (recipe) show(recipe);
  } catch { /* Malformed links leave only the recovery message visible. */ }
})();
