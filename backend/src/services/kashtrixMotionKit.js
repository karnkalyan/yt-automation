/**
 * Offline Browser Runtime Kit injected into every HyperFrames render as `assets/kashtrix-kit.js`.
 * Provides deterministic, zero-blur, studio-grade primitives inspired by:
 * - Lucide + lucide-animated.com (1,500+ crisp vector icons with animated SVG stroke draw-on)
 * - ReactBits Pro (Blur Highlight, Shatter Type, Gradient Blob)
 * - react-clip-path (razor-sharp geometric CSS clip-path reveals)
 * - MengTo/threeui + react-3d-icons (Three.js PBR Physical Glass/Metallic 3D Fiber & Clay Icons)
 */
export const KASHTRIX_MOTION_KIT_JS = `(function (global) {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 1. LUCIDE + LUCIDE-ANIMATED ENGINE
   * Hydrates all <i data-lucide="..."> elements and animates their SVG strokes cleanly like lucide-animated.com.
   */
  function mountLucideIcons(rootEl, tl, startTime) {
    const scope = rootEl || document;
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons({
        root: scope,
        attrs: { 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      });
    }
    if (!tl || !global.gsap) return;
    const svgs = scope.querySelectorAll('svg.lucide');
    svgs.forEach(function (svg, idx) {
      const shapes = svg.querySelectorAll('path, circle, rect, line, polyline, polygon');
      const base = (startTime || 0.25) + idx * 0.12;
      tl.fromTo(
        svg,
        { scale: 0.78, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(1.7)' },
        base
      );
      shapes.forEach(function (el, si) {
        try {
          el.setAttribute('pathLength', '100');
          el.style.strokeDasharray = '100 120';
          el.style.strokeDashoffset = '100';
          tl.to(
            el,
            { strokeDashoffset: 0, duration: 0.55, ease: 'power3.out', autoRound: false },
            base + 0.06 + si * 0.04
          );
        } catch (e) {}
      });
    });
  }

  /**
   * 2. REACTBITS PRO: BLUR HIGHLIGHT
   * Softly blurs surrounding words while snapping sharp focus + luminous pill sweep onto key highlighted words.
   */
  function blurHighlight(selector, tl, startTime, highlightWordIndex, accentBg) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const words = (el.textContent || '').trim().split(/\\s+/).filter(Boolean);
    if (!words.length) return;
    const hiIdx = Number.isInteger(highlightWordIndex)
      ? Math.max(0, Math.min(words.length - 1, highlightWordIndex))
      : words.length - 1;
    const rawBg = String(accentBg || 'rgba(56, 189, 248, 0.22)');
    const bg = /^#[0-9a-f]{6}$/i.test(rawBg) ? rawBg + '33' : rawBg;
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    el.innerHTML = words
      .map(function (w, i) {
        const isHi = i === hiIdx;
        return (
          '<span class="kfx-bh-word" data-hi="' +
          (isHi ? '1' : '0') +
          '" style="display:inline-block;margin-right:0.3em;padding:' +
          (isHi ? '2px 14px' : '2px 0') +
          ';border-radius:10px;background:' +
          (isHi ? bg : 'transparent') +
          (isHi ? ';border:1px solid rgba(255,255,255,0.22);' : ';') +
          '">' +
          w +
          '</span>'
        );
      })
      .join(' ');
    const spans = el.querySelectorAll('.kfx-bh-word');
    const st = startTime || 0.2;
    spans.forEach(function (sp, i) {
      const isHi = sp.getAttribute('data-hi') === '1';
      tl.fromTo(
        sp,
        { opacity: 0, y: 18, filter: 'blur(10px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.48, ease: 'power3.out' },
        st + i * 0.07
      );
      if (!isHi) {
        // Keep non-highlighted words 100% crisp and readable (NEVER leave permanent blur!)
        tl.to(sp, { opacity: 0.72, filter: 'blur(0px)', duration: 0.35, ease: 'power2.out' }, st + 0.85);
      } else {
        tl.to(sp, { scale: 1.04, duration: 0.35, ease: 'power3.out' }, st + 0.85);
      }
    });
  }

  /**
   * 3. REACTBITS PRO: SHATTER TYPE (Deterministic 3D Reassembly)
   * Scatters letters cleanly in 3D space (seeded PRNG) and snaps them into razor-sharp alignment.
   */
  function shatterType(selector, tl, startTime, seed) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const text = el.textContent || '';
    const rand = mulberry32(seed || 1337);
    el.style.perspective = '900px';
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    const words = text.trim().split(/\\s+/).filter(Boolean);
    el.innerHTML = words
      .map(function (word) {
        const letters = Array.from(word)
          .map(function (ch) {
            return '<span class="kfx-sh-ch" style="display:inline-block;will-change:transform,opacity;">' + ch + '</span>';
          })
          .join('');
        return '<span style="display:inline-block;white-space:nowrap;margin-right:0.3em;">' + letters + '</span>';
      })
      .join(' ');
    const chars = el.querySelectorAll('.kfx-sh-ch');
    const st = startTime || 0.1;
    chars.forEach(function (ch, idx) {
      const dx = (rand() - 0.5) * 260;
      const dy = (rand() - 0.5) * 180;
      const rot = (rand() - 0.5) * 95;
      tl.fromTo(
        ch,
        { x: dx, y: dy, rotation: rot, scale: 0.4, opacity: 0 },
        { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 0.68, ease: 'power4.out' },
        st + idx * 0.022
      );
    });
  }

  /**
   * 3B. REACTBITS: SPLIT TEXT REVEAL (Masked char/word upward or directional slide)
   */
  function splitTextReveal(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const by = o.by || 'words';
    const dir = o.direction || 'up';
    const stagger = o.stagger || (by === 'chars' ? 0.025 : 0.075);
    const dur = o.duration || 0.55;
    const text = (el.textContent || '').trim();
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    if (by === 'chars') {
      const words = text.split(/\\s+/).filter(Boolean);
      el.innerHTML = words
        .map(function (word) {
          const letters = Array.from(word)
            .map(function (ch) {
              return '<span style="display:inline-block;overflow:hidden;vertical-align:bottom;"><span class="kfx-sp-in" style="display:inline-block;will-change:transform,opacity;">' + ch + '</span></span>';
            })
            .join('');
          return '<span style="display:inline-block;white-space:nowrap;margin-right:0.3em;">' + letters + '</span>';
        })
        .join(' ');
    } else {
      const parts = text.split(/\\s+/).filter(Boolean);
      el.innerHTML = parts
        .map(function (pt) {
          return '<span style="display:inline-block;overflow:hidden;vertical-align:bottom;margin-right:0.3em;"><span class="kfx-sp-in" style="display:inline-block;will-change:transform,opacity;">' + pt + '</span></span>';
        })
        .join(' ');
    }
    const nodes = el.querySelectorAll('.kfx-sp-in');
    const fromState =
      dir === 'down' ? { yPercent: -115, opacity: 0 } :
      dir === 'left' ? { x: 48, opacity: 0 } :
      { yPercent: 115, opacity: 0 };
    const st = startTime || 0.12;
    nodes.forEach(function (n, idx) {
      tl.fromTo(n, fromState, { x: 0, yPercent: 0, opacity: 1, duration: dur, ease: 'power4.out' }, st + idx * stagger);
    });
  }

  /**
   * 3C. REACTBITS: BLUR TEXT (Progressive cinematic un-blur cascade)
   */
  function blurText(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const words = (el.textContent || '').trim().split(/\\s+/).filter(Boolean);
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    el.innerHTML = words
      .map(function (w) {
        return '<span class="kfx-bt-w" style="display:inline-block;margin-right:0.3em;will-change:transform,opacity,filter;">' + w + '</span>';
      })
      .join(' ');
    const nodes = el.querySelectorAll('.kfx-bt-w');
    const st = startTime || 0.15;
    nodes.forEach(function (n, idx) {
      tl.fromTo(
        n,
        { opacity: 0, y: 22, filter: 'blur(12px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: o.duration || 0.55, ease: 'power3.out' },
        st + idx * (o.stagger || 0.065)
      );
    });
  }

  /**
   * 3D. REACTBITS: DECRYPTED TEXT (Deterministic cipher scramble decode — zero Math.random!)
   */
  function decryptedText(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const finalStr = el.textContent || '';
    const st = Math.min(0.5, Number(startTime) || 0.08);
    // Never scramble Devanagari / Hindi / non-ASCII headlines into Latin ASCII gibberish!
    if (/[^\\x00-\\x7F]/.test(finalStr)) {
      tl.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out' }, st);
      return;
    }
    const dur = Math.min(1.1, o.duration || 0.85);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+-';
    const seed = o.seed || 409;
    const state = { p: 0 };
    function renderStr(prog) {
      if (prog >= 0.98) {
        el.textContent = finalStr;
        return;
      }
      const revealCount = Math.floor(prog * finalStr.length);
      let out = '';
      for (let i = 0; i < finalStr.length; i++) {
        const ch = finalStr[i];
        if (ch === ' ' || i < revealCount) {
          out += ch;
        } else {
          const step = Math.floor(prog * 24) + i * 7 + seed;
          out += alphabet[Math.abs(step) % alphabet.length];
        }
      }
      el.textContent = out;
    }
    tl.fromTo(
      state,
      { p: 0 },
      { p: 1, duration: dur, ease: 'power2.out', onUpdate: function () { renderStr(state.p); } },
      st
    );
    renderStr(0);
  }

  /**
   * 3E. REACTBITS: SHINY TEXT (Metallic sweeping specular highlight across text)
   */
  function shinyText(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const baseCol = o.baseColor || '#94A3B8';
    const shineCol = o.shineColor || '#FFFFFF';
    el.style.backgroundImage = 'linear-gradient(110deg, ' + baseCol + ' 35%, ' + shineCol + ' 50%, ' + baseCol + ' 65%)';
    el.style.backgroundSize = '240% 100%';
    el.style.webkitBackgroundClip = 'text';
    el.style.backgroundClip = 'text';
    el.style.color = 'transparent';
    const st = startTime || 0.15;
    tl.fromTo(el, { opacity: 0, y: 14, backgroundPosition: '120% 0%' }, { opacity: 1, y: 0, backgroundPosition: '-120% 0%', duration: o.duration || 1.65, ease: 'power2.inOut' }, st);
  }

  /**
   * 3F. REACTBITS: ROTATING TEXT (Vertical slot-machine word switcher inside crisp pill)
   */
  function rotatingText(selector, tl, startTime, words, intervalSec) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap || !Array.isArray(words) || !words.length) return;
    const step = intervalSec || 1.15;
    el.style.display = 'inline-block';
    el.style.overflow = 'hidden';
    el.style.verticalAlign = 'bottom';
    el.style.position = 'relative';
    el.innerHTML =
      '<span class="kfx-rt-sizer" style="visibility:hidden;display:inline-block;">' +
      words.reduce(function (a, b) { return a.length >= b.length ? a : b; }, words[0]) +
      '</span>' +
      words
        .map(function (w, i) {
          return '<span class="kfx-rt-item-' + i + '" style="position:absolute;left:0;top:0;white-space:nowrap;">' + w + '</span>';
        })
        .join('');
    const st = startTime || 0.2;
    words.forEach(function (_, i) {
      const node = el.querySelector('.kfx-rt-item-' + i);
      const tIn = st + i * step;
      if (i === 0) {
        tl.fromTo(node, { yPercent: 105, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.38, ease: 'power3.out' }, tIn);
      } else {
        tl.fromTo(node, { yPercent: 105, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.38, ease: 'power3.out' }, tIn);
      }
      if (i < words.length - 1) {
        tl.to(node, { yPercent: -105, opacity: 0, duration: 0.34, ease: 'power2.in' }, tIn + step - 0.14);
      }
    });
  }

  /**
   * 3G. REACTBITS: COUNT UP (Tabular KPI number roll-up)
   */
  function countUp(selector, tl, startTime, opts, extraOpts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    // Support BOTH countUp(sel, tl, startTime, { to, ... }) AND countUp(sel, tl, fromVal, toVal, opts)
    let st = 0.25;
    let o = {};
    if (typeof opts === 'number') {
      o = Object.assign({ from: Number(startTime) || 0, to: opts }, extraOpts || {});
      st = Number(o.startTime || o.delay || 0.35);
    } else {
      st = typeof startTime === 'number' ? startTime : 0.25;
      o = opts || {};
    }
    const rawText = String(el.textContent || '').trim();
    const parsedMatch = rawText.match(/^([^0-9+-]*)([+-]?[0-9][0-9,]*(?:[.][0-9]+)?)(.*)$/);
    const parsedNum = parsedMatch ? Number(parsedMatch[2].replace(/,/g, '')) : NaN;
    const rawTarget = o.to !== undefined ? o.to : (o.end !== undefined ? o.end : (o.target !== undefined ? o.target : (o.value !== undefined ? o.value : (!Number.isNaN(parsedNum) && parsedNum !== 0 ? parsedNum : 100))));
    const fromVal = Number(o.from || 0);
    const toVal = Number(rawTarget);
    const dec = o.decimals !== undefined ? Number(o.decimals) : (String(rawTarget).includes('.') ? String(rawTarget).split('.')[1].length : 0);
    const prefix = o.prefix !== undefined ? o.prefix : (parsedMatch ? parsedMatch[1] : '');
    const suffix = o.suffix !== undefined ? o.suffix : (parsedMatch ? parsedMatch[3] : '');
    const obj = { v: fromVal };
    el.style.fontVariantNumeric = 'tabular-nums';
    function draw() {
      const formatted = dec > 0 ? obj.v.toFixed(dec) : Math.round(obj.v).toLocaleString('en-US');
      el.textContent = prefix + formatted + suffix;
    }
    tl.fromTo(obj, { v: fromVal }, { v: toVal, duration: o.duration || 1.25, ease: 'power3.out', onUpdate: draw }, st);
    draw();
  }

  /**
   * 3H. REACTBITS: FALLING TEXT (Playful gravity drop & settle for Viral Shorts)
   */
  function fallingText(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const rand = mulberry32(o.seed || 909);
    const words = (el.textContent || '').trim().split(/\\s+/).filter(Boolean);
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    el.innerHTML = words
      .map(function (w) {
        return '<span class="kfx-ft-w" style="display:inline-block;margin-right:0.3em;will-change:transform,opacity;">' + w + '</span>';
      })
      .join(' ');
    const nodes = el.querySelectorAll('.kfx-ft-w');
    const st = startTime || 0.15;
    nodes.forEach(function (n, idx) {
      const rot = (rand() - 0.5) * 24;
      tl.fromTo(
        n,
        { y: -90, rotation: rot, opacity: 0 },
        { y: 0, rotation: 0, opacity: 1, duration: 0.62, ease: 'bounce.out' },
        st + idx * (o.stagger || 0.08)
      );
    });
  }

  /**
   * 3I. SWISS EDITORIAL MASKED BASELINE REVEAL & 1PX ARCHITECTURAL RULE DRAW
   */
  function maskedLineReveal(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const html = el.innerHTML;
    el.style.overflow = 'hidden';
    el.innerHTML = '<span class="kfx-ml-in" style="display:inline-block;will-change:transform,opacity;">' + html + '</span>';
    const inner = el.querySelector('.kfx-ml-in');
    tl.fromTo(
      inner,
      { yPercent: 112, opacity: 0.01 },
      { yPercent: 0, opacity: 1, duration: o.duration || 0.62, ease: 'power3.out' },
      startTime || 0.15
    );
  }

  function drawRuleLine(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const axis = o.axis || 'x';
    el.style.transformOrigin = axis === 'y' ? 'top center' : 'left center';
    const fromSt = axis === 'y' ? { scaleY: 0 } : { scaleX: 0 };
    const toSt = axis === 'y' ? { scaleY: 1, duration: o.duration || 0.75, ease: 'power3.out' } : { scaleX: 1, duration: o.duration || 0.75, ease: 'power3.out' };
    tl.fromTo(el, fromSt, toSt, startTime || 0.08);
  }

  /**
   * 4. REACT-CLIP-PATH GEOMETRIC WIPE REVEAL
   * Crisp CSS clip-path reveals (wipe-up, wipe-right, diagonal, circle-iris, diamond) with zero soft bleed.
   */
  function clipReveal(selector, tl, startTime, mode, duration) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const m = mode || 'wipe-up';
    const d = duration || 0.65;
    const pairs = {
      'wipe-up': ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'],
      'wipe-right': ['inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)'],
      diagonal: ['polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)', 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)'],
      'circle-iris': ['circle(0% at 50% 50%)', 'circle(78% at 50% 50%)'],
      diamond: ['polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)', 'polygon(50% -20%, 120% 50%, 50% 120%, -20% 50%)'],
    };
    const p = pairs[m] || pairs['wipe-up'];
    tl.fromTo(el, { clipPath: p[0], opacity: 0.99 }, { clipPath: p[1], opacity: 1, duration: d, ease: 'power4.out' }, startTime || 0.15);
  }

  /**
   * 5. REACTBITS PRO: GRADIENT BLOB (Deterministic Crisp Canvas 2D Organic Mesh)
   */
  function ensureCanvasEl(canvasEl) {
    const el = typeof canvasEl === 'string' ? document.querySelector(canvasEl) : canvasEl;
    if (!el) return null;
    if (typeof el.getContext === 'function') return el;
    let inner = el.querySelector('canvas');
    if (!inner) {
      inner = document.createElement('canvas');
      inner.width = el.clientWidth || 1920;
      inner.height = el.clientHeight || 1080;
      inner.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      el.appendChild(inner);
    }
    return inner;
  }

  function mountGradientBlobCanvas(canvasEl, tl, duration, palette) {
    const canvas = ensureCanvasEl(canvasEl);
    if (!canvas || !tl || !global.gsap) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width || 1920;
    const h = canvas.height || 1080;
    const cols = palette && palette.length >= 3 ? palette : ['#6366F1', '#06B6D4', '#EC4899'];
    function render(t) {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < cols.length; i++) {
        const ang = t * (0.45 + i * 0.18) + i * 2.1;
        const cx = w * (0.5 + 0.28 * Math.cos(ang));
        const cy = h * (0.5 + 0.24 * Math.sin(ang * 1.15));
        const r = Math.min(w, h) * (0.38 + 0.06 * Math.sin(t + i));
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, cols[i] + '55');
        grad.addColorStop(0.55, cols[i] + '18');
        grad.addColorStop(1, cols[i] + '00');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    }
    const clock = { t: 0 };
    tl.to(clock, { t: duration || 6, duration: duration || 6, ease: 'none', onUpdate: function () { render(clock.t); } }, 0);
    render(0);
  }

  /**
   * 6. THREEUI + REACT-3D-ICONS: PBR THREE.JS 3D FIBER, HARDWARE & GLASS ENGINE
   * Supports both Dark & Crisp Light Studio Modes (lightMode: true) and 6 bespoke 3D models:
   * - 'iphone_3d': Floating Titanium iPhone 18 with triple sapphire camera array & glowing OLED face
   * - 'fold_phone_3d': Live articulated Foldable Phone unfolding in 3D (115 deg -> 180 deg flat tablet)
   * - 'chip_3d': 2nm Silicon Neural Processor with metallic die, micro-traces & orbiting compute cores
   * - 'fiber_highway': 3D Physical Glass Fiber Optic conduits with racing pulses
   * - 'glass_prism_hub': Floating iridescent Physical Glass Torus-Knot & orbiting metallic cubes
   * - 'voxel_matrix': Rising isometric 3D glossy & glass voxel matrix
   */
  function createThreeUIFiberStage(canvasEl, tl, duration, options) {
    const canvas = typeof canvasEl === 'string' ? document.querySelector(canvasEl) : canvasEl;
    if (!canvas || !tl || !global.gsap) return;
    const opts = options || {};
    const variant = opts.variant || 'fiber_highway';
    const lightMode = Boolean(opts.lightMode);
    const primaryHex = opts.primaryColor || (lightMode ? 0x2563eb : 0x38bdf8);
    const secondaryHex = opts.secondaryColor || (lightMode ? 0x6366f1 : 0x818cf8);
    const accentHex = opts.accentColor || (lightMode ? 0x059669 : 0x10b981);

    function initWithThree(THREE) {
      const parentW = canvas.parentElement ? canvas.parentElement.clientWidth : 0;
      const parentH = canvas.parentElement ? canvas.parentElement.clientHeight : 0;
      const w = (canvas.clientWidth > 320 ? canvas.clientWidth : parentW > 320 ? parentW : canvas.width > 320 ? canvas.width : 1200);
      const h = (canvas.clientHeight > 200 ? canvas.clientHeight : parentH > 200 ? parentH : canvas.height > 200 ? canvas.height : 680);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(2, global.devicePixelRatio || 2));
      renderer.setSize(w, h, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = lightMode ? 1.18 : 1.25;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 120);
      camera.position.set(0, 1.1, 9.6);

      // Studio 3-point PBR lighting tuned for Apple Light Studio vs Obsidian Dark Studio
      const amb = new THREE.AmbientLight(lightMode ? 0xffffff : 0xdbeafe, lightMode ? 1.15 : 0.65);
      const key = new THREE.DirectionalLight(lightMode ? 0xffffff : 0xfff1e0, lightMode ? 2.4 : 2.2);
      key.position.set(6, 9, 8);
      const rim = new THREE.DirectionalLight(primaryHex, lightMode ? 1.5 : 2.4);
      rim.position.set(-7, 4, -5);
      const fill = new THREE.PointLight(secondaryHex, lightMode ? 1.8 : 3.2, 26);
      fill.position.set(0, -3, 6);
      scene.add(amb, key, rim, fill);

      const group = new THREE.Group();
      scene.add(group);
      const rand = mulberry32(4207);
      const animNodes = [];

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: lightMode ? 0xf8fafc : 0xe0f2fe,
        roughness: 0.1,
        metalness: 0.06,
        transmission: lightMode ? 0.55 : 0.72,
        thickness: 1.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.9,
      });
      const titaniumMat = new THREE.MeshPhysicalMaterial({
        color: lightMode ? 0xd4d4d8 : 0x94a3b8,
        roughness: 0.24,
        metalness: 0.82,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      });
      const darkTitaniumMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.22,
        metalness: 0.78,
        clearcoat: 0.9,
      });
      const oledScreenMat = new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        emissive: primaryHex,
        emissiveIntensity: lightMode ? 0.55 : 0.85,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
      });
      const glossyPrimary = new THREE.MeshPhysicalMaterial({
        color: primaryHex,
        roughness: 0.22,
        metalness: 0.35,
        clearcoat: 0.95,
        clearcoatRoughness: 0.12,
      });
      const glossySecondary = new THREE.MeshPhysicalMaterial({
        color: secondaryHex,
        roughness: 0.24,
        metalness: 0.42,
        clearcoat: 0.9,
      });
      const emissivePacketMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: lightMode ? 1.4 : 2.2,
        roughness: 0.2,
      });

      let foldLeftWing = null;
      let foldRightWing = null;

      if (variant === 'iphone_3d') {
        // Sleek 3D Titanium iPhone 18 with glass back, OLED front & triple sapphire camera island
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 4.75, 0.26), titaniumMat);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(2.18, 4.56, 0.04), oledScreenMat);
        screen.position.z = 0.13;
        const island = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.05), darkTitaniumMat);
        island.position.set(0, 1.98, 0.15);
        // Rear ceramic glass + triple sapphire camera module
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(2.22, 4.6, 0.03), glassMat);
        backPlate.position.z = -0.135;
        const camPlateau = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 0.09), titaniumMat);
        camPlateau.position.set(0.46, 1.62, -0.18);
        const lensCoords = [
          [0.24, 1.84],
          [0.24, 1.38],
          [0.68, 1.61],
        ];
        lensCoords.forEach(function (lc) {
          const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 28), darkTitaniumMat);
          bezel.rotation.x = Math.PI / 2;
          bezel.position.set(lc[0], lc[1], -0.23);
          const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 24), glossyPrimary);
          lensGlass.rotation.x = Math.PI / 2;
          lensGlass.position.set(lc[0], lc[1], -0.235);
          group.add(bezel, lensGlass);
        });
        // Accent floating spec ring around phone
        const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.032, 16, 120), glossyPrimary);
        haloRing.rotation.x = Math.PI * 0.42;
        group.add(body, screen, island, backPlate, camPlateau, haloRing);
        animNodes.push(haloRing);
        camera.position.set(0, 0.3, 8.6);
      } else if (variant === 'fold_phone_3d') {
        // Articulated 3D Foldable Phone with real moving titanium hinge (folds 110 deg -> unfolds 180 deg!)
        const hingeSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.45, 24), darkTitaniumMat);
        group.add(hingeSpine);

        foldLeftWing = new THREE.Group();
        const leftChassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.42, 0.16), titaniumMat);
        leftChassis.position.set(-1.05, 0, 0);
        const leftOled = new THREE.Mesh(new THREE.BoxGeometry(1.94, 4.24, 0.04), oledScreenMat);
        leftOled.position.set(-1.05, 0, 0.085);
        const leftBack = new THREE.Mesh(new THREE.BoxGeometry(1.96, 4.26, 0.03), glossySecondary);
        leftBack.position.set(-1.05, 0, -0.09);
        foldLeftWing.add(leftChassis, leftOled, leftBack);

        foldRightWing = new THREE.Group();
        const rightChassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.42, 0.16), titaniumMat);
        rightChassis.position.set(1.05, 0, 0);
        const rightOled = new THREE.Mesh(new THREE.BoxGeometry(1.94, 4.24, 0.04), oledScreenMat);
        rightOled.position.set(1.05, 0, 0.085);
        const rightBack = new THREE.Mesh(new THREE.BoxGeometry(1.96, 4.26, 0.03), glassMat);
        rightBack.position.set(1.05, 0, -0.09);
        // Cover screen camera pill on right wing back
        const foldCam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.08), darkTitaniumMat);
        foldCam.position.set(1.52, 1.38, -0.12);
        foldRightWing.add(rightChassis, rightOled, rightBack, foldCam);

        group.add(foldLeftWing, foldRightWing);
        camera.position.set(0, 0.6, 8.8);
      } else if (variant === 'chip_3d') {
        // 3D 2nm Silicon Neural Processor (A20 Pro) with floating glass heatsink & orbiting compute cubes
        const substrate = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 3.8), darkTitaniumMat);
        const die = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 2.2), titaniumMat);
        die.position.y = 0.24;
        const topGlass = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 2.7), glassMat);
        topGlass.position.y = 0.72;
        topGlass.userData = { floatGlass: true };
        group.add(substrate, die, topGlass);
        animNodes.push(topGlass);
        // Micro gold/cyan circuit pins around perimeter
        for (let i = -3; i <= 3; i++) {
          const pinA = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.42), glossyPrimary);
          pinA.position.set(i * 0.45, 0.1, 2.02);
          const pinB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.42), glossyPrimary);
          pinB.position.set(i * 0.45, 0.1, -2.02);
          const pinC = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), glossySecondary);
          pinC.position.set(2.02, 0.1, i * 0.45);
          const pinD = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), glossySecondary);
          pinD.position.set(-2.02, 0.1, i * 0.45);
          group.add(pinA, pinB, pinC, pinD);
        }
        for (let c = 0; c < 6; c++) {
          const orb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), c % 2 === 0 ? glossyPrimary : emissivePacketMat);
          orb.userData = { baseAngle: (c / 6) * Math.PI * 2, radius: 3.1, yOff: 0.9 };
          group.add(orb);
          animNodes.push(orb);
        }
        camera.position.set(4.2, 4.4, 6.2);
        camera.lookAt(0, 0.2, 0);
      } else if (variant === 'glass_prism_hub') {
        const torus = new THREE.Mesh(new THREE.TorusKnotGeometry(1.75, 0.48, 160, 28), glassMat);
        group.add(torus);
        const coreSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 2), glossyPrimary);
        group.add(coreSphere);
        const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.045, 16, 120), glossySecondary);
        orbitRing.rotation.x = Math.PI * 0.38;
        group.add(orbitRing);
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const cube = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), i % 2 === 0 ? glossySecondary : emissivePacketMat);
          cube.userData = { baseAngle: ang, radius: 3.3, yOff: (i % 2 === 0 ? 0.5 : -0.5) };
          group.add(cube);
          animNodes.push(cube);
        }
        animNodes.push(torus, coreSphere, orbitRing);
      } else if (variant === 'voxel_matrix') {
        const gridN = 6;
        const spacing = 1.08;
        for (let gx = 0; gx < gridN; gx++) {
          for (let gz = 0; gz < gridN; gz++) {
            const hBase = 0.6 + rand() * 1.4;
            const mat = (gx + gz) % 3 === 0 ? glossyPrimary : (gx + gz) % 3 === 1 ? glossySecondary : glassMat;
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.76, hBase, 0.76), mat);
            col.position.set((gx - (gridN - 1) / 2) * spacing, -0.8, (gz - (gridN - 1) / 2) * spacing);
            col.userData = { gx: gx, gz: gz, phase: rand() * Math.PI * 2, hBase: hBase };
            group.add(col);
            animNodes.push(col);
          }
        }
        camera.position.set(5.4, 5.2, 7.6);
        camera.lookAt(0, -0.4, 0);
      } else if (variant === 'broadcast_tower_3d') {
        // 3D Broadcast Tower & Satellite Dish Array with Expanding RF Signal Rings
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.55, 5.2, 6, 1, true), darkTitaniumMat);
        mast.position.y = -0.2;
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), emissivePacketMat);
        beacon.position.y = 2.5;
        const dish = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.05, 0), new THREE.Vector2(0.7, 0.15), new THREE.Vector2(1.25, 0.55)], 32), titaniumMat);
        dish.position.set(0.65, 1.15, 0.45);
        dish.rotation.set(Math.PI * 0.35, 0, -Math.PI * 0.25);
        group.add(mast, beacon, dish);
        for (let r = 0; r < 4; r++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6 + r * 0.55, 0.028, 14, 96), r % 2 === 0 ? glossyPrimary : glossySecondary);
          ring.position.y = 2.5;
          ring.rotation.x = Math.PI / 2;
          ring.userData = { rfIndex: r };
          group.add(ring);
          animNodes.push(ring);
        }
        camera.position.set(0, 1.4, 9.2);
      } else if (variant === 'globe_network_3d') {
        // 3D Geodesic Network Globe with Orbital Satellite Rings & Pulsing City Nodes
        const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15, 2), glassMat);
        const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.19, 2), new THREE.MeshBasicMaterial({ color: primaryHex, wireframe: true, transparent: true, opacity: lightMode ? 0.35 : 0.48 }));
        const orbitA = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.03, 14, 120), glossyPrimary);
        orbitA.rotation.set(Math.PI * 0.36, 0.3, 0);
        const orbitB = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.025, 14, 120), glossySecondary);
        orbitB.rotation.set(-Math.PI * 0.28, -0.5, 0.4);
        group.add(globe, wire, orbitA, orbitB);
        for (let p = 0; p < 12; p++) {
          const phi = Math.acos(1 - (2 * (p + 0.5)) / 12);
          const theta = Math.PI * (1 + Math.sqrt(5)) * p;
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), p % 3 === 0 ? emissivePacketMat : glossyPrimary);
          dot.position.set(2.22 * Math.sin(phi) * Math.cos(theta), 2.22 * Math.cos(phi), 2.22 * Math.sin(phi) * Math.sin(theta));
          group.add(dot);
        }
        animNodes.push(orbitA, orbitB);
        camera.position.set(0, 0.6, 8.8);
      } else if (variant === 'modular_rack_3d') {
        // 3D Enterprise Server Blades Sliding into Precision Chassis with Status LEDs
        const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 2.2), new THREE.MeshBasicMaterial({ color: lightMode ? 0x94a3b8 : 0x334155, wireframe: true }));
        group.add(frame);
        for (let b = 0; b < 6; b++) {
          const bladeGrp = new THREE.Group();
          const blade = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.52, 2.0), b % 2 === 0 ? titaniumMat : darkTitaniumMat);
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), b === 2 || b === 4 ? emissivePacketMat : glossyPrimary);
          led.position.set(1.15, 0, 1.02);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.05), glassMat);
          bar.position.set(-0.4, 0, 1.02);
          bladeGrp.add(blade, led, bar);
          bladeGrp.position.y = -1.75 + b * 0.7;
          bladeGrp.userData = { bladeIdx: b };
          group.add(bladeGrp);
          animNodes.push(bladeGrp);
        }
        camera.position.set(4.5, 2.2, 7.2);
        camera.lookAt(0, 0, 0);
      } else if (variant === 'kinetic_rings_3d') {
        // 3D Precision Gyroscopic Concentric Rings
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), glossyPrimary);
        group.add(core);
        for (let r = 0; r < 5; r++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55 + r * 0.45, 0.07, 20, 120), r % 2 === 0 ? titaniumMat : glassMat);
          ring.userData = { gyroIdx: r };
          group.add(ring);
          animNodes.push(ring);
        }
        camera.position.set(0, 0.5, 9.2);
      } else if (variant === 'floating_cards_3d') {
        // 3D Curved Gallery of Frosted Glass UI Panels Fanning in Perspective
        for (let c = 0; c < 5; c++) {
          const card = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.08), c === 2 ? glossyPrimary : glassMat);
          const angle = (c - 2) * 0.36;
          card.position.set(Math.sin(angle) * 4.4, (c % 2 === 0 ? 0.15 : -0.15), Math.cos(angle) * 4.4 - 4.0);
          card.rotation.y = -angle;
          card.userData = { cardIdx: c, baseY: card.position.y };
          group.add(card);
          animNodes.push(card);
        }
        camera.position.set(0, 0.6, 7.6);
      } else if (variant === 'terrain_wave_3d') {
        // 3D Sculpted Topographic Data Wave Plane
        const planeGeo = new THREE.PlaneGeometry(10, 6.5, 36, 24);
        const waveMat = new THREE.MeshPhysicalMaterial({
          color: primaryHex,
          roughness: 0.25,
          metalness: 0.4,
          wireframe: true,
        });
        const waveMesh = new THREE.Mesh(planeGeo, waveMat);
        waveMesh.rotation.x = -Math.PI * 0.38;
        waveMesh.userData = { isWave: true };
        group.add(waveMesh);
        animNodes.push(waveMesh);
        camera.position.set(0, 3.6, 8.2);
        camera.lookAt(0, -0.3, 0);
      } else if (variant === 'custom' && typeof opts.customBuilder === 'function') {
        opts.customBuilder(THREE, group, { glassMat: glassMat, titaniumMat: titaniumMat, darkTitaniumMat: darkTitaniumMat, glossyPrimary: glossyPrimary, glossySecondary: glossySecondary, emissivePacketMat: emissivePacketMat }, animNodes, camera);
      } else {
        const curves = [
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-6.5, -1.2, -1.2),
            new THREE.Vector3(-2.4, 0.9, 0.4),
            new THREE.Vector3(2.2, -0.5, 0.8),
            new THREE.Vector3(6.5, 1.1, -0.6),
          ]),
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-6.5, 0.8, 0.6),
            new THREE.Vector3(-2.0, -0.9, -0.5),
            new THREE.Vector3(2.5, 0.8, -0.4),
            new THREE.Vector3(6.5, -0.9, 0.5),
          ]),
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-6.5, 0.0, -0.2),
            new THREE.Vector3(-1.8, 0.25, 1.4),
            new THREE.Vector3(2.0, -0.2, 1.2),
            new THREE.Vector3(6.5, 0.1, -0.2),
          ]),
        ];
        curves.forEach(function (curve, ci) {
          const outerTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.16, 18, false), glassMat);
          const innerCore = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.045, 12, false), ci % 2 === 0 ? glossyPrimary : glossySecondary);
          group.add(outerTube, innerCore);
          for (let p = 0; p < 4; p++) {
            const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), emissivePacketMat);
            pulse.userData = { curve: curve, offset: p * 0.25 + ci * 0.11, speed: 0.26 + ci * 0.05 };
            group.add(pulse);
            animNodes.push(pulse);
          }
        });
        const leftHub = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), glossyPrimary);
        leftHub.position.set(-4.8, 0, 0);
        const rightHub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), glossySecondary);
        rightHub.position.set(4.8, 0, 0);
        leftHub.userData = { spin: 1 };
        rightHub.userData = { spin: -1 };
        group.add(leftHub, rightHub);
        animNodes.push(leftHub, rightHub);
      }

      function renderAt(t) {
        if (variant === 'iphone_3d') {
          group.rotation.y = -0.55 + t * 0.72;
          group.rotation.x = Math.sin(t * 0.6) * 0.12;
          group.position.y = Math.sin(t * 1.1) * 0.16;
          animNodes.forEach(function (n) { n.rotation.z = t * 0.45; });
        } else if (variant === 'fold_phone_3d') {
          // Smoothly unfolds from folded (0.75 rad) -> flat tablet (0.04 rad) -> gentle keynote showcase
          const unfoldProg = Math.min(1, Math.max(0, (t - 0.35) / 2.2));
          const easeOut = 1 - Math.pow(1 - unfoldProg, 3);
          const foldAngle = 0.82 * (1 - easeOut) + 0.05 * Math.sin(t * 0.8);
          if (foldLeftWing) foldLeftWing.rotation.y = foldAngle;
          if (foldRightWing) foldRightWing.rotation.y = -foldAngle;
          group.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.42;
          group.rotation.x = 0.14 + Math.cos(t * 0.35) * 0.06;
          group.position.y = Math.sin(t * 0.9) * 0.12;
        } else if (variant === 'chip_3d') {
          group.rotation.y = t * 0.42;
          animNodes.forEach(function (n) {
            if (n.userData && n.userData.floatGlass) {
              n.position.y = 0.65 + Math.sin(t * 1.4) * 0.18;
            } else if (n.userData && n.userData.radius) {
              const a = n.userData.baseAngle + t * 0.85;
              n.position.set(Math.cos(a) * n.userData.radius, n.userData.yOff + Math.sin(a * 2) * 0.25, Math.sin(a) * n.userData.radius);
              n.rotation.set(t, t * 1.2, 0);
            }
          });
        } else if (variant === 'glass_prism_hub') {
          group.rotation.y = t * 0.35;
          group.rotation.x = Math.sin(t * 0.5) * 0.16;
          animNodes.forEach(function (n) {
            if (n.userData && n.userData.radius) {
              const a = n.userData.baseAngle + t * 0.7;
              n.position.set(Math.cos(a) * n.userData.radius, Math.sin(a * 2) * 0.45 + n.userData.yOff, Math.sin(a) * n.userData.radius);
              n.rotation.set(t * 0.9, t * 1.1, 0);
            }
          });
          camera.position.z = 10.5 - Math.min(2.2, t * 0.32);
          camera.lookAt(0, 0, 0);
        } else if (variant === 'voxel_matrix') {
          group.rotation.y = -0.35 + t * 0.22;
          animNodes.forEach(function (col) {
            const s = 0.65 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + col.userData.phase));
            col.scale.y = s;
            col.position.y = -1.2 + (col.userData.hBase * s) / 2;
          });
        } else if (variant === 'broadcast_tower_3d') {
          group.rotation.y = -0.3 + t * 0.38;
          animNodes.forEach(function (ring) {
            const phase = (t * 0.85 + ring.userData.rfIndex * 0.25) % 1;
            const sc = 0.4 + phase * 2.2;
            ring.scale.set(sc, sc, 1);
            ring.position.y = 2.5 - phase * 0.3;
          });
        } else if (variant === 'globe_network_3d') {
          group.rotation.y = t * 0.35;
          group.rotation.x = Math.sin(t * 0.4) * 0.14;
          animNodes.forEach(function (orb, idx) { orb.rotation.z = t * (idx === 0 ? 0.55 : -0.42); });
        } else if (variant === 'modular_rack_3d') {
          group.rotation.y = -0.25 + Math.sin(t * 0.45) * 0.32;
          animNodes.forEach(function (bladeGrp) {
            const idx = bladeGrp.userData.bladeIdx;
            const slide = Math.max(0, Math.sin(t * 1.15 - idx * 0.45)) * 0.65;
            bladeGrp.position.z = slide;
          });
        } else if (variant === 'kinetic_rings_3d') {
          animNodes.forEach(function (ring) {
            const i = ring.userData.gyroIdx;
            ring.rotation.x = t * (0.5 + i * 0.14) * (i % 2 === 0 ? 1 : -1);
            ring.rotation.y = t * (0.35 + i * 0.11);
          });
        } else if (variant === 'floating_cards_3d') {
          group.rotation.y = Math.sin(t * 0.45) * 0.36;
          animNodes.forEach(function (card) {
            card.position.y = card.userData.baseY + Math.sin(t * 1.2 + card.userData.cardIdx) * 0.2;
          });
        } else if (variant === 'terrain_wave_3d') {
          animNodes.forEach(function (mesh) {
            if (mesh.userData && mesh.userData.isWave && mesh.geometry && mesh.geometry.attributes.position) {
              const pos = mesh.geometry.attributes.position;
              for (let i = 0; i < pos.count; i++) {
                const vx = pos.getX(i);
                const vy = pos.getY(i);
                pos.setZ(i, Math.sin(vx * 0.75 + t * 1.8) * 0.52 + Math.cos(vy * 0.9 + t * 1.4) * 0.38);
              }
              pos.needsUpdate = true;
            }
          });
        } else if (variant === 'custom' && typeof opts.customAnimate === 'function') {
          opts.customAnimate(t, group, animNodes, camera);
        } else {
          group.rotation.y = Math.sin(t * 0.35) * 0.18;
          group.rotation.x = Math.cos(t * 0.28) * 0.08;
          animNodes.forEach(function (n) {
            if (n.userData && n.userData.curve) {
              const u = (n.userData.offset + t * n.userData.speed) % 1;
              const pt = n.userData.curve.getPointAt(u);
              n.position.copy(pt);
            } else if (n.userData && n.userData.spin) {
              n.rotation.y = t * 0.9 * n.userData.spin;
              n.rotation.x = t * 0.45;
            }
          });
          camera.position.x = Math.sin(t * 0.3) * 0.9;
          camera.position.z = 10.4 - Math.min(1.6, t * 0.22);
          camera.lookAt(0, 0, 0);
        }
        renderer.render(scene, camera);
      }

      const clock = { t: 0 };
      tl.to(clock, { t: duration || 6, duration: duration || 6, ease: 'none', onUpdate: function () { renderAt(clock.t); } }, 0);
      renderAt(0);
    }

    if (global.THREE) {
      initWithThree(global.THREE);
    } else {
      global.addEventListener('three-ready', function () {
        if (global.THREE) initWithThree(global.THREE);
      }, { once: true });
    }
  }

  /**
   * 8. AFTER EFFECTS KINETIC: SPLIT-HORIZON MASKED REVEAL (Exact viral motion-designer horizon line reveal)
   * Draws a razor-thin horizontal line outward from center, then rises the top display text UP out of the mask
   * while dropping the bottom contrast text cleanly DOWN from behind the line!
   */
  function splitHorizonReveal(containerSel, tl, startTime, opts) {
    const el = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const topText = String(o.topText || el.getAttribute('data-top') || '').trim();
    const bottomText = String(o.bottomText || el.getAttribute('data-bottom') || '').trim();
    const lineColor = o.lineColor || 'currentColor';
    const topColor = o.topColor || 'currentColor';
    const bottomColor = o.bottomColor || lineColor;
    const topSize = o.topSize || '68px';
    const bottomSize = o.bottomSize || '52px';
    el.innerHTML =
      '<div style="width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;">' +
      '  <div style="overflow:hidden;padding:6px 12px 10px;width:100%;text-align:center;">' +
      '    <div class="kfx-sh-top" style="font-size:' + topSize + ';font-weight:900;line-height:1.12;letter-spacing:-0.025em;color:' + topColor + ';will-change:transform,opacity;">' + topText + '</div>' +
      '  </div>' +
      '  <div class="kfx-sh-line" style="width:100%;height:3px;background:' + lineColor + ';transform-origin:center center;border-radius:99px;"></div>' +
      '  <div style="overflow:hidden;padding:10px 12px 6px;width:100%;text-align:center;">' +
      '    <div class="kfx-sh-bot" style="font-size:' + bottomSize + ';font-weight:800;line-height:1.15;letter-spacing:-0.02em;color:' + bottomColor + ';will-change:transform,opacity;">' + bottomText + '</div>' +
      '  </div>' +
      '</div>';
    const st = startTime !== undefined ? startTime : 0.05;
    const line = el.querySelector('.kfx-sh-line');
    const topNode = el.querySelector('.kfx-sh-top');
    const botNode = el.querySelector('.kfx-sh-bot');
    tl.fromTo(line, { scaleX: 0, opacity: 0.4 }, { scaleX: 1, opacity: 1, duration: 0.42, ease: 'power4.inOut' }, st);
    tl.fromTo(topNode, { yPercent: 115, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.56, ease: 'power4.out' }, st + 0.16);
    if (bottomText) {
      tl.fromTo(botNode, { yPercent: -115, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.56, ease: 'power4.out' }, st + 0.24);
    }
  }

  /**
   * 9. AFTER EFFECTS KINETIC: WORD-BY-WORD POP-UP WAVE FROM BELOW
   * Each word rises cleanly out of an invisible baseline mask with dynamic micro-tilt & accent highlight!
   */
  function wordWavePopUp(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const accentColor = o.accentColor || '#F43F2C';
    const accentWords = new Set((o.accentWords || []).map(function (w) { return String(w).toLowerCase().replace(/[^a-z0-9]/g, ''); }));
    const words = (el.textContent || '').trim().split(/\\s+/).filter(Boolean);
    if (!words.length) return;
    el.style.whiteSpace = 'normal';
    el.style.maxWidth = '100%';
    el.innerHTML = words
      .map(function (w, idx) {
        const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
        const isAcc = accentWords.has(clean) || (accentWords.size === 0 && idx === words.length - 1);
        const colStyle = isAcc ? 'color:' + accentColor + ';' : '';
        return '<span style="display:inline-block;overflow:hidden;vertical-align:bottom;margin-right:0.28em;padding-bottom:0.06em;"><span class="kfx-ww-in" style="display:inline-block;will-change:transform,opacity;' + colStyle + '">' + w + '</span></span>';
      })
      .join(' ');
    const nodes = el.querySelectorAll('.kfx-ww-in');
    const st = startTime !== undefined ? startTime : 0.06;
    const stagger = o.stagger || 0.075;
    nodes.forEach(function (n, idx) {
      tl.fromTo(
        n,
        { yPercent: 120, rotateZ: -3.5, opacity: 0 },
        { yPercent: 0, rotateZ: 0, opacity: 1, duration: o.duration || 0.52, ease: 'power4.out' },
        st + idx * stagger
      );
    });
  }

  /**
   * 10. AFTER EFFECTS KINETIC: MASKED MULTI-LINE POP-UP STACK
   * Splits lines (separated by '|' or '<br>') so each line glides up cleanly out of its own mask with optional highlight sweep.
   */
  function linePopUpStack(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const rawLines = Array.isArray(o.lines)
      ? o.lines
      : String(el.textContent || '').split(/\\s*\\|\\s*|\\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!rawLines.length) return;
    const hiIdx = Number.isInteger(o.highlightIndex) ? o.highlightIndex : rawLines.length - 1;
    const hiColor = o.highlightColor || 'rgba(244, 63, 44, 0.22)';
    const hiText = o.highlightTextColor || '';
    el.innerHTML = rawLines
      .map(function (ln, idx) {
        const isHi = idx === hiIdx;
        return (
          '<div style="overflow:hidden;margin-bottom:0.14em;padding:2px 0;">' +
          '  <div class="kfx-lp-row" style="display:inline-block;position:relative;padding:' + (isHi ? '4px 16px' : '0') + ';border-radius:10px;will-change:transform,opacity;' + (isHi && hiText ? 'color:' + hiText + ';' : '') + '">' +
          (isHi ? '<span class="kfx-lp-bg" style="position:absolute;inset:0;background:' + hiColor + ';border-radius:10px;transform-origin:left center;z-index:-1;"></span>' : '') +
          ln +
          '  </div>' +
          '</div>'
        );
      })
      .join('');
    const st = startTime !== undefined ? startTime : 0.06;
    const rows = el.querySelectorAll('.kfx-lp-row');
    rows.forEach(function (r, idx) {
      tl.fromTo(r, { yPercent: 118, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.54, ease: 'power4.out' }, st + idx * (o.stagger || 0.14));
      const bg = r.querySelector('.kfx-lp-bg');
      if (bg) {
        tl.fromTo(bg, { scaleX: 0 }, { scaleX: 1, duration: 0.44, ease: 'power3.out' }, st + idx * (o.stagger || 0.14) + 0.16);
      }
    });
  }

  /**
   * 11. AFTER EFFECTS KINETIC: FULL-SCREEN SEQUENTIAL WORD SLAM BEATS
   * Cycles bold full-canvas kinetic beats synced to voiceover cadence — zero static SaaS cards!
   */
  function kineticWordBeat(containerSel, tl, startTime, beats, opts) {
    const el = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!el || !tl || !global.gsap || !Array.isArray(beats) || !beats.length) return;
    const o = opts || {};
    const beatDur = o.beatDuration || 1.35;
    const st = startTime !== undefined ? startTime : 0.05;
    el.style.position = 'relative';
    el.style.width = '100%';
    el.style.minHeight = o.minHeight || '300px';
    el.innerHTML = beats
      .map(function (b, idx) {
        const bg = b.bg ? 'background:' + b.bg + ';' : '';
        const col = b.color ? 'color:' + b.color + ';' : '';
        return (
          '<div class="kfx-kb-slide-' + idx + '" style="position:absolute;inset:0;min-height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 44px;border-radius:16px;text-align:center;' + bg + col + 'opacity:0;">' +
          (b.kicker ? '<div style="font-size:20px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;opacity:0.78;margin-bottom:14px;line-height:1.2;">' + b.kicker + '</div>' : '') +
          '<div class="kfx-kb-txt-' + idx + '" style="font-size:' + (b.size || '62px') + ';font-weight:900;line-height:1.08;letter-spacing:-0.03em;max-width:96%;overflow-wrap:break-word;">' + (b.text || '') + '</div>' +
          (b.sub ? '<div style="font-size:23px;font-weight:600;opacity:0.86;margin-top:16px;max-width:88%;line-height:1.3;">' + b.sub + '</div>' : '') +
          '</div>'
        );
      })
      .join('');
    beats.forEach(function (_, idx) {
      const slide = el.querySelector('.kfx-kb-slide-' + idx);
      const txt = el.querySelector('.kfx-kb-txt-' + idx);
      const tIn = st + idx * beatDur;
      tl.fromTo(slide, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'power2.out' }, tIn);
      tl.fromTo(txt, { y: 42, scale: 0.9, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' }, tIn + 0.02);
      if (idx < beats.length - 1) {
        tl.to(slide, { opacity: 0, y: -24, duration: 0.2, ease: 'power2.in' }, tIn + beatDur - 0.18);
      }
    });
  }

  /**
   * 12. AFTER EFFECTS SVG MOTION DRAW + SIGNAL PULSE
   * Animates bespoke SVG line-art paths (strokeDashoffset draw-on) + optional travelling data pulse dots!
   */
  function animateSvgMotion(svgSel, tl, startTime, opts) {
    const svg = typeof svgSel === 'string' ? document.querySelector(svgSel) : svgSel;
    if (!svg || !tl || !global.gsap) return;
    const o = opts || {};
    const st = startTime !== undefined ? startTime : 0.12;
    const dur = o.duration || 0.85;
    const stagger = o.stagger || 0.08;
    const strokes = svg.querySelectorAll('path, line, polyline, circle, rect, polygon');
    strokes.forEach(function (node, idx) {
      const hasStroke = node.getAttribute('stroke') && node.getAttribute('stroke') !== 'none';
      if (hasStroke) {
        try {
          node.setAttribute('pathLength', '100');
          node.style.strokeDasharray = '100 110';
          node.style.strokeDashoffset = '100';
          tl.to(node, { strokeDashoffset: 0, duration: dur, ease: 'power3.out', autoRound: false }, st + idx * stagger);
        } catch (e) {}
      } else {
        tl.fromTo(node, { scale: 0.65, opacity: 0, transformOrigin: 'center center' }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.5)' }, st + idx * stagger);
      }
    });
  }

  /**
   * 13. AFTER EFFECTS CONTINUOUS CAMERA PUSH-IN + CRISP CLIP-PATH WIPE EXIT
   * Gives every scene smooth cinematic camera life instead of static webpage stillness!
   */
  function applyCameraMotion(wrapperSel, tl, sceneDur, opts) {
    const el = typeof wrapperSel === 'string' ? document.querySelector(wrapperSel) : wrapperSel;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const dur = Number(sceneDur) || 6;
    const zoomFrom = o.zoomFrom !== undefined ? o.zoomFrom : 1.0;
    const zoomTo = o.zoomTo !== undefined ? o.zoomTo : 1.045;
    const exitAt = Math.max(1.0, dur - 0.36);
    el.style.transformOrigin = o.origin || '50% 48%';
    tl.fromTo(el, { scale: zoomFrom, x: o.panXFrom || 0, y: o.panYFrom || 0 }, { scale: zoomTo, x: o.panXTo || 0, y: o.panYTo || 0, duration: dur, ease: 'none' }, 0);
    if (o.exitWipe === 'up') {
      tl.to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.34, ease: 'power3.inOut' }, exitAt);
    } else if (o.exitWipe === 'left') {
      tl.to(el, { clipPath: 'inset(0% 100% 0% 0%)', duration: 0.34, ease: 'power3.inOut' }, exitAt);
    } else {
      tl.to(el, { opacity: 0, y: -18, duration: 0.3, ease: 'power2.in' }, exitAt);
    }
  }

  /**
   * 14. 100% PROMPT-DRIVEN CUSTOM THREE.JS STAGE (ZERO HARDCODED PRESETS!)
   * Provides studio 3-point PBR lighting & deterministic timeline render loop; caller builds custom prompt-specific geometry!
   */
  function mountCustomThreeScene(canvasEl, tl, duration, buildFn, updateFn, options) {
    const canvas = typeof canvasEl === 'string' ? document.querySelector(canvasEl) : canvasEl;
    if (!canvas || !tl || !global.gsap || typeof buildFn !== 'function') return;
    const opts = options || {};
    const lightMode = Boolean(opts.lightMode);
    const primaryHex = opts.primaryColor || (lightMode ? 0x2563eb : 0x38bdf8);
    const secondaryHex = opts.secondaryColor || (lightMode ? 0x6366f1 : 0x818cf8);
    const accentHex = opts.accentColor || (lightMode ? 0x059669 : 0x10b981);

    const dur = Math.max(1, Number(duration) || 6);
    const state = {};
    let renderer = null;
    let scene = null;
    let camera = null;
    let group = null;
    let initialized = false;

    function ensureInit(THREE) {
      if (initialized || !THREE) return initialized;
      initialized = true;
      try {
        const parentW = canvas.parentElement ? canvas.parentElement.clientWidth : 0;
        const parentH = canvas.parentElement ? canvas.parentElement.clientHeight : 0;
        const w = (canvas.clientWidth > 240 ? canvas.clientWidth : parentW > 240 ? parentW : canvas.width || 960);
        const h = (canvas.clientHeight > 200 ? canvas.clientHeight : parentH > 200 ? parentH : canvas.height || 640);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(1);
        renderer.setSize(w, h, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = lightMode ? 1.18 : 1.32;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120);
        camera.position.set(0, 0.8, 8.8);
        scene.add(
          new THREE.AmbientLight(lightMode ? 0xffffff : 0xdbeafe, lightMode ? 1.25 : 0.95),
          (function () { const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(6, 9, 8); return d; })(),
          (function () { const r = new THREE.DirectionalLight(primaryHex, 2.0); r.position.set(-7, 4, -5); return r; })()
        );
        group = new THREE.Group();
        scene.add(group);
        const mats = {
          glass: new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.1, metalness: 0.08, transmission: 0.62, thickness: 1.0, clearcoat: 1, transparent: true, opacity: 0.9 }),
          metal: new THREE.MeshPhysicalMaterial({ color: lightMode ? 0xd4d4d8 : 0x94a3b8, roughness: 0.22, metalness: 0.85, clearcoat: 0.85 }),
          darkMetal: new THREE.MeshPhysicalMaterial({ color: 0x18181b, roughness: 0.24, metalness: 0.8, clearcoat: 0.9 }),
          primary: new THREE.MeshPhysicalMaterial({ color: primaryHex, roughness: 0.22, metalness: 0.35, clearcoat: 0.95 }),
          secondary: new THREE.MeshPhysicalMaterial({ color: secondaryHex, roughness: 0.24, metalness: 0.4, clearcoat: 0.9 }),
          accent: new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.5, roughness: 0.2 }),
        };
        try { buildFn(THREE, group, mats, camera, state); } catch (e) {}
        if (group.children.length === 0) {
          const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 2), mats.primary);
          const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.06, 16, 80), mats.accent);
          ring1.rotation.x = Math.PI * 0.35;
          const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.04, 14, 80), mats.metal);
          ring2.rotation.y = Math.PI * 0.4;
          group.add(core, ring1, ring2);
        }
      } catch (e) {
        renderer = null;
      }
      return Boolean(renderer);
    }

    function renderAt(t) {
      if (!initialized && global.THREE) ensureInit(global.THREE);
      if (!renderer || !scene || !camera || !group) return;
      try {
        if (typeof updateFn === 'function') {
          updateFn(t, group, camera, state);
        } else {
          group.rotation.y = -0.35 + t * 0.45;
          group.position.y = Math.sin(t * 1.1) * 0.14;
        }
      } catch (e) {}
      renderer.render(scene, camera);
    }

    const clock = { t: 0 };
    tl.to(clock, { t: dur, duration: dur, ease: 'none', onUpdate: function () { renderAt(clock.t); } }, 0);
    if (global.THREE) {
      ensureInit(global.THREE);
      renderAt(0);
    } else {
      global.addEventListener('three-ready', function () {
        if (global.THREE) {
          ensureInit(global.THREE);
          renderAt(clock.t);
        }
      }, { once: true });
    }
  }

  /**
   * 15. REACTBITS PRO: AURORA BACKDROP (Parameterizable smooth multi-band aurora canvas)
   */
  function auroraBackdrop(canvasEl, tl, duration, opts) {
    const canvas = ensureCanvasEl(canvasEl);
    if (!canvas || !tl || !global.gsap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const o = opts || {};
    const colors = Array.isArray(o.colors) && o.colors.length >= 2 ? o.colors : ['#2B0D3A', '#4A1B7A', '#E11D72'];
    const speed = o.speed || 0.7;
    const w = canvas.width || 1920;
    const h = canvas.height || 1080;
    const clock = { t: 0 };
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = o.baseColor || '#09090B';
      ctx.fillRect(0, 0, w, h);
      colors.forEach(function (col, idx) {
        const yCenter = h * (0.28 + idx * 0.22) + Math.sin(t * speed + idx * 1.6) * (h * 0.08);
        const xCenter = w * (0.3 + idx * 0.25) + Math.cos(t * speed * 0.7 + idx) * (w * 0.14);
        const rad = Math.max(w, h) * (0.42 + 0.06 * Math.sin(t + idx));
        const g = ctx.createRadialGradient(xCenter, yCenter, 10, xCenter, yCenter, rad);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = o.intensity || 0.42;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
      ctx.globalAlpha = 1;
    }
    tl.to(clock, { t: duration || 6, duration: duration || 6, ease: 'none', onUpdate: function () { draw(clock.t); } }, 0);
    draw(0);
  }

  /**
   * 16. REACTBITS PRO: DOT GRID RIPPLE (Parameterizable kinetic dot-matrix canvas)
   */
  function dotGridRipple(canvasEl, tl, duration, opts) {
    const canvas = ensureCanvasEl(canvasEl);
    if (!canvas || !tl || !global.gsap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const o = opts || {};
    const spacing = o.spacing || 52;
    const dotColor = o.dotColor || 'rgba(148, 163, 184, 0.22)';
    const accentColor = o.accentColor || 'rgba(225, 29, 114, 0.48)';
    const waveSpeed = o.waveSpeed || 2.0;
    const w = canvas.width || 1920;
    const h = canvas.height || 1080;
    const clock = { t: 0 };
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (let gx = spacing / 2; gx < w; gx += spacing) {
        for (let gy = spacing / 2; gy < h; gy += spacing) {
          const wave = Math.sin(gx * 0.006 - t * waveSpeed) * Math.cos(gy * 0.006 + t * waveSpeed * 0.65);
          const r = 2 + Math.max(0, wave) * 2.6;
          ctx.fillStyle = wave > 0.55 ? accentColor : dotColor;
          ctx.beginPath();
          ctx.arc(gx, gy + wave * 5, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    tl.to(clock, { t: duration || 6, duration: duration || 6, ease: 'none', onUpdate: function () { draw(clock.t); } }, 0);
    draw(0);
  }

  /**
   * 17. REACTBITS PRO: CIRCULAR TEXT ORBIT (Rotating circular SVG stamp badge)
   */
  function circularTextOrbit(containerSel, tl, duration, opts) {
    const el = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const text = String(o.text || 'KASHTRIX STUDIO · DYNAMIC MOTION · ').trim() + ' ';
    const r = Number(o.radius || 76);
    const size = (r + 24) * 2;
    const pid = 'kfx-cp-' + Math.floor((o.seed || 77) * 13);
    el.innerHTML =
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" style="overflow:visible;">' +
      '  <defs><path id="' + pid + '" d="M ' + (size / 2) + ', ' + (size / 2) + ' m -' + r + ', 0 a ' + r + ',' + r + ' 0 1,1 ' + (r * 2) + ',0 a ' + r + ',' + r + ' 0 1,1 -' + (r * 2) + ',0" /></defs>' +
      '  <g class="kfx-ct-spin">' +
      '    <text fill="' + (o.color || 'currentColor') + '" font-size="' + (o.fontSize || 15) + '" font-weight="700" letter-spacing="3">' +
      '      <textPath href="#' + pid + '">' + text + '</textPath>' +
      '    </text>' +
      '  </g>' +
      '</svg>';
    const spin = el.querySelector('.kfx-ct-spin');
    tl.fromTo(spin, { rotation: 0, svgOrigin: (size / 2) + ' ' + (size / 2) }, { rotation: o.degrees || 360, duration: duration || 6, ease: 'none' }, 0);
  }

  /**
   * 18. REACTBITS PRO: SPOTLIGHT CARD & SCROLL VELOCITY REVEAL
   */
  function spotlightCard(selector, tl, startTime, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const st = startTime !== undefined ? startTime : 0.15;
    tl.fromTo(el, { y: o.distanceY || 36, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: o.duration || 0.58, ease: 'power4.out' }, st);
  }

  function marqueeRibbon(selector, tl, duration, opts) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const dist = Number(o.distancePx || 1200);
    const fromX = o.direction === 'right' ? -dist : 120;
    const toX = o.direction === 'right' ? 120 : -dist;
    tl.fromTo(el, { x: fromX }, { x: toX, duration: duration || 6, ease: 'none' }, 0);
  }

  /**
   * 19. THREEJS-SKILLS + CINEMATIC-SKILLS: PROCEDURAL 3D WORLD & CAMERA RIG
   * Renders rich, atmospheric, full-canvas 3D WebGL storytelling worlds (rooms, sculpted 3D characters,
   * creaking doors/wardrobes, volumetric window/flashlight beams, globes, exploded cutaways, low-poly cities & dust particles)
   * with smooth deterministic GSAP-scrubbed cinematic camera moves.
   * Handles async ES-module THREE loading cleanly (lazy init on three-ready or first timeline tick) +
   * automatic 3D-perspective Canvas 2D software renderer fallback if WebGL is unavailable!
   */
  function build3DWorld(canvasSel, tl, duration, opts, setupFn) {
    const canvas = typeof canvasSel === 'string' ? document.querySelector(canvasSel) : canvasSel;
    if (!canvas || !tl || !global.gsap) return null;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 5);
    const parentW = canvas.parentElement ? canvas.parentElement.clientWidth : 0;
    const parentH = canvas.parentElement ? canvas.parentElement.clientHeight : 0;
    const w = canvas.clientWidth > 200 ? canvas.clientWidth : (parentW > 200 ? parentW : (canvas.width || 1080));
    const h = canvas.clientHeight > 200 ? canvas.clientHeight : (parentH > 200 ? parentH : (canvas.height || 1920));
    canvas.width = w;
    canvas.height = h;
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';

    const camStart = o.cameraStart || [0, 2.2, 8.2];
    const camEnd = o.cameraEnd || [0, 1.9, 5.4];
    const lookAtStart = o.lookAtStart || [0, 1.4, 0];
    const lookAtEnd = o.lookAtEnd || [0, 1.45, -0.4];
    const camMove = o.cameraMove || 'dolly_in';

    let mode = 'pending'; // 'webgl' | 'fallback2d' | 'pending'
    let renderer = null;
    let scene = null;
    let camera = null;
    let updaters = [];
    let fallbackElements = [];

    function hexToCss(val, fallback) {
      if (typeof val === 'string') return val;
      if (typeof val === 'number') return '#' + ('000000' + (val & 0xffffff).toString(16)).slice(-6);
      return fallback || '#0f172a';
    }

    function initWebGL(THREE) {
      if (mode === 'webgl' || !THREE) return mode === 'webgl';
      try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
        renderer.setSize(w, h, false);
        renderer.setPixelRatio(1);
        if (THREE.ACESFilmicToneMapping !== undefined) {
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = o.exposure || 1.32;
        }

        const bgHex = o.bgColor !== undefined ? o.bgColor : 0x10182b;
        const fogHex = o.fogColor !== undefined ? o.fogColor : bgHex;
        scene = new THREE.Scene();
        scene.background = new THREE.Color(bgHex);
        scene.fog = new THREE.FogExp2(fogHex, o.fogDensity !== undefined ? Math.min(0.036, o.fogDensity) : 0.028);

        camera = new THREE.PerspectiveCamera(o.fov || 46, w / h, 0.1, 140);
        camera.position.set(camStart[0], camStart[1], camStart[2]);

        // Rich Studio 3-Point + Hemisphere + Rim Cinematic Lighting (never pitch-black!)
        const hemi = new THREE.HemisphereLight(o.skyColor || 0xbfdbfe, o.groundColor || 0x2a243d, o.ambientIntensity || 1.05);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(o.keyColor || 0xf8fafc, o.keyIntensity || 2.1);
        keyLight.position.set(4.5, 8.0, 6.5);
        scene.add(keyLight);

        const rimLight = new THREE.PointLight(o.rimColor || 0x38bdf8, o.rimIntensity || 4.8, 30);
        rimLight.position.set(-4.2, 4.4, -2.5);
        scene.add(rimLight);

        const accentLight = new THREE.PointLight(o.accentLightColor || 0xf59e0b, o.accentIntensity || 3.4, 22);
        accentLight.position.set(3.2, 2.8, 3.0);
        scene.add(accentLight);

        const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
        fillLight.position.set(-3.5, 3.0, 5.5);
        scene.add(fillLight);

        const rootGroup = new THREE.Group();
        scene.add(rootGroup);

        updaters = [];
        const rand = mulberry32(o.seed || 1337);

        const world = {
          THREE: THREE,
          scene: scene,
          camera: camera,
          root: rootGroup,
          onTick: function (fn) { if (typeof fn === 'function') updaters.push(fn); },

          addRoom: function (cfg) {
            const c = cfg || {};
            const rw = c.width || 11.5;
            const rd = c.depth || 12.5;
            const rh = c.height || 6.6;
            const wallMat = new THREE.MeshStandardMaterial({ color: c.wallColor || 0x212c45, roughness: 0.78, metalness: 0.08 });
            const floorMat = new THREE.MeshStandardMaterial({ color: c.floorColor || 0x182135, roughness: 0.62, metalness: 0.16 });
            const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });

            const floor = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), floorMat);
            floor.rotation.x = -Math.PI / 2;
            rootGroup.add(floor);

            const grid = new THREE.GridHelper(Math.max(rw, rd), 18, c.gridAccent || 0x3b4d70, c.gridColor || 0x25324d);
            grid.position.y = 0.012;
            rootGroup.add(grid);

            const backWall = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), wallMat);
            backWall.position.set(0, rh / 2, -rd / 2 + 1.4);
            rootGroup.add(backWall);

            // Baseboard trim along back wall
            const baseBoard = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.24, 0.1), trimMat);
            baseBoard.position.set(0, 0.12, -rd / 2 + 1.45);
            rootGroup.add(baseBoard);

            const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(rd, rh), wallMat);
            leftWall.rotation.y = Math.PI / 2;
            leftWall.position.set(-rw / 2, rh / 2, 1.4);
            rootGroup.add(leftWall);

            const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(rd, rh), wallMat);
            rightWall.rotation.y = -Math.PI / 2;
            rightWall.position.set(rw / 2, rh / 2, 1.4);
            rootGroup.add(rightWall);

            // Glowing 3D Window + Moon Disc + Volumetric Moonlight/Sunlight Shaft
            if (c.window !== false) {
              const winGroup = new THREE.Group();
              const winColor = c.windowGlowColor || 0x7dd3fc;
              const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
              const paneMat = new THREE.MeshBasicMaterial({ color: winColor });
              const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.0), paneMat);
              const moon = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
              moon.position.set(-0.45, 0.65, 0.02);
              const barV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.06, 0.14), frameMat);
              const barH = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.11, 0.14), frameMat);
              const sill = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 0.34), frameMat);
              sill.position.y = -1.52;
              winGroup.add(pane, moon, barV, barH, sill);
              winGroup.position.set(c.windowX !== undefined ? c.windowX : -2.6, 3.25, -rd / 2 + 1.48);
              rootGroup.add(winGroup);

              const beamMat = new THREE.MeshBasicMaterial({
                color: winColor,
                transparent: true,
                opacity: 0.08,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
              const beam = new THREE.Mesh(new THREE.ConeGeometry(2.8, 8.5, 24, 1, true), beamMat);
              beam.position.set(winGroup.position.x + 1.3, 1.9, winGroup.position.z + 2.2);
              beam.rotation.set(Math.PI * 0.34, 0, -Math.PI * 0.14);
              rootGroup.add(beam);

              const winLight = new THREE.PointLight(winColor, 3.4, 18);
              winLight.position.set(winGroup.position.x + 0.6, winGroup.position.y, winGroup.position.z + 1.4);
              rootGroup.add(winLight);
            }
            return rootGroup;
          },

          addCharacter3D: function (cfg) {
            const c = cfg || {};
            const g = new THREE.Group();
            const skinMat = new THREE.MeshStandardMaterial({ color: c.skinColor || 0xe8b896, roughness: 0.44, metalness: 0.04 });
            const shirtMat = new THREE.MeshStandardMaterial({ color: c.shirtColor || 0x2563eb, roughness: 0.52 });
            const collarMat = new THREE.MeshStandardMaterial({ color: c.collarColor || 0xf1f5f9, roughness: 0.6 });
            const pantsMat = new THREE.MeshStandardMaterial({ color: c.pantsColor || 0x1e293b, roughness: 0.68 });
            const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
            const hairMat = new THREE.MeshStandardMaterial({ color: c.hairColor || 0x1a1512, roughness: 0.55 });
            const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
            const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
            const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8b4a3c, roughness: 0.6 });

            // Legs + Rounded Shoes
            const legGeo = new THREE.CylinderGeometry(0.145, 0.12, 0.96, 18);
            const leftLeg = new THREE.Mesh(legGeo, pantsMat);
            leftLeg.position.set(-0.2, 0.5, 0);
            const rightLeg = new THREE.Mesh(legGeo, pantsMat);
            rightLeg.position.set(0.2, 0.5, 0);
            const shoeGeo = new THREE.SphereGeometry(0.14, 14, 12);
            const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
            shoeL.scale.set(0.95, 0.6, 1.55);
            shoeL.position.set(-0.2, 0.08, 0.07);
            const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
            shoeR.scale.set(0.95, 0.6, 1.55);
            shoeR.position.set(0.2, 0.08, 0.07);

            // Sculpted Rounded Torso + Collar + Neck
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.98, 24), shirtMat);
            torso.position.y = 1.46;
            const chestCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), shirtMat);
            chestCap.scale.set(1, 0.55, 0.85);
            chestCap.position.y = 1.9;
            const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 20), collarMat);
            collar.rotation.x = Math.PI / 2;
            collar.position.y = 2.02;
            const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.24, 16), skinMat);
            neck.position.y = 2.06;

            // Articulated Arms + Hands (seamlessly tucked into torso)
            const leftArmGrp = new THREE.Group();
            leftArmGrp.position.set(-0.39, 1.84, 0);
            const armGeo = new THREE.CylinderGeometry(0.095, 0.08, 0.76, 16);
            const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 14), shirtMat);
            const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
            leftArmMesh.position.y = -0.39;
            const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), skinMat);
            leftHand.position.y = -0.8;
            leftArmGrp.add(leftShoulder, leftArmMesh, leftHand);
            leftArmGrp.rotation.z = 0.08;

            const rightArmGrp = new THREE.Group();
            rightArmGrp.position.set(0.39, 1.84, 0);
            const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 14), shirtMat);
            const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
            rightArmMesh.position.y = -0.39;
            const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), skinMat);
            rightHand.position.y = -0.8;
            rightArmGrp.add(rightShoulder, rightArmMesh, rightHand);
            rightArmGrp.rotation.z = -0.08;

            // Pixar-Style Head Group (hair sits cleanly on TOP & BACK — NEVER covers face/eyes!)
            const headGroup = new THREE.Group();
            headGroup.position.set(0, 2.42, 0);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 28), skinMat);
            head.scale.set(0.96, 1.04, 0.96);

            // Ears
            const earGeo = new THREE.SphereGeometry(0.068, 12, 12);
            const earL = new THREE.Mesh(earGeo, skinMat);
            earL.position.set(-0.34, 0.0, -0.02);
            const earR = new THREE.Mesh(earGeo, skinMat);
            earR.position.set(0.34, 0.0, -0.02);

            // Sculpted Hair (tilted cleanly back off forehead so eyes & brows are 100% clear!)
            const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.385, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
            hairCap.position.set(0, 0.07, -0.06);
            hairCap.rotation.x = -0.52;
            const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), hairMat);
            hairTop.scale.set(1.25, 0.52, 1.15);
            hairTop.position.set(0, 0.31, 0.02);
            if (c.gender === 'female') {
              const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.66, 20), hairMat);
              backHair.position.set(0, -0.22, -0.16);
              headGroup.add(backHair);
            }

            // Expressive Eyes + Pupils + Eyebrows + Nose + Mouth
            const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), eyeWhite);
            eyeL.position.set(-0.125, 0.03, 0.315);
            const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), eyeWhite);
            eyeR.position.set(0.125, 0.03, 0.315);
            const pupL = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), pupilMat);
            pupL.position.set(-0.125, 0.03, 0.36);
            const pupR = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), pupilMat);
            pupR.position.set(0.125, 0.03, 0.36);
            const browL = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.026, 0.035), hairMat);
            browL.position.set(-0.125, 0.13, 0.335);
            browL.rotation.z = 0.08;
            const browR = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.026, 0.035), hairMat);
            browR.position.set(0.125, 0.13, 0.335);
            browR.rotation.z = -0.08;
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), skinMat);
            nose.scale.set(0.85, 1.1, 1.1);
            nose.position.set(0, -0.035, 0.355);
            const mouth = new THREE.Mesh(
              c.expression === 'happy'
                ? new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI)
                : c.expression === 'scared' || c.expression === 'surprised'
                  ? new THREE.SphereGeometry(0.044, 12, 12)
                  : new THREE.BoxGeometry(0.11, 0.02, 0.02),
              mouthMat
            );
            mouth.position.set(0, -0.145, 0.33);
            if (c.expression === 'happy') mouth.rotation.z = Math.PI;
            headGroup.add(head, earL, earR, hairCap, hairTop, eyeL, eyeR, pupL, pupR, browL, browR, nose, mouth);

            g.add(leftLeg, rightLeg, shoeL, shoeR, torso, chestCap, collar, neck, leftArmGrp, rightArmGrp, headGroup);
            g.position.set(c.x || 0, c.y || 0, c.z || 0);
            const sc = c.scale || 1.05;
            g.scale.set(sc, sc, sc);
            if (c.rotY) g.rotation.y = c.rotY;
            rootGroup.add(g);

            const action = c.action || 'talk';
            const talkStart = c.talkStart !== undefined ? Number(c.talkStart) : 0.2;
            const talkEnd = c.talkEnd !== undefined ? Number(c.talkEnd) : dur - 0.35;
            updaters.push(function (t, p) {
              // Subtle natural breathing + weight shift
              torso.scale.y = 1 + Math.sin(t * 2.8) * 0.026;
              g.position.y = (c.y || 0) + Math.sin(t * 2.8) * 0.018;
              // Expressive head turn + nod
              headGroup.rotation.y = Math.sin(t * 1.45) * (action === 'turn' ? 0.55 : 0.24);
              headGroup.rotation.x = Math.sin(t * 2.1) * 0.07;
              // Natural eye blinks every ~3.2s
              const blinkPhase = (t + (c.x || 0) * 0.4) % 3.2;
              const blinkSy = blinkPhase > 3.02 && blinkPhase < 3.15 ? 0.12 : 1;
              eyeL.scale.y = blinkSy;
              eyeR.scale.y = blinkSy;
              // Mouth lip-sync when speaking
              if (c.expression !== 'happy') {
                const isTalking = t >= talkStart && t <= talkEnd;
                mouth.scale.y = isTalking ? (0.65 + 0.9 * Math.abs(Math.sin(t * 11.5) * Math.cos(t * 4.2))) : 0.45;
              }
              // Expressive arm gestures per action!
              if (action === 'reach' || action === 'point') {
                rightArmGrp.rotation.x = -1.18 - Math.sin(t * 2.4) * 0.16;
                leftArmGrp.rotation.x = Math.sin(t * 1.8) * 0.12;
              } else if (action === 'phone' || action === 'phone_call') {
                rightArmGrp.rotation.x = -1.42;
                rightArmGrp.rotation.z = 0.42;
                leftArmGrp.rotation.x = Math.sin(t * 2.1) * 0.18;
              } else if (action === 'walk') {
                leftLeg.rotation.x = Math.sin(t * 5.2) * 0.38;
                rightLeg.rotation.x = -Math.sin(t * 5.2) * 0.38;
                leftArmGrp.rotation.x = -Math.sin(t * 5.2) * 0.32;
                rightArmGrp.rotation.x = Math.sin(t * 5.2) * 0.32;
                g.position.z = (c.z || 0) + p * (c.walkDist || 1.6);
              } else {
                // Active conversational gesturing (NEVER stiff frozen arms!)
                rightArmGrp.rotation.x = -0.35 - Math.abs(Math.sin(t * 2.6)) * 0.42;
                rightArmGrp.rotation.z = -0.14 - Math.sin(t * 2.6) * 0.1;
                leftArmGrp.rotation.x = -0.18 - Math.abs(Math.cos(t * 2.1)) * 0.28;
                leftArmGrp.rotation.z = 0.12 + Math.cos(t * 2.1) * 0.08;
              }
            });
            return g;
          },

          addDoor3D: function (cfg) {
            const c = cfg || {};
            const frameGroup = new THREE.Group();
            const dw = c.width || 1.95;
            const dh = c.height || 3.6;
            const frameMat = new THREE.MeshStandardMaterial({ color: c.frameColor || 0x2d2018, roughness: 0.65 });
            const doorMat = new THREE.MeshStandardMaterial({ color: c.color || 0x6b3e26, roughness: 0.54 });
            const panelMat = new THREE.MeshStandardMaterial({ color: c.panelColor || 0x522e1b, roughness: 0.58 });
            const knobMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
            const glowHex = c.glowColor || 0xf59e0b;

            // Glowing threshold behind door + floor light spill
            const glowPlane = new THREE.Mesh(
              new THREE.PlaneGeometry(dw - 0.08, dh - 0.08),
              new THREE.MeshBasicMaterial({ color: glowHex })
            );
            glowPlane.position.set(0, dh / 2, -0.14);
            frameGroup.add(glowPlane);

            const doorLight = new THREE.PointLight(glowHex, 3.8, 14);
            doorLight.position.set(0, dh * 0.55, 0.35);
            frameGroup.add(doorLight);

            const spill = new THREE.Mesh(
              new THREE.PlaneGeometry(dw * 1.45, 3.4),
              new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.22, depthWrite: false })
            );
            spill.rotation.x = -Math.PI / 2;
            spill.position.set(0, 0.02, 1.75);
            frameGroup.add(spill);

            // Pivot on left edge so door creaks open smoothly!
            const pivot = new THREE.Group();
            pivot.position.set(-dw / 2, 0, 0);
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.14), doorMat);
            leaf.position.set(dw / 2, dh / 2, 0);
            const panelTop = new THREE.Mesh(new THREE.BoxGeometry(dw * 0.66, dh * 0.34, 0.18), panelMat);
            panelTop.position.set(dw / 2, dh * 0.72, 0.01);
            const panelBot = new THREE.Mesh(new THREE.BoxGeometry(dw * 0.66, dh * 0.34, 0.18), panelMat);
            panelBot.position.set(dw / 2, dh * 0.28, 0.01);
            const knob = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), knobMat);
            knob.position.set(dw - 0.24, dh * 0.48, 0.12);
            pivot.add(leaf, panelTop, panelBot, knob);
            frameGroup.add(pivot);

            // Frame posts
            const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, dh + 0.18, 0.28), frameMat);
            postL.position.set(-dw / 2 - 0.09, dh / 2, 0);
            const postR = new THREE.Mesh(new THREE.BoxGeometry(0.18, dh + 0.18, 0.28), frameMat);
            postR.position.set(dw / 2 + 0.09, dh / 2, 0);
            const topBar = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.36, 0.2, 0.28), frameMat);
            topBar.position.set(0, dh + 0.1, 0);
            frameGroup.add(postL, postR, topBar);

            frameGroup.position.set(c.x || 0, c.y || 0, c.z || -3.4);
            if (c.rotY) frameGroup.rotation.y = c.rotY;
            rootGroup.add(frameGroup);

            const aFrom = c.openFrom !== undefined ? c.openFrom : 0.08;
            const aTo = c.openTo !== undefined ? c.openTo : 1.15;
            updaters.push(function (_t, p) {
              const eased = 1 - Math.pow(1 - p, 2);
              pivot.rotation.y = -(aFrom + (aTo - aFrom) * eased);
              spill.material.opacity = 0.12 + 0.22 * eased;
              doorLight.intensity = 2.0 + 3.2 * eased;
            });
            return frameGroup;
          },

          // Stylized 3D Matte-Clay / Vinyl Figurine (o9-f4nOvrXk OpenArt / Zack-style historical & story characters)
          addClayFigurine: function (cfg) {
            const c = cfg || {};
            const g = new THREE.Group();
            const skinMat = new THREE.MeshStandardMaterial({ color: c.skinColor || 0xf3dfc8, roughness: 0.72, metalness: 0.02 });
            const coatMat = new THREE.MeshStandardMaterial({ color: c.coatColor || 0x2b1e17, roughness: 0.78, metalness: 0.04 });
            const vestMat = new THREE.MeshStandardMaterial({ color: c.vestColor || 0x3b2a20, roughness: 0.76 });
            const shirtMat = new THREE.MeshStandardMaterial({ color: c.shirtColor || 0xf5efe6, roughness: 0.75 });
            const pantsMat = new THREE.MeshStandardMaterial({ color: c.pantsColor || 0x1b1411, roughness: 0.8 });
            const hairMat = new THREE.MeshStandardMaterial({ color: c.hairColor || 0x3b2518, roughness: 0.7 });
            const hatMat = new THREE.MeshStandardMaterial({ color: c.hatColor || 0x181311, roughness: 0.65, metalness: 0.06 });
            const gloveMat = new THREE.MeshStandardMaterial({ color: c.gloves ? 0x141210 : (c.skinColor || 0xf3dfc8), roughness: 0.68 });
            const inkMat = new THREE.MeshBasicMaterial({ color: 0x14110f });
            const blushMat = new THREE.MeshBasicMaterial({ color: 0xe39e8d, transparent: true, opacity: 0.35 });

            // Legs / Skirt + Rounded Clay Shoes
            if (c.gender === 'female') {
              const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.64, 1.38, 24), coatMat);
              skirt.position.y = 0.74;
              g.add(skirt);
            } else {
              const legGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.94, 18);
              const lLeg = new THREE.Mesh(legGeo, pantsMat); lLeg.position.set(-0.18, 0.48, 0);
              const rLeg = new THREE.Mesh(legGeo, pantsMat); rLeg.position.set(0.18, 0.48, 0);
              const shoeGeo = new THREE.SphereGeometry(0.135, 14, 12);
              const sL = new THREE.Mesh(shoeGeo, hatMat); sL.scale.set(0.95, 0.58, 1.55); sL.position.set(-0.18, 0.08, 0.07);
              const sR = new THREE.Mesh(shoeGeo, hatMat); sR.scale.set(0.95, 0.58, 1.55); sR.position.set(0.18, 0.08, 0.07);
              g.add(lLeg, rLeg, sL, sR);
            }

            // Sculpted Period Coat + Vest + Bowtie
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.12, 24), coatMat);
            torso.position.y = 1.48;
            const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.72, 18), vestMat);
            vest.position.set(0, 1.58, 0.08);
            const shirtV = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 12), shirtMat);
            shirtV.rotation.x = Math.PI;
            shirtV.position.set(0, 1.9, 0.22);
            const bowtieL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 8), hatMat);
            bowtieL.rotation.z = -Math.PI / 2; bowtieL.position.set(-0.055, 1.97, 0.29);
            const bowtieR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 8), hatMat);
            bowtieR.rotation.z = Math.PI / 2; bowtieR.position.set(0.055, 1.97, 0.29);
            const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 16), skinMat);
            neck.position.y = 2.08;
            g.add(torso, vest, shirtV, bowtieL, bowtieR, neck);

            // Articulated Arms
            const armGeo = new THREE.CylinderGeometry(0.092, 0.078, 0.78, 16);
            const leftArm = new THREE.Group();
            leftArm.position.set(-0.38, 1.88, 0);
            const lSh = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 14), coatMat);
            const lAm = new THREE.Mesh(armGeo, coatMat); lAm.position.y = -0.39;
            const lHd = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 14), gloveMat); lHd.position.y = -0.8;
            leftArm.add(lSh, lAm, lHd);

            const rightArm = new THREE.Group();
            rightArm.position.set(0.38, 1.88, 0);
            const rSh = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 14), coatMat);
            const rAm = new THREE.Mesh(armGeo, coatMat); rAm.position.y = -0.39;
            const rHd = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 14), gloveMat); rHd.position.y = -0.8;
            rightArm.add(rSh, rAm, rHd);

            // Optional Hand Prop (glass vial, quill pen, black bag)
            let heldProp = null;
            if (c.prop === 'vial') {
              const vialGrp = new THREE.Group();
              const glassMat = new THREE.MeshStandardMaterial({ color: 0xffe4b5, transparent: true, opacity: 0.72, roughness: 0.18, metalness: 0.12 });
              const liqMat = new THREE.MeshStandardMaterial({ color: 0xe8923a, emissive: 0x7c3a0a, emissiveIntensity: 0.45, roughness: 0.3 });
              const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.28, 16), glassMat);
              const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.16, 14), liqMat); liq.position.y = -0.05;
              const neckV = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.1, 14), glassMat); neckV.position.y = 0.18;
              const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 })); cork.position.y = 0.24;
              vialGrp.add(body, liq, neckV, cork);
              vialGrp.position.set(0, -0.82, 0.12);
              rightArm.add(vialGrp);
              heldProp = vialGrp;
            } else if (c.prop === 'quill') {
              const quill = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.48, 10), new THREE.MeshStandardMaterial({ color: 0x1e1916, roughness: 0.5 }));
              quill.position.set(0, -0.84, 0.18);
              quill.rotation.x = Math.PI * 0.35;
              rightArm.add(quill);
              heldProp = quill;
            } else if (c.prop === 'bag') {
              const bag = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.24), new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.55 }));
              bag.position.set(0, -0.92, 0.04);
              rightArm.add(bag);
              heldProp = bag;
            }

            // Smooth Porcelain/Clay Egg-Shaped Head + Minimalist Dot Eyes + Brows + Mustache + Period Hat
            const headGroup = new THREE.Group();
            headGroup.position.set(0, 2.5, 0);
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 30, 30), skinMat);
            head.scale.set(1.02, 1.08, 0.98);
            const earL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), skinMat); earL.position.set(-0.4, -0.02, -0.02);
            const earR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), skinMat); earR.position.set(0.4, -0.02, -0.02);

            // Bold minimalist black dot eyes (signature o9-f4nOvrXk look!)
            const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 14), inkMat); eyeL.position.set(-0.135, 0.04, 0.375);
            const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 14), inkMat); eyeR.position.set(0.135, 0.04, 0.375);

            // Expressive curved eyebrows
            const browL = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.BoxGeometry(0.13, 0.028, 0.03) : new THREE.BoxGeometry(0.13, 0.028, 0.03), inkMat);
            const browR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.03), inkMat);
            browL.position.set(-0.135, 0.145, 0.37);
            browR.position.set(0.135, 0.145, 0.37);
            const expr = c.expression || 'skeptical';
            if (expr === 'skeptical' || expr === 'scheming') { browL.rotation.z = -0.18; browR.rotation.z = 0.22; }
            else if (expr === 'worried' || expr === 'surprised') { browL.rotation.z = 0.24; browR.rotation.z = -0.24; browL.position.y = 0.165; browR.position.y = 0.165; }
            else { browL.rotation.z = 0.05; browR.rotation.z = -0.05; }

            // Soft rosy cheeks + tiny sculpted nose
            const cheekL = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), blushMat); cheekL.position.set(-0.21, -0.05, 0.36); cheekL.rotation.y = -0.3;
            const cheekR = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), blushMat); cheekR.position.set(0.21, -0.05, 0.36); cheekR.rotation.y = 0.3;
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), skinMat); nose.position.set(0, -0.03, 0.415);

            // Mouth (3D speaking cavity + lower lip so lip-sync is clearly visible on camera!)
            const mouthCavityMat = new THREE.MeshBasicMaterial({ color: 0x261210 });
            const mouthGrp = new THREE.Group();
            mouthGrp.position.set(0, -0.155, 0.382);
            const mouth = new THREE.Mesh(
              new THREE.SphereGeometry(0.064, 16, 12),
              mouthCavityMat
            );
            mouth.scale.set(1.25, 0.28, 0.45);
            const lowerLip = new THREE.Mesh(
              new THREE.TorusGeometry(0.056, 0.014, 8, 16, Math.PI),
              new THREE.MeshStandardMaterial({ color: 0xb86f5e, roughness: 0.65 })
            );
            lowerLip.rotation.z = Math.PI;
            lowerLip.position.set(0, -0.01, 0.018);
            mouthGrp.add(mouth, lowerLip);

            headGroup.add(head, earL, earR, eyeL, eyeR, browL, browR, cheekL, cheekR, nose, mouthGrp);

            // Sculpted Mustache (Victorian gentleman!)
            if (c.mustache) {
              const mL = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), hairMat);
              mL.scale.set(1.6, 0.65, 0.65); mL.position.set(-0.085, -0.095, 0.39); mL.rotation.z = 0.22;
              const mR = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), hairMat);
              mR.scale.set(1.6, 0.65, 0.65); mR.position.set(0.085, -0.095, 0.39); mR.rotation.z = -0.22;
              headGroup.add(mL, mR);
            }

            // Period Hat / Hair
            const hat = c.hat || 'bowler';
            if (hat === 'bowler') {
              const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.055, 28), hatMat);
              brim.position.set(0, 0.28, -0.01);
              const dome = new THREE.Mesh(new THREE.SphereGeometry(0.41, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
              dome.position.set(0, 0.29, -0.01);
              const band = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.415, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.7 }));
              band.position.set(0, 0.33, -0.01);
              headGroup.add(brim, dome, band);
            } else if (hat === 'tophat') {
              const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 28), hatMat); brim.position.y = 0.29;
              const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.36, 0.56, 24), hatMat); cyl.position.y = 0.58;
              headGroup.add(brim, cyl);
            } else if (hat === 'bellhop') {
              const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.22, 22), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
              cap.position.set(0.06, 0.42, 0.02); cap.rotation.z = -0.18;
              const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.05, 22), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.65, roughness: 0.3 }));
              goldBand.position.set(0.04, 0.33, 0.02); goldBand.rotation.z = -0.18;
              headGroup.add(cap, goldBand);
            } else if (hat === 'bonnet') {
              const bon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), coatMat);
              bon.position.set(0, 0.1, -0.08); bon.rotation.x = -0.45;
              headGroup.add(bon);
            } else if (hat === 'bald_tufts') {
              const tuftL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd6cfc7, roughness: 0.8 }));
              tuftL.scale.set(0.8, 1.3, 1.1); tuftL.position.set(-0.37, 0.04, -0.08);
              const tuftR = tuftL.clone(); tuftR.position.x = 0.37;
              // Place beard neatly along the chin BELOW mouthGrp (y: -0.155, z: 0.382) so speaking mouth is 100% unobstructed!
              const beard = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd6cfc7, roughness: 0.8 }));
              beard.scale.set(1.08, 0.56, 0.45); beard.position.set(0, -0.33, 0.19);
              headGroup.add(tuftL, tuftR, beard);
            } else {
              const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
              hairCap.position.set(0, 0.09, -0.06); hairCap.rotation.x = -0.48;
              headGroup.add(hairCap);
            }

            g.add(leftArm, rightArm, headGroup);
            g.position.set(c.x || 0, c.y || 0, c.z || 0);
            const sc = c.scale || 1.05;
            g.scale.set(sc, sc, sc);
            if (c.rotY) g.rotation.y = c.rotY;
            rootGroup.add(g);

            const act = c.action || 'talk';
            const isSpeaking = c.speaking !== false;
            const talkStart = c.talkStart !== undefined ? Number(c.talkStart) : 0.15;
            const talkEnd = c.talkEnd !== undefined ? Number(c.talkEnd) : dur - 0.25;
            updaters.push(function (t, p) {
              torso.scale.y = 1 + Math.sin(t * 2.5) * 0.022;
              g.position.y = (c.y || 0) + Math.sin(t * 2.5) * 0.014;
              headGroup.rotation.y = (c.headRotY || 0) + Math.sin(t * 1.35 + (c.x || 0)) * 0.16;
              headGroup.rotation.x = (c.headRotX || 0) + Math.sin(t * 1.9) * 0.05;
              const blinkPhase = (t + Math.abs(c.x || 0) * 0.7) % 3.1;
              const bSy = blinkPhase > 2.95 && blinkPhase < 3.07 ? 0.12 : 1;
              eyeL.scale.y = bSy; eyeR.scale.y = bSy;

              // Natural multi-syllable lip-sync mouth movement + eyebrow emphasis while speaking!
              if (isSpeaking && t >= talkStart && t <= talkEnd) {
                const syl = Math.abs(Math.sin(t * 11.8 + (c.x || 0)) * 0.65 + Math.sin(t * 19.3) * 0.35);
                const pauseGate = Math.sin(t * 2.1 + 0.5) > -0.78 ? 1 : 0.12;
                const openAmt = 0.26 + syl * 1.15 * pauseGate;
                mouth.scale.y = openAmt;
                mouth.scale.x = 1.15 + (1 - syl) * 0.32;
                lowerLip.position.y = -0.01 - openAmt * 0.032;
                browL.position.y = (expr === 'worried' || expr === 'surprised' ? 0.165 : 0.145) + syl * 0.016 * pauseGate;
                browR.position.y = browL.position.y;
              } else {
                mouth.scale.y = 0.24;
                mouth.scale.x = 1.25;
                lowerLip.position.y = -0.01;
              }

              if (act === 'walk' || c.walking) {
                const ws = c.walkSpeed || 4.8;
                leftArm.rotation.x = -Math.sin(t * ws) * 0.42;
                rightArm.rotation.x = Math.sin(t * ws) * 0.42;
                g.position.x = (c.x || 0) + p * (c.walkX || 0);
                g.position.z = (c.z || 0) + p * (c.walkZ !== undefined ? c.walkZ : 2.2);
                g.position.y = (c.y || 0) + Math.abs(Math.sin(t * ws)) * 0.06;
              } else if (act === 'hold_vial') {
                rightArm.rotation.x = -1.32 - Math.sin(t * 1.8) * 0.1;
                rightArm.rotation.z = -0.18;
                leftArm.rotation.x = -0.12 + Math.sin(t * 1.6) * 0.08;
              } else if (act === 'pinch_nose') {
                rightArm.rotation.x = -1.65;
                rightArm.rotation.z = 0.42;
                leftArm.rotation.x = -0.45 - Math.sin(t * 2.2) * 0.12;
                headGroup.rotation.z = Math.sin(t * 2.4) * 0.08;
              } else if (act === 'point_map') {
                rightArm.rotation.x = -1.05 - Math.sin(t * 3.0) * 0.18;
                leftArm.rotation.x = -0.68;
                headGroup.rotation.x = 0.28 + Math.sin(t * 1.8) * 0.06;
              } else if (act === 'sign_book') {
                rightArm.rotation.x = -1.08 + Math.sin(t * 6.5) * 0.12;
                rightArm.rotation.z = Math.cos(t * 6.5) * 0.12;
                headGroup.rotation.x = 0.24;
              } else if (act === 'toss_bag') {
                rightArm.rotation.x = -1.75 - Math.sin(t * 3.2) * 0.35;
                leftArm.rotation.x = -1.45 - Math.cos(t * 3.2) * 0.25;
                if (heldProp) heldProp.position.y = -0.92 - Math.abs(Math.sin(t * 3.2)) * 0.55;
              } else if (act === 'uncork_bottle') {
                rightArm.rotation.x = -1.25 - p * 0.28;
                leftArm.rotation.x = -0.95;
                headGroup.rotation.x = 0.2;
              } else {
                rightArm.rotation.x = -0.35 - Math.abs(Math.sin(t * 2.2)) * 0.32;
                leftArm.rotation.x = -0.22 - Math.abs(Math.cos(t * 1.9)) * 0.24;
              }
            });
            return g;
          },

          // Procedural 3D Sky Dome + Sun/Moon + Drifting 3D Clouds (ZERO flat pitch-black sky voids!)
          addSkyDome: function (cfg) {
            const c = typeof cfg === 'string' ? { mood: cfg } : (cfg || {});
            const mood = String(c.mood || 'golden_sunset').toLowerCase();
            const palettes = {
              golden_sunset: { top: '#1e1b4b', mid: '#9a3412', horizon: '#fbbf24', fog: 0xd97706, sun: 0xfff3c4, clouds: 0xffedd5, isNight: false },
              dawn:          { top: '#1e3a5f', mid: '#7c5278', horizon: '#f9a88c', fog: 0x9c6b78, sun: 0xffe8c2, clouds: 0xfde2d2, isNight: false },
              daylight:      { top: '#0284c7', mid: '#38bdf8', horizon: '#e0f2fe', fog: 0x93c5fd, sun: 0xfffbeb, clouds: 0xffffff, isNight: false },
              dusk:          { top: '#0f172a', mid: '#312e59', horizon: '#c25934', fog: 0x2a1d28, sun: 0xffb366, clouds: 0x94a3b8, isNight: false },
              night_city:    { top: '#050816', mid: '#0f172a', horizon: '#1e293b', fog: 0x0f172a, sun: 0xe2e8f0, clouds: 0x334155, isNight: true },
              starry_night:  { top: '#020617', mid: '#0b132b', horizon: '#1c2541', fog: 0x0b132b, sun: 0xf8fafc, clouds: 0x1e293b, isNight: true },
            };
            const pal = palettes[mood] || palettes.golden_sunset;

            // Paint smooth multi-stop sky gradient onto canvas texture
            const sc = document.createElement('canvas');
            sc.width = 64; sc.height = 256;
            const sctx = sc.getContext('2d');
            if (sctx) {
              const grd = sctx.createLinearGradient(0, 0, 0, 256);
              grd.addColorStop(0.0, pal.top);
              grd.addColorStop(0.45, pal.mid);
              grd.addColorStop(0.72, pal.horizon);
              grd.addColorStop(1.0, pal.horizon);
              sctx.fillStyle = grd;
              sctx.fillRect(0, 0, 64, 256);
              const tex = new THREE.CanvasTexture(sc);
              const skyMesh = new THREE.Mesh(
                new THREE.SphereGeometry(62, 28, 18),
                new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
              );
              rootGroup.add(skyMesh);
            }
            scene.fog = new THREE.FogExp2(pal.fog, pal.isNight ? 0.022 : 0.014);

            // Glowing 3D Sun / Moon Disc + Soft Atmospheric Halo
            const orbY = pal.isNight ? 14 : (mood === 'daylight' ? 18 : 8.5);
            const orbX = c.sunX !== undefined ? c.sunX : (pal.isNight ? -7 : 6.5);
            const orb = new THREE.Mesh(new THREE.SphereGeometry(pal.isNight ? 1.5 : 2.6, 20, 20), new THREE.MeshBasicMaterial({ color: pal.sun, fog: false }));
            orb.position.set(orbX, orbY, -34);
            const halo = new THREE.Mesh(new THREE.SphereGeometry(pal.isNight ? 2.6 : 4.6, 20, 20), new THREE.MeshBasicMaterial({ color: pal.sun, transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
            halo.position.copy(orb.position);
            rootGroup.add(orb, halo);

            // Layered Drifting 3D Clouds (or Twinkling Stars at night)
            const clouds = [];
            const cloudMat = new THREE.MeshStandardMaterial({ color: pal.clouds, roughness: 0.95, transparent: true, opacity: pal.isNight ? 0.35 : 0.82, fog: false });
            for (let ci = 0; ci < 7; ci++) {
              const cg = new THREE.Group();
              for (let p = 0; p < 3; p++) {
                const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 + (p === 1 ? 0.55 : 0), 12, 10), cloudMat);
                puff.scale.set(1.6, 0.68, 0.9);
                puff.position.set((p - 1) * 1.4, p === 1 ? 0.35 : 0, 0);
                cg.add(puff);
              }
              const startX = -18 + ci * 6.2;
              cg.position.set(startX, 10.5 + (ci % 3) * 2.8, -22 - (ci % 4) * 4);
              rootGroup.add(cg);
              clouds.push({ grp: cg, baseX: startX, spd: 0.22 + (ci % 3) * 0.1 });
            }
            if (pal.isNight) {
              const starGeo = new THREE.BufferGeometry();
              const sp = new Float32Array(120 * 3);
              for (let si = 0; si < 120; si++) {
                sp[si * 3] = (rand() - 0.5) * 60;
                sp[si * 3 + 1] = 8 + rand() * 24;
                sp[si * 3 + 2] = -25 - rand() * 20;
              }
              starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
              rootGroup.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.24, fog: false })));
            }
            updaters.push(function (t) {
              clouds.forEach(function (cl) {
                cl.grp.position.x = cl.baseX + Math.sin(t * 0.12) * 1.6 + t * cl.spd;
              });
            });
            return rootGroup;
          },

          // Dynamic Prompt-Driven 3D Dioramas (village, city, forest, metro, office, home, plus historical sets!)
          addClayDiorama: function (cfg) {
            const c = typeof cfg === 'string' ? { type: cfg } : (cfg || {});
            const rawKind = String(c.type || c.kind || c.scene || c.environment || 'victorian_street').toLowerCase();
            const kind =
              /village|rural|gaon|courtyard|farm|hut/.test(rawKind) ? 'village'
              : /city|urban|downtown|skyline|metropolis|modern_street/.test(rawKind) ? 'city'
              : /forest|jungle|woods|park|nature|mountain/.test(rawKind) ? 'forest'
              : /metro|train|subway|station/.test(rawKind) ? 'metro'
              : /office|lab|studio|workspace|tech|server/.test(rawKind) ? 'office'
              : /home|living|bedroom|classroom|interior|room/.test(rawKind) ? 'home'
              : rawKind;
            const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.72 });
            const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x2d1a10, roughness: 0.78 });
            const brickMat = new THREE.MeshStandardMaterial({ color: 0x5c3626, roughness: 0.85 });
            const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3a2f28, roughness: 0.88 });
            const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.72, roughness: 0.28 });
            const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });

            // Automatically paint matching 3D sky dome + sun/moon + drifting clouds for outdoor worlds!
            if (kind === 'village') world.addSkyDome({ mood: c.timeOfDay || 'golden_sunset' });
            else if (kind === 'city') world.addSkyDome({ mood: c.timeOfDay || 'night_city' });
            else if (kind === 'forest') world.addSkyDome({ mood: c.timeOfDay || 'dawn' });
            else if (kind === 'victorian_street') world.addSkyDome({ mood: c.timeOfDay || 'dusk' });

            if (kind === 'village') {
              // Warm Golden-Hour / Dusk Village Courtyard: earthy ground, mud-plaster huts with terracotta roofs, lush tree, stone well, warm lanterns!
              const ground = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ color: 0x8c6846, roughness: 0.94 }));
              ground.rotation.x = -Math.PI / 2;
              rootGroup.add(ground);

              // Distant warm terracotta hills
              const hillMat = new THREE.MeshStandardMaterial({ color: 0x4d6b47, roughness: 0.92 });
              const hill1 = new THREE.Mesh(new THREE.SphereGeometry(7.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hillMat);
              hill1.scale.set(1.6, 0.55, 0.8); hill1.position.set(-5.5, -0.2, -11.5);
              const hill2 = new THREE.Mesh(new THREE.SphereGeometry(8.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x3d5a3b, roughness: 0.92 }));
              hill2.scale.set(1.8, 0.65, 0.9); hill2.position.set(5.2, -0.2, -13.0);
              rootGroup.add(hill1, hill2);

              // Village Huts (left & right background) with cream mud walls & terracotta pitched roofs
              const hutWallMat = new THREE.MeshStandardMaterial({ color: 0xe6d2b5, roughness: 0.88 });
              const roofMat = new THREE.MeshStandardMaterial({ color: 0xb85233, roughness: 0.82 });
              [[-3.6, -4.6, 0.22], [3.8, -5.2, -0.28]].forEach(function (hp) {
                const hut = new THREE.Group();
                const walls = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 2.8), hutWallMat); walls.position.y = 1.25;
                const roof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 1.55, 4), roofMat);
                roof.rotation.y = Math.PI / 4; roof.position.y = 3.25;
                const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.65, 0.1), darkWoodMat); door.position.set(0, 0.84, 1.41);
                const win = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), warmGlowMat); win.position.set(0.95, 1.55, 1.42);
                hut.add(walls, roof, door, win);
                hut.position.set(hp[0], 0, hp[1]);
                hut.rotation.y = hp[2];
                rootGroup.add(hut);
              });

              // Lush Village Banyan/Neem Tree with swaying 3D foliage clusters
              const treeGrp = new THREE.Group();
              const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 3.6, 14), woodMat); trunk.position.y = 1.8;
              const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.85 });
              const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3e874a, roughness: 0.85 });
              const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.55, 18, 14), leafMat1); c1.position.set(0, 4.1, 0);
              const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), leafMat2); c2.position.set(-1.1, 3.7, 0.4);
              const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), leafMat2); c3.position.set(1.15, 3.8, -0.2);
              treeGrp.add(trunk, c1, c2, c3);
              treeGrp.position.set(-3.4, 0, -0.6);
              rootGroup.add(treeGrp);

              // Traditional Stone Well on Right + Warm Hanging Village Lantern
              const well = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.05, 18), new THREE.MeshStandardMaterial({ color: 0x7c7268, roughness: 0.9 }));
              well.position.set(2.55, 0.52, -1.3);
              const water = new THREE.Mesh(new THREE.CircleGeometry(0.82, 18), new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.15, metalness: 0.2 }));
              water.rotation.x = -Math.PI / 2; water.position.set(2.55, 1.06, -1.3);
              rootGroup.add(well, water);

              const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 10), woodMat);
              lanternPost.position.set(1.5, 1.7, -2.2);
              const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), warmGlowMat);
              lanternBulb.position.set(1.5, 3.45, -2.2);
              const vLight = new THREE.PointLight(0xffb347, 6.2, 22);
              vLight.position.set(1.5, 3.5, -1.8);
              rootGroup.add(lanternPost, lanternBulb, vLight);

              updaters.push(function (t) {
                treeGrp.rotation.z = Math.sin(t * 1.1) * 0.025;
                vLight.intensity = 5.8 + Math.sin(t * 6.5) * 0.4;
              });
            } else if (kind === 'city') {
              // Modern City Street & Illuminated Skyscrapers
              const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.85 }));
              road.rotation.x = -Math.PI / 2;
              rootGroup.add(road);
              // Dashed road center line
              const laneMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
              for (let lz = -10; lz <= 6; lz += 2.2) {
                const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.1), laneMat);
                dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.02, lz);
                rootGroup.add(dash);
              }
              // Sidewalks
              const swMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
              const swL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.22, 28), swMat); swL.position.set(-4.6, 0.11, -2);
              const swR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.22, 28), swMat); swR.position.set(4.6, 0.11, -2);
              rootGroup.add(swL, swR);

              // Skyscrapers on left, right, and skyline back with glowing windows
              const bldgCols = [0x1e293b, 0x273549, 0x1b263b, 0x334155];
              const bldgSpecs = [
                [-5.2, -3.5, 3.2, 9.5, 3.6], [5.2, -4.0, 3.4, 10.5, 3.8],
                [-4.8, -8.5, 3.5, 13.0, 3.8], [4.9, -9.2, 3.6, 12.2, 3.8],
                [-1.8, -12.5, 3.2, 15.0, 3.2], [2.0, -13.0, 3.4, 14.0, 3.4],
              ];
              bldgSpecs.forEach(function (bs, bi) {
                const bm = new THREE.MeshStandardMaterial({ color: bldgCols[bi % bldgCols.length], roughness: 0.45, metalness: 0.35 });
                const b = new THREE.Mesh(new THREE.BoxGeometry(bs[2], bs[3], bs[4]), bm);
                b.position.set(bs[0], bs[3] / 2, bs[1]);
                rootGroup.add(b);
                for (let wy = 2.0; wy < bs[3] - 1.2; wy += 1.6) {
                  const wStrip = new THREE.Mesh(new THREE.PlaneGeometry(bs[2] * 0.72, 0.48), new THREE.MeshBasicMaterial({ color: bi % 2 ? 0xbae6fd : 0xfef08a }));
                  wStrip.position.set(bs[0], wy, bs[1] + bs[4] / 2 + 0.03);
                  rootGroup.add(wStrip);
                }
              });
              // Modern Streetlamp + Warm Light
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 12), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
              pole.position.set(2.6, 2.6, -1.8);
              const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
              arm.position.set(2.1, 5.15, -1.8);
              const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.25), warmGlowMat);
              lampHead.position.set(1.65, 5.1, -1.8);
              const cityLight = new THREE.PointLight(0xffe4a0, 5.8, 22);
              cityLight.position.set(1.65, 4.8, -1.4);
              rootGroup.add(pole, arm, lampHead, cityLight);
            } else if (kind === 'forest') {
              // Lush Stylized 3D Forest Clearing + Sunlight Shafts
              const grass = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ color: 0x2d5a34, roughness: 0.94 }));
              grass.rotation.x = -Math.PI / 2;
              const path = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 24), new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.95 }));
              path.rotation.x = -Math.PI / 2; path.position.y = 0.015;
              rootGroup.add(grass, path);
              const pineCols = [0x1b4d2e, 0x245e38, 0x2e6f40];
              [[-3.2, -2.5], [3.1, -2.8], [-4.2, -6.0], [3.9, -6.5], [-2.1, -8.8], [2.4, -9.2]].forEach(function (tp, ti) {
                const tr = new THREE.Group();
                const st = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 10), woodMat); st.position.y = 0.9;
                const matF = new THREE.MeshStandardMaterial({ color: pineCols[ti % 3], roughness: 0.85 });
                const f1 = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.4, 12), matF); f1.position.y = 2.6;
                const f2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.1, 12), matF); f2.position.y = 3.9;
                const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.6, 12), matF); f3.position.y = 5.0;
                tr.add(st, f1, f2, f3);
                tr.position.set(tp[0], 0, tp[1]);
                rootGroup.add(tr);
              });
              const sunBeam = new THREE.PointLight(0xffe099, 6.0, 24);
              sunBeam.position.set(0, 6.5, -2.0);
              rootGroup.add(sunBeam);
            } else if (kind === 'metro') {
              // Realistic 3D Late-Night Metro Coach Interior: metal grab poles, hanging straps, sliding doors, moving tunnel light streaks, benches & crowd!
              const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 22), new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.62 }));
              floor.rotation.x = -Math.PI / 2;
              const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 22), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }));
              ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.9;
              const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.2 });
              const wallL = new THREE.Mesh(new THREE.PlaneGeometry(22, 4.9), wallMat);
              wallL.rotation.y = Math.PI / 2; wallL.position.set(-3.2, 2.45, -1);
              const wallR = new THREE.Mesh(new THREE.PlaneGeometry(22, 4.9), wallMat);
              wallR.rotation.y = -Math.PI / 2; wallR.position.set(3.2, 2.45, -1);
              const backDoor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.9, 0.25), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 }));
              backDoor.position.set(0, 2.45, -9.5);
              rootGroup.add(floor, ceil, wallL, wallR, backDoor);

              // Metro Windows on Both Sides + Animated Passing Tunnel Light Streaks!
              const winMat = new THREE.MeshBasicMaterial({ color: 0x090f1a });
              const streaks = [];
              const streakMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.85 });
              for (let wz = -7.5; wz <= 3.5; wz += 3.6) {
                const wL = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.85), winMat);
                wL.rotation.y = Math.PI / 2; wL.position.set(-3.16, 2.85, wz);
                const wR = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.85), winMat);
                wR.rotation.y = -Math.PI / 2; wR.position.set(3.16, 2.85, wz);
                rootGroup.add(wL, wR);
                const stL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.4), streakMat);
                stL.position.set(-3.12, 3.0, wz);
                const stR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.4), streakMat);
                stR.position.set(3.12, 3.0, wz);
                rootGroup.add(stL, stR);
                streaks.push({ l: stL, r: stR, baseZ: wz });
              }

              // Long Metro Benches + Stainless Steel Vertical Grab Poles + Overhead Handrails & Hanging Straps
              const benchMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
              const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
              const benchL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.78, 15), benchMat); benchL.position.set(-2.65, 0.4, -2);
              const benchR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.78, 15), benchMat); benchR.position.set(2.65, 0.4, -2);
              const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 16, 10), poleMat);
              railL.rotation.x = Math.PI / 2; railL.position.set(-1.35, 3.85, -2);
              const railR = railL.clone(); railR.position.x = 1.35;
              rootGroup.add(benchL, benchR, railL, railR);

              const straps = [];
              for (let pz = -7.2; pz <= 2.5; pz += 3.2) {
                const vPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.85, 10), poleMat);
                vPoleL.position.set(-1.85, 2.42, pz);
                const vPoleR = vPoleL.clone(); vPoleR.position.x = 1.85;
                rootGroup.add(vPoleL, vPoleR);
                [-1.35, 1.35].forEach(function (sx) {
                  const strapGrp = new THREE.Group();
                  strapGrp.position.set(sx, 3.85, pz + 1.2);
                  const cord = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.45, 0.02), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
                  cord.position.y = -0.22;
                  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
                  ring.position.y = -0.52;
                  strapGrp.add(cord, ring);
                  rootGroup.add(strapGrp);
                  straps.push(strapGrp);
                });
              }

              // Background Metro Crowd Commuters (subtle seated/standing passengers so coach feels alive, never empty!)
              if (c.crowd !== false) {
                const crowdPositions = [[-2.3, 0.35, -3.2, 1.5], [2.3, 0.35, -4.4, -1.5], [-2.3, 0.35, -6.2, 1.5], [1.6, 0, -5.6, -0.4], [-1.5, 0, -7.0, 0.4]];
                const crowdCoats = [0x1e293b, 0x334155, 0x475569, 0x3f2e26, 0x1e3a5f];
                crowdPositions.forEach(function (cp, ci) {
                  const cg = new THREE.Group();
                  const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.25, 14), new THREE.MeshStandardMaterial({ color: crowdCoats[ci], roughness: 0.78 }));
                  ct.position.y = 1.2;
                  const ch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), new THREE.MeshStandardMaterial({ color: 0xd9bfa5, roughness: 0.72 }));
                  ch.position.y = 2.05;
                  cg.add(ct, ch);
                  cg.position.set(cp[0], cp[1], cp[2]);
                  cg.rotation.y = cp[3];
                  rootGroup.add(cg);
                });
              }

              // Overhead Fluorescent Light Strips + Subtle Train Sway & Flicker
              const tube = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 14), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
              tube.position.set(0, 4.82, -2);
              const mLight = new THREE.PointLight(0xbae6fd, 6.2, 22);
              mLight.position.set(0, 4.3, 0.5);
              const mLightBack = new THREE.PointLight(0x93c5fd, 4.8, 22);
              mLightBack.position.set(0, 4.3, -5.5);
              rootGroup.add(tube, mLight, mLightBack);

              updaters.push(function (t) {
                mLight.intensity = Math.sin(t * 27) > 0.94 ? 3.2 : 6.2;
                const sway = Math.sin(t * 4.2) * 0.14;
                straps.forEach(function (sg, idx) { sg.rotation.z = sway + Math.sin(t * 3.1 + idx) * 0.05; });
                streaks.forEach(function (st) {
                  const z = ((st.baseZ + t * 14 + 10) % 16) - 9;
                  st.l.position.z = z;
                  st.r.position.z = z;
                });
              });
            } else if (kind === 'office' || kind === 'home') {
              // Modern Stylized Interior Room / Office / Studio
              const isOff = kind === 'office';
              const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: isOff ? 0x28303d : 0x5c3d28, roughness: 0.72 }));
              floor.rotation.x = -Math.PI / 2;
              const backW = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshStandardMaterial({ color: isOff ? 0x1e293b : 0xdfd3c3, roughness: 0.82 }));
              backW.position.set(0, 4, -3.5);
              const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 1.6), isOff ? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }) : woodMat);
              desk.position.set(0, 0.68, -0.8);
              const mon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
              mon.position.set(0, 1.95, -1.1);
              const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.84), new THREE.MeshBasicMaterial({ color: isOff ? 0x38bdf8 : 0xffd28a }));
              scr.position.set(0, 1.95, -1.05);
              const rLight = new THREE.PointLight(isOff ? 0x93c5fd : 0xffcb7d, 5.6, 18);
              rLight.position.set(0, 4.2, 1.2);
              rootGroup.add(floor, backW, desk, mon, scr, rLight);
            } else if (kind === 'victorian_street') {
              // Cobblestone road + sidewalks
              const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 26), stoneMat);
              road.rotation.x = -Math.PI / 2;
              rootGroup.add(road);
              const curbR = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 24), new THREE.MeshStandardMaterial({ color: 0x52443a, roughness: 0.86 }));
              curbR.position.set(3.2, 0.12, -2);
              rootGroup.add(curbR);

              // Right Victorian Brick Hotel Facade + Glowing Windows
              const hotel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 9.5, 16), brickMat);
              hotel.position.set(4.9, 4.75, -3.5);
              rootGroup.add(hotel);
              for (let wy = 2.4; wy <= 6.8; wy += 2.2) {
                for (let wz = -8; wz <= 1; wz += 2.6) {
                  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.45), warmGlowMat);
                  win.rotation.y = -Math.PI / 2;
                  win.position.set(2.68, wy, wz);
                  rootGroup.add(win);
                }
              }
              // Left Distant Rowhouses
              const leftBldg = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.2, 16), new THREE.MeshStandardMaterial({ color: 0x3b2820, roughness: 0.88 }));
              leftBldg.position.set(-5.2, 4.1, -5.5);
              rootGroup.add(leftBldg);

              // Tall Victorian Iron Gaslamp with Flickering Amber Light + Halo
              const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 5.2, 14), new THREE.MeshStandardMaterial({ color: 0x1a1512, metalness: 0.5, roughness: 0.5 }));
              pole.position.set(-0.7, 2.6, -2.1);
              const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.56, 6), warmGlowMat);
              lantern.position.set(-0.7, 5.4, -2.1);
              const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0x1a1512 }));
              cap.position.set(-0.7, 5.82, -2.1);
              const lampLight = new THREE.PointLight(0xffae42, 6.2, 22);
              lampLight.position.set(-0.7, 5.2, -1.6);
              rootGroup.add(pole, lantern, cap, lampLight);
              updaters.push(function (t) {
                lampLight.intensity = 5.6 + Math.sin(t * 7.3) * 0.45 + Math.cos(t * 13.1) * 0.25;
              });
            } else if (kind === 'war_map_table') {
              // Candlelit Mahogany War Table + Parchment Map + Push Pins + Flickering Candle + Coffee Mug
              const table = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.45, 7.2), darkWoodMat);
              table.position.set(0, 0, 0);
              const map = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.6), new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.92 }));
              map.rotation.x = -Math.PI / 2;
              map.position.set(0, 0.24, 0.1);
              rootGroup.add(table, map);

              // Ink coast/border lines on map
              const lineMat = new THREE.MeshBasicMaterial({ color: 0x5c4330 });
              for (let i = 0; i < 6; i++) {
                const ln = new THREE.Mesh(new THREE.BoxGeometry(3.8 - i * 0.35, 0.015, 0.035), lineMat);
                ln.position.set(-0.6 + i * 0.25, 0.25, -1.2 + i * 0.48);
                ln.rotation.y = (i % 2 ? 0.35 : -0.28);
                rootGroup.add(ln);
              }
              // Colorful 3D Map Push-Pins
              const pinCols = [0xdc2626, 0xdc2626, 0x2563eb, 0x16a34a, 0xeab308, 0xdc2626];
              const pinCoords = [[0.8, 0.4], [0.55, 0.65], [-1.1, -0.35], [-0.4, 0.25], [0.15, -0.7], [1.15, -0.15]];
              const pins = [];
              pinCoords.forEach(function (pt, idx) {
                const pinGrp = new THREE.Group();
                const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.26, 8), brassMat);
                needle.position.y = 0.13;
                const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), new THREE.MeshStandardMaterial({ color: pinCols[idx], roughness: 0.35 }));
                head.position.y = 0.28;
                pinGrp.add(needle, head);
                pinGrp.position.set(pt[0], 0.24, pt[1]);
                rootGroup.add(pinGrp);
                pins.push(pinGrp);
              });
              // Flickering Brass Candlestick
              const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.08, 20), brassMat);
              saucer.position.set(-0.2, 0.26, -2.05);
              const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.05, 16), new THREE.MeshStandardMaterial({ color: 0xfaf0dc, roughness: 0.75 }));
              wax.position.set(-0.2, 0.82, -2.05);
              const flame = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 12), new THREE.MeshBasicMaterial({ color: 0xffc857 }));
              flame.position.set(-0.2, 1.52, -2.05);
              const cLight = new THREE.PointLight(0xffa630, 6.8, 16);
              cLight.position.set(-0.2, 1.85, -1.9);
              rootGroup.add(saucer, wax, flame, cLight);

              // Ceramic Coffee Mug in foreground-left
              const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.56, 20), new THREE.MeshStandardMaterial({ color: 0xded4c5, roughness: 0.4 }));
              mug.position.set(-2.05, 0.52, 1.75);
              rootGroup.add(mug);

              updaters.push(function (t, p) {
                flame.scale.y = 1 + Math.sin(t * 14) * 0.14;
                flame.rotation.z = Math.sin(t * 9) * 0.08;
                cLight.intensity = 6.2 + Math.sin(t * 11) * 0.65;
                pins.forEach(function (pn, idx) {
                  pn.position.y = 0.24 + (idx === 0 ? Math.abs(Math.sin(t * 3.5)) * 0.08 : 0);
                });
              });
            } else if (kind === 'war_room_cabin') {
              // Wood-paneled cabin walls + snowy window + glowing fireplace + center map table
              const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), darkWoodMat);
              floor.rotation.x = -Math.PI / 2;
              const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), woodMat);
              backWall.position.set(0, 4, -3.2);
              rootGroup.add(floor, backWall);

              // Snowy paned window
              const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), new THREE.MeshBasicMaterial({ color: 0x7c8ea6 }));
              winPane.position.set(1.2, 4.0, -3.14);
              const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.84, 0.1), darkWoodMat); mullV.position.set(1.2, 4.0, -3.1);
              const mullH = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.08, 0.1), darkWoodMat); mullH.position.set(1.2, 4.0, -3.1);
              rootGroup.add(winPane, mullV, mullH);

              // Glowing Wood Stove / Fireplace on left
              const stove = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 1.0), new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.6 }));
              stove.position.set(-2.1, 0.8, -2.5);
              const fireGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.55), new THREE.MeshBasicMaterial({ color: 0xff8c24 }));
              fireGlow.position.set(-2.1, 0.88, -1.98);
              const fireLight = new THREE.PointLight(0xff7b1a, 5.8, 16);
              fireLight.position.set(-1.9, 1.2, -1.6);
              rootGroup.add(stove, fireGlow, fireLight);

              // Large War Map Table in foreground
              const tbl = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 3.2), woodMat);
              tbl.position.set(0, 0.68, 0.85);
              const map = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.3), new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.9 }));
              map.rotation.x = -Math.PI / 2;
              map.position.set(0, 1.37, 0.85);
              rootGroup.add(tbl, map);

              updaters.push(function (t) {
                fireLight.intensity = 5.2 + Math.sin(t * 10.5) * 0.7;
              });
            } else if (kind === 'hotel_lobby') {
              // Grand Victorian Hotel Lobby: marble floor, mahogany walls, reception desk, open guest register, warm chandeliers
              const marble = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ color: 0xd9cfc1, roughness: 0.32, metalness: 0.08 }));
              marble.rotation.x = -Math.PI / 2;
              const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.65 }));
              wall.position.set(0, 4.5, -3.8);
              rootGroup.add(marble, wall);

              // Reception Desk + Open Ledger Book
              const desk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.45, 1.3), woodMat);
              desk.position.set(0.9, 0.72, -0.6);
              const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.48), darkWoodMat);
              deskTop.position.set(0.9, 1.48, -0.6);
              const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.64), new THREE.MeshStandardMaterial({ color: 0xf7efe2, roughness: 0.85 }));
              ledger.position.set(0.55, 1.58, -0.42);
              rootGroup.add(desk, deskTop, ledger);

              // Overhead Brass Chandelier + Warm Golden Light
              const chanRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 10, 24), brassMat);
              chanRing.rotation.x = Math.PI / 2;
              chanRing.position.set(0, 4.8, -0.5);
              for (let a = 0; a < 6; a++) {
                const ang = (a / 6) * Math.PI * 2;
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), warmGlowMat);
                bulb.position.set(Math.cos(ang) * 0.95, 4.92, -0.5 + Math.sin(ang) * 0.95);
                rootGroup.add(bulb);
              }
              const chanLight = new THREE.PointLight(0xffcb7d, 6.2, 24);
              chanLight.position.set(0, 4.4, 0.2);
              rootGroup.add(chanRing, chanLight);
            } else if (kind === 'bottle_smoke') {
              // Candlelit Close-Up Table + Translucent Glass Bottle + Wooden Crate of Bottles + Swirling Rising 3D Smoke!
              const table = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 6), woodMat);
              table.position.set(0, 0.85, 0);
              rootGroup.add(table);

              const glassMat = new THREE.MeshStandardMaterial({ color: 0xe6f2f5, transparent: true, opacity: 0.52, roughness: 0.12, metalness: 0.18 });
              const liqMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c5, transparent: true, opacity: 0.72, roughness: 0.2 });
              const corkMat = new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.88 });

              // Hero Center Glass Bottle
              const heroBot = new THREE.Group();
              const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.95, 22), glassMat); bBody.position.y = 0.48;
              const bLiq = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.54, 20), liqMat); bLiq.position.y = 0.29;
              const bNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.36, 18), glassMat); bNeck.position.y = 1.12;
              heroBot.add(bBody, bLiq, bNeck);
              heroBot.position.set(-0.2, 1.1, 0.55);
              rootGroup.add(heroBot);

              // Wooden Crate with 3 Bottles on Right
              const crate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.82, 1.3), new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.85 }));
              crate.position.set(1.65, 1.5, -0.2);
              rootGroup.add(crate);
              for (let bi = 0; bi < 3; bi++) {
                const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.95, 16), glassMat);
                sb.position.set(1.0 + bi * 0.62, 1.98, -0.2);
                const sck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.18, 12), corkMat);
                sck.position.set(1.0 + bi * 0.62, 2.52, -0.2);
                rootGroup.add(sb, sck);
              }

              // Warm Side Lamp Glow
              const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 18), warmGlowMat);
              lamp.position.set(2.8, 2.6, -0.6);
              const lampPt = new THREE.PointLight(0xffb347, 6.5, 16);
              lampPt.position.set(2.2, 2.5, 0.2);
              rootGroup.add(lamp, lampPt);

              // Animated Swirling Rising 3D Smoke Puffs from Hero Bottle Neck!
              const smokePuffs = [];
              const smokeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5c0, transparent: true, opacity: 0.42, roughness: 1.0, depthWrite: false });
              for (let si = 0; si < 16; si++) {
                const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (si % 3) * 0.05, 14, 12), smokeMat.clone());
                rootGroup.add(puff);
                smokePuffs.push({ mesh: puff, phase: si / 16 });
              }
              updaters.push(function (t) {
                lampPt.intensity = 6.0 + Math.sin(t * 8.4) * 0.45;
                smokePuffs.forEach(function (sp) {
                  const life = (t * 0.38 + sp.phase) % 1;
                  sp.mesh.position.set(
                    -0.2 + Math.sin(life * Math.PI * 3 + sp.phase * 6) * (0.12 + life * 0.42),
                    2.35 + life * 2.15,
                    0.55 + Math.cos(life * Math.PI * 2) * 0.14
                  );
                  const sc = 0.45 + life * 1.65;
                  sp.mesh.scale.set(sc, sc * 0.85, sc);
                  sp.mesh.material.opacity = Math.sin(life * Math.PI) * 0.48;
                });
              });
            }
            return rootGroup;
          },

          addProp3D: function (cfg) {
            const c = cfg || {};
            const g = new THREE.Group();
            const kind = c.kind || 'lamp';
            if (kind === 'bed') {
              const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.55, 3.5), new THREE.MeshStandardMaterial({ color: 0x4b3226, roughness: 0.68 }));
              base.position.y = 0.28;
              const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 3.3), new THREE.MeshStandardMaterial({ color: c.color || 0x475569, roughness: 0.82 }));
              mattress.position.y = 0.68;
              const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.68), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 }));
              pillow.position.set(0, 0.94, -1.12);
              const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 0.18), new THREE.MeshStandardMaterial({ color: 0x3b241a, roughness: 0.65 }));
              headboard.position.set(0, 0.8, -1.75);
              g.add(base, mattress, pillow, headboard);
            } else if (kind === 'wardrobe') {
              const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 1.15), new THREE.MeshStandardMaterial({ color: c.color || 0x5c3621, roughness: 0.58 }));
              body.position.y = 1.8;
              const seam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.3, 0.08), new THREE.MeshStandardMaterial({ color: 0x1a0f0a }));
              seam.position.set(0, 1.8, 0.58);
              const hL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85 }));
              hL.position.set(-0.22, 1.75, 0.64);
              const hR = hL.clone();
              hR.position.x = 0.22;
              const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.2), new THREE.MeshBasicMaterial({ color: c.glowColor || 0xf59e0b }));
              glow.position.set(0, 1.8, 0.59);
              g.add(body, seam, hL, hR, glow);
              updaters.push(function (t) {
                glow.scale.x = 0.7 + Math.sin(t * 2.5) * 0.45;
              });
            } else if (kind === 'clock') {
              const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 28), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }));
              rim.rotation.x = Math.PI / 2;
              const face = new THREE.Mesh(new THREE.CircleGeometry(0.54, 28), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
              face.position.z = 0.07;
              const handH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.04), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
              handH.position.set(0.11, 0, 0.09);
              handH.rotation.z = -Math.PI / 2;
              const handM = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.04), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
              handM.position.set(0, 0.16, 0.1);
              g.add(rim, face, handH, handM);
              updaters.push(function (t) { handM.rotation.z = -t * 0.35; });
            } else if (kind === 'lamp') {
              const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.2, 1.15, 14), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6 }));
              stand.position.y = 0.58;
              const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 18, 1, true), new THREE.MeshStandardMaterial({ color: c.color || 0xf59e0b, emissive: c.color || 0xf59e0b, emissiveIntensity: 1.1, side: THREE.DoubleSide }));
              shade.position.y = 1.22;
              const bulbLight = new THREE.PointLight(c.color || 0xf59e0b, 3.2, 12);
              bulbLight.position.y = 1.1;
              g.add(stand, shade, bulbLight);
            } else if (kind === 'footprints') {
              const stepMat = new THREE.MeshStandardMaterial({ color: c.color || 0xef4444, emissive: c.color || 0xb91c1c, emissiveIntensity: 1.15, roughness: 0.35 });
              const steps = [];
              for (let i = 0; i < (c.count || 6); i++) {
                const s = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.03, 14), stepMat);
                s.scale.set(0.82, 1, 1.8);
                s.position.set((i % 2 === 0 ? -0.32 : 0.32), 0.03, -2.2 + i * 0.85);
                s.visible = false;
                g.add(s);
                steps.push(s);
              }
              updaters.push(function (_t, p) {
                steps.forEach(function (s, idx) {
                  s.visible = p >= idx / (steps.length + 0.4);
                });
              });
            } else if (kind === 'flashlight') {
              const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.58, 16), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72 }));
              body.rotation.x = Math.PI / 2;
              const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5.8, 22, 1, true), new THREE.MeshBasicMaterial({ color: c.color || 0xfef08a, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));
              cone.rotation.x = -Math.PI / 2;
              cone.position.z = 3.1;
              g.add(body, cone);
              updaters.push(function (t) { g.rotation.y = Math.sin(t * 1.6) * 0.38; });
            } else if (kind === 'globe' || kind === 'planet') {
              const r = c.radius || 1.9;
              const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 36), new THREE.MeshStandardMaterial({ color: c.oceanColor || c.color || 0x1d4ed8, roughness: 0.42, metalness: 0.25 }));
              const wire = new THREE.Mesh(new THREE.SphereGeometry(r * 1.018, 22, 16), new THREE.MeshBasicMaterial({ color: c.accentColor || 0x38bdf8, wireframe: true, transparent: true, opacity: 0.42 }));
              const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.32, 0.032, 12, 96), new THREE.MeshBasicMaterial({ color: c.ringColor || 0xf59e0b }));
              ring.rotation.x = Math.PI * 0.38;
              g.add(sphere, wire, ring);
              updaters.push(function (t) { g.rotation.y = t * 0.48; });
            } else if (kind === 'exploded') {
              const colors = c.colors || [0x1e293b, 0x38bdf8, 0xe11d72, 0x10b981];
              const slabs = [];
              colors.forEach(function (col, idx) {
                const m = new THREE.Mesh(
                  new THREE.BoxGeometry(2.7 - idx * 0.2, 0.2, 2.7 - idx * 0.2),
                  new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.22, metalness: 0.55, clearcoat: 0.85 })
                );
                m.position.y = idx * 0.25;
                g.add(m);
                slabs.push(m);
              });
              updaters.push(function (t, p) {
                g.rotation.y = 0.4 + t * 0.42;
                slabs.forEach(function (m, idx) {
                  m.position.y = (idx - (slabs.length - 1) / 2) * (0.3 + p * 0.68);
                });
              });
            } else if (kind === 'city') {
              const bCount = c.count || 18;
              for (let i = 0; i < bCount; i++) {
                const bh = 1.4 + rand() * 4.8;
                const bw = 0.65 + rand() * 0.9;
                const bm = new THREE.Mesh(
                  new THREE.BoxGeometry(bw, bh, bw),
                  new THREE.MeshStandardMaterial({ color: c.color || 0x334155, roughness: 0.65 })
                );
                bm.position.set((rand() - 0.5) * 11, bh / 2, -2 - rand() * 7);
                g.add(bm);
              }
            } else {
              // Glowing hero orb / artifact fallback for any custom kind
              const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 2), new THREE.MeshStandardMaterial({ color: c.color || 0x38bdf8, emissive: c.color || 0x38bdf8, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.5 }));
              orb.position.y = 1.4;
              g.add(orb);
              updaters.push(function (t) { orb.rotation.y = t * 0.8; orb.position.y = 1.4 + Math.sin(t * 2) * 0.18; });
            }
            g.position.set(c.x || 0, c.y || 0, c.z || 0);
            rootGroup.add(g);
            return g;
          },

          addParticles3D: function (cfg) {
            const c = cfg || {};
            const count = c.count || 120;
            const spread = c.spread || 11;
            const positions = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) {
              positions[i * 3] = (rand() - 0.5) * spread;
              positions[i * 3 + 1] = 0.4 + rand() * (spread * 0.48);
              positions[i * 3 + 2] = -4.5 + rand() * 6.5;
            }
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const mat = new THREE.PointsMaterial({ color: c.color || 0xbae6fd, size: Math.min(0.065, c.size || 0.052), transparent: true, opacity: 0.65 });
            const pts = new THREE.Points(geo, mat);
            rootGroup.add(pts);
            updaters.push(function (t) {
              pts.position.y = Math.sin(t * 0.7) * 0.25;
              pts.rotation.y = t * 0.06;
            });
            return pts;
          },
        };

        if (typeof setupFn === 'function') {
          try { setupFn(world); } catch (e) {}
        }
        // Zero-empty-scene safety net: if custom setupFn threw before adding meshes, populate full 3D world automatically!
        if (rootGroup.children.length === 0) {
          world.addRoom({ wallColor: 0x222f4a, floorColor: 0x172136, windowGlowColor: 0x7dd3fc });
          world.addDoor3D({ x: 1.75, y: 0, z: -3.4, color: 0x6b3e26, glowColor: 0xf59e0b, openFrom: 0.08, openTo: 1.1 });
          world.addCharacter3D({ x: -1.1, y: 0, z: 0.6, shirtColor: 0x2563eb, action: 'turn', expression: 'scared' });
          world.addParticles3D({ count: 100, color: 0xbae6fd });
        }
        mode = 'webgl';
        return true;
      } catch (e) {
        mode = 'fallback2d';
        return false;
      }
    }

    // 3D-Perspective Software Canvas 2D Fallback (ONLY if WebGL context is unavailable!)
    function renderFallback2D(t, p) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const bgCss = hexToCss(o.bgColor, '#0f172a');
      const rimCss = hexToCss(o.rimColor, '#38bdf8');
      const accCss = hexToCss(o.accentLightColor, '#f59e0b');
      ctx.fillStyle = bgCss;
      ctx.fillRect(0, 0, w, h);

      const zoom = 1 + p * 0.14;
      const cx = w * 0.5 + (camMove === 'pan_left' ? (0.5 - p) * w * 0.1 : 0);
      const cy = h * 0.52;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(zoom, zoom);

      // Perspective 3D room walls & floor
      const rw = w * 0.44;
      const rh = h * 0.34;
      ctx.fillStyle = '#1b263e';
      ctx.fillRect(-rw * 0.65, -rh * 0.65, rw * 1.3, rh * 1.15);
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-rw * 0.65, -rh * 0.65, rw * 1.3, rh * 1.15);

      // Floor perspective trapezoid + grid
      ctx.fillStyle = '#131b2e';
      ctx.beginPath();
      ctx.moveTo(-rw * 0.65, rh * 0.5);
      ctx.lineTo(rw * 0.65, rh * 0.5);
      ctx.lineTo(w * 0.65, h * 0.55);
      ctx.lineTo(-w * 0.65, h * 0.55);
      ctx.closePath();
      ctx.fill();
      for (let gi = -4; gi <= 4; gi++) {
        ctx.beginPath();
        ctx.moveTo(gi * rw * 0.16, rh * 0.5);
        ctx.lineTo(gi * w * 0.2, h * 0.55);
        ctx.stroke();
      }

      // Glowing 3D window + moonlight shaft
      ctx.fillStyle = rimCss;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-rw * 0.52, -rh * 0.44, rw * 0.32, rh * 0.55);
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.moveTo(-rw * 0.52, -rh * 0.44);
      ctx.lineTo(-rw * 0.2, -rh * 0.44);
      ctx.lineTo(rw * 0.25, rh * 0.78);
      ctx.lineTo(-rw * 0.38, rh * 0.78);
      ctx.closePath();
      ctx.fill();

      // Opening glowing 3D doorway/wardrobe on right
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = accCss;
      ctx.fillRect(rw * 0.18, -rh * 0.42, rw * 0.34, rh * 0.92);
      ctx.fillStyle = '#4b2e1e';
      const doorW = rw * 0.34 * (1 - 0.52 * p);
      ctx.fillRect(rw * 0.18, -rh * 0.42, doorW, rh * 0.92);

      // Shaded 3D protagonist silhouette in foreground
      ctx.globalAlpha = 1;
      const px = -rw * 0.08;
      const py = rh * 0.48;
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.ellipse(px, py - rh * 0.18, rw * 0.12, rh * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8b896';
      ctx.beginPath();
      ctx.arc(px, py - rh * 0.48, rw * 0.095, 0, Math.PI * 2);
      ctx.fill();

      // Atmospheric floating dust motes
      const r2 = mulberry32(o.seed || 1337);
      ctx.fillStyle = '#bae6fd';
      for (let i = 0; i < 42; i++) {
        const mx = (r2() - 0.5) * w * 0.9;
        const my = (r2() - 0.5) * h * 0.8 + Math.sin(t * 1.4 + i) * 14;
        ctx.globalAlpha = 0.35 + r2() * 0.45;
        ctx.beginPath();
        ctx.arc(mx, my, 2 + r2() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const clock = { t: 0 };
    const renderAt = function (t) {
      const p = Math.max(0, Math.min(1, t / dur));
      if (mode === 'pending' && global.THREE) {
        initWebGL(global.THREE);
      }
      if (mode === 'webgl' && renderer && scene && camera) {
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        if (camMove === 'orbit' || camMove === 'orbit_hero') {
          const ang = (o.orbitStart || -0.45) + ease * (o.orbitSpan || 0.9);
          const rad = o.orbitRadius || 7.2;
          camera.position.set(Math.sin(ang) * rad, camStart[1] + (camEnd[1] - camStart[1]) * ease, Math.cos(ang) * rad);
        } else if (camMove === 'crane_establish') {
          // High wide establishing crane swoop down into the world!
          camera.position.set(
            (o.camStart ? camStart[0] : -3.2) + ease * 3.6,
            (o.camStart ? camStart[1] : 6.4) - ease * 3.6,
            (o.camStart ? camStart[2] : 11.2) - ease * 4.4
          );
        } else if (camMove === 'side_track') {
          // Smooth lateral tracking shot kept at safe z-distance so walls/buildings never clip the lens!
          camera.position.set(
            -2.2 + ease * 4.4,
            Math.max(2.3, camStart[1] || 2.5) + Math.sin(ease * Math.PI) * 0.2,
            Math.max(6.8, camStart[2] || 7.4) - ease * 0.7
          );
        } else if (camMove === 'over_shoulder') {
          // Cinematic 3/4 over-the-shoulder push-in at safe distance (never clips into character torso!)
          camera.position.set(
            2.5 - ease * 0.7,
            2.75 - ease * 0.15,
            Math.max(6.6, camStart[2] || 7.0) - ease * 1.1
          );
        } else if (camMove === 'low_angle_push') {
          camera.position.set(
            camStart[0] + (camEnd[0] - camStart[0]) * ease,
            1.15 + ease * 0.55,
            (camStart[2] || 7.4) - ease * 2.2
          );
        } else if (camMove === 'pan_left') {
          camera.position.set(camStart[0] + 1.6 - ease * 3.2, camStart[1], camStart[2] - ease * 0.9);
        } else if (camMove === 'crane_up') {
          camera.position.set(camStart[0], camStart[1] + ease * 2.2, camStart[2] - ease * 1.1);
        } else if (camMove === 'dutch_suspense') {
          camera.position.set(camStart[0] + (camEnd[0] - camStart[0]) * ease, camStart[1] + (camEnd[1] - camStart[1]) * ease, camStart[2] + (camEnd[2] - camStart[2]) * ease);
          camera.rotation.z = Math.sin(ease * Math.PI) * 0.08;
        } else {
          camera.position.set(
            camStart[0] + (camEnd[0] - camStart[0]) * ease,
            camStart[1] + (camEnd[1] - camStart[1]) * ease,
            camStart[2] + (camEnd[2] - camStart[2]) * ease
          );
        }
        camera.lookAt(
          lookAtStart[0] + (lookAtEnd[0] - lookAtStart[0]) * ease,
          lookAtStart[1] + (lookAtEnd[1] - lookAtStart[1]) * ease,
          lookAtStart[2] + (lookAtEnd[2] - lookAtStart[2]) * ease
        );
        for (let i = 0; i < updaters.length; i++) {
          try { updaters[i](t, p); } catch (e) {}
        }
        renderer.render(scene, camera);
      } else if (mode === 'fallback2d') {
        // ONLY use 2D fallback if WebGLRenderer explicitly failed (NEVER call getContext('2d') while THREE is loading!)
        renderFallback2D(t, p);
      }
    };

    // Always bind timeline SYNCHRONOUSLY so HyperFrames never misses frame 0..N even while ES module THREE loads!
    tl.to(clock, { t: dur, duration: dur, ease: 'none', onUpdate: function () { renderAt(clock.t); } }, 0);
    if (global.THREE) {
      initWebGL(global.THREE);
      renderAt(0);
    } else {
      global.addEventListener('three-ready', function () {
        if (global.THREE) {
          initWebGL(global.THREE);
          renderAt(clock.t);
        }
      }, { once: true });
    }
    return { renderAt: renderAt };
  }

  /**
   * 20. CINEMA 2D ATMOSPHERE CANVAS (Rain Streaks, Passing Tunnel Lights, Dust Motes, Sparks)
   * Pure deterministic 2D Canvas atmospheric overlay synced to GSAP timeline time t.
   */
  function ambientMotionLayer(canvasSel, tl, duration, opts) {
    const canvas = ensureCanvasEl(canvasSel);
    if (!canvas || !tl || !global.gsap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 8);
    const type = o.type || 'rain_window';
    const w = canvas.width || 1080;
    const h = canvas.height || 1920;
    const rand = mulberry32(o.seed || 707);
    const items = [];
    const count = o.count || (type === 'tunnel_lights' ? 14 : type === 'rain_window' ? 75 : 55);
    for (let i = 0; i < count; i++) {
      items.push({
        x: rand() * w,
        y: rand() * h,
        len: 28 + rand() * 88,
        spd: 140 + rand() * 340,
        r: 1.5 + rand() * 3.2,
        a: 0.14 + rand() * 0.42,
        w: 60 + rand() * 240,
      });
    }
    const clock = { t: 0 };
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      if (type === 'rain_window') {
        ctx.strokeStyle = o.color || 'rgba(148, 210, 235, 0.42)';
        ctx.lineCap = 'round';
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const y = (it.y + t * it.spd * (o.speed || 1)) % (h + 120) - 60;
          const x = it.x + Math.sin(t * 0.6 + i) * 6;
          ctx.globalAlpha = it.a;
          ctx.lineWidth = 1.6 + (it.r * 0.35);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 4, y + it.len);
          ctx.stroke();
        }
      } else if (type === 'tunnel_lights') {
        const col = o.color || 'rgba(94, 234, 212, 0.22)';
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const x = ((it.x - t * (it.spd * 2.8) * (o.speed || 1)) % (w + 480) + (w + 480)) % (w + 480) - 240;
          ctx.globalAlpha = it.a * 0.85;
          ctx.fillStyle = col;
          ctx.fillRect(x, it.y * 0.55, it.w, 12 + it.r * 4);
        }
      } else {
        ctx.fillStyle = o.color || '#bae6fd';
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const x = (it.x + Math.sin(t * 0.9 + i) * 26 + w) % w;
          const y = (it.y - t * (it.spd * 0.16) + h * 4) % h;
          ctx.globalAlpha = it.a * (0.65 + 0.35 * Math.sin(t * 2 + i));
          ctx.beginPath();
          ctx.arc(x, y, it.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    tl.to(clock, { t: dur, duration: dur, ease: 'none', onUpdate: function () { draw(clock.t); } }, 0);
    draw(0);
  }

  /**
   * 21. CINEMA 2D LIGHTING FLICKER & DRAMATIC POWER-CUT BLACKOUT
   */
  function flickerLight(elSel, tl, duration, opts) {
    const el = typeof elSel === 'string' ? document.querySelector(elSel) : elSel;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 8);
    const rand = mulberry32(o.seed || 404);
    const mode = o.mode || 'fluorescent';
    const clock = { t: 0 };
    const blackoutAt = o.blackoutAt !== undefined ? Number(o.blackoutAt) : dur - 1.1;
    const ticks = [];
    for (let i = 0; i < 18; i++) {
      ticks.push({ t: 0.4 + rand() * Math.max(0.5, dur - 1.2), dip: 0.12 + rand() * 0.38 });
    }
    tl.to(clock, {
      t: dur,
      duration: dur,
      ease: 'none',
      onUpdate: function () {
        const t = clock.t;
        if (mode === 'blackout_end' && t >= blackoutAt) {
          el.style.opacity = '0.96';
          return;
        }
        let op = o.baseOpacity !== undefined ? o.baseOpacity : 0.06;
        for (let i = 0; i < ticks.length; i++) {
          if (Math.abs(t - ticks[i].t) < 0.085) {
            op = ticks[i].dip;
            break;
          }
        }
        el.style.opacity = String(op.toFixed(3));
      },
    }, 0);
  }

  /**
   * 22. RIGGED 2D SVG CHARACTER ANIMATOR (Breathing, Eye Blinks, Active Lip-Sync, Head Turn, Tremor)
   */
  function animateCharacterRig(svgSel, tl, duration, opts) {
    const svg = typeof svgSel === 'string' ? document.querySelector(svgSel) : svgSel;
    if (!svg || !tl || !global.gsap) return;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 8);
    const bodies = Array.prototype.slice.call(svg.querySelectorAll('.char-body'));
    const bodyBaseTfs = bodies.map(function (b) { return b.getAttribute('transform') || ''; });
    const heads = Array.prototype.slice.call(svg.querySelectorAll('.char-head'));
    const eyesList = Array.prototype.slice.call(svg.querySelectorAll('.char-eyes'));
    const mouths = Array.prototype.slice.call(svg.querySelectorAll('.char-mouth'));
    const arms = Array.prototype.slice.call(svg.querySelectorAll('.char-arm, .char-arm-l, .char-arm-r'));
    const clock = { t: 0 };
    const lsStart = o.lipSyncStart !== undefined ? Number(o.lipSyncStart) : 0.2;
    const lsEnd = o.lipSyncEnd !== undefined ? Number(o.lipSyncEnd) : dur - 0.5;

    tl.to(clock, {
      t: dur,
      duration: dur,
      ease: 'none',
      onUpdate: function () {
        const t = clock.t;
        if (o.breathe !== false) {
          for (let i = 0; i < bodies.length; i++) {
            const dy = (Math.sin(t * 2.5 + i) * 3.5).toFixed(2);
            const dx = o.tremor ? (Math.sin(t * 28) * 2.2).toFixed(2) : '0';
            bodies[i].setAttribute('transform', (bodyBaseTfs[i] ? bodyBaseTfs[i] + ' ' : '') + 'translate(' + dx + ',' + dy + ')');
          }
        }
        if (o.headNod !== false) {
          for (let i = 0; i < heads.length; i++) {
            const rot = Math.sin(t * 1.45 + i * 0.8) * (o.headAmp || 2.8);
            heads[i].style.transformBox = 'fill-box';
            heads[i].style.transformOrigin = '50% 85%';
            heads[i].style.transform = 'rotate(' + rot.toFixed(2) + 'deg)';
          }
        }
        if (o.blink !== false) {
          for (let i = 0; i < eyesList.length; i++) {
            const cycle = (t + i * 0.9) % 3.1;
            const sy = cycle > 2.88 && cycle < 3.0 ? 0.12 : 1;
            eyesList[i].style.transformBox = 'fill-box';
            eyesList[i].style.transformOrigin = '50% 50%';
            eyesList[i].style.transform = 'scaleY(' + sy + ')';
          }
        }
        if (o.lipSync !== false) {
          const talking = t >= lsStart && t <= lsEnd;
          for (let i = 0; i < mouths.length; i++) {
            const open = talking ? (0.45 + 0.95 * Math.abs(Math.sin(t * 11.5 + i) * Math.cos(t * 4.3))) : 0.3;
            mouths[i].style.transformBox = 'fill-box';
            mouths[i].style.transformOrigin = '50% 50%';
            mouths[i].style.transform = 'scaleY(' + open.toFixed(2) + ')';
          }
        }
        for (let i = 0; i < arms.length; i++) {
          const aRot = Math.sin(t * 2.1 + i * 1.1) * 5.5;
          arms[i].style.transformBox = 'fill-box';
          arms[i].style.transformOrigin = '20% 20%';
          arms[i].style.transform = 'rotate(' + aRot.toFixed(2) + 'deg)';
        }
      },
    }, 0);
  }

  /**
   * 23. LIVE ANIMATED SVG AUDIO WAVEFORM (Voice Note / Call / Suspense Signal)
   */
  function audioWaveformSvg(containerSel, tl, duration, opts) {
    const el = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!el || !tl || !global.gsap) return;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 8);
    const bars = o.bars || 26;
    const color = o.color || '#EF4444';
    const w = o.width || 420;
    const h = o.height || 90;
    const gap = w / bars;
    let html = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '">';
    for (let i = 0; i < bars; i++) {
      html += '<rect class="wf-bar" x="' + (i * gap + 2).toFixed(1) + '" y="' + (h / 2 - 4) + '" width="' + Math.max(4, gap - 5).toFixed(1) + '" height="8" rx="3" fill="' + color + '"/>';
    }
    html += '</svg>';
    el.innerHTML = html;
    const rects = el.querySelectorAll('.wf-bar');
    const clock = { t: 0 };
    tl.to(clock, {
      t: dur,
      duration: dur,
      ease: 'none',
      onUpdate: function () {
        const t = clock.t;
        for (let i = 0; i < rects.length; i++) {
          const env = Math.sin((i / (bars - 1)) * Math.PI);
          const amp = 8 + env * (h * 0.72) * (0.35 + 0.65 * Math.abs(Math.sin(t * 8.5 + i * 0.65)));
          rects[i].setAttribute('height', amp.toFixed(1));
          rects[i].setAttribute('y', ((h - amp) / 2).toFixed(1));
        }
      },
    }, 0);
  }

  /**
   * 24. STUDIO 2D GRAPHIC-NOVEL & EDITORIAL CINEMA ENGINE (ZERO EMOJI CIRCLES, ZERO REPEATED POSES!)
   * Draws rich cel-shaded 2D environments (metro_coach, night_room, street_rain, corridor, office_studio, forest_mist),
   * anatomical expressive 2D characters (real jawline, layered hair, eyelids/blink, catchlight eyes, nose, TTS-synced mouth lip-sync,
   * exact prompt wardrobe: jackets/sweaters/collars), 5 distinct cinema camera shots (two_shot, over_the_shoulder, prop_closeup,
   * reflection_climax, portrait_closeup), animated cracked smartphone/voice-note waveform, rain streaks, tunnel lights & blackout!
   */
  function build2DStoryStage(canvasSel, tl, duration, config) {
    const canvas = typeof canvasSel === 'string' ? document.querySelector(canvasSel) : canvasSel;
    if (!canvas || !tl || !global.gsap) return null;
    const cfg = config || {};
    const dur = Math.max(1, Number(duration) || 8);
    const w = canvas.width || 1080;
    const h = canvas.height || 1920;
    canvas.width = w;
    canvas.height = h;
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const env = cfg.environment || 'metro_coach';
    const shot = cfg.shot || 'two_shot';
    const mood = cfg.mood || 'dark_teal';
    const bgHex = cfg.bgColor || (mood === 'light' ? '#EAEAE6' : '#081318');
    const accentHex = cfg.accentColor || '#14B8A6';
    const alertHex = cfg.alertColor || '#EF4444';
    const rand = mulberry32(cfg.seed || 2026);
    const chars = Array.isArray(cfg.characters) ? cfg.characters : [];
    const charA = chars[0] || { name: 'Aryan', gender: 'male', skin: '#CFA07A', hair: '#121318', hairStyle: 'messy_short', outfit: '#3E4B35', innerShirt: '#14171A', expression: 'shocked' };
    const charB = chars[1] || { name: 'Meera', gender: 'female', skin: '#D7A883', hair: '#101116', hairStyle: 'shoulder_open', outfit: '#D49B27', innerShirt: '#1E1B18', expression: 'urgent' };
    const propType = cfg.propType || (env === 'village_courtyard' ? 'clay_phone' : 'smartphone');

    const rainDrops = [];
    for (let i = 0; i < 85; i++) {
      rainDrops.push({ x: rand() * w, y: rand() * h, len: 26 + rand() * 78, spd: 210 + rand() * 340, a: 0.14 + rand() * 0.36 });
    }
    const tunnelBands = [];
    for (let i = 0; i < 10; i++) {
      tunnelBands.push({ x: rand() * (w + 600), y: h * (0.14 + rand() * 0.36), bw: 120 + rand() * 260, bh: 18 + rand() * 36, spd: 460 + rand() * 320, a: 0.12 + rand() * 0.22 });
    }
    const flickerTicks = [];
    for (let i = 0; i < 16; i++) {
      flickerTicks.push({ t: 0.6 + rand() * Math.max(0.8, dur - 1.5), dip: 0.22 + rand() * 0.45 });
    }

    function isSpeaking(ch, t) {
      const wins = ch && Array.isArray(ch.speakWindows) ? ch.speakWindows : null;
      if (!wins || wins.length === 0) return Boolean(ch && ch.speaking) && t > 0.2 && t < dur - 0.35;
      for (let i = 0; i < wins.length; i++) {
        if (t >= wins[i][0] && t <= wins[i][1]) return true;
      }
      return false;
    }

    function drawBackgroundEnv(t, p, lightMul) {
      // Base atmospheric gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (env === 'metro_coach') {
        bgGrad.addColorStop(0, '#071419');
        bgGrad.addColorStop(0.5, '#0D2129');
        bgGrad.addColorStop(1, '#050C10');
      } else if (env === 'night_room') {
        bgGrad.addColorStop(0, '#09101E');
        bgGrad.addColorStop(0.55, '#121E33');
        bgGrad.addColorStop(1, '#070B14');
      } else if (env === 'street_rain') {
        bgGrad.addColorStop(0, '#09131C');
        bgGrad.addColorStop(0.6, '#132634');
        bgGrad.addColorStop(1, '#070D12');
      } else if (env === 'corridor') {
        bgGrad.addColorStop(0, '#0C0F14');
        bgGrad.addColorStop(0.5, '#171C24');
        bgGrad.addColorStop(1, '#080A0D');
      } else {
        bgGrad.addColorStop(0, bgHex);
        bgGrad.addColorStop(1, '#06090F');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (env === 'metro_coach') {
        // Curved metro coach ceiling + fluorescent light fixture
        ctx.fillStyle = '#0F222A';
        ctx.fillRect(0, 0, w, h * 0.16);
        ctx.strokeStyle = '#1E3A47';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.16);
        ctx.lineTo(w, h * 0.16);
        ctx.stroke();

        // Overhead glowing fluorescent tube
        const tubeAlpha = Math.max(0.15, 0.92 * lightMul);
        const tubeGrad = ctx.createRadialGradient(w * 0.5, h * 0.09, 10, w * 0.5, h * 0.18, w * 0.65);
        tubeGrad.addColorStop(0, 'rgba(186, 245, 240, ' + (0.34 * tubeAlpha).toFixed(3) + ')');
        tubeGrad.addColorStop(0.5, 'rgba(45, 165, 175, ' + (0.12 * tubeAlpha).toFixed(3) + ')');
        tubeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = tubeGrad;
        ctx.fillRect(0, 0, w, h * 0.68);

        ctx.fillStyle = 'rgba(226, 252, 250, ' + tubeAlpha.toFixed(3) + ')';
        ctx.fillRect(w * 0.22, h * 0.085, w * 0.56, 16);

        // Panoramic dark metro window frame
        const wx = w * 0.07;
        const wy = h * 0.20;
        const ww = w * 0.86;
        const wh = h * 0.36;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 28);
        ctx.clip();

        // Dark night glass outside
        ctx.fillStyle = '#040B10';
        ctx.fillRect(wx, wy, ww, wh);

        // Passing glowing tunnel lights outside window
        for (let i = 0; i < tunnelBands.length; i++) {
          const tb = tunnelBands[i];
          const bx = wx + (((tb.x - t * tb.spd) % (ww + 500)) + (ww + 500)) % (ww + 500) - 240;
          ctx.fillStyle = 'rgba(94, 234, 212, ' + (tb.a * lightMul).toFixed(3) + ')';
          ctx.fillRect(bx, tb.y, tb.bw, tb.bh);
        }

        // Reflection silhouette in window (enabled explicitly OR automatically on reflection_climax shot!)
        if (cfg.windowSilhouette || shot === 'reflection_climax') {
          const silAlpha = Math.min(0.86, Math.max(0.08, (p - 0.12) * 1.15));
          const sx = wx + ww * 0.66;
          const sy = wy + wh * 0.58;
          ctx.save();
          ctx.globalAlpha = silAlpha;
          // Eerie dark figure reflected in glass
          ctx.fillStyle = '#020508';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 110, 96, 150, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sx, sy - 64, 54, 0, Math.PI * 2);
          ctx.fill();
          // Faint cold rim highlight + eerie pale eyes in reflection
          ctx.strokeStyle = 'rgba(148, 210, 225, 0.38)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(sx, sy - 64, 54, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
          ctx.fillStyle = 'rgba(239, 68, 68, ' + (0.65 * silAlpha).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(sx - 16, sy - 68, 4.5, 0, Math.PI * 2);
          ctx.arc(sx + 16, sy - 68, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Rain streaks running down window glass
        ctx.strokeStyle = 'rgba(165, 225, 240, 0.34)';
        ctx.lineCap = 'round';
        for (let i = 0; i < rainDrops.length; i++) {
          const rd = rainDrops[i];
          const rx = wx + (rd.x % ww);
          const ry = wy + ((rd.y + t * rd.spd) % (wh + 100)) - 50;
          ctx.globalAlpha = rd.a;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 7, ry + rd.len);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Subtle glass diagonal reflection sheen
        ctx.fillStyle = 'rgba(186, 230, 253, 0.045)';
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.12, wy);
        ctx.lineTo(wx + ww * 0.34, wy);
        ctx.lineTo(wx + ww * 0.16, wy + wh);
        ctx.lineTo(wx - ww * 0.04, wy + wh);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crisp metallic window bezel + divider mullion
        ctx.strokeStyle = '#25424F';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 28);
        ctx.stroke();
        ctx.fillStyle = '#182F3A';
        ctx.fillRect(wx + ww * 0.495, wy, 10, wh);

        // Stainless steel vertical metro grab poles & hanging strap loops
        const poleXs = [w * 0.15, w * 0.85];
        for (let pi = 0; pi < poleXs.length; pi++) {
          const px = poleXs[pi];
          const pGrad = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
          pGrad.addColorStop(0, '#1D323C');
          pGrad.addColorStop(0.45, '#7898A6');
          pGrad.addColorStop(1, '#12222A');
          ctx.fillStyle = pGrad;
          ctx.fillRect(px - 7, h * 0.14, 14, h * 0.86);
        }
        // Hanging overhead grab handles swaying gently with train motion
        const sway = Math.sin(t * 3.2) * 0.08;
        for (let hi = 0; hi < 3; hi++) {
          const hx = w * (0.28 + hi * 0.22);
          ctx.save();
          ctx.translate(hx, h * 0.16);
          ctx.rotate(sway + hi * 0.02);
          ctx.strokeStyle = '#334E5C';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 56);
          ctx.stroke();
          ctx.strokeStyle = '#647D8A';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(0, 74, 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Metro bench seat along lower wall
        ctx.fillStyle = '#162833';
        ctx.fillRect(0, h * 0.64, w, h * 0.36);
        ctx.fillStyle = '#1F3947';
        ctx.fillRect(w * 0.04, h * 0.62, w * 0.92, 46);
      } else if (env === 'village_courtyard') {
        // Warm golden-dusk rural sky + mud courtyard + swaying neem tree + warm lantern doorway!
        const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
        skyGrad.addColorStop(0, '#1B223C');
        skyGrad.addColorStop(0.55, '#593A52');
        skyGrad.addColorStop(1, '#C46D45');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h * 0.65);

        // Setting sun glow
        const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.44, 14, w * 0.72, h * 0.44, 240);
        sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
        sunGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.45)');
        sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, w, h * 0.65);

        // Mud courtyard ground
        ctx.fillStyle = '#3B2B22';
        ctx.fillRect(0, h * 0.62, w, h * 0.38);
        ctx.fillStyle = '#2B1E17';
        ctx.fillRect(0, h * 0.72, w, h * 0.28);

        // Rustic mud house + glowing lantern doorway on right
        ctx.fillStyle = '#4A3628';
        ctx.fillRect(w * 0.62, h * 0.38, w * 0.38, h * 0.28);
        ctx.fillStyle = '#2E1F16';
        ctx.beginPath();
        ctx.moveTo(w * 0.58, h * 0.38);
        ctx.lineTo(w * 1.02, h * 0.38);
        ctx.lineTo(w * 1.02, h * 0.31);
        ctx.lineTo(w * 0.64, h * 0.31);
        ctx.closePath();
        ctx.fill();
        // Warm lantern doorway glow
        const doorGlow = ctx.createRadialGradient(w * 0.80, h * 0.54, 12, w * 0.80, h * 0.54, 160);
        doorGlow.addColorStop(0, 'rgba(251, 191, 36, 0.92)');
        doorGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.32)');
        doorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(w * 0.74, h * 0.44, w * 0.12, h * 0.22);
        ctx.fillStyle = doorGlow;
        ctx.fillRect(w * 0.56, h * 0.36, w * 0.44, h * 0.36);

        // Swaying Neem Tree on left!
        const sway = Math.sin(t * 1.8) * 10;
        ctx.fillStyle = '#2D1D14';
        ctx.beginPath();
        ctx.moveTo(w * 0.12, h * 0.66);
        ctx.lineTo(w * 0.22, h * 0.66);
        ctx.lineTo(w * 0.20 + sway * 0.2, h * 0.30);
        ctx.lineTo(w * 0.14 + sway * 0.2, h * 0.30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1E462F';
        ctx.beginPath();
        ctx.arc(w * 0.18 + sway, h * 0.26, 155, 0, Math.PI * 2);
        ctx.arc(w * 0.32 + sway * 0.8, h * 0.29, 120, 0, Math.PI * 2);
        ctx.arc(w * 0.06 + sway * 0.9, h * 0.30, 115, 0, Math.PI * 2);
        ctx.fill();
      } else if (env === 'night_room' || env === 'corridor') {
        // Atmospheric architectural walls + moonlight window
        ctx.fillStyle = '#0D1729';
        ctx.fillRect(0, 0, w, h * 0.68);
        ctx.fillStyle = '#09101D';
        ctx.fillRect(0, h * 0.68, w, h * 0.32);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.18)';
        ctx.fillRect(w * 0.12, h * 0.18, w * 0.32, h * 0.3);
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 8;
        ctx.strokeRect(w * 0.12, h * 0.18, w * 0.32, h * 0.3);
      }
    }

    /**
     * Draws an expressive, cel-shaded 2D graphic-novel character bust/half-body (ZERO yellow emoji circles!).
     */
    function drawCharacter2D(ch, cx, cy, scale, t, opts2) {
      const o2 = opts2 || {};
      const facing = o2.facing || 1; // 1 = right/front, -1 = left
      const speaking = isSpeaking(ch, t);
      const expr = ch.expression || 'serious';
      const skin = ch.skin || '#D3A27C';
      const skinShadow = o2.skinShadow || '#A67552';
      const hair = ch.hair || '#111318';
      const outfit = ch.outfit || '#3E4B35';
      const innerShirt = ch.innerShirt || '#14171A';
      const isFemale = ch.gender === 'female';
      const breatheY = Math.sin(t * 2.4 + (isFemale ? 1.2 : 0)) * 4;
      const headTilt = Math.sin(t * 1.25 + (isFemale ? 0.7 : 0)) * 0.032 + (o2.lean || 0);
      const blinkCycle = (t + (isFemale ? 1.1 : 0)) % 3.4;
      const eyeOpen = blinkCycle > 3.22 && blinkCycle < 3.34 ? 0.12 : 1;
      const mouthOpen = speaking ? (0.35 + 0.65 * Math.abs(Math.sin(t * 12.0) * Math.cos(t * 4.5))) : (expr === 'shocked' ? 0.45 : 0.08);
      const lookX = o2.lookX !== undefined ? o2.lookX : (facing * 3);

      ctx.save();
      ctx.translate(cx, cy + breatheY);
      ctx.scale(scale, scale);

      // Subtle rim glow behind character so they pop off dark metro glass
      const rimGrad = ctx.createRadialGradient(0, -80, 20, 0, -40, 260);
      rimGrad.addColorStop(0, 'rgba(94, 234, 212, 0.14)');
      rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(0, -40, 260, 0, Math.PI * 2);
      ctx.fill();

      // Back hair (for shoulder-length female hair)
      if (isFemale) {
        ctx.fillStyle = hair;
        ctx.beginPath();
        ctx.moveTo(-98, -145);
        ctx.quadraticCurveTo(-132, -20, -118, 92);
        ctx.quadraticCurveTo(-65, 118, 0, 108);
        ctx.quadraticCurveTo(75, 118, 122, 88);
        ctx.quadraticCurveTo(132, -20, 98, -145);
        ctx.closePath();
        ctx.fill();
      }

      // Sculpted Shoulders + Jacket / Knit Sweater Torso (extends cleanly below frame edge — never floats!)
      ctx.fillStyle = outfit;
      ctx.beginPath();
      ctx.moveTo(-185, 480);
      ctx.quadraticCurveTo(-172, 96, -94, 58);
      ctx.lineTo(94, 58);
      ctx.quadraticCurveTo(172, 96, 185, 480);
      ctx.closePath();
      ctx.fill();

      // Jacket / Sweater shading & lapels
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(20, 58);
      ctx.lineTo(94, 58);
      ctx.quadraticCurveTo(172, 96, 185, 480);
      ctx.lineTo(35, 480);
      ctx.closePath();
      ctx.fill();

      if (!isFemale) {
        // Olive Jacket open over Black T-Shirt + structured lapels
        ctx.fillStyle = innerShirt;
        ctx.beginPath();
        ctx.moveTo(-48, 56);
        ctx.lineTo(48, 56);
        ctx.lineTo(36, 480);
        ctx.lineTo(-36, 480);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#101614';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-48, 56);
        ctx.lineTo(-76, 130);
        ctx.lineTo(-36, 480);
        ctx.moveTo(48, 56);
        ctx.lineTo(76, 130);
        ctx.lineTo(36, 480);
        ctx.stroke();
      } else {
        // Ribbed knit sweater neckline & subtle knit lines
        ctx.strokeStyle = 'rgba(92, 58, 10, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 62, 52, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        for (let kx = -110; kx <= 110; kx += 26) {
          ctx.beginPath();
          ctx.moveTo(kx, 118);
          ctx.lineTo(kx + (kx > 0 ? 14 : -14), 470);
          ctx.stroke();
        }
      }

      // Neck + cast shadow
      ctx.fillStyle = skin;
      ctx.fillRect(-26, -8, 52, 74);
      ctx.fillStyle = skinShadow;
      ctx.beginPath();
      ctx.ellipse(0, 8, 28, 22, 0, 0, Math.PI);
      ctx.fill();

      // Head Group (rotates smoothly with headTilt)
      ctx.save();
      ctx.translate(0, -104);
      ctx.rotate(headTilt);

      // Ears
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(-86, 6, 15, 24, 0, 0, Math.PI * 2);
      ctx.ellipse(86, 6, 15, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Anatomical Jawline & Face Contour (oval + tapered chin, NOT a circle!)
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-84, -30);
      ctx.quadraticCurveTo(-88, -116, 0, -116);
      ctx.quadraticCurveTo(88, -116, 84, -30);
      ctx.quadraticCurveTo(82, 46, 48, 82);
      ctx.quadraticCurveTo(0, 114, -48, 82);
      ctx.quadraticCurveTo(-82, 46, -84, -30);
      ctx.closePath();
      ctx.fill();

      // Dramatic Noir Half-Face Cel Shadow (adds depth & cinematic mood!)
      ctx.fillStyle = 'rgba(10, 24, 34, 0.20)';
      ctx.beginPath();
      ctx.moveTo(14, -115);
      ctx.quadraticCurveTo(88, -110, 84, -30);
      ctx.quadraticCurveTo(82, 46, 48, 82);
      ctx.quadraticCurveTo(10, 108, 6, 102);
      ctx.quadraticCurveTo(32, 34, 24, -40);
      ctx.closePath();
      ctx.fill();

      // Crisp graphic-novel outline on jaw
      ctx.strokeStyle = '#181414';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-84, -18);
      ctx.quadraticCurveTo(-80, 48, -46, 82);
      ctx.quadraticCurveTo(0, 112, 46, 82);
      ctx.quadraticCurveTo(80, 48, 84, -18);
      ctx.stroke();

      // Eyes (Almond sclera + dark iris + bright specular catchlight + upper lash line)
      const eyeYs = -10;
      const eyeXs = [-34, 34];
      for (let ei = 0; ei < 2; ei++) {
        const ex = eyeXs[ei];
        ctx.save();
        ctx.translate(ex, eyeYs);
        ctx.scale(1, eyeOpen);
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, expr === 'shocked' ? 14 : 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#11131A';
        ctx.beginPath();
        ctx.arc(lookX, 0, expr === 'shocked' ? 7.5 : 8.5, 0, Math.PI * 2);
        ctx.fill();
        // Specular catchlight dot
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(lookX - 3, -3, 2.8, 0, Math.PI * 2);
        ctx.fill();
        // Upper eyelid crease
        ctx.strokeStyle = '#141214';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 2, 19, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }

      // Expressive Eyebrows
      ctx.strokeStyle = hair;
      ctx.lineWidth = isFemale ? 5.5 : 7.5;
      ctx.lineCap = 'round';
      const browLift = expr === 'shocked' ? -9 : expr === 'urgent' ? 4 : 0;
      const browTilt = expr === 'urgent' || expr === 'serious' ? 6 : expr === 'shocked' ? -5 : 2;
      ctx.beginPath();
      ctx.moveTo(-54, -32 + browLift - browTilt * 0.4);
      ctx.lineTo(-16, -34 + browLift + browTilt);
      ctx.moveTo(16, -34 + browLift + browTilt);
      ctx.lineTo(54, -32 + browLift - browTilt * 0.4);
      ctx.stroke();

      // Subtle Nose Bridge & Shadow
      ctx.strokeStyle = skinShadow;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(-3, 24);
      ctx.lineTo(9, 28);
      ctx.stroke();

      // Active Lip-Synced Mouth (moves ONLY during character's TTS speakWindows!)
      ctx.save();
      ctx.translate(0, 56);
      if (mouthOpen > 0.22) {
        ctx.fillStyle = '#4A181D';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 4 + mouthOpen * 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2A1214';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#522424';
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (expr === 'skeptical') {
          ctx.moveTo(-16, 2);
          ctx.quadraticCurveTo(0, -3, 18, -5);
        } else {
          ctx.moveTo(-18, 0);
          ctx.quadraticCurveTo(0, expr === 'urgent' ? -4 : 3, 18, 0);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Front Hair Sculpt (Messy layered male hair vs shoulder-length swept female hair)
      ctx.fillStyle = hair;
      if (!isFemale) {
        ctx.beginPath();
        ctx.moveTo(-88, -28);
        ctx.quadraticCurveTo(-96, -128, -10, -134);
        ctx.quadraticCurveTo(88, -138, 92, -32);
        ctx.lineTo(74, -46);
        ctx.lineTo(56, -78);
        ctx.lineTo(28, -58);
        ctx.lineTo(6, -82);
        ctx.lineTo(-22, -56);
        ctx.lineTo(-52, -74);
        ctx.lineTo(-76, -42);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-92, -16);
        ctx.quadraticCurveTo(-96, -132, 0, -134);
        ctx.quadraticCurveTo(96, -132, 92, -16);
        ctx.quadraticCurveTo(72, -84, 18, -88);
        ctx.quadraticCurveTo(-48, -82, -78, -28);
        ctx.closePath();
        ctx.fill();
        // Soft teal moonlight highlight streak on dark hair
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-54, -98);
        ctx.quadraticCurveTo(-6, -118, 48, -94);
        ctx.stroke();
      }

      // Optional passing tunnel shadow bar sweeping across character face
      if (o2.passingLight) {
        const sweepX = ((t * 280) % 420) - 210;
        ctx.fillStyle = 'rgba(94, 234, 212, 0.14)';
        ctx.fillRect(sweepX, -130, 56, 260);
      }

      ctx.restore(); // end head
      ctx.restore(); // end character
    }

    /**
     * Draws detailed cracked glowing smartphone hero close-up with live clock & animated red voice-note waveform!
     */
    function drawHeroSmartphone(cx, cy, t, p) {
      ctx.save();
      const tremorX = Math.sin(t * 24) * 2.5;
      const tremorY = Math.cos(t * 19) * 2.0;
      ctx.translate(cx + tremorX, cy + tremorY);

      if (propType === 'clay_phone') {
        // Hand-molded terracotta clay toy phone ("मिट्टी का फ़ोन") held in both hands!
        const warmGlow = ctx.createRadialGradient(0, 0, 30, 0, 0, 380);
        warmGlow.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
        warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = warmGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 380, 0, Math.PI * 2);
        ctx.fill();

        // Hands cradling the clay phone
        ctx.fillStyle = charA.skin || '#CFA07A';
        ctx.beginPath();
        ctx.roundRect(-220, 40, 74, 210, 34);
        ctx.roundRect(146, 40, 74, 210, 34);
        ctx.fill();
        ctx.strokeStyle = '#181414';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Uneven hand-shaped wet mud/clay body
        ctx.fillStyle = '#7C4A2D';
        ctx.strokeStyle = '#4A2B18';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(-165, -310, 330, 610, 48);
        ctx.fill();
        ctx.stroke();

        // Clay texture patches
        ctx.fillStyle = '#633820';
        ctx.beginPath();
        ctx.ellipse(-65, -210, 48, 22, 0.2, 0, Math.PI * 2);
        ctx.ellipse(85, 160, 42, 26, -0.3, 0, Math.PI * 2);
        ctx.fill();

        // Stick-carved screen rectangle & keypad dots in wet clay
        ctx.strokeStyle = '#3B2010';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(-122, -255, 244, 240, 20);
        ctx.stroke();
        ctx.fillStyle = '#522E1A';
        ctx.fillRect(-116, -249, 232, 228);

        // Carved antenna stub on top
        ctx.fillStyle = '#7C4A2D';
        ctx.beginPath();
        ctx.roundRect(85, -365, 38, 72, 16);
        ctx.fill();
        ctx.stroke();

        // Carved keypad buttons (3x4 grid of finger-pressed dimples)
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 3; col++) {
            ctx.fillStyle = '#472614';
            ctx.beginPath();
            ctx.arc(-68 + col * 68, 42 + row * 56, 18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        return;
      }

      // Glowing screen light spill onto background
      const glow = ctx.createRadialGradient(0, 0, 40, 0, 0, 420);
      glow.addColorStop(0, 'rgba(239, 68, 68, 0.22)');
      glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 420, 0, Math.PI * 2);
      ctx.fill();

      // Hands gripping phone sides
      ctx.fillStyle = charA.skin || '#CFA07A';
      ctx.beginPath();
      ctx.roundRect(-248, 60, 74, 220, 34);
      ctx.roundRect(174, 40, 74, 240, 34);
      ctx.fill();
      ctx.strokeStyle = '#181414';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Smartphone metallic chassis
      ctx.fillStyle = '#0B0F17';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(-195, -365, 390, 730, 46);
      ctx.fill();
      ctx.stroke();

      // Inner dark glass screen
      ctx.fillStyle = '#070B12';
      ctx.beginPath();
      ctx.roundRect(-176, -344, 352, 688, 34);
      ctx.fill();

      // Unlocked status badge
      const unlocked = p > 0.18;
      ctx.fillStyle = unlocked ? 'rgba(239, 68, 68, 0.18)' : 'rgba(148, 163, 184, 0.16)';
      ctx.beginPath();
      ctx.roundRect(-105, -296, 210, 42, 21);
      ctx.fill();
      ctx.fillStyle = unlocked ? '#FCA5A5' : '#CBD5E1';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'UNLOCKED · VOICE NOTE' : 'ENTER PASSCODE', 0, -268);

      // Giant glowing Digital Clock ("11:04 PM")
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '900 84px "JetBrains Mono", "Inter", monospace';
      ctx.fillText(cfg.phoneTime || '11:04 PM', 0, -158);

      // Subtitle / Recording label
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 24px "Noto Sans Devanagari", "Inter", sans-serif';
      ctx.fillText(cfg.phoneLabel || 'वॉइस नोट · 00:08', 0, -104);

      // Live Animated Red Audio Waveform inside phone screen!
      const barCount = 24;
      const wfW = 288;
      const startX = -wfW / 2;
      for (let i = 0; i < barCount; i++) {
        const env = Math.sin((i / (barCount - 1)) * Math.PI);
        const bh = 14 + env * 124 * (0.28 + 0.72 * Math.abs(Math.sin(t * 9.2 + i * 0.58)));
        ctx.fillStyle = i < barCount * p ? '#EF4444' : 'rgba(239, 68, 68, 0.35)';
        ctx.beginPath();
        ctx.roundRect(startX + i * (wfW / barCount), 45 - bh / 2, 7, bh, 4);
        ctx.fill();
      }

      // Red Play indicator + playback bar
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-135, 165, 270, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-135, 165, 270 * p, 8, 4);
      ctx.fill();

      // Cracked glass spider-web lines across top-right corner of screen!
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(155, -310);
      ctx.lineTo(75, -245);
      ctx.lineTo(140, -175);
      ctx.moveTo(75, -245);
      ctx.lineTo(25, -270);
      ctx.moveTo(75, -245);
      ctx.lineTo(15, -195);
      ctx.lineTo(-35, -165);
      ctx.stroke();

      // Thumb resting on bottom-right edge
      ctx.fillStyle = charA.skin || '#CFA07A';
      ctx.beginPath();
      ctx.ellipse(172, 140, 44, 68, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const clock = { t: 0 };
    function renderAt(t) {
      const p = Math.max(0, Math.min(1, t / dur));
      // Flickering fluorescent light factor
      let lightMul = 1.0;
      if (cfg.flicker !== false) {
        for (let i = 0; i < flickerTicks.length; i++) {
          if (Math.abs(t - flickerTicks[i].t) < 0.085) {
            lightMul = flickerTicks[i].dip;
            break;
          }
        }
      }
      const isBlackout = (cfg.blackoutEnd !== false && (Boolean(cfg.blackoutEnd) || shot === 'reflection_climax')) && t >= dur - 0.95;

      // Subtle continuous camera push-in / train vibration
      const camScale = 1.0 + p * (shot === 'prop_closeup' ? 0.07 : 0.055);
      const vibX = env === 'metro_coach' ? Math.sin(t * 17) * 1.4 : 0;
      const vibY = env === 'metro_coach' ? Math.cos(t * 23) * 1.2 : 0;

      ctx.save();
      ctx.translate(w / 2 + vibX, h / 2 + vibY);
      ctx.scale(camScale, camScale);
      ctx.translate(-w / 2, -h / 2);

      drawBackgroundEnv(t, p, lightMul);

      if (shot === 'two_shot') {
        // Scene 1: Wide Establishing Two-Shot — charA (left) + charB (right) + prop between them!
        drawCharacter2D(charA, w * 0.28, h * 0.67, 1.08, t, { facing: 1, lean: 0.06, passingLight: env === 'metro_coach' });
        drawCharacter2D(charB, w * 0.74, h * 0.65, 1.12, t, { facing: -1, lean: -0.09, passingLight: env === 'metro_coach' });
        // Prop resting/held between them (clay mud phone vs glowing smartphone)!
        ctx.save();
        ctx.translate(w * 0.48, h * 0.73 - Math.min(1, p * 2.2) * 34);
        ctx.rotate(-0.18 + Math.min(1, p * 2.2) * 0.12);
        if (propType === 'clay_phone') {
          ctx.fillStyle = '#7C4A2D';
          ctx.strokeStyle = '#3B2010';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-36, -64, 72, 128, 14);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#522E1A';
          ctx.fillRect(-24, -50, 48, 46);
        } else {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-38, -68, 76, 136, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.fillRect(-30, -56, 60, 112);
        }
        ctx.restore();
      } else if (shot === 'over_the_shoulder') {
        // Scene 2: Cinema Over-the-Shoulder — Large intense close-up of Meera centered/right, connected foreground shoulder & head silhouette on left!
        drawCharacter2D(charB, w * 0.57, h * 0.65, 1.62, t, { facing: -1, lookX: -5, passingLight: true });
        // Connected foreground silhouette of Aryan's shoulder, neck & back of head (left edge)
        ctx.save();
        ctx.fillStyle = '#04080C';
        ctx.beginPath();
        ctx.moveTo(-40, h + 40);
        ctx.lineTo(-40, h * 0.62);
        ctx.quadraticCurveTo(w * 0.16, h * 0.64, w * 0.32, h * 0.84);
        ctx.lineTo(w * 0.36, h + 40);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(w * 0.04, h * 0.56, 86, 130);
        ctx.beginPath();
        ctx.ellipse(w * 0.09, h * 0.52, 118, 134, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (shot === 'prop_closeup') {
        // Scene 3: Tight Hero Smartphone Close-Up + Aryan's shocked eyes peering over the glow!
        drawCharacter2D(charA, w * 0.5, h * 0.40, 1.16, t, { facing: 1, lookX: 0, passingLight: false });
        drawHeroSmartphone(w * 0.5, h * 0.63, t, p);
      } else if (shot === 'reflection_climax') {
        // Scene 4: Chilling Finale — Meera frozen staring past Aryan's shoulder toward the eerie reflection silhouette in the rain-streaked glass!
        const gazeShift = p > 0.25 ? 11 : -2;
        drawCharacter2D(charB, w * 0.29, h * 0.69, 1.22, t, { facing: 1, lookX: gazeShift, passingLight: true });
        drawCharacter2D(charA, w * 0.72, h * 0.72, 1.14, t, { facing: -1, lookX: -6, passingLight: false });
      } else {
        // Portrait close-up
        drawCharacter2D(charA, w * 0.5, h * 0.65, 1.55, t, { facing: 1, passingLight: true });
      }

      ctx.restore();

      // Cinematic subtle dark vignette around edges (keeps top headline & bottom captions super readable!)
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, h * 0.62);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 6, 10, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Sudden power-cut fluorescent blackout at climax!
      if (isBlackout) {
        ctx.fillStyle = 'rgba(2, 4, 7, 0.96)';
        ctx.fillRect(0, 0, w, h);
        if (cfg.blackoutText) {
          ctx.fillStyle = alertHex;
          ctx.font = '900 92px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(cfg.blackoutText, w / 2, h * 0.48);
        }
      }
    }

    tl.to(clock, { t: dur, duration: dur, ease: 'none', onUpdate: function () { renderAt(clock.t); } }, 0);
    renderAt(0);
    return { renderAt: renderAt };
  }

  /**
   * 25. CONSISTENT 2D ILLUSTRATED MASCOT HOST (MindVault1 / Viral Explainer Reel Style)
   * Anchors a crisp, non-detached flat-vector mascot host cleanly at bottom-center (above captions, never overlapping upper UI cards!)
   * with prompt-configurable hatStyle ('cap'|'straw'|'beanie'|'none'), hatColor, shirtColor, skinColor, glasses,
   * blinking eyes, TTS-synced mouth lip-sync, and smooth articulated pointing/gesturing hand!
   */
  function mountMascotHost(containerSel, tl, duration, opts) {
    const host = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!host || !tl || !global.gsap) return null;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 8);
    const hatStyle = o.hatStyle || 'cap';
    const hatCol = o.hatColor || '#E05A3B';
    const shirtCol = o.shirtColor || '#F4F1EA';
    const skinCol = o.skinColor || '#F6D7C3';
    const ink = o.strokeColor || '#18181B';
    const gesture = o.gesture || 'point_up';
    const hasGlasses = Boolean(o.glasses);
    const scale = o.scale || 1;
    const lsStart = o.lipSyncStart !== undefined ? Number(o.lipSyncStart) : 0.15;
    const lsEnd = o.lipSyncEnd !== undefined ? Number(o.lipSyncEnd) : dur - 0.3;

    const uid = 'kfx-m-' + Math.floor((o.seed || 101) * 97);
    const hatSvg =
      hatStyle === 'straw'
        ? '<ellipse cx="220" cy="112" rx="116" ry="26" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/><path d="M148 106 Q220 34 292 106 Z" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/><line x1="158" y1="96" x2="282" y2="96" stroke="#B45309" stroke-width="6"/>'
        : hatStyle === 'beanie'
          ? '<path d="M142 128 Q144 52 220 52 Q296 52 298 128 Z" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/><rect x="136" y="114" width="168" height="24" rx="12" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/>'
          : hatStyle === 'none'
            ? '<path d="M144 134 Q146 60 220 58 Q294 60 296 134 Q264 98 220 100 Q176 98 144 134 Z" fill="' + ink + '"/>'
            : '<path d="M144 126 Q148 54 220 54 Q292 54 296 126 Z" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/><path d="M126 126 Q220 102 314 126 Q220 142 126 126 Z" fill="' + hatCol + '" stroke="' + ink + '" stroke-width="4.5"/><line x1="220" y1="54" x2="220" y2="112" stroke="' + ink + '" stroke-width="2.5" opacity="0.35"/>';

    const glassesSvg = hasGlasses
      ? '<rect x="164" y="152" width="44" height="32" rx="8" fill="none" stroke="' + ink + '" stroke-width="4"/><rect x="232" y="152" width="44" height="32" rx="8" fill="none" stroke="' + ink + '" stroke-width="4"/><line x1="208" y1="166" x2="232" y2="166" stroke="' + ink + '" stroke-width="4"/>'
      : '';

    const svgHtml =
      '<svg id="' + uid + '" viewBox="0 0 440 420" style="width:' + Math.round(440 * scale) + 'px;height:' + Math.round(420 * scale) + 'px;display:block;overflow:visible;margin:0 auto;">' +
        '<g class="m-body">' +
          // Torso & Collared Shirt (anchored cleanly down to bottom)
          '<path d="M112 420 Q118 290 176 270 L264 270 Q322 290 328 420 Z" fill="' + shirtCol + '" stroke="' + ink + '" stroke-width="4.5" stroke-linejoin="round"/>' +
          '<path d="M188 268 L220 314 L252 268" fill="none" stroke="' + ink + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<circle cx="220" cy="340" r="5" fill="' + hatCol + '"/><circle cx="220" cy="372" r="5" fill="' + hatCol + '"/>' +
          // Left resting arm
          '<g class="m-arm-l" style="transform-box:fill-box;transform-origin:80% 15%;">' +
            '<path d="M132 308 Q96 346 108 402" fill="none" stroke="' + ink + '" stroke-width="18" stroke-linecap="round"/>' +
            '<path d="M132 308 Q96 346 108 402" fill="none" stroke="' + shirtCol + '" stroke-width="10" stroke-linecap="round"/>' +
          '</g>' +
          // Right articulated pointing/gesturing arm
          '<g class="m-arm-r" style="transform-box:fill-box;transform-origin:15% 85%;">' +
            '<path d="M306 308 Q344 268 352 192" fill="none" stroke="' + ink + '" stroke-width="20" stroke-linecap="round"/>' +
            '<path d="M306 308 Q344 268 352 192" fill="none" stroke="' + shirtCol + '" stroke-width="12" stroke-linecap="round"/>' +
            '<circle cx="352" cy="184" r="17" fill="' + skinCol + '" stroke="' + ink + '" stroke-width="4"/>' +
            '<path d="M352 168 L352 138" stroke="' + ink + '" stroke-width="11" stroke-linecap="round"/>' +
            '<path d="M352 168 L352 140" stroke="' + skinCol + '" stroke-width="5" stroke-linecap="round"/>' +
          '</g>' +
          // Neck (firmly connected to torso & head)
          '<rect x="196" y="236" width="48" height="44" rx="14" fill="' + skinCol + '" stroke="' + ink + '" stroke-width="4.5"/>' +
          // Head Group
          '<g class="m-head" style="transform-box:fill-box;transform-origin:50% 85%;">' +
            '<circle cx="144" cy="176" r="18" fill="' + skinCol + '" stroke="' + ink + '" stroke-width="4.5"/>' +
            '<circle cx="296" cy="176" r="18" fill="' + skinCol + '" stroke="' + ink + '" stroke-width="4.5"/>' +
            '<path d="M148 134 Q148 250 220 250 Q292 250 292 134 Q292 84 220 84 Q148 84 148 134 Z" fill="' + skinCol + '" stroke="' + ink + '" stroke-width="4.5"/>' +
            // Rosy subtle cheek accents
            '<ellipse cx="174" cy="196" rx="13" ry="7" fill="#F87171" opacity="0.28"/>' +
            '<ellipse cx="266" cy="196" rx="13" ry="7" fill="#F87171" opacity="0.28"/>' +
            // Eyebrows
            '<path d="M170 146 Q186 138 202 146" fill="none" stroke="' + ink + '" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M238 146 Q254 138 270 146" fill="none" stroke="' + ink + '" stroke-width="4.5" stroke-linecap="round"/>' +
            // Eyes (blink smoothly)
            '<g class="m-eyes" style="transform-box:fill-box;transform-origin:50% 50%;">' +
              '<circle cx="186" cy="168" r="10" fill="#FFFFFF" stroke="' + ink + '" stroke-width="3.5"/>' +
              '<circle cx="188" cy="167" r="5" fill="' + ink + '"/>' +
              '<circle cx="254" cy="168" r="10" fill="#FFFFFF" stroke="' + ink + '" stroke-width="3.5"/>' +
              '<circle cx="256" cy="167" r="5" fill="' + ink + '"/>' +
            '</g>' +
            glassesSvg +
            // Nose
            '<path d="M220 170 L216 190 L225 192" fill="none" stroke="' + ink + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
            // Lip-synced mouth
            '<g class="m-mouth" style="transform-box:fill-box;transform-origin:50% 50%;">' +
              '<path d="M198 212 Q220 228 242 212 Z" fill="#991B1B" stroke="' + ink + '" stroke-width="3.5" stroke-linejoin="round"/>' +
            '</g>' +
            hatSvg +
          '</g>' +
        '</g>' +
      '</svg>';

    host.innerHTML = svgHtml;
    const body = host.querySelector('.m-body');
    const head = host.querySelector('.m-head');
    const eyes = host.querySelector('.m-eyes');
    const mouth = host.querySelector('.m-mouth');
    const armR = host.querySelector('.m-arm-r');
    const clock = { t: 0 };

    tl.fromTo(host, { y: 78, scale: 0.92, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.55, ease: 'back.out(1.6)' }, 0.05);
    tl.to(clock, {
      t: dur,
      duration: dur,
      ease: 'none',
      onUpdate: function () {
        const t = clock.t;
        if (body) body.setAttribute('transform', 'translate(0,' + (Math.sin(t * 2.8) * 6).toFixed(2) + ')');
        if (head) head.style.transform = 'rotate(' + (Math.sin(t * 1.8) * 4.8).toFixed(2) + 'deg)';
        if (eyes) {
          const cyc = t % 2.9;
          eyes.style.transform = 'scaleY(' + (cyc > 2.74 && cyc < 2.86 ? 0.1 : 1) + ')';
        }
        if (mouth) {
          const talking = t >= lsStart && t <= lsEnd;
          const sy = talking ? (0.35 + 1.05 * Math.abs(Math.sin(t * 12.2) * Math.cos(t * 4.5))) : 0.35;
          mouth.style.transform = 'scaleY(' + sy.toFixed(2) + ')';
        }
        if (armR) {
          const base = gesture === 'wave' ? 16 : gesture === 'present' ? -10 : 0;
          const amp = gesture === 'wave' ? 15 : 9;
          armR.style.transform = 'rotate(' + (base + Math.sin(t * 3.2) * amp).toFixed(2) + 'deg)';
        }
      },
    }, 0);
    return host;
  }

  /**
   * 25B. ANATOMICALLY-LOCKED PARAMETRIC 2D EDITORIAL CHARACTER RIG (ZERO DETACHED HEADS/LIMBS!)
   * Renders a crisp, prompt-configurable 2D flat-vector character (male/female, any outfit/hair/glasses/expression/prop)
   * inside ONE unified SVG coordinate system (360x460) with natural breathing, eye blinking, exact TTS lip-sync,
   * and articulated phone/gesture arm — head and torso are mathematically welded so they can NEVER detach!
   */
  function mount2DCharacter(containerSel, tl, duration, opts) {
    const host = typeof containerSel === 'string' ? document.querySelector(containerSel) : containerSel;
    if (!host || !tl || !global.gsap) return null;
    const o = opts || {};
    const dur = Math.max(1, Number(duration) || 6);
    const gender = String(o.gender || 'male').toLowerCase();
    const skin = o.skinColor || (gender === 'female' ? '#E4B89A' : '#D6A27E');
    const skinShadow = o.skinShadow || '#BD8763';
    const hair = o.hairColor || '#18181B';
    const outfit = o.outfitColor || (gender === 'female' ? '#2563EB' : '#B45309');
    const inner = o.innerColor || '#F8FAFC';
    const ink = o.strokeColor || '#18181B';
    const expr = String(o.expression || 'neutral').toLowerCase();
    const hairStyle = String(o.hairStyle || (gender === 'female' ? 'wavy' : 'short')).toLowerCase();
    const hasGlasses = Boolean(o.glasses);
    const prop = String(o.prop || 'none').toLowerCase();
    const facing = String(o.facing || 'front').toLowerCase();
    const scale = Number(o.scale) || 1;
    const speakWins = Array.isArray(o.speakWindows) && o.speakWindows.length > 0
      ? o.speakWindows
      : (o.speaking === false ? [] : [[0.15, Math.max(0.6, dur - 0.25)]]);

    const uid = 'kfx-c2d-' + Math.floor(((o.seed || 17) * 131 + Math.abs(scale * 100)) % 99999);
    const flipCss = facing === 'left' ? 'scaleX(-1)' : '';

    // Back hair (behind neck & shoulders for female wavy/long hair)
    const backHairSvg = gender === 'female' || hairStyle === 'wavy'
      ? '<path d="M112 128 Q104 205 112 268 Q145 278 180 274 Q215 278 248 268 Q256 205 248 128 Q232 68 180 68 Q128 68 112 128 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width="3.2"/>'
      : '';

    // Top/front hair cleanly framing forehead (NEVER covers eyes!)
    const frontHairSvg =
      hairStyle === 'elder'
        ? '<path d="M122 122 Q114 134 122 152" fill="' + '#D6CFC7' + '" stroke="' + ink + '" stroke-width="3"/><path d="M238 122 Q246 134 238 152" fill="' + '#D6CFC7' + '" stroke="' + ink + '" stroke-width="3"/>'
        : gender === 'female' || hairStyle === 'wavy'
          ? '<path d="M118 134 Q124 74 180 72 Q236 74 242 134 Q214 102 180 104 Q146 102 118 134 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width="3"/>'
          : '<path d="M120 132 Q122 72 180 70 Q238 72 240 132 Q216 104 180 106 Q142 104 120 132 Z" fill="' + hair + '" stroke="' + ink + '" stroke-width="3"/>';

    const browY = expr === 'worried' || expr === 'shocked' ? 137 : 142;
    const browSvg =
      expr === 'angry'
        ? '<path d="M144 139 L168 145" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/><path d="M216 139 L192 145" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>'
        : expr === 'worried' || expr === 'shocked'
          ? '<path d="M144 ' + (browY + 4) + ' Q156 ' + (browY - 3) + ' 168 ' + browY + '" fill="none" stroke="' + ink + '" stroke-width="3.6" stroke-linecap="round"/><path d="M192 ' + browY + ' Q204 ' + (browY - 3) + ' 216 ' + (browY + 4) + '" fill="none" stroke="' + ink + '" stroke-width="3.6" stroke-linecap="round"/>'
          : '<path d="M144 142 Q156 137 168 141" fill="none" stroke="' + ink + '" stroke-width="3.6" stroke-linecap="round"/><path d="M192 141 Q204 137 216 142" fill="none" stroke="' + ink + '" stroke-width="3.6" stroke-linecap="round"/>';

    const glassesSvg = hasGlasses
      ? '<rect x="139" y="147" width="33" height="23" rx="5" fill="rgba(255,255,255,0.14)" stroke="' + ink + '" stroke-width="3"/><rect x="188" y="147" width="33" height="23" rx="5" fill="rgba(255,255,255,0.14)" stroke="' + ink + '" stroke-width="3"/><line x1="172" y1="158" x2="188" y2="158" stroke="' + ink + '" stroke-width="3"/>'
      : '';

    // Right arm: either holding smartphone up near ear, or relaxed/gesturing
    const rightArmSvg = prop === 'phone'
      ? '<g class="c2d-arm-r" style="transform-origin:254px 274px;">' +
          '<path d="M250 264 Q292 276 286 226 L264 190" fill="none" stroke="' + outfit + '" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M250 264 Q292 276 286 226 L264 190" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.25"/>' +
          '<rect x="242" y="160" width="24" height="44" rx="5" transform="rotate(-14 254 182)" fill="#18181B" stroke="#E2E8F0" stroke-width="2"/>' +
          '<rect x="246" y="165" width="16" height="32" rx="2" transform="rotate(-14 254 182)" fill="#38BDF8" opacity="0.85"/>' +
          '<circle cx="262" cy="190" r="14" fill="' + skin + '" stroke="' + ink + '" stroke-width="2.8"/>' +
        '</g>'
      : '<g class="c2d-arm-r" style="transform-origin:254px 274px;">' +
          '<path d="M252 268 Q286 322 274 398" fill="none" stroke="' + outfit + '" stroke-width="34" stroke-linecap="round"/>' +
          '<circle cx="274" cy="404" r="14" fill="' + skin + '" stroke="' + ink + '" stroke-width="2.8"/>' +
        '</g>';

    const svgHtml =
      '<svg id="' + uid + '" viewBox="0 0 360 460" style="width:' + Math.round(360 * scale) + 'px;height:' + Math.round(460 * scale) + 'px;display:block;overflow:visible;margin:0 auto;transform:' + flipCss + ';">' +
        '<g class="c2d-root">' +
          backHairSvg +
          // Left arm (welded to left shoulder at x=108, y=268)
          '<g class="c2d-arm-l" style="transform-origin:108px 274px;">' +
            '<path d="M108 268 Q74 322 86 398" fill="none" stroke="' + outfit + '" stroke-width="34" stroke-linecap="round"/>' +
            '<circle cx="86" cy="404" r="14" fill="' + skin + '" stroke="' + ink + '" stroke-width="2.8"/>' +
          '</g>' +
          // Torso & Collar (welded cleanly from y=246 down to y=460)
          '<path d="M84 460 L98 278 Q106 248 148 244 L212 244 Q254 248 262 278 L276 460 Z" fill="' + outfit + '" stroke="' + ink + '" stroke-width="3.5" stroke-linejoin="round"/>' +
          '<path d="M152 244 L180 318 L208 244 Z" fill="' + inner + '" stroke="' + ink + '" stroke-width="2.6" stroke-linejoin="round"/>' +
          '<path d="M148 244 L164 298 L180 318 L196 298 L212 244" fill="none" stroke="' + ink + '" stroke-width="2.6" stroke-linejoin="round"/>' +
          // Neck (welded directly between torso y=252 and head y=208 — ZERO GAP POSSIBLE!)
          '<rect x="162" y="206" width="36" height="48" rx="14" fill="' + skin + '" stroke="' + ink + '" stroke-width="3"/>' +
          '<path d="M164 218 Q180 230 196 218" fill="' + skinShadow + '" opacity="0.5"/>' +
          // Head Group (pivots cleanly at neck top: 180px 214px)
          '<g class="c2d-head" style="transform-origin:180px 214px;">' +
            '<circle cx="122" cy="164" r="12" fill="' + skin + '" stroke="' + ink + '" stroke-width="3"/>' +
            '<circle cx="238" cy="164" r="12" fill="' + skin + '" stroke="' + ink + '" stroke-width="3"/>' +
            '<rect x="124" y="84" width="112" height="136" rx="54" fill="' + skin + '" stroke="' + ink + '" stroke-width="3.4"/>' +
            // Subtle 2-tone cel cheek shade
            '<path d="M180 86 Q234 86 234 152 Q234 218 180 218 Z" fill="' + skinShadow + '" opacity="0.14"/>' +
            frontHairSvg +
            browSvg +
            '<g class="c2d-eyes" style="transform-origin:180px 158px;">' +
              '<ellipse cx="156" cy="158" rx="10" ry="11" fill="#FFFFFF" stroke="' + ink + '" stroke-width="2.6"/>' +
              '<circle cx="157" cy="158" r="5" fill="' + ink + '"/>' +
              '<circle cx="159" cy="156" r="1.8" fill="#FFFFFF"/>' +
              '<ellipse cx="204" cy="158" rx="10" ry="11" fill="#FFFFFF" stroke="' + ink + '" stroke-width="2.6"/>' +
              '<circle cx="205" cy="158" r="5" fill="' + ink + '"/>' +
              '<circle cx="207" cy="156" r="1.8" fill="#FFFFFF"/>' +
            '</g>' +
            glassesSvg +
            '<path d="M180 160 L176 178 L184 180" fill="none" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
            // Animated Speaking Mouth (pivots at 180px 196px)
            '<g class="c2d-mouth" style="transform-origin:180px 196px;">' +
              '<ellipse cx="180" cy="196" rx="12" ry="6.5" fill="#451A1A" stroke="' + ink + '" stroke-width="2.6"/>' +
              '<path d="M172 193 L188 193" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>' +
            '</g>' +
          '</g>' +
          rightArmSvg +
        '</g>' +
      '</svg>';

    host.innerHTML = svgHtml;
    const svg = host.querySelector('#' + uid);
    const rootG = svg.querySelector('.c2d-root');
    const headG = svg.querySelector('.c2d-head');
    const eyesG = svg.querySelector('.c2d-eyes');
    const mouthG = svg.querySelector('.c2d-mouth');
    const armR = svg.querySelector('.c2d-arm-r');
    const armL = svg.querySelector('.c2d-arm-l');

    const clock = { t: 0 };
    tl.to(clock, {
      t: dur,
      duration: dur,
      ease: 'none',
      onUpdate: function () {
        const t = clock.t;
        if (rootG) rootG.setAttribute('transform', 'translate(0,' + (Math.sin(t * 2.4) * 3.8).toFixed(2) + ')');
        if (headG) headG.style.transform = 'rotate(' + (Math.sin(t * 1.6 + (o.seed || 0)) * 3.4).toFixed(2) + 'deg)';
        if (eyesG) {
          const cyc = (t + (o.seed || 0) * 0.3) % 3.1;
          eyesG.style.transform = 'scaleY(' + (cyc > 2.95 && cyc < 3.07 ? 0.1 : 1) + ')';
        }
        if (mouthG) {
          let talking = false;
          for (let wi = 0; wi < speakWins.length; wi++) {
            if (t >= speakWins[wi][0] && t <= speakWins[wi][1]) { talking = true; break; }
          }
          const sy = talking ? (0.32 + 1.15 * Math.abs(Math.sin(t * 11.8) * 0.65 + Math.cos(t * 17.3) * 0.35)) : 0.25;
          mouthG.style.transform = 'scaleY(' + sy.toFixed(2) + ')';
        }
        if (armR) {
          armR.style.transform = 'rotate(' + (Math.sin(t * 2.3) * (prop === 'phone' ? 2.8 : 6.5)).toFixed(2) + 'deg)';
        }
        if (armL) {
          armL.style.transform = 'rotate(' + (Math.cos(t * 1.9) * 4.5).toFixed(2) + 'deg)';
        }
      },
    }, 0);
    return host;
  }

  /**
   * 26. PIXEL-PERFECT DOM-LOCKED CURSOR GLIDE & CLICK (NEVER clicks empty space!)
   * Measures targetSel.getBoundingClientRect() relative to #root and glides a crisp SVG pointer
   * directly onto the exact center of the target button/card with click press + concentric ripple!
   */
  function animateCursorToTarget(targetSel, tl, atTime, opts) {
    if (!tl || !global.gsap) return null;
    const o = opts || {};
    const root = document.querySelector('#root') || document.body;
    const target = typeof targetSel === 'string' ? document.querySelector(targetSel) : targetSel;
    if (!root || !target) return null;

    const rRect = root.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    if (tRect.width < 2 || tRect.height < 2) return null;

    const scaleX = rRect.width > 0 ? (root.offsetWidth || rRect.width) / rRect.width : 1;
    const scaleY = rRect.height > 0 ? (root.offsetHeight || rRect.height) / rRect.height : 1;
    const tx = (tRect.left - rRect.left + tRect.width * (o.anchorX !== undefined ? o.anchorX : 0.5)) * scaleX;
    const ty = (tRect.top - rRect.top + tRect.height * (o.anchorY !== undefined ? o.anchorY : 0.5)) * scaleY;

    let cursor = root.querySelector('.kfx-smart-cursor');
    if (!cursor) {
      cursor = document.createElement('div');
      cursor.className = 'kfx-smart-cursor';
      cursor.style.cssText = 'position:absolute;left:0;top:0;width:36px;height:36px;pointer-events:none;z-index:95;transform-origin:4px 3px;opacity:0;';
      cursor.innerHTML = '<svg viewBox="0 0 32 32" width="36" height="36" style="display:block;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.35));"><path d="M4 3 L4 26 L10.5 20.5 L15.5 29 L19 27.2 L14.2 18.8 L22.5 18.5 Z" fill="#FFFFFF" stroke="#111827" stroke-width="2.2" stroke-linejoin="round"/></svg>';
      root.appendChild(cursor);
    }

    const ripple = document.createElement('div');
    ripple.style.cssText =
      'position:absolute;left:' + (tx - 24).toFixed(1) + 'px;top:' + (ty - 24).toFixed(1) +
      'px;width:48px;height:48px;border-radius:999px;border:3px solid ' + (o.rippleColor || '#38BDF8') +
      ';pointer-events:none;z-index:94;opacity:0;transform:scale(0.3);';
    root.appendChild(ripple);

    const t0 = Math.max(0.2, Number(atTime) || 1.2);
    const glideDur = Number(o.glideDuration) || 0.72;
    const startX = o.fromX !== undefined ? o.fromX : Math.min((root.offsetWidth || 1080) - 80, tx + 210);
    const startY = o.fromY !== undefined ? o.fromY : Math.min((root.offsetHeight || 1080) - 80, ty + 160);

    tl.fromTo(
      cursor,
      { x: startX, y: startY, opacity: 0, scale: 1.05 },
      { x: tx - 4, y: ty - 3, opacity: 1, scale: 1, duration: glideDur, ease: 'power3.inOut' },
      t0
    );
    const clickAt = t0 + glideDur + 0.06;
    tl.to(cursor, { scale: 0.82, duration: 0.1, ease: 'power2.in' }, clickAt);
    tl.to(cursor, { scale: 1, duration: 0.16, ease: 'back.out(2)' }, clickAt + 0.11);
    tl.to(target, { scale: 0.96, duration: 0.1, ease: 'power2.in' }, clickAt);
    tl.to(target, { scale: 1, duration: 0.2, ease: 'back.out(1.8)' }, clickAt + 0.11);
    tl.fromTo(
      ripple,
      { scale: 0.35, opacity: 0.95 },
      { scale: 2.1, opacity: 0, duration: 0.48, ease: 'power2.out' },
      clickAt + 0.04
    );
    if (o.fadeOut !== false) {
      tl.to(cursor, { opacity: 0, duration: 0.25, ease: 'power2.in' }, clickAt + 0.85);
    }
    return cursor;
  }

  /**
   * 27. CONTINUOUS BROADCAST STAGE MOTION (prevents frozen static slides between t=1s and end!)
   */
  function keepStageAlive(stageSel, tl, duration, opts) {
    const el = typeof stageSel === 'string' ? document.querySelector(stageSel) : stageSel;
    if (!el || !tl || !global.gsap) return null;
    const dur = Math.max(2, Number(duration) || 6);
    const o = opts || {};
    const endScale = o.scaleTo || 1.032;
    tl.fromTo(
      el,
      { scale: 1, y: 0 },
      { scale: endScale, y: o.driftY || -6, duration: dur, ease: 'none' },
      0
    );
    return el;
  }

  function brandLogoSvg(brandName, size) {
    var s = Number(size) || 44;
    var key = String(brandName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    var wrap = function (svgBody, bg) {
      return '<span style="display:inline-flex;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;border-radius:' + Math.round(s * 0.24) + 'px;background:' + bg + ';flex-shrink:0;">' + svgBody + '</span>';
    };
    if (key.indexOf('youtube') !== -1 || key === 'yt') {
      return wrap('<svg width="' + Math.round(s * 0.62) + '" height="' + Math.round(s * 0.62) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4L15.9 12l-6.3 3.6z"/></svg>', '#FF0000');
    }
    if (key.indexOf('instagram') !== -1 || key === 'ig') {
      return wrap('<svg width="' + Math.round(s * 0.58) + '" height="' + Math.round(s * 0.58) + '" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="#FFFFFF" stroke="none"/></svg>', 'linear-gradient(135deg,#F58529 0%,#DD2A7B 50%,#8134AF 100%)');
    }
    if (key.indexOf('facebook') !== -1 || key === 'fb') {
      return wrap('<svg width="' + Math.round(s * 0.6) + '" height="' + Math.round(s * 0.6) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>', '#1877F2');
    }
    if (key.indexOf('tiktok') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.58) + '" height="' + Math.round(s * 0.58) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/></svg>', '#0F0F12');
    }
    if (key.indexOf('netflix') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.55) + '" height="' + Math.round(s * 0.55) + '" viewBox="0 0 24 24"><path fill="#E50914" d="M5 2h4.2l5.6 13.4V2H19v20h-4.1L9.2 8.4V22H5V2z"/></svg>', '#141414');
    }
    if (key.indexOf('google') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.58) + '" height="' + Math.round(s * 0.58) + '" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.72.13-1.43.37-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>', '#FFFFFF');
    }
    if (key.indexOf('apple') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.56) + '" height="' + Math.round(s * 0.56) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M16.36 1.64a4.4 4.4 0 0 1-1.05 3.16 3.8 3.8 0 0 1-3 1.38 4.1 4.1 0 0 1 1.08-3.07A4.6 4.6 0 0 1 16.36 1.64zm3.54 14.56c-.45 1.04-.99 2-1.7 2.91-.83 1.06-1.56 1.6-2.32 1.6-.62 0-1.45-.41-2.4-.41-.98 0-1.84.42-2.48.42-.78 0-1.57-.58-2.44-1.69-1.35-1.74-2.38-4.42-2.38-6.97 0-4.1 2.66-6.27 5.27-6.27 1.39 0 2.55.91 3.42.91.83 0 2.13-.96 3.71-.96.61 0 2.75.06 4.18 2.12-.11.07-2.49 1.45-2.46 4.35.03 3.46 3.04 4.62 3.07 4.63-.03.09-.48 1.66-1.47 3.36z"/></svg>', '#111827');
    }
    if (key.indexOf('mcdonald') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.62) + '" height="' + Math.round(s * 0.62) + '" viewBox="0 0 24 24" fill="none" stroke="#FFC72C" stroke-width="2.7" stroke-linecap="round"><path d="M4 20C4 9 7.5 4 9.5 4s2.5 5 2.5 13c0-8 1-13 2.5-13S20 9 20 20"/></svg>', '#DA291C');
    }
    if (key.indexOf('whatsapp') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.58) + '" height="' + Math.round(s * 0.58) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.2 1.1-1.7 1.2-.5.1-1.1.1-1.8-.1a14 14 0 0 1-5.8-5.1c-.5-.7-.9-1.5-.9-2.3 0-.8.4-1.4.8-1.8.2-.2.5-.3.7-.3h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.4.5c-.1.2-.2.3-.1.5a7.4 7.4 0 0 0 3.1 2.8c.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.7.8c.2.1.4.3.4.5 0 .2 0 .7-.2 1.1z"/></svg>', '#25D366');
    }
    if (key.indexOf('stripe') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.54) + '" height="' + Math.round(s * 0.54) + '" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M13.5 9.2c0-.9.8-1.3 2-1.3 1.7 0 3.8.5 5.4 1.4V4.6A14.2 14.2 0 0 0 15.5 3.5c-4.4 0-7.4 2.3-7.4 6.1 0 6 8.3 5 8.3 7.6 0 1.1-1 1.4-2.3 1.4-2 0-4.5-.8-6.4-2v4.8c2.1.9 4.3 1.3 6.4 1.3 4.5 0 7.7-2.2 7.7-6.1 0-6.4-8.3-5.2-8.3-7.4z"/></svg>', '#635BFF');
    }
    if (key.indexOf('openai') !== -1 || key.indexOf('chatgpt') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.58) + '" height="' + Math.round(s * 0.58) + '" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>', '#10A37F');
    }
    if (key.indexOf('kashtrix') !== -1) {
      return wrap('<svg width="' + Math.round(s * 0.62) + '" height="' + Math.round(s * 0.62) + '" viewBox="0 0 42 32" fill="none"><path d="M2 8C10 8 13 24 21 24C29 24 32 8 40 8" stroke="#A78BFA" stroke-width="3" stroke-linecap="round"/><path d="M2 24C10 24 13 8 21 8C29 8 32 24 40 24" stroke="#F472B6" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="16" r="5" fill="#FFFFFF"/><polygon points="19.5,13.5 19.5,18.5 23.8,16" fill="#3B0764"/></svg>', '#2B0D3A');
    }
    var abbr = String(brandName || 'BR').slice(0, 2).toUpperCase();
    return wrap('<span style="color:#FFFFFF;font-weight:900;font-size:' + Math.round(s * 0.38) + 'px;font-family:Poppins,sans-serif;">' + abbr + '</span>', '#6D28D9');
  }

  const _rawKashtrixFX = {
    mulberry32: mulberry32,
    mountLucideIcons: mountLucideIcons,
    brandLogoSvg: brandLogoSvg,
    blurHighlight: blurHighlight,
    shatterType: shatterType,
    splitTextReveal: splitTextReveal,
    blurText: blurText,
    decryptedText: decryptedText,
    shinyText: shinyText,
    rotatingText: rotatingText,
    countUp: countUp,
    fallingText: fallingText,
    maskedLineReveal: maskedLineReveal,
    drawRuleLine: drawRuleLine,
    clipReveal: clipReveal,
    mountGradientBlobCanvas: mountGradientBlobCanvas,
    createThreeUIFiberStage: createThreeUIFiberStage,
    splitHorizonReveal: splitHorizonReveal,
    wordWavePopUp: wordWavePopUp,
    linePopUpStack: linePopUpStack,
    kineticWordBeat: kineticWordBeat,
    animateSvgMotion: animateSvgMotion,
    applyCameraMotion: applyCameraMotion,
    mountCustomThreeScene: mountCustomThreeScene,
    build3DWorld: build3DWorld,
    build2DStoryStage: build2DStoryStage,
    mountMascotHost: mountMascotHost,
    mount2DCharacter: mount2DCharacter,
    animateCursorToTarget: animateCursorToTarget,
    keepStageAlive: keepStageAlive,
    ambientMotionLayer: ambientMotionLayer,
    flickerLight: flickerLight,
    animateCharacterRig: animateCharacterRig,
    audioWaveformSvg: audioWaveformSvg,
    auroraBackdrop: auroraBackdrop,
    dotGridRipple: dotGridRipple,
    circularTextOrbit: circularTextOrbit,
    spotlightCard: spotlightCard,
    marqueeRibbon: marqueeRibbon,
  };

  // Global Defensive Boundary: NEVER let any helper exception crash a scene script before window.__timelines registers!
  const _safeKashtrixFX = {};
  Object.keys(_rawKashtrixFX).forEach(function (key) {
    const fn = _rawKashtrixFX[key];
    _safeKashtrixFX[key] = typeof fn === 'function'
      ? function () {
          try {
            return fn.apply(this, arguments);
          } catch (err) {
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('[KashtrixFX.' + key + '] recovered:', err && err.message ? err.message : err);
            }
            return null;
          }
        }
      : fn;
  });

  global.KashtrixFX = _safeKashtrixFX;
})(window);
`;
