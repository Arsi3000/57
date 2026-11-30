/* Решатель. Русский — Р0.1: слово → часть речи → шесть падежей */
(function(){
"use strict";

var WORDS = [], BY = Object.create(null), FORMS = Object.create(null);
var out = document.getElementById('out');
var state = {num:'s', gender:'m', tense:'pres'};
var lastQuery = '';

var CASES = [
  {k:'nomn', h:'есть',    q:'кто? что?'},
  {k:'gent', h:'нет',     q:'кого? чего?'},
  {k:'datv', h:'дать',    q:'кому? чему?'},
  {k:'accs', h:'вижу',    q:'кого? что?'},
  {k:'ablt', h:'горжусь', q:'кем? чем?'},
  {k:'loct', h:'думаю',   q:'о ком? о чём?'}
];
var POS = {NOUN:'имя существительное', ADJF:'имя прилагательное', ADJS:'имя прилагательное (краткое)',
  VERB:'глагол', INFN:'глагол', ADVB:'наречие', NUMR:'имя числительное', COMP:'сравнительная степень',
  PRCL:'частица', PRTF:'причастие', GRND:'деепричастие', NPRO:'местоимение'};
var GEN = {masc:'мужской род', femn:'женский род', neut:'средний род'};
var DECL = {1:'1-е склонение', 2:'2-е склонение', 3:'3-е склонение'};

/* ---------- мелкие утилиты ---------- */
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

/* форма {b: 'корова', s: 3} → HTML с ударением и подчёркнутым окончанием */
function renderForm(o, tail){
  if(!o) return '<span class="dash">—</span>';
  var b = o.b || '', s = (o.s == null ? -1 : o.s);
  tail = tail || 0;
  var cut = Math.max(0, b.length - tail);
  function chunk(from, to){
    var r = '';
    for(var i = from; i < to; i++){
      r += (i === s) ? b[i] + '\u0301' : b[i];
    }
    return esc(r);
  }
  return chunk(0, cut) + (tail ? '<i class="end">' + chunk(cut, b.length) + '</i>' : '');
}

/* общий префикс всех форм падежа = основа; хвост = окончание */
function tailLen(forms){
  var arr = forms.filter(Boolean).map(function(o){ return o.b; });
  if(arr.length < 2) return 0;
  var p = arr[0];
  for(var i = 1; i < arr.length; i++){
    var j = 0;
    while(j < p.length && j < arr[i].length && p[j] === arr[i][j]) j++;
    p = p.slice(0, j);
  }
  return Math.max(0, arr[0].length - p.length);
}

function prep(word){ return /^[аоуэи]/i.test(word) ? 'об' : 'о'; }

/* ---------- правила ---------- */
function ruleFor(w){
  var ps = [];
  if(w.pos === 'NOUN'){
    if(w.decl === 1) ps.push('1-е склонение — женский и мужской род на <em>-а/-я</em>: корова, земля, папа. В Р. падеже <em>-ы/-и</em>, в Д. и П. — <em>-е</em>.');
    else if(w.decl === 2) ps.push('2-е склонение — мужской род с нулевым окончанием и средний на <em>-о/-е</em>: стол, окно, поле.');
    else if(w.decl === 3) ps.push('3-е склонение — женский род на <em>-ь</em>: тетрадь, мышь, ночь. В Р., Д. и П. падежах всегда <em>-и</em>.');
    ps.push('Падеж определяем по вопросу и слову-помощнику в первом столбце.');
  }
  if(w.pos === 'ADJF' || w.pos === 'ADJS') ps.push('Падеж прилагательного совпадает с падежом существительного: <em>нет (какого?) белого снега</em>.');
  if(w.pos === 'VERB' || w.pos === 'INFN') ps.push('Спряжение определяем по неопределённой форме: на <em>-ить</em> — II спряжение (кроме брить, стелить), остальные — I.');
  return ps;
}
function ruleForCase(w, ck){
  var d = w.decl;
  if(w.pos === 'NOUN'){
    var map = {
      1:{nomn:'-а/-я', gent:'-ы/-и', datv:'-е', accs:'-у/-ю', ablt:'-ой/-ей', loct:'-е'},
      2:{nomn:'нулевое, -о или -е', gent:'-а/-я', datv:'-у/-ю', accs:'как И. или как Р.', ablt:'-ом/-ем', loct:'-е'},
      3:{nomn:'нулевое', gent:'-и', datv:'-и', accs:'как И.', ablt:'-ью', loct:'-и'}
    };
    if(d && map[d] && map[d][ck]) return 'Окончание <em>' + map[d][ck] + '</em> — это ' + DECL[d].toLowerCase() + '.';
    return '';
  }
  if(w.pos === 'ADJF') return 'Окончание прилагательного согласуется с существительным в роде, числе и падеже.';
  return '';
}

/* ---------- карточки ---------- */
function cardHead(w){
  var bits = [];
  if(w.g && GEN[w.g]) bits.push(GEN[w.g]);
  if(w.decl) bits.push(DECL[w.decl]);
  return '<div class="word">' + renderForm({b:w.base, s:w.stress}, 0) + '</div>'
    + '<p class="meta">' + (POS[w.pos] || 'слово') + (bits.length ? ' · <b>' + bits.join(' · ') + '</b>' : '') + '</p>';
}

function hardBlock(w){
  if(!w.hard || !w.hard.length) return '';
  var names = {unstr:'безударная гласная', dbl:'удвоенная согласная', sil:'непроизносимая согласная'};
  var seen = {}, tags = [];
  w.hard.forEach(function(h){
    if(!seen[h.t]){ seen[h.t] = 1; tags.push('<span class="tag ' + h.t + '">' + names[h.t] + '</span>'); }
  });
  var letters = [];
  w.hard.forEach(function(h){ if(h.t === 'unstr'){ var c = w.base[h.i]; if(letters.indexOf(c) < 0) letters.push(c); } });
  return '<div class="hardm"><div>Трудное место' + (letters.length ? ': <b>' + esc(letters.join(', ')) + '</b>' : '') + '</div>'
    + '<div class="tags">' + tags.join('') + '</div></div>';
}

function ruleBlock(w){
  var ps = ruleFor(w);
  if(!ps.length) return '';
  return '<div class="rule"><div class="t">Правило под рукой</div>'
    + ps.map(function(p){ return '<div>' + p + '</div>'; }).join('') + '</div>';
}

function nounCard(w){
  var c = w.cases || {};
  var hasS = c.s && Object.keys(c.s).length >= 3;
  var hasP = c.p && Object.keys(c.p).length >= 3;
  var num = (!hasS && hasP) ? 'p' : ((state.num === 'p' && hasP) ? 'p' : 's');
  var set = c[num] || {};
  var tl = tailLen(CASES.map(function(r){ return set[r.k]; }));

  var rows = CASES.map(function(r){
    var f = set[r.k];
    var pre = (r.k === 'loct' && f) ? '<span class="prep">' + prep(f.b) + ' </span>' : '';
    return '<tr><td class="help"><b>' + r.h + '</b>' + r.q + '</td>'
      + '<td class="form">' + pre + renderForm(f, tl) + '</td></tr>';
  }).join('');

  var seg = '';
  if(!hasS && hasP){
    seg = '<p class="meta">Это слово употребляется только во множественном числе.</p>';
  }
  if(hasS && hasP){
    seg = '<div class="seg" role="group" aria-label="Число">'
      + '<button data-num="s" aria-pressed="' + (num === 's') + '">Единственное</button>'
      + '<button data-num="p" aria-pressed="' + (num === 'p') + '">Множественное</button></div>';
  }
  return cardHead(w) + seg + '<table class="cases">' + rows + '</table>'
    + '<div class="hint">Подчёркнуто окончание. Нажми на него — покажу, почему именно такое.</div>'
    + ruleBlock(w) + hardBlock(w);
}

function adjCard(w){
  var c = w.cases || {};
  var has = function(k){ return c[k] && Object.keys(c[k]).length >= 3; };
  var g = has(state.gender) ? state.gender : 'm';
  var set = c[g] || {};
  var tl = tailLen(CASES.map(function(r){ return set[r.k]; }));
  var rows = CASES.map(function(r){
    var f = set[r.k];
    var pre = (r.k === 'loct' && f) ? '<span class="prep">' + prep(f.b) + ' </span>' : '';
    return '<tr><td class="help"><b>' + r.h + '</b>' + r.q + '</td><td class="form">'
      + pre + renderForm(f, tl) + '</td></tr>';
  }).join('');
  var names = {m:'Мужской', f:'Женский', n:'Средний', p:'Множественное'};
  var seg = '<div class="seg" role="group" aria-label="Род">' + ['m','f','n','p'].filter(has).map(function(k){
    return '<button data-gender="' + k + '" aria-pressed="' + (k === g) + '">' + names[k] + '</button>';
  }).join('') + '</div>';
  return cardHead(w) + seg + '<table class="cases">' + rows + '</table>'
    + '<div class="hint">Подчёркнуто окончание. Выбери род сверху.</div>'
    + ruleBlock(w) + hardBlock(w);
}

function verbCard(w){
  var pres = state.tense === 'pres';
  var c = pres ? (w.pres || {}) : (w.past || {});
  var keys = pres ? ['s1per','s2per','s3per','p1per','p2per','p3per'] : ['smasc','sfemn','sneut','p'];
  var label = {s1per:'я', s2per:'ты', s3per:'он, она, оно', p1per:'мы', p2per:'вы', p3per:'они',
               smasc:'он', sfemn:'она', sneut:'оно', p:'они'};
  var rows = keys.map(function(k){
    var f = c[k];
    return '<tr><td class="help"><b>' + (label[k] || '') + '</b></td><td class="form">' + renderForm(f, 0) + '</td></tr>';
  }).join('');
  var seg = '<div class="seg" role="group" aria-label="Время">'
    + '<button data-tense="pres" aria-pressed="' + pres + '">Настоящее / будущее</button>'
    + '<button data-tense="past" aria-pressed="' + !pres + '">Прошедшее</button></div>';
  var inf = w.inf ? '<p class="meta">Неопределённая форма: <b>' + esc(w.inf.b) + '</b></p>' : '';
  return cardHead(w) + inf + seg + '<table class="cases">' + rows + '</table>' + ruleBlock(w) + hardBlock(w);
}

function plainCard(w){
  return cardHead(w)
    + '<div class="rule"><div class="t">Не изменяется</div><div>Это ' + (POS[w.pos] || 'слово')
    + ' — по падежам и числам не склоняется, окончаний нет.</div></div>' + hardBlock(w);
}

function show(w, keep){
  if(!w) return;
  if(!keep){ state.num = 's'; state.gender = 'm'; state.tense = 'pres'; }
  var html;
  if(w.pos === 'NOUN') html = nounCard(w);
  else if(w.pos === 'ADJF' || w.pos === 'ADJS') html = adjCard(w);
  else if(w.pos === 'VERB' || w.pos === 'INFN') html = verbCard(w);
  else html = plainCard(w);

  out.innerHTML = '<div class="card" id="card">' + html + '</div>';
  wireCard(w);
}

function wireCard(w){
  var card = document.getElementById('card');
  if(!card) return;
  card.querySelectorAll('[data-num]').forEach(function(b){
    b.addEventListener('click', function(){ state.num = b.dataset.num; show(w, true); });
  });
  card.querySelectorAll('[data-gender]').forEach(function(b){
    b.addEventListener('click', function(){ state.gender = b.dataset.gender; show(w, true); });
  });
  card.querySelectorAll('[data-tense]').forEach(function(b){
    b.addEventListener('click', function(){ state.tense = b.dataset.tense; show(w, true); });
  });
  card.querySelectorAll('td.form .end').forEach(function(el){
    el.addEventListener('click', function(){
      var row = el.closest('tr');
      var idx = Array.prototype.indexOf.call(row.parentNode.children, row);
      var r = CASES[idx]; if(!r) return;
      var hint = document.querySelector('#card .hint');
      if(!hint) return;
      var why = ruleForCase(w, r.k);
      hint.innerHTML = '<b>' + r.h + ' · ' + r.q + '</b> ' + (why || 'Это падежное окончание.');
    });
  });
}

/* ---------- поиск ---------- */
function normalize(s){
  return String(s || '').trim().toLowerCase().replace(/ё/g,'е').replace(/[^а-я\- ]/g,'').replace(/\s+/g,' ');
}
function find(q){
  var n = normalize(q);
  if(!n) return null;
  return BY[n] || FORMS[n] || null;
}

function notFound(q){
  return '<div class="card"><p class="eyebrow">Нет в школьном словаре</p>'
    + '<p style="margin:0 0 6px">«' + esc(q) + '» — не словарное слово 1–4 класса, в моём списке его нет.</p>'
    + '<p class="meta">Могу разобрать его по полному словарю русского языка — 5 миллионов словоформ. '
    + 'Загрузка около 6 МБ, только один раз, дальше из кэша.</p>'
    + '<div class="lazy"><button class="btn pri" id="loadEngine">Разобрать по полному словарю</button>'
    + '<div class="prog" id="prog" hidden><i></i></div></div></div>';
}

function doSearch(){
  var q = document.getElementById('q').value;
  lastQuery = q;
  var w = find(q);
  if(w){ show(w); return; }
  out.innerHTML = notFound(q);
  var b = document.getElementById('loadEngine');
  if(b) b.addEventListener('click', function(){ loadEngine(q, b); });
}

/* ---------- ленивый полный словарь ---------- */
var engineState = 0; // 0 — нет, 1 — грузится, 2 — готов
function loadEngine(word, btn){
  if(engineState === 2){ showEngineResult(word); return; }
  if(engineState === 1) return;
  engineState = 1;
  btn.disabled = true;
  btn.textContent = 'Загружаю словарь…';
  var prog = document.getElementById('prog');
  if(prog) prog.hidden = false;
  var bar = prog ? prog.querySelector('i') : null;
  var s = document.createElement('script');
  s.src = 'lib/az.js';
  s.onload = function(){
    if(bar) bar.style.width = '40%';
    try{
      /* словарь лежит сжатым: 11 МБ → 6 МБ. Разворачиваем на лету, если браузер умеет. */
      var origLoad = Az.load;
      Az.load = function(url, format, cb){
        if(/\.(dawg|intdawg|array)$/.test(url) && typeof DecompressionStream !== 'undefined'){
          fetch(url + '.gz').then(function(r){
            if(!r.ok) throw new Error('404');
            return r.arrayBuffer();
          }).then(function(buf){
            var st = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
            return new Response(st).arrayBuffer();
          }).then(function(ab){ cb(null, ab); })
            .catch(function(){ origLoad(url, format, cb); });
          return;
        }
        origLoad(url, format, cb);
      };
      Az.Morph.init('lib/dicts', function(err){
        if(bar) bar.style.width = '100%';
        if(err){ engineState = 0; btn.textContent = 'Не удалось загрузить'; return; }
        engineState = 2;
        showEngineResult(word);
      });
    }catch(e){ engineState = 0; btn.textContent = 'Не удалось загрузить'; }
  };
  s.onerror = function(){ engineState = 0; btn.textContent = 'Словарь не загрузился'; };
  document.head.appendChild(s);
}

function showEngineResult(word){
  var rec = null;
  try{ rec = analyze(word); }catch(e){ rec = null; }
  if(rec){ show(rec); return; }
  out.innerHTML = '<div class="card"><p class="eyebrow">Не разобрал</p>'
    + '<p style="margin:0 0 6px">Слово «' + esc(word) + '» движок не узнал — возможно, опечатка или имя собственное.</p>'
    + '<p class="meta">Лучше откажусь, чем покажу неверный падеж.</p></div>';
}

function analyze(raw){
  var word = normalize(raw);
  if(!word) return null;
  var m;
  try{ m = new Az.Morph(word); }catch(e){ return null; }
  if(!m || !m.length) return null;
  var p = m[0];
  for(var i = 0; i < m.length; i++){
    var pos0 = String(m[i].tag.POS);
    if(pos0 === 'NOUN' || pos0 === 'ADJF' || pos0 === 'VERB' || pos0 === 'INFN'){ p = m[i]; break; }
  }
  var pos = String(p.tag.POS);
  var rec = {w: word, pos: pos, base: word, stress: -1, hard: [], cases: {s:{}, p:{}}, _ext: true};
  var n = p.formCnt || 40;
  for(var k = 0; k < n; k++){
    var f; try{ f = p.inflect(k); }catch(e){ continue; }
    if(!f || !f.word) continue;
    var t = String(f.tag);
    var o = {b: f.word, s: -1};
    if(pos === 'NOUN' && t.indexOf('NOUN') >= 0){
      var num = t.indexOf('plur') >= 0 ? 'p' : 's';
      CASES.forEach(function(r){ if(t.indexOf(r.k) >= 0 && !rec.cases[num][r.k]) rec.cases[num][r.k] = o; });
    }
    if(pos === 'ADJF' && t.indexOf('ADJF') >= 0){
      var g = t.indexOf('plur') >= 0 ? 'p' : (t.indexOf('femn') >= 0 ? 'f' : (t.indexOf('neut') >= 0 ? 'n' : 'm'));
      if(!rec.cases[g]) rec.cases[g] = {};
      CASES.forEach(function(r){ if(t.indexOf(r.k) >= 0 && !rec.cases[g][r.k]) rec.cases[g][r.k] = o; });
    }
  }
  if(pos === 'NOUN'){
    var nom = rec.cases.s.nomn;
    if(!nom || Object.keys(rec.cases.s).length < 3) return null;
    rec.base = nom.b;
    var tg = String(p.tag);
    rec.g = tg.indexOf('femn') >= 0 ? 'femn' : (tg.indexOf('neut') >= 0 ? 'neut' : (tg.indexOf('masc') >= 0 ? 'masc' : ''));
    rec.decl = (rec.g === 'femn' && /[ая]$/.test(word)) ? 1 : (/[ь]$/.test(word) && rec.g !== 'masc' ? 3 : 2);
  } else if(pos === 'ADJF'){
    if(!rec.cases.m || Object.keys(rec.cases.m).length < 3) return null;
  } else {
    return null;
  }
  return rec;
}

/* ---------- старт ---------- */
function buildIndex(){
  WORDS.forEach(function(w){
    BY[w.base] = w;
    ['cases','pres','past'].forEach(function(field){
      var c = w[field];
      if(!c) return;
      Object.keys(c).forEach(function(key){
        var v = c[key];
        if(!v) return;
        if(v.b){ if(!FORMS[v.b]) FORMS[v.b] = w; return; }
        Object.keys(v).forEach(function(kk){
          var x = v[kk];
          if(x && x.b && !FORMS[x.b]) FORMS[x.b] = w;
        });
      });
    });
  });
}

function init(){
  buildIndex();
  var EXAMPLES = ['корова','тетрадь','лестница','молоко','мышь','аккуратный','беседовать'];
  document.getElementById('chips').innerHTML = EXAMPLES.map(function(w){
    return '<button class="chip" data-w="' + w + '">' + w + '</button>';
  }).join('');
  document.getElementById('chips').addEventListener('click', function(e){
    var b = e.target.closest('.chip');
    if(!b) return;
    document.getElementById('q').value = b.dataset.w;
    doSearch();
  });
  document.getElementById('go').addEventListener('click', doSearch);
  document.getElementById('q').addEventListener('keydown', function(e){ if(e.key === 'Enter') doSearch(); });
  document.getElementById('count').textContent = WORDS.length + ' словарных слов';

  var hash = decodeURIComponent(location.hash.replace('#',''));
  if(hash){ document.getElementById('q').value = hash; doSearch(); }
}

/* тема */
var root = document.documentElement;
try{
  var saved = localStorage.getItem('ru.theme');
  if(saved) root.dataset.theme = saved;
  else if(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) root.dataset.theme = 'dark';
}catch(e){}
document.getElementById('theme').addEventListener('click', function(){
  var t = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = t;
  try{ localStorage.setItem('ru.theme', t); }catch(e){}
});

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function(){});

out.innerHTML = '<div class="loading">Загружаю словарь…</div>';
fetch('words.json').then(function(r){ return r.json(); }).then(function(data){
  WORDS = data;
  init();
}).catch(function(){
  out.innerHTML = '<div class="card"><p class="eyebrow">Не загрузился словарь</p>'
    + '<p style="margin:0">Обнови страницу — файл words.json должен лежать рядом с приложением.</p></div>';
});
})();
