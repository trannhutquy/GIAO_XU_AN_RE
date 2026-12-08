/* ux-boost.js â€” tÄƒng tÆ°Æ¡ng tÃ¡c: ripple, hiá»‡u á»©ng Ä‘iá»ƒm danh.
   KhÃ´ng Ä‘á»•i DTO/luá»“ng cÅ©: chá»‰ bá»c (wrap) hÃ m cÃ³ sáºµn vÃ  thÃªm tháº» vÃ o trang chá»§. */
(function () {
  "use strict";
  var KEY = "xd_ux_v1";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var S = load();
  if (S.diem == null) S.diem = 0;
  if (S.chuoi == null) S.chuoi = 0;
  if (S.tong == null) S.tong = 0;
  if (S.amThanh == null) S.amThanh = true;
  if (!S.ngay) S.ngay = "";

  // ---------- Ã‚m thanh / rung ----------
  var ac;
  function tone(freqs, dur) {
    if (!S.amThanh) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var t = ac.currentTime;
      freqs.forEach(function (f, i) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * dur);
        g.gain.exponentialRampToValueAtTime(0.18, t + i * dur + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * dur + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(t + i * dur); o.stop(t + i * dur + dur + 0.02);
      });
    } catch (e) {}
  }
  function rung(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  // ---------- Confetti (canvas riÃªng, tá»± dá»n) ----------
  function confetti(n) {
    if (reduce) return;
    var c = document.getElementById("ux-fx");
    if (!c) { c = document.createElement("canvas"); c.id = "ux-fx"; document.body.appendChild(c); }
    c.width = innerWidth; c.height = innerHeight;
    var ctx = c.getContext("2d"), cols = ["#ffca28", "#ef6c00", "#43a047", "#1e88e5", "#e91e63", "#8e24aa"];
    var ps = [];
    for (var i = 0; i < (n || 70); i++) {
      ps.push({ x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3,
        s: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length], l: 1 });
    }
    (function step() {
      ctx.clearRect(0, 0, c.width, c.height);
      var alive = false;
      ps.forEach(function (p) {
        p.vy += .32; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.l -= .011;
        if (p.l > 0 && p.y < c.height + 20) {
          alive = true; ctx.save(); ctx.globalAlpha = Math.max(p.l, 0); ctx.translate(p.x, p.y); ctx.rotate(p.r);
          ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore();
        }
      });
      if (alive) requestAnimationFrame(step); else c.remove();
    })();
  }

  // ---------- Ripple + nháº¥n ----------
  document.addEventListener("pointerdown", function (e) {
    var el = e.target.closest && e.target.closest(".nav-item, .func-item, button, .btn, .ux-press");
    if (!el || reduce) return;
    if (!el.classList.contains("ux-rip-host")) {
      var pos = getComputedStyle(el).position;
      if (pos === "static") el.style.position = "relative";
      el.classList.add("ux-rip-host");
    }
    var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    var s = document.createElement("span");
    s.className = "ux-rip";
    s.style.cssText = "width:" + d + "px;height:" + d + "px;left:" + (e.clientX - r.left - d / 2) + "px;top:" + (e.clientY - r.top - d / 2) + "px";
    el.appendChild(s);
    setTimeout(function () { s.remove(); }, 600);
    rung(6);
  }, { passive: true });

  // ---------- Xuáº¥t hiá»‡n láº§n lÆ°á»£t cho lÆ°á»›i chá»©c nÄƒng ----------
  function stagger() {
    if (reduce) return;
    document.querySelectorAll("#home .func-item").forEach(function (el, i) {
      el.classList.remove("ux-stagger"); void el.offsetWidth;
      el.style.animationDelay = (i * 45) + "ms"; el.classList.add("ux-stagger");
    });
  }

  // ---------- Bá»c hÃ m cÃ³ sáºµn (an toÃ n náº¿u chÆ°a tá»“n táº¡i) ----------
  function wrap(name, fn) {
    var o = window[name];
    if (typeof o !== "function" || o.__ux) return false;
    var w = function () { var r = o.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) {} return r; };
    w.__ux = true; window[name] = w; return true;
  }
  function installWraps() {
    var a = wrap("ddqrHienKetQua", function (loai) {
      var card = document.getElementById("ddqr-ketqua-card");
      if (loai === "thanhlay") { rung([30, 50, 30]); tone([660, 880], .09); confetti(60); if (card) { card.classList.remove("ux-pop"); void card.offsetWidth; card.classList.add("ux-pop"); } }
      else if (loai === "loi") { rung([60, 40, 60]); tone([220, 180], .12); if (card) { card.classList.remove("ux-shake"); void card.offsetWidth; card.classList.add("ux-shake"); } }
      else if (loai === "dagui") { rung(20); }
    });
    wrap("showPage", function (id) { if (id === "home") stagger(); });
    return a;
  }

  // ---------- Má»¥c báº­t/táº¯t Ã¢m trong menu CÃ i Ä‘áº·t ----------
  function nutAm() {
    var menu = document.getElementById("settingsDropdown");
    if (!menu || document.getElementById("menu-ux-sound")) return;
    var it = document.createElement("div");
    it.id = "menu-ux-sound";
    function ve() { it.innerHTML = '<i class="fas ' + (S.amThanh ? "fa-volume-high" : "fa-volume-xmark") + '"></i> ' + (S.amThanh ? "Táº¯t Ã¢m thanh pháº£n há»“i" : "Báº­t Ã¢m thanh pháº£n há»“i"); }
    it.addEventListener("click", function () { S.amThanh = !S.amThanh; save(S); ve(); tone([700], .08); });
    ve();
    var dark = menu.querySelector("#menu-dark-label");
    var ref = dark && dark.parentNode;
    if (ref && ref.nextSibling) menu.insertBefore(it, ref.nextSibling); else menu.appendChild(it);
  }

  function khoiTao() {
    nutAm(); stagger();
    var n = 0, t = setInterval(function () { // cÃ¡c hÃ m Ä‘Æ°á»£c khai bÃ¡o trong script inline sau khi file nÃ y náº¡p
      n++; if (installWraps() || n > 40) { clearInterval(t); }
    }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", khoiTao); else khoiTao();
  window.XDUX = { confetti: confetti, tone: tone };
})();
