// Service worker: mÃ¡Â»Å¸ app TÃ¡Â»Â¨C THÃƒÅ’ tÃ¡Â»Â« bÃ¡Â»â„¢ nhÃ¡Â»â€º mÃƒÂ¡y, tÃ¡ÂºÂ£i bÃ¡ÂºÂ£n mÃ¡Â»â€ºi Ã¡Â»Å¸ nÃ¡Â»Ân, bÃƒÂ¡o khi cÃƒÂ³ bÃ¡ÂºÂ£n mÃ¡Â»â€ºi,
// vÃƒÂ  nhÃ¡ÂºÂ­n THÃƒâ€NG BÃƒÂO Ã„ÂÃ¡ÂºÂ¨Y (Firebase Cloud Messaging) kÃ¡Â»Æ’ cÃ¡ÂºÂ£ khi app Ã„â€˜ang Ã„â€˜ÃƒÂ³ng.
var VERSION = "v96";
var SHELL = "shell-" + VERSION;
var STATIC = "static-" + VERSION;
// P5.3: bá» 3 áº£nh banner (~300 KB) khá»i danh sÃ¡ch cÃ i sáºµn â€” chÃºng náº±m dÆ°á»›i mÃ n
// hÃ¬nh Ä‘áº§u vÃ  váº«n Ä‘Æ°á»£c tá»± lÆ°u vÃ o cache khi xem (nhÃ¡nh fetch cÃ¹ng origin bÃªn dÆ°á»›i).
// Nhá» váº­y má»—i láº§n ra báº£n má»›i, bÆ°á»›c cÃ i SW nháº¹ vÃ  nhanh hÆ¡n.
var SHELL_FILES = ["./", "index.html", "tailwind.css", "config.js", "pv-domain.js", "gas-shim.js", "push.js", "ux-boost.js", "ux-boost.css", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/hill-v2.png", "icons/hill-community.png",
  "vendor/jsqr.js", "vendor/qrcode-generator.js"];
var CDN_HOSTS = ["cdnjs.cloudflare.com", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];
var daBao = false;

// ---------- ThÃƒÂ´ng bÃƒÂ¡o Ã„â€˜Ã¡ÂºÂ©y ----------
// importScripts lÃ¡Â»â€”i (chÃ†Â°a cÃƒÂ³ file cÃ¡ÂºÂ¥u hÃƒÂ¬nh / mÃ¡ÂºÂ¥t mÃ¡ÂºÂ¡ng lÃƒÂºc cÃƒÂ i) thÃƒÂ¬ bÃ¡Â»Â qua, phÃ¡ÂºÂ§n cÃƒÂ²n lÃ¡ÂºÂ¡i cÃ¡Â»Â§a app vÃ¡ÂºÂ«n chÃ¡ÂºÂ¡y.
try { importScripts("push-config.js", "firebase-app-compat.js", "firebase-messaging-compat.js"); } catch (e) {}

function hienThongBao(d) {
  d = d || {};
  return self.registration.showNotification(d.title || "XÃ¡Â»Â© Ã„ÂoÃƒÂ n", {
    body: d.body || "",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    lang: "vi",
    data: { mo: d.mo || "" }
  });
}
try {
  var c = self.FIREBASE_CONFIG;
  if (self.firebase && c && c.apiKey && !/DAN_VAO/i.test(JSON.stringify(c))) {
    firebase.initializeApp(c);
    // Tin gÃ¡Â»Â­i dÃ¡ÂºÂ¡ng "data": tÃ¡Â»Â± hiÃ¡Â»Æ’n thÃ¡Â»â€¹ Ã¡Â»Å¸ Ã„â€˜ÃƒÂ¢y khi khÃƒÂ´ng cÃƒÂ³ cÃ¡Â»Â­a sÃ¡Â»â€¢ app nÃƒÂ o Ã„â€˜ang Ã„â€˜Ã†Â°Ã¡Â»Â£c nhÃƒÂ¬n
    firebase.messaging().onBackgroundMessage(function (payload) { return hienThongBao((payload && payload.data) || {}); });
  }
} catch (e) {}

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var mo = (e.notification.data && e.notification.data.mo) || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      if ("focus" in cs[i]) { cs[i].postMessage({ type: "mo-man-hinh", mo: mo }); return cs[i].focus(); }
    }
    return self.clients.openWindow("./index.html" + (mo ? "?mo=" + encodeURIComponent(mo) : ""));
  }));
});

// ---------- Cache / cÃ¡ÂºÂ­p nhÃ¡ÂºÂ­t ----------
// BÃ¡ÂºÂ£n mÃ¡Â»â€ºi cÃƒÂ i xong sÃ¡ÂºÂ½ Ã¡Â»Å¾ TRÃ¡ÂºÂ NG THÃƒÂI CHÃ¡Â»Å“, khÃƒÂ´ng tÃ¡Â»Â± chiÃ¡ÂºÂ¿m quyÃ¡Â»Ân: app hiÃ¡Â»â€¡n thÃ¡ÂºÂ» nhÃ¡ÂºÂ¯c,
// ngÃ†Â°Ã¡Â»Âi dÃƒÂ¹ng bÃ¡ÂºÂ¥m "CÃ¡ÂºÂ­p nhÃ¡ÂºÂ­t ngay" thÃƒÂ¬ gÃ¡Â»Â­i SKIP_WAITING -> kÃƒÂ­ch hoÃ¡ÂºÂ¡t -> trang tÃ¡Â»Â± tÃ¡ÂºÂ£i lÃ¡ÂºÂ¡i.
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) {
    return c.addAll(SHELL_FILES);
  }).then(function () {
    // BÃƒÂ¡o cho trang Ã„â€˜ang mÃ¡Â»Å¸ biÃ¡ÂºÂ¿t Ã„â€˜ÃƒÂ£ cÃƒÂ³ bÃ¡ÂºÂ£n mÃ¡Â»â€ºi (kÃ¡Â»Æ’ cÃ¡ÂºÂ£ khi trang bÃ¡Â»Â lÃ¡Â»Â¡ sÃ¡Â»Â± kiÃ¡Â»â€¡n updatefound)
    return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
      cs.forEach(function (c) { c.postMessage({ type: "update-ready" }); });
    });
  }));
});

// Trang gÃ¡Â»Âi khi ngÃ†Â°Ã¡Â»Âi dÃƒÂ¹ng bÃ¡ÂºÂ¥m "CÃ¡ÂºÂ­p nhÃ¡ÂºÂ­t ngay"
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== SHELL && k !== STATIC; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function dau(res) {
  return res ? (res.headers.get("etag") || res.headers.get("last-modified") || res.headers.get("content-length")) : null;
}
function baoCoBanMoi() {
  if (daBao) return;
  daBao = true;
  self.clients.matchAll().then(function (cs) { cs.forEach(function (c) { c.postMessage({ type: "update-ready" }); }); });
}

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;                       // POST tÃ¡Â»â€ºi Apps Script: khÃƒÂ´ng Ã„â€˜Ã¡Â»Â¥ng vÃƒÂ o
  if (url.hostname.indexOf("google.com") !== -1 && url.pathname.indexOf("/macros/") === 0) return;
  // LÃ¡Â»â€ºp Ã„â€˜Ã¡Â»â€¡m /api/gas: luÃƒÂ´n ra mÃ¡ÂºÂ¡ng, KHÃƒâ€NG lÃ†Â°u vÃƒÂ o cache cÃ¡Â»Â§a app (cÃ¡ÂºÂ§n dÃ¡Â»Â¯ liÃ¡Â»â€¡u tÃ†Â°Ã†Â¡i)
  if (url.origin === location.origin && url.pathname.indexOf("/api/") === 0) return;

  if (url.origin === location.origin) {                   // file cÃ¡Â»Â§a app: trÃ¡ÂºÂ£ bÃ¡ÂºÂ£n cache NGAY, cÃ¡ÂºÂ­p nhÃ¡ÂºÂ­t ngÃ¡ÂºÂ§m
    // MÃ¡Â»Å¸ app tÃ¡Â»Â« thÃƒÂ´ng bÃƒÂ¡o cÃƒÂ³ dÃ¡ÂºÂ¡ng index.html?mo=don -> dÃƒÂ¹ng chung 1 bÃ¡ÂºÂ£n cache vÃ¡Â»â€ºi index.html
    var key = (req.mode === "navigate" && url.search) ? new Request(url.origin + url.pathname) : req;
    e.respondWith(caches.open(SHELL).then(function (cache) {
      return cache.match(key).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            var cu = dau(hit), moi = dau(res);
            cache.put(key, res.clone());
            if (hit && cu && moi && cu !== moi) baoCoBanMoi();
          }
          return res;
        }).catch(function () { return hit || cache.match("index.html"); });
        return hit || net;
      });
    }));
    return;
  }

  if (CDN_HOSTS.indexOf(url.hostname) !== -1) {           // thÃ†Â° viÃ¡Â»â€¡n/font: cache trÃ†Â°Ã¡Â»â€ºc, cÃ¡ÂºÂ­p nhÃ¡ÂºÂ­t ngÃ¡ÂºÂ§m
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(STATIC).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    }));
  }
});
