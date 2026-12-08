/* ux-boost.js — tăng tương tác: ripple, hiệu ứng điểm danh, điểm/cấp/huy hiệu (lưu trên máy).
   Không đổi DTO/luồng cũ: chỉ bọc (wrap) hàm có sẵn và thêm thẻ vào trang chủ. */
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

  // ---------- Âm thanh / rung ----------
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

  // ---------- Confetti (canvas riêng, tự dọn) ----------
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

  // ---------- Ripple + nhấn ----------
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

  // ---------- Điểm / cấp / huy hiệu ----------
  var CAP = [0, 50, 120, 220, 350, 520, 750, 1050, 1400, 1800];
  var HH = [
    { id: "dau", ico: "🌱", ten: "Lần quét đầu tiên", ok: function () { return S.tong >= 1; } },
    { id: "m10", ico: "⭐", ten: "10 lần điểm danh", ok: function () { return S.tong >= 10; } },
    { id: "c3", ico: "🔥", ten: "Chuỗi 3 ngày", ok: function () { return S.chuoi >= 3; } },
    { id: "c7", ico: "🏅", ten: "Chuỗi 7 ngày", ok: function () { return S.chuoi >= 7; } },
    { id: "m50", ico: "🏆", ten: "50 lần điểm danh", ok: function () { return S.tong >= 50; } },
    { id: "d500", ico: "👑", ten: "500 điểm", ok: function () { return S.diem >= 500; } }
  ];
  function cap() { var l = 0; CAP.forEach(function (m, i) { if (S.diem >= m) l = i; }); return l; }
  function homNay() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function hqua() { var d = new Date(Date.now() - 864e5); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  function cong(diemCong) {
    var capCu = cap(), daCo = (S.hh || []).slice(), nay = homNay();
    if (S.ngay !== nay) { S.chuoi = (S.ngay === hqua()) ? S.chuoi + 1 : 1; S.ngay = nay; diemCong += (S.chuoi > 1 ? 2 : 0); }
    S.diem += diemCong; S.tong += 1;
    S.hh = HH.filter(function (b) { return b.ok(); }).map(function (b) { return b.id; });
    var moi = HH.filter(function (b) { return S.hh.indexOf(b.id) >= 0 && daCo.indexOf(b.id) < 0; });
    save(S);
    veThe();
    var msg = "+" + diemCong + " điểm";
    if (cap() > capCu) { msg += " — Lên cấp " + (cap() + 1) + "!"; confetti(130); tone([523, 659, 784, 1047], .12); }
    else if (moi.length) { msg += " — Huy hiệu mới " + moi[0].ico + " " + moi[0].ten; confetti(90); tone([523, 784], .12); }
    if (typeof window.showToast === "function") window.showToast(msg, "success");
  }

  // ---------- Thẻ "Hành trình" trên trang chủ ----------
  function veThe() {
    var home = document.getElementById("home");
    if (!home) return;
    var card = document.getElementById("ux-quest");
    if (!card) {
      var grid = home.querySelector(".func-grid");
      if (!grid) return;
      card = document.createElement("div"); card.id = "ux-quest"; card.className = "ux-quest";
      grid.parentNode.insertBefore(card, grid.nextSibling);
    }
    var l = cap(), tu = CAP[l], den = CAP[l + 1] || (CAP[l] + 500);
    var pct = Math.min(100, Math.round((S.diem - tu) / (den - tu) * 100));
    var bs = HH.map(function (b) {
      var on = (S.hh || []).indexOf(b.id) >= 0;
      return '<span class="ux-badge' + (on ? "" : " off") + '" title="' + b.ten + '">' + b.ico + "</span>";
    }).join("");
    card.innerHTML =
      '<div class="ux-quest-top"><div class="ux-lvl">' + (l + 1) + "</div><div style=\"flex:1\">" +
      "<h4>Hành trình của tôi</h4><small>" + S.diem + ' điểm · <span class="ux-streak">🔥 ' + S.chuoi + " ngày liên tiếp</span></small>" +
      '<div class="ux-bar"><i style="width:0"></i></div></div></div><div class="ux-badges">' + bs + "</div>" +
      '<small style="display:block;margin-top:8px;opacity:.7">Điểm tích lũy khi điểm danh QR thành công (lưu trên thiết bị này).</small>';
    var bar = card.querySelector(".ux-bar > i");
    requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = pct + "%"; }); });
  }

  // ---------- Xuất hiện lần lượt cho lưới chức năng ----------
  function stagger() {
    if (reduce) return;
    document.querySelectorAll("#home .func-item").forEach(function (el, i) {
      el.classList.remove("ux-stagger"); void el.offsetWidth;
      el.style.animationDelay = (i * 45) + "ms"; el.classList.add("ux-stagger");
    });
  }

  // ---------- Bọc hàm có sẵn (an toàn nếu chưa tồn tại) ----------
  function wrap(name, fn) {
    var o = window[name];
    if (typeof o !== "function" || o.__ux) return false;
    var w = function () { var r = o.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) {} return r; };
    w.__ux = true; window[name] = w; return true;
  }
  function installWraps() {
    var a = wrap("ddqrHienKetQua", function (loai) {
      var card = document.getElementById("ddqr-ketqua-card");
      if (loai === "thanhlay") { rung([30, 50, 30]); tone([660, 880], .09); confetti(60); if (card) { card.classList.remove("ux-pop"); void card.offsetWidth; card.classList.add("ux-pop"); } cong(10); }
      else if (loai === "loi") { rung([60, 40, 60]); tone([220, 180], .12); if (card) { card.classList.remove("ux-shake"); void card.offsetWidth; card.classList.add("ux-shake"); } }
      else if (loai === "dagui") { rung(20); }
    });
    wrap("showPage", function (id) { if (id === "home") { stagger(); veThe(); } });
    return a;
  }

  // ---------- Mục bật/tắt âm trong menu Cài đặt ----------
  function nutAm() {
    var menu = document.getElementById("settingsDropdown");
    if (!menu || document.getElementById("menu-ux-sound")) return;
    var it = document.createElement("div");
    it.id = "menu-ux-sound";
    function ve() { it.innerHTML = '<i class="fas ' + (S.amThanh ? "fa-volume-high" : "fa-volume-xmark") + '"></i> ' + (S.amThanh ? "Tắt âm thanh phản hồi" : "Bật âm thanh phản hồi"); }
    it.addEventListener("click", function () { S.amThanh = !S.amThanh; save(S); ve(); tone([700], .08); });
    ve();
    var dark = menu.querySelector("#menu-dark-label");
    var ref = dark && dark.parentNode;
    if (ref && ref.nextSibling) menu.insertBefore(it, ref.nextSibling); else menu.appendChild(it);
  }

  function khoiTao() {
    nutAm(); veThe(); stagger();
    var n = 0, t = setInterval(function () { // các hàm được khai báo trong script inline sau khi file này nạp
      n++; if (installWraps() || n > 40) { clearInterval(t); }
      if (document.getElementById("home") && !document.getElementById("ux-quest")) veThe();
    }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", khoiTao); else khoiTao();
  window.XDUX = { confetti: confetti, tone: tone, cong: cong };
})();
