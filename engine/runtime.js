// ============================================================================
// Рисует ролик на момент времени t внутри страницы HyperFrames: движение клипов,
// переходы, субтитры, хук, стикеры, накладки. Всё считается только от t — один и тот же
// кадр получается и в превью, и при сборке, в любом порядке кадров.
// Обычный скрипт без импортов: его текст вставляется в страницу (compose.js).
// ============================================================================
;(function () {
  'use strict'
  var WHITE = '#FFFFFF', BUTTER = '#FBE7A1'
  var FR = 30 // длительности появлений заданы в кадрах исходного монтажа (30 в секунду)

  // --- Математика ------------------------------------------------------------------
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x }
  var mixn = function (a, b, k) { return a + (b - a) * k }
  var easeOut = function (k) { return 1 - Math.pow(1 - k, 3) }
  var easeInOut = function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2 }
  var easeBack = function (k) { var c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) }
  var bounceOut = function (k) {
    var n = 7.5625, d = 2.75
    if (k < 1 / d) return n * k * k
    if (k < 2 / d) { k -= 1.5 / d; return n * k * k + 0.75 }
    if (k < 2.5 / d) { k -= 2.25 / d; return n * k * k + 0.9375 }
    k -= 2.625 / d
    return n * k * k + 0.984375
  }
  /** Кусочно-линейная интерполяция с зажимом по краям */
  function lerp(x, xs, ys, ease) {
    if (x <= xs[0]) return ys[0]
    for (var i = 1; i < xs.length; i++) {
      if (x <= xs[i]) {
        var k = xs[i] === xs[i - 1] ? 1 : (x - xs[i - 1]) / (xs[i] - xs[i - 1])
        return mixn(ys[i - 1], ys[i], ease ? ease(k) : k)
      }
    }
    return ys[ys.length - 1]
  }
  var rnd = function (seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
  function isLight(hex) {
    var m = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#FFFFFF'
    return 0.299 * parseInt(m.slice(1, 3), 16) + 0.587 * parseInt(m.slice(3, 5), 16) + 0.114 * parseInt(m.slice(5, 7), 16) > 150
  }
  var onColor = function (hex) { return isLight(hex) ? '#111111' : '#FFFFFF' }

  // --- DOM: пишем стиль, только когда он изменился ------------------------------------
  function el(tag, css, parent, text) {
    var n = document.createElement(tag)
    if (css) style(n, css)
    if (text != null) n.textContent = text
    if (parent) parent.appendChild(n)
    return n
  }
  function style(n, css) { for (var k in css) if (css[k] != null) n.style[k] = css[k] }
  function set(n, key, v) {
    var c = n.__c || (n.__c = {})
    if (c[key] === v) return
    c[key] = v
    n.style[key] = v
  }
  var show = function (n, on) { set(n, 'opacity', on ? '1' : '0'); set(n, 'visibility', on ? 'inherit' : 'hidden') }
  var px = function (x) { return Math.round(x * 100) / 100 + 'px' }
  var num = function (x) { return Math.round(x * 10000) / 10000 }

  // --- Состояние ---------------------------------------------------------------------
  var P, st, W, H, box, textColor, pal, fam, A, D
  var nodes = {}
  var time = 0

  var FAM = { display: '"FarmUnbounded"', text: '"FarmMontserrat"', serif: '"FarmPlayfair"' }
  var EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'

  var PALETTES = {
    sunset: ['#1a0f1f', '#ff7a59', '#ffb347', '#c2477a'], ocean: ['#071a2b', '#1fb6ff', '#2fe2c4', '#3a5bff'],
    forest: ['#0c1a12', '#3ddc84', '#a3e635', '#1f8a5b'], neon: ['#0d0a1f', '#ff3df2', '#5b5bff', '#00e5ff'],
    peach: ['#2a1612', '#ff9a8b', '#ffd1a8', '#ff6f91'], amber: ['#1c140a', '#f0a33a', '#ffd166', '#e2622f'],
    berry: ['#1a0b16', '#d6336c', '#9b5de5', '#f15bb5'], sky: ['#0b1426', '#7dd3fc', '#a78bfa', '#38bdf8'],
  }
  function paletteFor(name, seed) {
    if (name && PALETTES[name]) return PALETTES[name]
    var h = 0, names = Object.keys(PALETTES)
    Array.from(String(seed || '')).forEach(function (ch) { h = (h * 31 + ch.charCodeAt(0)) >>> 0 })
    return PALETTES[names[h % names.length]]
  }

  /** Размер шрифта, при котором самое длинное слово влезает в ширину блока */
  function fitSize(base, width, words, k) {
    var longest = Math.max.apply(null, [1].concat(words.map(function (w) { return String(w).length })))
    return Math.min(base, Math.floor(width / (longest * k)))
  }

  // --- Оформление текста ----------------------------------------------------------------
  /** Подложка текста: тень, плашка, обводка или без */
  function backing(color) {
    var light = isLight(color)
    if (!st || st.backing === 'shadow') return light ? { textShadow: '0 3px 18px rgba(0,0,0,0.55)' } : {}
    if (st.backing === 'outline') return { webkitTextStroke: '0.12em ' + (light ? '#000' : '#fff'), paintOrder: 'stroke fill' }
    if (st.backing === 'plate') return { background: light ? 'rgba(0,0,0,0.72)' : '#FFFFFF', padding: '0.06em 0.3em', borderRadius: '0.22em', boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone' }
    return {}
  }
  /** Акцентное слово: цветом, маркером, свечением или крупнее */
  function accent(color) {
    if (!st) return { color: color === WHITE ? BUTTER : '#8A5A00', fontWeight: '800' }
    var a = st.accentMode !== 'marker' && !isLight(color) && isLight(st.accent) && st.backing !== 'plate' ? '#8A5A00' : st.accent
    if (st.accentMode === 'marker') return { background: a, color: onColor(a), padding: '0 0.14em', borderRadius: '0.16em', boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone' }
    if (st.accentMode === 'glow') return { color: a, textShadow: '0 0 0.35em ' + a + ', 0 0 0.12em ' + a }
    if (st.accentMode === 'bigger') return { color: a, fontSize: '1.18em', fontWeight: '800' }
    return { color: a, fontWeight: '800' }
  }

  // --- Фоны под тему -------------------------------------------------------------------
  function buildBackground(root, index) {
    var kind = index % 3, seed = 1000 + index * 97, draw = []
    var mesh = function (s) {
      var n = el('div', { filter: 'saturate(1.15)' }, root); n.className = 'full'
      draw.push(function (t) {
        var r = rnd(s)
        var blobs = [1, 2, 3, 1].map(function (c, i) {
          var ph = r() * Math.PI * 2, sp = 0.15 + r() * 0.2, rad = Math.round((0.32 + r() * 0.16) * Math.max(H, 1400))
          var x = 50 + Math.sin(t * sp + ph) * 30 * (i % 2 ? 1 : -1), y = 20 + i * 22 + Math.cos(t * sp * 0.8 + ph) * 12
          return 'radial-gradient(' + rad + 'px ' + rad + 'px at ' + num(x) + '% ' + num(y) + '%, ' + pal[c] + 'b0 0%, ' + pal[c] + '55 30%, ' + pal[c] + '00 72%)'
        })
        set(n, 'background', blobs.join(',') + ', ' + pal[0])
      })
    }
    var particles = function (s, count) {
      var r = rnd(s + 7), span = H + 180
      for (var i = 0; i < count; i++) (function (i) {
        var x = r() * W, size = 6 + r() * 26, speed = 0.6 + r() * 2.2, blur = r() < 0.4 ? 6 : 1, y0 = r() * span
        var n = el('div', { position: 'absolute', left: '0', top: '0', width: size + 'px', height: size + 'px', borderRadius: '50%', background: pal[1 + (i % 3)], opacity: String(0.25 + (i % 4) * 0.12), filter: 'blur(' + blur + 'px)' }, root)
        draw.push(function (t) {
          var f = t * FR, y = (((y0 - f * speed) % span) + span) % span - 90
          set(n, 'transform', 'translate(' + px(x + Math.sin((f + i * 13) / 40) * 18) + ',' + px(y) + ')')
        })
      })(i)
    }
    var waves = function () {
      var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('width', W); svg.setAttribute('height', H); svg.style.cssText = 'position:absolute;left:0;top:0'
      root.appendChild(svg)
      var wave = function (amp, len, phase, base, flip, fill, op) {
        var n = document.createElementNS(NS, 'path'); n.setAttribute('fill', fill); n.setAttribute('opacity', op); svg.appendChild(n)
        var edge = flip ? 0 : H
        draw.push(function (t) {
          var d = 'M 0 ' + edge + ' L 0 ' + num(base)
          for (var x = 0; x <= W; x += 30) d += ' L ' + x + ' ' + num(base + Math.sin(x / len + phase(t * FR)) * amp)
          n.setAttribute('d', d + ' L ' + W + ' ' + edge + ' Z')
        })
      }
      ;[0, 1, 2].forEach(function (i) { wave(40 + i * 18, 160 + i * 40, function (f) { return f / (24 + i * 8) + i }, H * 0.72 + i * 110, false, pal[1 + i], 0.32 - i * 0.06) })
      ;[0, 1].forEach(function (i) { wave(30 + i * 14, 140 + i * 50, function (f) { return -f / (30 + i * 10) + i * 2 }, H * 0.156 - i * 90, true, pal[3 - i], 0.22 - i * 0.06) })
    }
    var aurora = function () {
      // Размываем уменьшенную копию: то же сияние, но без тяжёлого blur на весь кадр
      var s = 4, n = el('div', {
        position: 'absolute', left: px(-W * 0.5), top: px(-H * 0.1), width: px(W * 2 / s), height: px(H * 1.21 / s),
        transform: 'scale(' + s + ')', transformOrigin: '0 0', filter: 'blur(' + 140 / s + 'px)', opacity: '0.55',
      }, root)
      draw.push(function (t) { set(n, 'background', 'conic-gradient(from ' + num(t * FR * 0.6) + 'deg at 50% 45%, ' + pal[1] + ', ' + pal[2] + ', ' + pal[3] + ', ' + pal[1] + ')') })
    }
    style(root, { background: pal[0] })
    if (kind === 0) { mesh(seed); particles(seed, 36) }
    else if (kind === 1) { mesh(seed + 3); waves() }
    else { aurora(); particles(seed, 22) }
    var shade = el('div', { background: 'linear-gradient(180deg, rgba(0,0,0,0) 30%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 80%)' }, root); shade.className = 'full'
    return function (t) { draw.forEach(function (fn) { fn(t) }) }
  }

  // --- Основная дорожка ------------------------------------------------------------------
  function zoomAt(t, zooms) {
    for (var i = 0; i < zooms.length; i++) {
      var z = zooms[i], s = z.start, e = z.start + z.dur
      if (t < s || t > e) continue
      var ramp = Math.min(0.25, (e - s) / 2)
      // Чередуем плавный наезд и резкий punch-in для живости
      var inn = Math.round(s) % 2 === 0 ? Math.min(2 / FR, ramp) : ramp
      return lerp(t, [s, s + inn, e - ramp, e], [1, z.scale, z.scale, 1], easeInOut)
    }
    return 1
  }

  function buildLayers() {
    nodes.layers = P.layers.map(function (l) {
      var n = document.getElementById(l.id)
      if (!n) return null
      var it = { l: l, n: n, mv: n.querySelector('.mv'), draw: null }
      if (l.kind === 'bg') { n.textContent = ''; it.draw = buildBackground(n, l.bg) }
      return it
    }).filter(Boolean)
    nodes.base = document.getElementById('base')
    if (P.fx.some(function (x) { return x.type === 'whip' }) && !document.getElementById('whip-blur')) {
      var holder = el('div', { position: 'absolute', width: '0', height: '0', overflow: 'hidden' }, document.body)
      holder.innerHTML = '<svg width="0" height="0"><filter id="whip-blur" x="-20%" width="140%" y="0" height="100%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>'
    }
    var old = document.getElementById('film'); if (old) old.remove()
    if (P.mode !== 'cut' && !P.alpha) {
      var film = el('div'); film.id = 'film'; film.className = 'full'
      nodes.base.parentNode.insertBefore(film, nodes.base.nextSibling)
      var v = el('div', { background: 'radial-gradient(120% 85% at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.45) 100%)' }, film); v.className = 'full'
      nodes.grain = el('div', { position: 'absolute', left: '-256px', top: '-256px', width: W + 512 + 'px', height: H + 512 + 'px', opacity: '0.06', mixBlendMode: 'overlay', backgroundImage: 'url(' + noise() + ')' }, film)
    } else nodes.grain = null
  }

  /** Плитка плёночного зерна: одна на ролик, дальше только сдвигается */
  var noiseUrl = null
  function noise() {
    if (noiseUrl) return noiseUrl
    var c = document.createElement('canvas'); c.width = c.height = 256
    var g = c.getContext('2d'), img = g.createImageData(256, 256), r = rnd(77)
    for (var i = 0; i < img.data.length; i += 4) { var v = (r() + r()) * 127.5; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255 }
    g.putImageData(img, 0, 0)
    return (noiseUrl = c.toDataURL('image/png'))
  }

  var DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  function drawLayers(t) {
    var zoom = P.mode === 'cut' ? zoomAt(t, P.plan.zooms || []) : 1
    nodes.layers.forEach(function (it, i) {
      var l = it.l, last = l.end >= D - 0.05
      var on = t >= l.start - 0.0005 && (t < l.end - 0.0005 || last)
      if (!on) { set(it.n, 'opacity', '0'); set(it.n, 'visibility', 'hidden'); return }
      set(it.n, 'visibility', 'visible')
      var enter = l.fade && !l.ghost ? easeOut(clamp((t - l.start) / l.fade, 0, 1)) : 1
      var op = enter, tf = enter < 1 ? 'scale(' + num(1.03 - enter * 0.03) + ')' : 'none', clip = 'none'
      if (l.ghost) {
        var g = clamp((t - l.start) / l.span, 0, 1)
        if (l.ghost === 'mix') op = 1 - easeInOut(g)
        else {
          var cutp = num(easeInOut(g) * 100)
          clip = l.dir > 0 ? 'inset(0 0 0 ' + cutp + '%)' : 'inset(0 ' + cutp + '% 0 0)'
        }
      }
      set(it.n, 'opacity', String(num(op))); set(it.n, 'transform', tf); set(it.n, 'clipPath', clip)
      var p = clamp((t - l.t0) / Math.max(0.1, l.dur + (l.fade || 0)), 0, 1)
      if (l.kind === 'main') set(it.mv, 'transform', zoom === 1 ? 'none' : 'scale(' + num(zoom) + ')')
      else if (l.kind === 'video') set(it.mv, 'transform', 'scale(' + num(1 + p * 0.06) + ')')
      else if (l.kind === 'image') { var d = DIRS[l.index % 4]; set(it.mv, 'transform', 'scale(' + num(1.08 + p * 0.1) + ') translate(' + num(d[0] * p * 2.5) + '%,' + num(d[1] * p * 2.5) + '%)') }
      else if (it.draw) it.draw(t - l.t0)
    })
    // Зум-блюр и хлист: вся дорожка разгоняется к склейке и тормозит после неё
    var tf2 = 'none', fl = 'none'
    for (var i = 0; i < P.fx.length; i++) {
      var x = P.fx[i], half = 0.2, u = (t - x.t) / half
      if (u <= -1 || u >= 1) continue
      var e = u < 0 ? Math.pow(1 + u, 3) : Math.pow(1 - u, 3)
      if (e < 0.004) break
      if (x.type === 'zoom') { tf2 = 'scale(' + num(1 + e * (u < 0 ? 0.55 : 0.35)) + ')'; fl = 'blur(' + num(e * 16) + 'px)' }
      else {
        tf2 = 'translate(' + num((u < 0 ? -1 : 1) * x.dir * 14 * e) + '%,0) scale(' + num(1 + 0.32 * e) + ')'
        document.querySelector('#whip-blur feGaussianBlur').setAttribute('stdDeviation', num(e * 70) + ' 0')
        fl = 'url(#whip-blur)'
      }
      break
    }
    if (nodes.base) { set(nodes.base, 'transform', tf2); set(nodes.base, 'filter', fl) }
    if (nodes.grain) { var s = Math.floor(t * FR / 2) % 50; set(nodes.grain, 'transform', 'translate(' + ((s * 97) % 256) + 'px,' + ((s * 151) % 256) + 'px)') }
  }

  // --- Субтитры -----------------------------------------------------------------------------
  var READY = 0.05
  function Captions(parent, list, hookEnd) {
    var root = el('div', { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%' }, parent)
    var current = null, parts = null
    var b = box.captions, anim = A.capAnim

    function build(block) {
      root.textContent = ''
      var line = block.style === 'line'
      var orbit = anim === 'orbit'
      var words = block.words, texts = words.map(function (w) { return w.text })
      var outer = el('div', { position: 'absolute', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', display: 'flex', alignItems: 'center', justifyContent: 'center' }, root)
      var family = fam.sub || (line ? FAM.display : FAM.text)
      if (orbit) {
        // Слова едут по кольцу вокруг человека: текущее — впереди, остальные уходят за спину
        var size = fitSize(b.size * 1.55, W * 0.62, texts, 0.64)
        var ring = el('div', { position: 'absolute', left: '50%', top: '40%', width: '0', height: '0', transformStyle: 'preserve-3d' }, outer)
        outer.style.perspective = '1200px'
        parts = words.map(function (w) {
          var n = el('div', { position: 'absolute', left: '0', top: '0', whiteSpace: 'nowrap', fontFamily: family + ',' + EMOJI, fontWeight: line ? '700' : '800', fontSize: size + 'px', lineHeight: '1.15', color: textColor }, ring)
          var s = el('span', backing(textColor), n, w.text)
          if (w.accent) style(s, accent(textColor))
          return { w: w, n: n }
        })
        return
      }
      var inner = el('div', {
        maxWidth: line ? '100%' : b.blockWidth + 'px', textAlign: b.align, fontFamily: family + ',' + EMOJI, fontWeight: line ? '700' : '600',
        fontSize: (line ? fitSize(b.lineSize, b.width, texts, 0.72) : fitSize(b.size, b.blockWidth, texts, 0.58)) + 'px',
        overflowWrap: 'anywhere', lineHeight: st && st.backing === 'plate' ? '1.42' : anim === 'karaoke' ? '1.28' : '1.15', color: textColor, textTransform: line ? 'uppercase' : 'none',
        textShadow: st ? 'none' : textColor === WHITE ? '0 2px 14px rgba(0,0,0,0.55)' : 'none',
      }, outer)
      var plate = el('span', st ? backing(textColor) : null, inner)
      if (anim === 'karaoke') plate.style.wordSpacing = '0.14em'
      var block2 = anim === 'karaoke' || anim === 'pop' || anim === 'bounce'
      parts = words.map(function (w, i) {
        var n = el('span', null, plate)
        if (block2) n.className = 'w'
        if (w.accent) style(n, accent(textColor))
        var item = { w: w, n: n, i: i, base: { color: n.style.color || '', background: n.style.background || '' } }
        if (anim === 'type') { item.on = el('span', null, n, ''); item.off = el('span', { visibility: 'hidden' }, n, w.text) }
        else n.textContent = w.text
        item.gap = i < words.length - 1 ? document.createTextNode(' ') : null
        if (item.gap) plate.appendChild(item.gap)
        return item
      })
      parts.inner = inner
      parts.plate = !!(st && st.backing === 'plate')
      if (anim === 'type') parts.caret = el('span', { display: 'inline-block', width: '0.07em', height: '0.95em', marginLeft: '0.04em', marginRight: '-0.11em', verticalAlign: '-0.12em', background: st ? st.accent : BUTTER })
    }

    return function (t) {
      var block = null
      if (t >= hookEnd && !(nodes.ctaOn && P.mode !== 'cut')) for (var i = 0; i < list.length; i++) if (t >= list[i].start && t < list[i].end) { block = list[i]; break }
      if (!block) { show(root, false); return }
      if (block !== current) { build(block); current = block }
      show(root, true)
      var appear = lerp((t - block.start) * FR, [0, 3], [0.92, 1])
      if (anim === 'orbit') { orbitDraw(t); return }
      set(parts.inner, 'transform', anim === 'classic' || anim === 'karaoke' ? 'scale(' + num(appear) + ')' : 'none')
      var active = -1
      parts.forEach(function (p, i) { if (t >= p.w.start - READY) active = i })
      parts.forEach(function (p, i) {
        var age = t - (p.w.start - READY), on = age >= 0
        if (anim === 'classic') {
          // С плашкой слова появляются по одному, без пустого места под будущие
          if (parts.plate) { set(p.n, 'display', on ? 'inline' : 'none'); if (p.gap) p.gap.nodeValue = on && i < active ? ' ' : '' }
          else set(p.n, 'opacity', on ? '1' : '0')
        } else if (anim === 'karaoke') {
          var now = i === active, hl = st ? st.accent : BUTTER
          set(p.n, 'opacity', on ? '1' : '0.5')
          set(p.n, 'color', now ? onColor(hl) : p.base.color || 'inherit')
          set(p.n, 'background', now ? hl : p.base.background || 'transparent')
          set(p.n, 'borderRadius', '0.14em')
          set(p.n, 'boxShadow', now ? '0 0 0 0.07em ' + hl : 'none')
          set(p.n, 'textShadow', now ? 'none' : 'inherit')
          set(p.n, 'transform', now ? 'scale(' + num(mixn(0.96, 1.04, easeBack(clamp(age / 0.16, 0, 1)))) + ')' : 'none')
        } else if (anim === 'pop') {
          set(p.n, 'opacity', String(num(clamp(age / 0.06, 0, 1))))
          set(p.n, 'transform', 'scale(' + num(on ? mixn(0.35, 1, easeBack(clamp(age / 0.22, 0, 1))) : 0.35) + ')')
        } else if (anim === 'bounce') {
          var k = clamp(age / 0.5, 0, 1)
          set(p.n, 'opacity', String(num(clamp(age / 0.08, 0, 1))))
          set(p.n, 'transform', 'translateY(' + num(on ? -(1 - bounceOut(k)) * 0.9 : -0.9) + 'em) rotate(' + num((1 - k) * (i % 2 ? 7 : -7)) + 'deg)')
        } else if (anim === 'type') {
          var chars = p.chars || (p.chars = Array.from(p.w.text)), len = Math.max(0.08, Math.min(p.w.end - p.w.start, chars.length * 0.055))
          var shown = on ? Math.min(chars.length, Math.ceil(chars.length * clamp(age / len, 0, 1) + 0.001)) : 0
          if (p.shown !== shown) { p.shown = shown; p.on.textContent = chars.slice(0, shown).join(''); p.off.textContent = parts.plate ? '' : chars.slice(shown).join('') }
          // Плашка растёт вместе с текстом, без пустого места под ещё не напечатанное
          if (parts.plate) { set(p.n, 'display', on ? 'inline' : 'none'); if (p.gap) p.gap.nodeValue = on && i < active ? ' ' : '' }
          if (i === active && parts.caretAt !== i) { parts.caretAt = i; p.n.insertBefore(parts.caret, p.off) }
        }
      })
      if (anim === 'type') set(parts.caret, 'opacity', Math.floor(t * 4) % 2 ? '0.25' : '1')
    }

    function orbitDraw(t) {
      var at = 0
      parts.forEach(function (p, i) { if (i) at += easeInOut(clamp((t - (p.w.start - 0.1)) / 0.24, 0, 1)) })
      var R = Math.min(W * 0.44, 620), step = 50 * Math.PI / 180
      parts.forEach(function (p, i) {
        var a = (i - at) * step, c = Math.cos(a), near = clamp((c + 0.15) / 1.15, 0, 1)
        var born = i === 0 ? clamp((t - p.w.start + 0.1) / 0.15, 0, 1) : 1
        set(p.n, 'opacity', String(num(Math.abs(a) > 1.75 ? 0 : Math.pow(near, 1.5) * born)))
        set(p.n, 'zIndex', String(Math.round(c * 100) + 100))
        set(p.n, 'transform', 'translate(-50%,-50%) translate3d(' + px(Math.sin(a) * R) + ',' + px((1 - c) * -70) + ',' + px((c - 1) * R) + ') rotateY(' + num(a * 46) + 'deg)')
      })
    }
  }

  // --- Хук ------------------------------------------------------------------------------------
  function accentText(color) { return st ? (st.accentMode === 'marker' ? color : st.accent) : color === WHITE ? BUTTER : '#7A4E00' }

  function Hook(parent) {
    var hook = P.plan.hook, b = box.hook, kind = A.hookAnim
    if (!hook || !hook.chunks || !hook.chunks.length || !(hook.end > 0)) return function () {}
    var root = el('div', { position: 'absolute', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '8px' }, parent)
    var family = (fam.hook || FAM.display) + ',' + EMOJI
    var fade = function (t) { return lerp(t * FR, [hook.end * FR - 6, hook.end * FR], [1, 0]) }
    var gone = function (t) { var off = t > hook.end || t < 0; show(root, !off); if (!off) set(root, 'opacity', String(num(fade(t)))); return off }
    var starts = hook.chunks.map(function (_, i) { return 0.05 + i * hook.chunkDur })
    var hl = st ? st.accent : BUTTER
    // Крупный текст без подложки тонет на светлом кадре: мягкая тень под всем блоком
    if (st && st.backing === 'none' && kind !== 'sticker' && kind !== 'classic' && isLight(textColor)) style(root, { filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.5))' })

    if (kind === 'title') {
      // Весь хук сразу: строки выезжают из-под маски, снизу растёт черта
      var words = hook.chunks.flat()
      var tx = el('div', { width: '100%', textAlign: 'center', fontFamily: family, fontWeight: '700', lineHeight: '1.08', letterSpacing: '-1px', color: textColor }, root)
      var items = words.map(function (w, i) {
        var mask = el('span', { display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', padding: '0.1em 0.08em', margin: '-0.1em -0.08em' }, tx)
        var s = el('span', { display: 'inline-block' }, mask, w)
        style(s, st && st.backing === 'plate' ? { } : backing(textColor))
        if (i >= words.length - hook.chunks[hook.chunks.length - 1].length) style(s, { color: accentText(textColor) })
        tx.appendChild(document.createTextNode(' '))
        return s
      })
      if (st && st.backing === 'plate') style(tx, { background: isLight(textColor) ? 'rgba(0,0,0,0.72)' : '#FFFFFF', borderRadius: '0.25em', padding: '0.25em 0.2em' })
      fitText(tx, b.size * 1.25, b.width, b.height - 40, words)
      var bar = el('div', { width: '220px', height: '14px', borderRadius: '7px', background: hl, marginTop: '26px' }, root)
      return function (t) {
        if (gone(t)) return
        items.forEach(function (s, i) { var k = easeOut(clamp((t - 0.04 - i * 0.07) / 0.38, 0, 1)); set(s, 'transform', 'translateY(' + num((1 - k) * 115) + '%)') })
        set(bar, 'transform', 'scaleX(' + num(easeOut(clamp((t - 0.25) / 0.5, 0, 1))) + ')')
      }
    }

    if (kind === 'kinetic') {
      // По одному куску на весь экран, каждый влетает по-своему
      style(root, { display: 'block' })
      var big = hook.chunks.map(function (chunk, i) {
        var wrap = el('div', { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }, root)
        var n = el('div', { textAlign: 'center', fontFamily: family, fontWeight: '700', lineHeight: '1', letterSpacing: '-2px', color: i === hook.chunks.length - 1 || i % 3 === 2 ? accentText(textColor) : textColor }, wrap)
        el('span', backing(textColor), n, chunk.join(' '))
        fitText(n, b.size * 2.2, b.width, b.height, chunk)
        return { wrap: wrap, n: n }
      })
      return function (t) {
        if (gone(t)) return
        big.forEach(function (x, i) {
          var on = t >= starts[i] && (i === big.length - 1 || t < starts[i + 1])
          show(x.wrap, on)
          if (!on) return
          var age = t - starts[i], k = easeOut(clamp(age / 0.2, 0, 1)), drift = 1 + Math.min(age, 2) * 0.035, way = i % 3
          set(x.n, 'transform', way === 0 ? 'scale(' + num(mixn(2.3, 1, k) * drift) + ')' : way === 1 ? 'translateX(' + num((1 - k) * -90) + '%) skewX(' + num((1 - k) * 22) + 'deg) scale(' + num(drift) + ')' : 'translateY(' + num((1 - k) * 140) + '%) rotate(' + num((1 - k) * 12) + 'deg) scale(' + num(drift) + ')')
          set(x.n, 'filter', k < 0.98 ? 'blur(' + num((1 - k) * 14) + 'px)' : 'none')
        })
      }
    }

    if (kind === 'sticker') {
      // Каждый кусок — наклейка со своим наклоном
      style(root, { gap: '18px' })
      var tags = hook.chunks.map(function (chunk, i) {
        var last = i === hook.chunks.length - 1, bg = last || i % 2 ? hl : '#FFFFFF'
        return el('div', {
          fontFamily: family, fontWeight: '700', lineHeight: '1.05', letterSpacing: '-1px', color: onColor(bg), background: bg, padding: '0.2em 0.42em 0.24em', borderRadius: '0.24em',
          boxShadow: '0 14px 34px rgba(0,0,0,0.28)', whiteSpace: 'nowrap',
        }, root, chunk.join(' '))
      })
      tags.forEach(function (n, i) { fitText(n, b.size * 1.02, b.width - 40, b.height, [hook.chunks[i].join(' ')]) })
      var total = tags.reduce(function (s, n) { return s + n.offsetHeight + 18 }, 0)
      var squeeze = Math.min(1, b.height / Math.max(1, total))
      return function (t) {
        if (gone(t)) return
        set(root, 'transform', 'scale(' + num(squeeze) + ')')
        tags.forEach(function (n, i) {
          var age = t - starts[i], k = clamp(age / 0.26, 0, 1), tilt = (i % 2 ? 2.6 : -3.2) * (1 - (i % 3) * 0.2)
          show(n, age >= 0)
          set(n, 'transform', 'rotate(' + num(tilt + (1 - easeOut(k)) * 14) + 'deg) scale(' + num(age < 0 ? 0 : mixn(0.2, 1, easeBack(k))) + ')')
        })
      }
    }

    // Исходный хук: куски по 1–2 слова, каждый третий — курсивом с засечками
    var rows = hook.chunks.map(function (chunk, i) {
      var italic = !(st && st.hookFont) && !fam.own && i % 3 === 1, last = i === hook.chunks.length - 1
      var n = el('div', {
        fontFamily: (italic ? FAM.serif : fam.hook || FAM.display) + ',' + EMOJI, fontStyle: italic ? 'italic' : 'normal', fontWeight: '700',
        fontSize: fitSize(italic ? b.size * 0.9 : b.size, b.width, chunk.join(' ').split(' '), italic ? 0.55 : 0.72) + 'px', lineHeight: '1.02',
        color: last ? accentText(textColor) : textColor, textAlign: 'center', letterSpacing: italic ? '0' : '-1px',
        textShadow: st ? 'none' : textColor === WHITE ? '0 3px 18px rgba(0,0,0,0.5)' : 'none',
      }, root)
      var s = el('span', st ? backing(textColor) : null, n, italic ? chunk.join(' ').toLowerCase() : chunk.join(' '))
      if (st && last && st.accentMode !== 'color' && st.accentMode !== 'bigger') style(s, accent(textColor))
      return n
    })
    return function (t) {
      if (gone(t)) return
      rows.forEach(function (n, i) {
        var age = (t - starts[i]) * FR
        set(n, 'display', age < -0.01 ? 'none' : 'block')
        set(n, 'transform', 'scale(' + num(lerp(age, [0, 3, 6], [0.4, 1.12, 1])) + ')')
      })
    }
  }

  /** Подбирает кегль по настоящей ширине текста, чтобы слова не рвались и не вылезали */
  function fitText(n, base, width, height, words) {
    var size = Math.floor(base)
    n.style.maxWidth = width + 'px'
    var pad = function () { var cs = getComputedStyle(n); return parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) }
    for (var i = 0; i < 40; i++) {
      n.style.fontSize = size + 'px'
      if (n.scrollWidth <= width + 1 && n.offsetHeight <= height + 1 && longest(n, size, words) + pad() <= width) return
      size = Math.floor(size * 0.94)
    }
  }
  var ruler = null
  function longest(n, size, words) {
    ruler = ruler || document.createElement('canvas').getContext('2d')
    var cs = getComputedStyle(n)
    ruler.font = cs.fontWeight + ' ' + size + 'px ' + cs.fontFamily
    return Math.max.apply(null, words.map(function (w) { return ruler.measureText(w).width })) * 1.04
  }

  // --- Накладки ---------------------------------------------------------------------------------
  function Headings(parent) {
    var list = (P.plan.headings || []).map(function (h) {
      var n = el('div', { position: 'absolute', left: box.heading.cx - 520 + 'px', width: '1040px', bottom: box.heading.bottom + 'px', textAlign: 'center', fontFamily: (fam.hook || FAM.display) + ',' + EMOJI, fontWeight: '700', fontSize: box.heading.size + 'px', lineHeight: '1.05', color: (st && st.text) || WHITE, textTransform: 'uppercase' }, parent)
      el('span', st ? backing((st && st.text) || WHITE) : null, n, h.text)
      return { h: h, n: n }
    })
    return function (t) {
      list.forEach(function (x) {
        var f = (t - x.h.start) * FR, end = 1.8 * FR, on = f >= 0 && t < x.h.start + x.h.dur && !(nodes.ctaOn && P.mode !== 'cut')
        if (!on) { show(x.n, false); return }
        set(x.n, 'visibility', 'visible')
        set(x.n, 'opacity', String(num(lerp(f, [0, 3, end - 5, end], [0, 1, 1, 0]))))
        set(x.n, 'transform', 'translateY(' + num(lerp(f, [0, 5], [30, 0], easeOut)) + 'px)')
      })
    }
  }

  function Memes() {
    var list = (P.plan.memes || []).map(function (m, i) {
      var n = document.getElementById('M' + i)
      if (!n) return null
      var b = m.start < P.plan.hook.end ? box.hookMeme : box.meme
      style(n, { left: b.cx - b.max / 2 + 'px', top: b.cy - b.max / 2 + 'px', width: b.max + 'px', height: b.max + 'px' })
      return { m: m, n: n, rot: ((m.id.length * 7) % 9) - 4 }
    }).filter(Boolean)
    return function (t) {
      list.forEach(function (x) {
        var dur = Math.max(8, x.m.dur * FR), f = (t - x.m.start) * FR
        if (f < 0 || f >= dur) { show(x.n, false); return }
        show(x.n, true)
        set(x.n, 'transform', 'scale(' + num(lerp(f, [0, 3, 6, dur - 4, dur], [0.2, 1.1, 1, 1, 0.2])) + ') rotate(' + x.rot + 'deg)')
      })
    }
  }

  function Roller(parent) {
    if (!P.emoji && !P.rollerSrc) return function () {}
    var size = box.roller.size, css = { position: 'absolute', left: '0', top: box.roller.top + 'px', width: size + 'px', height: size + 'px' }
    var n = P.rollerSrc ? el('img', css, parent) : el('div', css, parent, P.emoji)
    if (P.rollerSrc) { n.src = P.rollerSrc; n.style.objectFit = 'contain' } else style(n, { fontFamily: EMOJI, fontSize: size * 0.86 + 'px', lineHeight: size + 'px', textAlign: 'center' })
    return function (t) {
      // Катится без проскальзывания: угол = путь / радиус
      var way = clamp(t / D, 0, 1) * (W - size - 48)
      set(n, 'transform', 'translateX(' + px(24 + way) + ') rotate(' + num((way / (size / 2)) * (180 / Math.PI)) + 'deg)')
    }
  }

  function Progress(parent) {
    if (!A.progress) return function () {}
    var rail = el('div', { position: 'absolute', left: '0', top: '0', width: '100%', height: '12px', background: 'rgba(255,255,255,0.24)' }, parent)
    var bar = el('div', { width: '100%', height: '100%', background: st ? st.accent : BUTTER, transformOrigin: '0 50%' }, rail)
    return function (t) { set(bar, 'transform', 'scaleX(' + num(clamp(t / D, 0, 1)) + ')') }
  }

  /** Подпись автора и логотип бренда */
  function Chip(parent) {
    if (!A.author && !P.logoSrc) return function () {}
    var c = box.chip
    var n = el('div', { position: 'absolute', left: c.left + 'px', top: c.top + 'px', display: 'flex', alignItems: 'center', gap: '16px', maxWidth: W - c.left - (P.watermark ? 330 : c.left) + 'px' }, parent)
    if (P.logoSrc) { var img = el('img', { height: '76px', maxWidth: '260px', objectFit: 'contain', display: 'block' }, n); img.src = P.logoSrc }
    if (A.author) el('div', { padding: '10px 22px', borderRadius: '999px', background: 'rgba(0,0,0,0.5)', color: '#FFFFFF', fontFamily: FAM.text + ',' + EMOJI, fontWeight: '600', fontSize: '34px', lineHeight: '1.2', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, n, A.author)
    return function (t) {
      var k = easeOut(clamp((t - 0.2) / 0.4, 0, 1))
      set(n, 'opacity', String(num(k))); set(n, 'transform', 'translateX(' + num((1 - k) * -60) + 'px)')
    }
  }

  /** Финальный призыв: последние секунды ролика */
  function Cta(parent) {
    nodes.ctaOn = false
    if (!A.cta) return function () {}
    var len = Math.min(2.8, D * 0.35), from = D - len, hl = st ? st.accent : BUTTER
    var root = el('div', { background: 'linear-gradient(180deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.42) 55%, rgba(0,0,0,0.1) 100%)' }, parent); root.className = 'full'
    var wrap = el('div', { position: 'absolute', left: '60px', right: '60px', top: box.cta.cy + 'px', height: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }, root)
    var n = el('div', { textAlign: 'center', fontFamily: (fam.hook || FAM.display) + ',' + EMOJI, fontWeight: '700', lineHeight: '1.12', color: onColor(hl), background: hl, padding: '0.42em 0.7em 0.46em', borderRadius: '0.5em', boxShadow: '0 24px 60px rgba(0,0,0,0.35)', textWrap: 'balance' }, wrap, A.cta)
    fitText(n, box.cta.size, Math.min(W - 120, 1200), H * 0.3, A.cta.split(/\s+/))
    return function (t) {
      var age = t - from
      nodes.ctaOn = age >= 0
      show(root, age >= 0)
      if (age < 0) return
      set(root, 'opacity', String(num(clamp(age / 0.2, 0, 1))))
      var pulse = age > 0.5 ? 1 + Math.sin((age - 0.5) * Math.PI * 2 / 0.9) * 0.02 : 1
      set(n, 'transform', 'scale(' + num(mixn(0.6, 1, easeBack(clamp(age / 0.35, 0, 1))) * pulse) + ')')
    }
  }

  /** Демо: водяной знак в углу и внизу */
  function Watermark(parent) {
    if (!P.watermark) return
    var m = box.mark
    el('div', { position: 'absolute', right: m.right + 'px', top: m.top + 'px', padding: '10px 18px', borderRadius: '999px', background: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.85)', fontFamily: FAM.text, fontWeight: '600', fontSize: '30px' }, parent, P.watermarkText || 'tyne.pro · демо')
    el('div', { position: 'absolute', left: '0', right: '0', bottom: m.bottom + 'px', textAlign: 'center', color: 'rgba(255,255,255,0.35)', fontFamily: FAM.display, fontWeight: '700', fontSize: '44px', letterSpacing: '2px' }, parent, 'TYNE.PRO')
  }

  // --- Сборка сцены --------------------------------------------------------------------------------
  var draws = []
  function setup(props) {
    P = props; W = P.W; H = P.H; D = P.durationSec; box = P.box
    var s = P.style
    A = { capAnim: (s && s.capAnim) || 'classic', hookAnim: (s && s.hookAnim) || 'classic', progress: !!(s && s.progress), author: (s && s.author) || '', cta: (s && s.cta) || '' }
    // Классика без своих настроек — ровно исходный вид фермы
    st = s && !(s.preset === 'classic' && !s.hookFont && !s.subFont && !s.text && s.accent === BUTTER && s.accentMode === 'color' && s.backing === 'shadow') ? s : null
    var own = P.fonts.own ? '"Farm_own"' : null
    fam = { own: own, hook: own || (st && st.hookFont && P.fonts.hook ? '"Farm_hook"' : null), sub: own || (st && st.subFont && P.fonts.sub ? '"Farm_sub"' : null) }
    textColor = (st && st.text) || (P.mode !== 'cut' || P.landscape ? WHITE : P.captionColor || WHITE)
    pal = paletteFor(P.plan.palette, P.plan.title)
  }
  function build(first) {
    var over = document.getElementById('over'), top = document.getElementById('top')
    over.textContent = ''; top.textContent = ''
    if (first) buildLayers()
    draws = []
    if (!P.alpha) draws.push(drawLayers)
    var cta = document.createElement('div'); cta.className = 'full'
    top.appendChild(cta) // размер текста измеряется только на странице
    draws.push(Cta(cta))
    draws.push(Captions(over, P.plan.captions || [], P.plan.hook ? P.plan.hook.end : 0))
    if (P.voiceoverCaptions.length) draws.push(Captions(over, P.voiceoverCaptions, 0))
    draws.push(Headings(over), Memes(), Hook(top), Roller(top), Chip(top))
    top.appendChild(cta) // призыв — поверх хука и подписи
    draws.push(Progress(top))
    Watermark(top)
    seek(time)
  }
  function seek(t) {
    time = clamp(Number(t) || 0, 0, D)
    for (var i = 0; i < draws.length; i++) draws[i](time)
  }

  // --- Таймлайн движка: объект с тем же набором методов, без сторонней библиотеки анимации ----------
  var playing = false, rate = 1, subs = []
  var timeline = {
    play: function () { playing = true; return timeline }, pause: function (t) { playing = false; if (typeof t === 'number') seek(t); return timeline },
    seek: function (t) { seek(t); return timeline }, totalTime: function (t) { if (t == null) return time; seek(t); return timeline }, time: function (t) { if (t == null) return time; seek(t); return timeline },
    progress: function (k) { if (k == null) return time / D; seek(k * D); return timeline },
    duration: function () { return D }, totalDuration: function () { return D }, paused: function (v) { if (v == null) return !playing; playing = !v; return timeline },
    timeScale: function (v) { if (v == null) return rate; rate = v; return timeline }, add: function () { return timeline }, set: function () { return timeline },
    getChildren: function () { return subs }, kill: function () { return timeline }, invalidate: function () { return timeline }, eventCallback: function () { return null },
  }

  function update(next) {
    var keep = { W: P.W, H: P.H, format: P.format, alpha: P.alpha, layers: P.layers, fx: P.fx, box: P.box }
    setup(Object.assign({}, next, keep))
    build(false)
  }

  window.FarmRuntime = { seek: seek, update: update, get time() { return time }, get duration() { return D } }
  setup(JSON.parse(document.getElementById('farm-props').textContent))
  var fonts = Array.from(document.fonts || [])
  var ready = Promise.all(fonts.map(function (f) { return f.load().catch(function () {}) }))
  window.FarmRuntime.ready = ready.then(function () {
    build(true)
    window.__timelines = window.__timelines || {}
    window.__timelines.farm = timeline
    document.documentElement.dataset.ready = '1'
  })
})()
