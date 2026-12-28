/* ==========================================================================
 * CHATBOT TRA CỨU WIKIPEDIA: GIÁO XỨ & XỨ ĐOÀN THÁNH ANRÊ
 * - Chạy 100% phía trình duyệt (không cần API key, không gửi câu hỏi lên server).
 * - Nguồn: đúng 2 trang Wikipedia do anh/chị cấu hình bên dưới.
 * - Dùng ngay từ bản wiki lưu sẵn (window.XD_WIKI_FALLBACK trong wiki-data.js),
 *   tự tải bản mới từ Wikipedia API khi online (cache localStorage 24 giờ).
 * ========================================================================== */
(function () {
  "use strict";

  var SOURCES = [
    {
      title: "Giáo xứ Thánh Anrê",
      url: "https://vi.wikipedia.org/wiki/Gi%C3%A1o_x%E1%BB%A9_Th%C3%A1nh_Anr%C3%AA"
    },
    {
      title: "Xứ đoàn Thánh Anrê",
      url: "https://vi.wikipedia.org/wiki/X%E1%BB%A9_%C4%91o%C3%A0n_Th%C3%A1nh_Anr%C3%AA"
    }
  ];

  // ---------- Tiện ích chuỗi / tiếng Việt ----------
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function padNorm(s) { return " " + norm(s) + " "; }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function splitTopLevel(s, sep) {
    var out = [], cur = "", depthB = 0, depthS = 0;
    for (var i = 0; i < s.length; i++) {
      var two = s.substr(i, 2);
      if (two === "{{") { depthB++; cur += two; i++; continue; }
      if (two === "}}") { if (depthB > 0) depthB--; cur += two; i++; continue; }
      if (two === "[[") { depthS++; cur += two; i++; continue; }
      if (two === "]]") { if (depthS > 0) depthS--; cur += two; i++; continue; }
      if (s[i] === sep && depthB === 0 && depthS === 0) { out.push(cur); cur = ""; }
      else cur += s[i];
    }
    out.push(cur);
    return out;
  }

  function stripTemplates(s) {
    var out = "", i = 0;
    while (i < s.length) {
      if (s.substr(i, 2) === "{{") {
        var depth = 1, j = i + 2;
        while (j < s.length && depth > 0) {
          if (s.substr(j, 2) === "{{") { depth++; j += 2; }
          else if (s.substr(j, 2) === "}}") { depth--; j += 2; }
          else j++;
        }
        var inner = s.slice(i + 2, j - 2);
        var parts = splitTopLevel(inner, "|");
        var nm = norm(parts[0] || "");
        if (nm === "start date") {
          var p1 = parts.length > 1 ? parts[1] : "";
          out += " " + cleanInline(p1) + " ";
        } else if (nm === "ndash" || nm === "endash") {
          out += "–";
        }
        i = j;
      } else {
        out += s[i++];
      }
    }
    return out;
  }

  function cleanInline(s) {
    var t = String(s || "");
    t = t.replace(/<!--[\s\S]*?-->/g, "");
    t = t.replace(/<ref\b[^>]*\/>/gi, "");
    t = t.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, "");
    t = t.replace(/<br\s*\/?>/gi, "; ");
    t = t.replace(/<\/?[a-z][^>]*>/gi, "");
    // Liên kết ngoài [https://... nhãn]
    t = t.replace(/\[(https?:\/\/[^\s\]]+)(?:\s+([^\]]+))?\]/g, function (_, u, label) {
      return label ? label.trim() : u;
    });
    // Liên kết tập tin / hình ảnh: chỉ giữ chú thích (bỏ tùy chọn nhỏ, phải, 260px...)
    t = t.replace(/\[\[(?:tập tin|file|hình|image):([^\]]*)\]\]/gi, function (_, inner) {
      var parts = inner.split("|").map(function (x) { return x.trim(); });
      var opts = /^(nhỏ|trái|phải|giữa|thumb|thumbnail|frame|khung|frameless|border|\d+\s*px|alt=|upright)/i;
      var caps = parts.filter(function (x, i) { return i > 0 && x && !opts.test(x); });
      return caps.length ? " " + caps[caps.length - 1] + " " : " ";
    });
    // Liên kết trong [[a|b]] / [[a|b|c]] / [[a]]
    var prev;
    do {
      prev = t;
      t = t.replace(/\[\[([^\[\]]+)\]\]/g, function (_, inner) {
        var parts = inner.split("|");
        return parts.length > 1 ? parts[parts.length - 1] : parts[0];
      });
    } while (t !== prev && /\[\[/.test(t));
    t = stripTemplates(t);
    t = t.replace(/'''/g, "").replace(/''/g, "");
    t = t.replace(/\s*;\s*;\s*/g, "; ").replace(/;\s*$/g, "");
    t = t.replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ");
    t = t.replace(/\s+([,.;:])/g, "$1").replace(/([(\[])\s+/g, "$1").replace(/\s+([)\]])/g, "$1");
    return t.trim();
  }

  function sectionAnchor(name) {
    return String(name || "").trim().replace(/\s+/g, "_");
  }

  function wikiSectionUrl(pageUrl, sectionName) {
    if (!sectionName) return pageUrl;
    return pageUrl + "#" + encodeURIComponent(sectionAnchor(sectionName));
  }

  // ---------- Phân tích wikitext thành các khối tri thức ----------
  var INFOBOX_LABELS = {
    name: "Tên", location: "Địa điểm", country: "Quốc gia",
    denomination: "Giáo hội", province: "Giáo tỉnh", diocese: "Giáo phận",
    deanery: "Giáo hạt", priest: "Linh mục phụ trách",
    "founded date": "Ngày thành lập", "founded_date": "Ngày thành lập", groundbreaking: "Khởi công xây dựng",
    "completed date": "Hoàn thành, khánh thành", "completed_date": "Hoàn thành, khánh thành"
  };
  var INFOBOX_SKIP = { image: 1, caption: 1, hinh: 1, "co hinh": 1, "chu thich": 1, website: 1 };

  function extractInfobox(wikitext) {
    // Tìm khối infobox đầu tiên (bỏ qua các thẻ như {{db-reason}}, {{Infobox...}} lạm dụng nếu có)
    var start = -1, searchFrom = 0;
    for (var attempt = 0; attempt < 6; attempt++) {
      var cand = wikitext.indexOf("{{", searchFrom);
      if (cand < 0 || cand > 600) return { items: [], rawText: "" };
      var d = 0, closeAt = -1;
      for (var p = cand; p < wikitext.length - 1; p++) {
        var tw = wikitext.substr(p, 2);
        if (tw === "{{") { d++; p++; }
        else if (tw === "}}") { d--; p++; if (d === 0) { closeAt = p + 1; break; } }
      }
      if (closeAt < 0) return { items: [], rawText: "" };
      var blkName = norm(splitTopLevel(wikitext.slice(cand + 2, closeAt - 2), "|")[0] || "");
      if (blkName.indexOf("thong tin") === 0 || blkName.indexOf("infobox") === 0) { start = cand; break; }
      searchFrom = closeAt;
    }
    if (start < 0) return { items: [], rawText: "" };

    var depth = 0, end = -1;
    for (var i = start; i < wikitext.length - 1; i++) {
      var two = wikitext.substr(i, 2);
      if (two === "{{") { depth++; i++; }
      else if (two === "}}") {
        depth--; i++;
        if (depth === 0) { end = i + 1; break; }
      }
    }
    if (end < 0) return { items: [], rawText: "" };

    var inner = wikitext.slice(start + 2, end - 2);
    var parts = splitTopLevel(inner, "|");
    var boxName = norm(parts[0] || "");
    if (boxName.indexOf("thong tin") !== 0 && boxName.indexOf("infobox") !== 0) return { items: [], rawText: "" };

    var kv = {};
    parts.slice(1).forEach(function (p) {
      var eq = p.indexOf("=");
      if (eq < 0) return;
      var k = norm(p.slice(0, eq));
      var v = cleanInline(p.slice(eq + 1));
      if (!v || INFOBOX_SKIP[k]) return;
      kv[k] = v;
    });

    var items = [], used = {};
    // Ghép chức danh lãnh đạo + tên lãnh đạo
    Object.keys(kv).forEach(function (k) {
      var m = /^chuc danh lanh dao( \d+)?$/.exec(k);
      if (m) {
        var suffix = m[1] || "";
        var nameKey = "ten lanh dao" + suffix;
        var label = kv[k];
        var val = kv[nameKey] || "";
        used[k] = true; if (val) used[nameKey] = true;
        items.push({ label: label, value: val, text: val ? (label + ": " + val) : label });
      }
    });
    parts.slice(1).forEach(function (p) {
      var eq = p.indexOf("=");
      if (eq < 0) return;
      var rawKey = p.slice(0, eq).trim();
      var k = norm(rawKey);
      if (used[k] || kv[k] === undefined) return;
      used[k] = true;
      var label = INFOBOX_LABELS[k] || rawKey;
      label = label.charAt(0).toUpperCase() + label.slice(1);
      items.push({ label: label, value: kv[k], text: label + ": " + kv[k] });
    });
    return { items: items, rawText: items.map(function (x) { return x.text; }).join("\n") };
  }

  function shortHeader(h) {
    var n = norm(h);
    if (n === "thong tin va ghi chu") return "Ghi chú";
    if (n === "dieu phoi & noi dung chinh" || n === "dieu phoi noi dung chinh") return "Nội dung";
    return h;
  }

  function parseTable(tableLines) {
    var rawRows = [], cur = [];
    tableLines.forEach(function (line) {
      if (/^\|-/.test(line)) { if (cur.length) rawRows.push(cur); cur = []; }
      else if (/^\{\|/.test(line) || /^\|\}/.test(line)) { return; }
      else cur.push(line);
    });
    if (cur.length) rawRows.push(cur);
    if (!rawRows.length) return null;

    var headers = [], headerIdx = -1;
    rawRows.forEach(function (lines, idx) {
      var joined = lines.join("\n").trim();
      if (headerIdx < 0 && /^!/.test(joined)) {
        headerIdx = idx;
        headers = joined.replace(/^!+/, "").split(/\s*!!\s*|\n\s*!+\s*/).map(function (h) {
          h = h.replace(/^[^|]*\|\s*/, function (m) { return m.indexOf("=") !== -1 ? "" : m; });
          return cleanInline(h);
        });
      }
    });

    var carry = [];
    var rows = [];
    rawRows.forEach(function (lines, idx) {
      if (idx === headerIdx) return;
      var s = lines.join("\n").replace(/^\s+/, "");
      if (!/^(\||!)/.test(s)) return;
      if (s[0] === "|") s = s.slice(1);
      s = s.replace(/\r?\n\s*\|(?!\})/g, "||").replace(/\r?\n\s*!/g, "||");
      var rawCells = s.split("||");
      var parsed = rawCells.map(function (c) {
        var pipe = c.indexOf("|");
        var attrs = "", val = c;
        if (pipe !== -1 && c.slice(0, pipe).indexOf("=") !== -1) {
          attrs = c.slice(0, pipe);
          val = c.slice(pipe + 1);
        }
        var m = /rowspan\s*=\s*"?(\d+)"?/i.exec(attrs);
        return { val: cleanInline(val), rs: m ? parseInt(m[1], 10) : 1 };
      });

      var out = {}, col = 0, nextCarry = {};
      Object.keys(carry).forEach(function (k) {
        var c = carry[k];
        out[k] = c.val;
        if (c.remaining > 1) nextCarry[k] = { val: c.val, remaining: c.remaining - 1 };
      });
      parsed.forEach(function (cell) {
        while (carry[col]) col++;
        out[col] = cell.val;
        if (cell.rs > 1) nextCarry[col] = { val: cell.val, remaining: cell.rs - 1 };
        col++;
      });
      carry = nextCarry;

      var maxCol = Math.max(headers.length, Object.keys(out).length ? Math.max.apply(null, Object.keys(out).map(Number)) + 1 : 0);
      var pairs = [], stt = "";
      for (var c = 0; c < maxCol; c++) {
        var h = headers[c] || "";
        var v = out[c] || "";
        if (!v) continue;
        if (norm(h) === "stt") { stt = v; continue; }
        pairs.push({ h: h, v: v });
      }
      if (!pairs.length) return;
      var disp, pretty;
      var getByH = function (name) {
        var target = norm(name);
        for (var pi = 0; pi < pairs.length; pi++) {
          if (norm(pairs[pi].h) === target || norm(shortHeader(pairs[pi].h)) === target) return pairs[pi].v;
        }
        return "";
      };
      var roleV = getByH("Chức vụ"), personV = getByH("Nhân sự phụ trách"), buPhan = getByH("Bộ phận");
      var lmV = getByH("Linh mục"), gdV = getByH("Giai đoạn"), gcV = getByH("Ghi chú");
      var skV = getByH("Sự kiện"), tgV = getByH("Thời gian"), ndV = getByH("Nội dung");
      tgV = tgV || getByH("Thời gian") || (pairs[0] && pairs[0].v) || "";
      if (!ndV && skV && pairs.length >= 3) ndV = pairs[pairs.length - 1].v;
      if (roleV && personV) {
        disp = buPhan + " — " + roleV + ": " + personV;
        pretty = roleV + ": " + personV;
      } else if (lmV && gdV) {
        disp = lmV + " — Giai đoạn: " + gdV + (gcV ? " — " + gcV : "");
        pretty = lmV + " (" + gdV + ")" + (gcV ? " — " + gcV : "");
      } else if (skV && tgV) {
        disp = skV + " (" + tgV + ") — " + ndV;
        pretty = disp;
      } else {
        if (pairs.length === 1) disp = pairs[0].v;
        else if (pairs.length === 2) disp = pairs[0].v + ": " + pairs[1].v;
        else {
          disp = pairs.map(function (p) { return (p.h ? shortHeader(p.h) + ": " : "") + p.v; }).join(" — ");
        }
        pretty = disp;
      }
      if (stt && /^\d+$/.test(stt) && !roleV && !skV) disp = stt + ". " + disp;
      var search = sectionSafeSearch(pairs, headers);
      var valuesOnly = pairs.map(function (p) { return p.v; }).join(" ");
      rows.push({ text: disp, pretty: pretty, search: search, valuesOnly: valuesOnly, pairs: pairs, role: roleV || null, person: personV || null, buPhan: buPhan || null });
    });
    return { kind: "table", headers: headers, rows: rows };
  }

  function sectionSafeSearch(pairs) {
    return pairs.map(function (p) { return (p.h ? p.h + " " : "") + p.v; }).join(" ");
  }

  var SKIP_SECTIONS = { "hinh anh": 1, "xem them": 1, "tham khao": 1, "chu thich": 1, "lien ket ngoai": 1 };

  function parsePage(pageInfo) {
    var wt = String(pageInfo.wikitext || "");
    wt = wt.replace(/<!--[\s\S]*?-->/g, "");
    wt = wt.replace(/<gallery\b[^>]*>[\s\S]*?<\/gallery>/gi, "");

    var infobox = extractInfobox(wt);
    // Xóa khối infobox khỏi phần thân
    var lines = wt.split(/\r?\n/);
    var cleanedLines = [];
    var infRemoved = false;
    for (var i = 0; i < lines.length; i++) {
      if (!infRemoved && lines[i].indexOf("{{") !== -1) {
        var joinedAhead = lines.slice(i).join("\n");
        var trimmedLead = joinedAhead.replace(/^\s+/, "");
        var bStart = joinedAhead.indexOf("{{");
        var ahead = joinedAhead.slice(bStart);
        var firstParam = splitTopLevel(ahead.slice(2), "|")[0];
        var nm = norm(firstParam);
        if (nm.indexOf("thong tin") === 0 || nm.indexOf("infobox") === 0) {
          var depth = 0, closed = false;
          for (var j = i; j < lines.length && !closed; j++) {
            for (var k = 0; k < lines[j].length - 1; k++) {
              var two = lines[j].substr(k, 2);
              if (two === "{{") { depth++; k++; }
              else if (two === "}}") { depth--; k++; if (depth === 0) { closed = true; break; } }
            }
            i = j;
          }
          infRemoved = true;
          continue;
        }
      }
      cleanedLines.push(lines[i]);
    }

    var blocks = [];
    var stack = []; // [{level, title}]
    var curPara = [];

    function curPath() { return stack.map(function (s) { return s.title; }); }
    function isSkipping() {
      for (var i = 0; i < stack.length; i++) {
        if (SKIP_SECTIONS[norm(stack[i].title)]) return true;
      }
      return false;
    }
    function flushPara() {
      if (!curPara.length) return;
      var txt = cleanInline(curPara.join(" "));
      curPara = [];
      if (!txt || isSkipping()) return;
      var path = curPath();
      blocks.push({
        kind: path.length ? "p" : "intro",
        path: path,
        heading: path.length ? path[path.length - 1] : "Giới thiệu chung",
        text: txt,
        search: path.join(" ") + " " + txt
      });
    }

    var t = 0;
    while (t < cleanedLines.length) {
      var line = cleanedLines[t];
      var trimmed = line.trim();
      if (!trimmed) { flushPara(); t++; continue; }

      var hm = /^(={2,4})\s*(.*?)\s*\1$/.exec(trimmed);
      if (hm) {
        flushPara();
        var lvl = hm[1].length, title = cleanInline(hm[2]);
        while (stack.length && stack[stack.length - 1].level >= lvl) stack.pop();
        stack.push({ level: lvl, title: title });
        t++;
        continue;
      }

      if (/^\{\|/.test(trimmed)) {
        flushPara();
        var tLines = [line];
        t++;
        while (t < cleanedLines.length && !/^\|\}/.test(cleanedLines[t].trim())) {
          tLines.push(cleanedLines[t]);
          t++;
        }
        if (t < cleanedLines.length) tLines.push(cleanedLines[t]);
        t++;
        if (!isSkipping()) {
          var tb = parseTable(tLines);
          if (tb && tb.rows.length) {
            var pPath = curPath();
            tb.path = pPath;
            tb.heading = pPath.length ? pPath[pPath.length - 1] : "Bảng thông tin";
            tb.text = tb.rows.map(function (r) { return r.text; }).join("\n");
            tb.search = pPath.join(" ") + " " + tb.headers.join(" ") + " " + tb.rows.map(function (r) { return r.search; }).join("\n");
            blocks.push(tb);
          }
        }
        continue;
      }

      if (/^[*#]/.test(trimmed)) {
        flushPara();
        var items = [];
        while (t < cleanedLines.length && /^\s*[*#]/.test(cleanedLines[t])) {
          var rawItem = cleanedLines[t];
          var mLv = /^(\s*)[*#]+/.exec(rawItem);
          var depthItem = rawItem.replace(/^\s*/, "").match(/^[*#]+/)[0].length;
          var itText = cleanInline(rawItem.replace(/^\s*[*#]+\s*/, ""));
          if (itText) items.push({ level: Math.max(0, depthItem - 1), text: itText });
          t++;
        }
        if (items.length && !isSkipping()) {
          var lPath = curPath();
          blocks.push({
            kind: "list",
            path: lPath,
            heading: lPath.length ? lPath[lPath.length - 1] : "Danh sách",
            items: items,
            text: items.map(function (it) { return it.text; }).join("\n"),
            search: lPath.join(" ") + " " + items.map(function (it) { return it.text; }).join("\n")
          });
        }
        continue;
      }

      // Dòng văn bản thường: bỏ dòng chỉ chứa template ({{clear}}, [[Thể loại:...]])
      var cleanLineTest = cleanInline(trimmed);
      if (/^\[\[Thể loại:/i.test(trimmed) || !cleanLineTest) { t++; continue; }
      curPara.push(trimmed);
      t++;
    }
    flushPara();

    return {
      title: pageInfo.title,
      url: pageInfo.url,
      infobox: infobox.items,
      introBlocks: blocks.filter(function (b) { return b.kind === "intro"; }),
      blocks: blocks
    };
  }

  // ---------- Xây chỉ mục tìm kiếm ----------
  var STOPWORDS = {
    la: 1, cua: 1, va: 1, co: 1, nhung: 1, cac: 1, gi: 1, nao: 1, cho: 1, ve: 1,
    tai: 1, trong: 1, duoc: 1, thi: 1, o: 1, mot: 1, voi: 1, tu: 1, den: 1, hay: 1,
    giup: 1, minh: 1, ban: 1, em: 1, anh: 1, toi: 1, biet: 1, hoi: 1, xin: 1,
    bao: 1, khi: 1, gom: 1, nhu: 1, the: 1, vay: 1, nhi: 1, a: 1, ah: 1, nhe: 1,
    nha: 1, day: 1, do: 1, nay: 1, kia: 1, ra: 1, vao: 1, len: 1, xuong: 1,
    lai: 1, cung: 1, sau: 1, truoc: 1, khoang: 1, hon: 1, nguoi: 1, noi: 1,
    ke: 1, them: 1, muc: 1, trang: 1, wiki: 1, wikipedia: 1, dau: 1, tung: 1,
    chua: 1, dang: 1, da: 1, se: 1, chi: 1, du: 1, ai: 1, may: 1, nhieu: 1,
    sao: 1, luc: 1, di: 1, sang: 1, thong: 1, tin: 1, dung: 1
  };

  var DOMAIN_GENERIC = {
    xu: 1, doan: 1, giao: 1, thanh: 1, anre: 1, thong: 1, tin: 1,
    viet: 1, nam: 1, nuoc: 1
  };

  // Cụm từ lược bỏ khi tách phần tên riêng / chủ đề cụ thể (đã chuẩn hóa không dấu)
  var STRIP_PHRASES = [
    "xu doan pho ngoai vu", "xu doan pho noi vu", "xu doan pho nghien huan",
    "truong nganh au chien", "tuyen uy xu doan", "tuyen uy lien doan",
    "giao xu thanh anre", "xu doan thanh anre", "xu doan thieu nhi thanh the",
    "phong trao thieu nhi thanh the", "lien doan cac thanh tu dao viet nam",
    "cho minh biet", "cho biet", "xin hoi", "thong tin ve", "thong tin chung",
    "thong tin", "danh sach", "liet ke", "bao nhieu", "khi nao", "bao gio",
    "nam nao", "ngay nao", "thang nao", "o dau", "nhung ai", "la ai", "la gi",
    "nhu the nao", "the nao", "tai sao", "vi sao", "nguyen nhan", "so luong",
    "bao gom", "gom nhung", "co nhung", "nhung nguoi", "nguoi nao", "vi tri dia ly",
    "dia diem", "dia chi", "hien nay", "hien tai", "bay gio", "duong nhiem",
    "moi nhat", "nam bao nhieu", "thoi gian", "lich su", "sinh nam", "sinh vao nam nao",
    "xu doan truong", "xu doan pho", "truong nganh", "tuyen uy trai", "tuyen uy",
    "chanh xu tien khoi", "tien khoi", "chanh xu", "pho xu", "linh muc phu trach",
    "linh muc", "cha su", "giam muc", "thay giup xu", "giup xu", "huynh truong",
    "du truong", "tong do doi truong", "doi truong", "trai truong", "pho trai",
    "trong tai", "huan luyen vien", "thu quy", "thu ky", "quan kho", "ngoai vu",
    "noi vu", "nghien huan", "ky luat", "truyen thong", "ky thuat", "ki thuat",
    "ban thuong truc", "nhom chuyen trach", "chuyen trach", "hanh chinh",
    "ban dieu hanh", "giao xu anre", "thanh anre", "anre", "giao xu", "xu doan",
    "chi doan", "hoi doan", "doan sinh", "thieu nhi thanh the", "thieu nhi",
    "phong trao", "to chuc me", "giao hach", "giao phan", "giao tinh", "cu lao tay",
    "khu muc vu", "nha tho", "khanh thanh", "hoan thanh", "khoi cong", "xay dung",
    "thanh lap", "hinh thanh", "khoi dau", "bat dau", "ra doi", "nang len",
    "tach ra", "phuong cham", "ton chi", "khau hieu", "muc dich", "tinh trang",
    "tam ngung", "ngung hoat dong", "hoat dong", "sinh hoat", "cong tac muc vu",
    "to chuc", "sa mac", "huan luyen", "dao tao", "ky nang", "khoa hoc", "lop hoc",
    "giang day", "giao ly", "hoi trai", "trai he", "giai thi dau", "co phai",
    "di chuyen", "chuyen sang", "chuyen ve", "den tu", "dien ra", "xay ra",
    "tong quan", "gioi thieu", "tom tat", "giup minh", "cho minh", "tra loi",
    "cau hoi", "vi tri", "dong gop", "tham gia", "phu trach", "dam nhiem",
    "bo nhiem", "thu phong", "muc vu", "giai doan", "nhiem ky",
    "giu chuc gi", "giu chuc", "chuc danh", "nam sinh", "sinh nhat"
  ].sort(function (a, b) {
    var wa = a.split(" ").length, wb = b.split(" ").length;
    return wb !== wa ? wb - wa : b.length - a.length;
  });

  // Từ thường gặp trong câu hỏi (bỏ khi trích cụm tên riêng, không dùng để lọc chỉ mục)
  var Q_COMMON = {
    la: 1, ai: 1, gi: 1, nao: 1, co: 1, cua: 1, va: 1, nhung: 1, cac: 1, cho: 1,
    biet: 1, hoi: 1, xin: 1, giup: 1, minh: 1, ban: 1, em: 1, anh: 1, toi: 1,
    ve: 1, thong: 1, tin: 1, the: 1, nhu: 1, vay: 1, nhi: 1, nhe: 1, a: 1, nha: 1,
    duoc: 1, trong: 1, tai: 1, tu: 1, den: 1, voi: 1, khong: 1, da: 1, dang: 1,
    se: 1, do: 1, sao: 1, vi: 1, luc: 1, tung: 1, chua: 1, di: 1, sang: 1, ra: 1,
    vao: 1, len: 1, them: 1, cung: 1, tat: 1, ca: 1, toan: 1, so: 1, luong: 1,
    gom: 1, nam: 1, thang: 1, ngay: 1, khi: 1, bao: 1, nhieu: 1, may: 1, o: 1,
    dau: 1, lich: 1, su: 1, thoi: 1, gian: 1, hien: 1, nay: 1, bay: 1, gio: 1,
    moi: 1, nhat: 1, cu: 1, truoc: 1, sau: 1, dot: 1, khoa: 1, cuoc: 1, chuong: 1,
    trinh: 1, noi: 1, dung: 1, hoat: 1, dong: 1, sinh: 1, to: 1, chuc: 1,
    vu: 1, ten: 1, nguoi: 1, ong: 1, ba: 1, cha: 1, thay: 1, trai: 1, he: 1,
    cup: 1, giai: 1, thi: 1, dau: 1, bong: 1, da: 1, dien: 1, han: 1,
    truc: 1, thuoc: 1, phan: 1, khu: 1, vuc: 1, huyen: 1, xa: 1, ap: 1, tinh: 1,
    sinh2: 1, tuoi: 1, que: 1, quan: 1,
    thu: 1, phap: 1, nhat: 1, giu: 1, lam: 1, doi: 1
  };

  var PHRASE_SKIP = {
    ai: 1, gi: 1, nao: 1, bao: 1, nhieu: 1, may: 1, dau: 1, khi: 1, sao: 1,
    the: 1, nhu: 1, vay: 1, la: 1, cua: 1, va: 1, co: 1, o: 1, tai: 1, cho: 1,
    xin: 1, hoi: 1, ban: 1, minh: 1, em: 1, anh: 1, biet: 1, giup: 1, nhe: 1,
    nha: 1, a: 1, nhi: 1, duoc: 1, khong: 1, thong: 1, tin: 1, nhung: 1, cac: 1,
    ve: 1, trong: 1, tu: 1, den: 1, nam: 1, thang: 1, ngay: 1
  };

  function tokenize(s) {
    var parts = norm(s).split(" "), out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      if (p.length <= 1 && !/^\d$/.test(p)) continue;
      out.push(p);
    }
    return out;
  }

  function contentTokens(s) {
    return tokenize(s).filter(function (t) { return !STOPWORDS[t]; });
  }

  function splitSentences(text) {
    var s = String(text || "").replace(/\s+/g, " ").replace(/(\d)\.(\d)/g, "$1\u0001$2").trim();
    if (!s) return [];
    var raw = s.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var t = raw[i].replace(/\u0001/g, ".").replace(/\s+/g, " ").trim();
      if (t) out.push(t);
    }
    return out;
  }

  // Chuẩn hóa kèm bảng ánh xạ vị trí ký tự gốc (trích đúng chuỗi có dấu từ wiki)
  function normMap(text) {
    var orig = String(text || ""), s = "", map = [];
    for (var i = 0; i < orig.length; i++) {
      var ch = orig[i];
      var n = ch.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (!/^[a-z0-9]$/.test(n)) n = " ";
      if (n === " " && (!s.length || s.charAt(s.length - 1) === " ")) continue;
      s += n;
      map.push(i);
    }
    if (s.charAt(s.length - 1) === " ") { s = s.slice(0, -1); map.pop(); }
    return { s: s, map: map, orig: orig };
  }

  function sliceNorm(nm, start, end) {
    if (!nm || start < 0 || end > nm.s.length || start >= end) return "";
    var o1 = nm.map[start], o2 = nm.map[end - 1] + 1;
    return nm.orig.slice(o1, o2).replace(/^[\s:–—,-]+|[\s,;.]+$/g, "");
  }

  function matchAllTokens(normText, toks) {
    var pad = " " + normText + " ";
    for (var i = 0; i < toks.length; i++) {
      if (pad.indexOf(" " + toks[i] + " ") === -1) return false;
    }
    return toks.length > 0;
  }

  function extractMatchedSpan(text, toks) {
    if (!toks || !toks.length) return "";
    var nm = normMap(text);
    var ph = " " + toks.join(" ") + " ";
    var idx = (" " + nm.s + " ").indexOf(ph);
    if (idx >= 0) {
      return sliceNorm(nm, idx, idx + toks.join(" ").length);
    }
    return "";
  }

  function extractSpecific(nq, asksBirthYear) {
    var s = " " + nq + " ";
    for (var i = 0; i < STRIP_PHRASES.length; i++) {
      var ph = STRIP_PHRASES[i];
      s = s.replace(new RegExp("(^|\\s)" + escapeRegExp(ph) + "(?=$|\\s)", "g"), " ");
    }
    s = s.replace(/\s+/g, " ").trim();
    var all = s ? s.split(" ") : [], uniq = [];
    for (var j = 0; j < all.length; j++) {
      var w = all[j];
      if (!w || Q_COMMON[w] || DOMAIN_GENERIC[w] || STOPWORDS[w]) continue;
      if (w.length < 2 && !/^\d$/.test(w)) continue;
      if (/^(19|20)\d{2}$/.test(w)) continue;
      if (asksBirthYear && (w === "tuoi" || w === "sinh")) continue;
      if (uniq.indexOf(w) < 0) uniq.push(w);
    }
    return uniq;
  }

  function buildIndex(parsedPages) {
    var units = [], blocksMeta = [];
    parsedPages.forEach(function (pg, pageIdx) {
      if (pg.infobox && pg.infobox.length) {
        var ibBlockId = blocksMeta.length;
        blocksMeta.push({
          id: ibBlockId, kind: "infobox", pageIdx: pageIdx, pageTitle: pg.title, pageUrl: pg.url,
          heading: "Thông tin chung", path: ["Thông tin chung"], url: pg.url,
          rows: pg.infobox.map(function (x) { return { text: x.text }; }),
          infobox: pg.infobox, text: ""
        });
        pg.infobox.forEach(function (it, idx) {
          units.push(makeUnit(ibBlockId, pageIdx, pg, "Thông tin chung", ["Thông tin chung"], it.text, it.label + " " + it.value, idx, {
            kvLabel: it.label, kvValue: it.value, sectionUrl: pg.url
          }));
        });
      }
      pg.blocks.forEach(function (b) {
        var blockId = blocksMeta.length;
        var bPath = b.path || [];
        var heading = b.heading || (bPath.length ? bPath[bPath.length - 1] : "Giới thiệu chung");
        var url = bPath.length ? wikiSectionUrl(pg.url, bPath[bPath.length - 1]) : pg.url;
        blocksMeta.push({
          id: blockId, kind: b.kind, pageIdx: pageIdx, pageTitle: pg.title, pageUrl: pg.url,
          heading: heading, path: bPath, url: url, items: b.items || null, rows: b.rows || null,
          text: b.text || "", blockRef: b
        });

        if (b.kind === "table") {
          b.rows.forEach(function (r, idx) {
            var rowText = r.pretty || r.text;
            units.push(makeUnit(blockId, pageIdx, pg, heading, bPath, rowText, rowText, idx, {
              isRow: true, rowRef: r, valuesOnly: r.valuesOnly || rowText, sectionUrl: url,
              anchor: bPath.length ? bPath[bPath.length - 1] : null
            }));
          });
        } else if (b.kind === "list") {
          b.items.forEach(function (it, idx) {
            units.push(makeUnit(blockId, pageIdx, pg, heading, bPath, it.text, it.text, idx, {
              isListItem: true, level: it.level, sectionUrl: url,
              anchor: bPath.length ? bPath[bPath.length - 1] : null
            }));
          });
        } else {
          var sents = splitSentences(b.text);
          sents.forEach(function (s, idx) {
            units.push(makeUnit(blockId, pageIdx, pg, heading, bPath, s, s, idx, {
              sectionUrl: url, anchor: bPath.length ? bPath[bPath.length - 1] : null, paraText: b.text
            }));
          });
        }
      });
    });

    var df = {}, N = units.length || 1;
    units.forEach(function (u) {
      var seen = {};
      tokenize(u.searchText).forEach(function (t) { seen[t] = 1; });
      Object.keys(seen).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    });

    function idf(t) {
      if (df[t] === undefined) return Math.log(1 + N) + 1.2;
      return Math.log(1 + N / (1 + df[t]));
    }

    return { pages: parsedPages, units: units, blocks: blocksMeta, idf: idf };
  }

  function makeUnit(blockId, pageIdx, pg, heading, path, text, searchText, pos, extra) {
    var u = {
      blockId: blockId, pageIdx: pageIdx, pageTitle: pg.title, pageUrl: pg.url,
      heading: heading, path: path || [], text: text, searchText: searchText, pos: pos,
      padSearch: " " + norm(searchText) + " ",
      padText: " " + norm(text) + " ",
      padHead: " " + norm(heading) + " ",
      padPath: " " + norm((path || []).slice(0, -1).join(" ")) + " "
    };
    if (extra) { for (var k in extra) u[k] = extra[k]; }
    if (!u.sectionUrl) u.sectionUrl = u.path.length ? wikiSectionUrl(pg.url, u.path[u.path.length - 1]) : pg.url;
    u.anchor = u.path.length ? u.path[u.path.length - 1] : null;
    return u;
  }

  function analyzeQuery(query) {
    var nq = norm(query);
    var info = { raw: query, nq: nq, padQ: " " + nq + " " };
    var wordsOnly = nq.split(" ").filter(function (w) { return !!w; });
    info.isGreeting = /^(xin chao|chao|hi|hello|hey|alo)/.test(nq) && wordsOnly.filter(function (w) {
      return ["xin", "chao", "ban", "em", "anh", "chi", "cac", "hello", "hi", "hey", "alo"].indexOf(w) < 0;
    }).length === 0 && wordsOnly.length <= 8;
    info.isThanks = /(cam on|thanks|thank you|thank|tks)/.test(nq) && wordsOnly.length <= 10;
    info.isBye = /(tam biet|bye bye|(^|\s)bye(\s|$))/.test(nq) && wordsOnly.length <= 8;
    var lowRaw = String(query || "").toLowerCase().replace(/\s+/g, " ").trim();
    info.isBotIdentity = (/(^|[.!?]\s*)(bạn|ban|mày|may)\s+(là|la)\s+(ai|gì|gi|bot)\b/.test(lowRaw) ||
      /\bchatbot\b|\bbot\b|trợ lý ảo|tro ly ao/.test(lowRaw) ||
      /(bạn|ban)\s+(biết|biet)\s+(những\s+|nhung\s+)?(gì|gi)\b/.test(lowRaw) ||
      /(bạn|ban)\s+(có thể|co the)\s+(giúp|giup|tr\u1ea3 l\u1eddi)/.test(lowRaw)) && wordsOnly.length <= 18;
    info.wantsList = /(danh sach|liet ke|ke ten|nhung ai|bao gom nhung|gom nhung|co nhung|tat ca|cac chi doan|cac linh muc|cac huynh truong|cac hoi doan|cac hoat dong|cac khoa|nhung khoa|nhung trai|nhung hoi doan|co nao|nhung dot|nhung nguoi)/.test(nq);
    info.wantsSummary = /(gioi thieu|tom tat|tong quan|thong tin chung|ke ve|noi ve)/.test(nq);
    info.isWhere = /(o dau|dia diem|dia chi|vi tri|nam o|cho nao|tinh nao|huyen nao|xa nao|song nao|toa lac|duong nao)/.test(nq);
    info.isRiver = /(song nao|gan song|bo song|song tien)/.test(nq);
    info.isWhen = /(khi nao|bao gio|nam nao|ngay nao|thang nao|nam bao nhieu|ngay thang|moc thoi gian|thoi gian nao|bao nhieu nam|luc nao)/.test(nq);
    info.isHowMany = /(bao nhieu|may\b|so luong|tong cong|bao nhieu nguoi)/.test(nq);
    info.isWho = /(^|\s)ai(\s|$)|nhung ai|linh muc nao|ong nao|cha nao/.test(nq);
    info.isWhy = /(tai sao|vi sao|nguyen nhan|do dau)/.test(nq);
    info.isWhat = /(la gi|nghia la gi|la cai gi)/.test(nq);
    info.isCurrent = /(hien nay|hien tai|bay gio|duong nhiem|dang lam|dang nhiem|moi nhat|moi nhiem)/.test(nq);
    info.noAccents = !/[À-ỹ]/.test(query);
    info.asksBirthYear = /\bsinh\s+(vao\s+)?nam\s+(nao|bao nhieu|may|khi nao)\b|\bnam sinh\b|\bsinh nhat\b|\btuoi\b/.test(nq);
    info.years = nq.match(/\b(?:19|20)\d{2}\b/g) || [];

    info.tokens = tokenize(nq);
    info.cTokens = contentTokens(nq);
    info.qContent = [];
    info.cTokens.forEach(function (t) {
      if (!DOMAIN_GENERIC[t] && t.length >= 2 && info.qContent.indexOf(t) < 0) info.qContent.push(t);
    });

    var phrases = [];
    for (var len = 4; len >= 2; len--) {
      for (var i = 0; i + len <= info.tokens.length; i++) {
        var slice = info.tokens.slice(i, i + len);
        if (slice.every(function (w) { return !PHRASE_SKIP[w] && !DOMAIN_GENERIC[w]; })) {
          var ph = slice.join(" ");
          if (phrases.indexOf(ph) < 0) phrases.push(ph);
        }
      }
    }
    info.phrases = phrases;
    info.properTokens = extractSpecific(nq, info.asksBirthYear);
    info.specificPhrase = info.properTokens.join(" ");

    info.mentionsGiaoXu = /giao xu|nha tho|giao dan|khu muc vu|ho le|hoi dong muc vu/.test(nq);
    info.mentionsXuDoan = /xu doan|doan sinh|chi doan|huynh truong|du truong|thieu nhi thanh the|tuyen uy|truong nganh|nganh nghia|nganh thieu|nganh au/.test(nq);
    return info;
  }



  // ---------- Tiện ích trình bày & truy vấn dữ liệu đã parse ----------
  function highlight(text, phrases) {
    var html = escapeHtml(text);
    var clean = [], seen = {};
    (phrases || []).forEach(function (p) {
      var t = String(p || "").trim();
      if (!t) return;
      var ws = t.split(/\s+/);
      if (ws.length < 2 && t.length < 5) return;
      if (ws.length < 2 && PHRASE_SKIP[norm(t)]) return;
      var key = norm(t);
      if (!key || seen[key]) return;
      seen[key] = true;
      clean.push(t);
    });
    if (!clean.length) return html;
    clean.sort(function (a, b) { return b.length - a.length; });
    var pattern = clean.slice(0, 12).map(function (p) { return escapeRegExp(p); }).join("|");
    var re = new RegExp("(^|[^0-9A-Za-zÀ-ỹ])(" + pattern + ")(?![0-9A-Za-zÀ-ỹ])", "gi");
    return html.replace(re, function (_, pre, m) { return pre + "<strong>" + m + "</strong>"; });
  }

  function pickHighlightPhrases(query, q) {
    var rawWords = String(query || "").replace(/[^A-Za-z0-9À-ỹ\s-]/g, " ").split(/\s+/).filter(Boolean);
    var res = [], seen = {};
    for (var len = 4; len >= 2; len--) {
      for (var i = 0; i + len <= rawWords.length; i++) {
        var s = rawWords.slice(i, i + len).join(" ");
        var ns = norm(s).split(" ");
        if (ns.every(function (w) { return !PHRASE_SKIP[w] && !DOMAIN_GENERIC[w]; })) {
          var k = norm(s);
          if (!seen[k]) { seen[k] = 1; res.push(s); }
        }
      }
    }
    return res.slice(0, 8);
  }

  function sourceLinksHtml(unitsOrPages) {
    var seenUrl = {}, list = [];
    (unitsOrPages || []).forEach(function (u) {
      if (!u) return;
      var url = u.sectionUrl || u.url || u.pageUrl;
      var label = u.pageTitle || u.title;
      if (!url || !label || seenUrl[url]) return;
      seenUrl[url] = true;
      list.push({ url: url, label: label, sec: u.heading || "" });
    });
    if (!list.length) return "";
    var chosen = [];
    for (var i = 0; i < list.length && chosen.length < 3; i++) {
      var perPage = chosen.filter(function (c) { return c.label === list[i].label; }).length;
      if (perPage >= 2 && list.length > 2) continue;
      chosen.push(list[i]);
    }
    return '<div class="xd-wc-src">📄 Nguồn: ' + chosen.map(function (s) {
      var showSec = s.sec && s.sec !== s.label && s.sec !== "Giới thiệu chung" && s.sec !== "Thông tin chung";
      var extra = showSec ? " › " + escapeHtml(s.sec) : "";
      return '<a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(s.label) + extra + "</a>";
    }).join(" · ") + "</div>";
  }

  function defaultRefs() {
    return SOURCES.map(function (s) { return { url: s.url, sectionUrl: s.url, pageTitle: s.title, heading: "" }; });
  }

  function makeRes(bodyHtml, refs, chips) {
    var useRefs = (refs && refs.length) ? refs : defaultRefs();
    var dedup = [];
    useRefs.forEach(function (r) {
      if (r && r.url) dedup.push(r);
    });
    if (!dedup.length) dedup = defaultRefs();
    var html = bodyHtml + sourceLinksHtml(dedup);
    var srcList = [], seenU = {};
    dedup.forEach(function (r) {
      var u = r.sectionUrl || r.url;
      if (!seenU[u]) { seenU[u] = 1; srcList.push({ title: r.pageTitle || r.title, url: u }); }
    });
    return {
      html: html,
      text: bodyHtml,
      sources: srcList.length ? srcList : SOURCES.map(function (s) { return { title: s.title, url: s.url }; }),
      chips: chips && chips.length ? chips : defaultChips(4)
    };
  }

  function ulHtml(lines) {
    return "<ul>" + lines.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
  }

  function boldLead(s) {
    var idx = s.indexOf(":");
    if (idx > 0 && idx < 45) return "<b>" + escapeHtml(s.slice(0, idx)) + "</b>:" + escapeHtml(s.slice(idx + 1));
    return escapeHtml(s);
  }

  function boldParishes(escapedHtml) {
    return escapedHtml.replace(/Giáo xứ\s+[A-ZÀ-Ỹ][A-Za-zÀ-ỹ]*(?:\s+[A-ZÀ-ỹ][A-Za-zÀ-ỹ]*){0,3}/g, function (m) {
      return "<b>" + m + "</b>";
    });
  }

  function defaultChips(n) {
    return [
      "Giới thiệu Giáo xứ Thánh Anrê",
      "Chánh xứ hiện nay là ai?",
      "Xứ đoàn thành lập khi nào?",
      "Có bao nhiêu chi đoàn?",
      "Tôn chỉ của Xứ đoàn là gì?",
      "Danh sách linh mục phụ trách",
      "Ban Thường trực gồm những ai?",
      "Tại sao Xứ đoàn tạm ngừng hoạt động?"
    ].slice(0, n || 4);
  }

  function followUpChips(pageIdx, heading) {
    var nh = norm(heading || "");
    if (/linh muc|lich su|nang len/.test(nh)) {
      return ["Chánh xứ hiện nay là ai?", "Nhà thờ khánh thành khi nào?", "Giáo xứ có bao nhiêu giáo dân?"];
    }
    if (/chi doan|co cau|to chuc|ban thuong truc/.test(nh) || (pageIdx === 1 && /ban/.test(nh))) {
      return ["Có bao nhiêu chi đoàn?", "Danh sách huynh trưởng", "Ban Thường trực gồm những ai?"];
    }
    if (/hoat dong|huan luyen|dao tao/.test(nh)) {
      return ["Các khóa sa mạc đã tổ chức?", "Trại hè Con Đường Hành Hương 2025", "Huấn luyện học những kỹ năng gì?"];
    }
    if (pageIdx === 0) {
      return ["Danh sách linh mục phụ trách", "Các hội đoàn trong giáo xứ", "Giáo xứ có mấy khu mục vụ?"];
    }
    return ["Tôn chỉ của Xứ đoàn là gì?", "Cúp Samson là giải gì?", "Danh sách dự trưởng"];
  }

  function notFoundResponse(q) {
    var body = "Trong <b>2 trang Wikipedia</b> mà mình đọc (<b>Giáo xứ Thánh Anrê</b> và <b>Xứ đoàn Thánh Anrê</b>), mình chưa tìm thấy thông tin khớp với câu hỏi này nên không dám trả lời bừa.<br>Bạn thử hỏi cụ thể hơn (ví dụ nêu tên linh mục, năm sự kiện, tên chi đoàn hoặc chức danh…) hoặc chọn một gợi ý bên dưới nhé.";
    return makeRes("<div>" + body + "</div>", defaultRefs(), defaultChips(4));
  }

  function gxIdx(index) {
    for (var i = 0; i < index.pages.length; i++) {
      if (norm(index.pages[i].title).indexOf("giao xu") === 0) return i;
    }
    return 0;
  }

  function xdIdx(index) {
    for (var i = 0; i < index.pages.length; i++) {
      if (norm(index.pages[i].title).indexOf("xu doan") === 0) return i;
    }
    return index.pages.length > 1 ? 1 : 0;
  }

  function pageBlocks(index, pageIdx) {
    return index.blocks.filter(function (b) { return b.pageIdx === pageIdx && b.kind !== "infobox"; });
  }

  function findBlocks(index, pageIdx, pred) {
    return pageBlocks(index, pageIdx).filter(pred);
  }

  function ibFind(index, pageIdx, predOrPrefix) {
    var pg = index.pages[pageIdx];
    if (!pg || !pg.infobox) return null;
    for (var i = 0; i < pg.infobox.length; i++) {
      var it = pg.infobox[i], nl = norm(it.label);
      if (typeof predOrPrefix === "function" ? predOrPrefix(it, nl) : nl.indexOf(norm(predOrPrefix)) === 0) return it;
    }
    return null;
  }

  function ibVal(index, pageIdx, labelPrefix) {
    var it = ibFind(index, pageIdx, labelPrefix);
    return it ? it.value : "";
  }

  function refOfBlock(b) {
    if (!b) return null;
    return { url: b.url || b.pageUrl, sectionUrl: b.url || b.pageUrl, pageTitle: b.pageTitle, heading: b.heading };
  }

  function refOfInfobox(index, pageIdx) {
    var pg = index.pages[pageIdx];
    return { url: pg.url, sectionUrl: pg.url, pageTitle: pg.title, heading: "Thông tin chung" };
  }

  function uniqueBlocks(blocks) {
    var seen = {}, out = [];
    blocks.forEach(function (b) {
      if (!b || seen[b.id]) return;
      seen[b.id] = true;
      out.push(b);
    });
    return out;
  }

  function uniqueRefs(refs) {
    var seen = {}, out = [];
    (refs || []).forEach(function (r) {
      if (!r || !r.url) return;
      var k = r.url + "|" + (r.heading || "");
      if (seen[k]) return;
      seen[k] = true;
      out.push(r);
    });
    return out;
  }

  function pairVal(r, headerName) {
    if (!r || !r.pairs) return "";
    var target = norm(headerName);
    for (var i = 0; i < r.pairs.length; i++) {
      var p = r.pairs[i];
      if (norm(p.h) === target || norm(shortHeader(p.h)) === target) return p.v;
    }
    return "";
  }

  function findLmTable(index) {
    var g = gxIdx(index);
    var list = findBlocks(index, g, function (bl) {
      return bl.kind === "table" && bl.rows && bl.rows.some(function (r) { return !!pairVal(r, "Linh mục"); });
    });
    return list[0] || null;
  }

  function findStaffTable(index) {
    var x = xdIdx(index);
    var list = findBlocks(index, x, function (bl) {
      return bl.kind === "table" && bl.rows && bl.rows.some(function (r) { return r.role && r.person; });
    });
    return list[0] || null;
  }

  function findCdTable(index) {
    var x = xdIdx(index);
    var list = findBlocks(index, x, function (bl) {
      return bl.kind === "table" && bl.rows && bl.rows.some(function (r) { return !!pairVal(r, "Ngành"); });
    });
    return list[0] || null;
  }

  function findEventTable(index) {
    var x = xdIdx(index);
    var list = findBlocks(index, x, function (bl) {
      return bl.kind === "table" && bl.rows && bl.rows.some(function (r) { return !!pairVal(r, "Sự kiện"); });
    });
    return list[0] || null;
  }

  function findListBlocksByHeading(index, pageIdx, headingNorm) {
    return findBlocks(index, pageIdx, function (b) {
      return b.kind === "list" && norm(b.heading) === headingNorm;
    });
  }

  function findLeadSentence(index, block) {
    if (!block) return "";
    var pKey = (block.path || []).join("|");
    var candidates = index.blocks.filter(function (b) {
      return b.pageIdx === block.pageIdx && b.kind !== "infobox" && b.kind !== "table" && b.kind !== "list" &&
        b.id < block.id && (b.path || []).join("|") === pKey && b.text && b.text.length >= 25 && b.text.length <= 340;
    });
    if (!candidates.length) return "";
    return candidates[candidates.length - 1].text;
  }

  function extractLabeledSegments(text) {
    var out = [], re = /([^:;.\n]{2,32}):\s*([^;.]+)/g, m;
    while ((m = re.exec(String(text || "")))) {
      out.push({ label: m[1].trim(), cleanLabel: cleanLabel(m[1]), value: m[2].trim() });
    }
    return out;
  }

  function cleanLabel(raw) {
    var s = String(raw || "").replace(/^[,;\s]+|[\s]+$/g, "");
    var parts = s.split(/\s*,\s*|\s+gồm\s+|\s+quy mô\s+/i);
    if (parts.length > 1) s = parts[parts.length - 1];
    return s.trim();
  }

  function lmRolesFromInfobox(index) {
    var val = ibVal(index, gxIdx(index), "Linh mục phụ trách");
    var map = {};
    String(val || "").split(";").forEach(function (part) {
      var m = /^\s*(.+?)\s*\(([^)]+)\)\s*$/.exec(part);
      if (m) map[norm(m[2])] = m[1].trim();
    });
    return { raw: val, map: map };
  }

  function buildOverview(index, pageIdx, chips) {
    var pg = index.pages[pageIdx];
    var isG = pageIdx === gxIdx(index);
    var intro = pg.introBlocks && pg.introBlocks.length ? pg.introBlocks[0].text : "";
    var labelWants = isG
      ? ["dia diem", "giao phan", "giao hach", "linh muc phu trach", "ngay thanh lap", "khoi cong", "hoan thanh"]
      : ["phuong cham", "thanh lap", "tuyen uy", "xu doan truong", "tinh trang", "dia diem", "thanh vien"];
    var items = [];
    labelWants.forEach(function (lw) {
      var it = ibFind(index, pageIdx, function (itm, nl) {
        if (lw === "hoan thanh") return nl.indexOf("hoan thanh") === 0 || nl.indexOf("khanh thanh") !== -1;
        if (lw === "ngay thanh lap") return nl.indexOf("ngay thanh lap") === 0 || nl.indexOf("thanh lap") === 0;
        if (lw === "thanh lap") return nl === "thanh lap";
        return nl.indexOf(lw) === 0;
      });
      if (it && it.value && items.map(function (x) { return x.label; }).indexOf(it.label) < 0) items.push(it);
    });
    var body = (intro ? "<div>" + escapeHtml(intro) + "</div>" : "") +
      (items.length ? "<div class='xd-wc-sub' style='margin-top:6px'><b>Thông tin nổi bật:</b></div>" + ulHtml(items.map(function (it) {
        return "<b>" + escapeHtml(it.label) + ":</b> " + escapeHtml(it.value);
      })) : "");
    var defaultCh = isG
      ? ["Chánh xứ hiện nay là ai?", "Giáo xứ thành lập khi nào?", "Danh sách linh mục phụ trách", "Các hội đoàn trong giáo xứ"]
      : ["Xứ đoàn thành lập khi nào?", "Tôn chỉ của Xứ đoàn là gì?", "Có bao nhiêu chi đoàn?", "Ban Thường trực gồm những ai?"];
    var refs = [refOfInfobox(index, pageIdx)];
    var firstIntro = findBlocks(index, pageIdx, function (b) { return b.kind === "intro"; })[0];
    if (firstIntro) refs.push(refOfBlock(firstIntro));
    return makeRes(body, refs, chips || defaultCh);
  }

  // ---------- Tra cứu theo tên riêng / chủ đề cụ thể ----------
  function lookupSpecific(index, q) {
    var toks = q.properTokens;
    if (!toks.length) return null;
    var phContig = toks.join(" ");
    var candidates = [];

    function matchInfo(textForMatch) {
      var pad = " " + norm(textForMatch) + " ", hit = 0;
      toks.forEach(function (t) {
        if (pad.indexOf(" " + t + " ") !== -1) hit++;
      });
      var contig = toks.length >= 2 && phContig.length >= 4 && pad.indexOf(" " + phContig + " ") !== -1;
      return { hit: hit, ratio: hit / toks.length, all: hit === toks.length, contig: contig };
    }

    function scoreOf(mi) {
      return mi.hit * 4 + (mi.all ? 14 : 0) + (mi.contig ? 20 : 0);
    }

    index.blocks.forEach(function (b) {
      if (b.kind === "infobox") {
        (b.infobox || []).forEach(function (it) {
          var mi = matchInfo(it.value);
          if (mi.hit) candidates.push({ type: "infobox", block: b, text: it.text, value: it.value, label: it.label, mi: mi, score: scoreOf(mi) });
        });
        return;
      }
      if (b.kind === "table") {
        b.rows.forEach(function (r, ri) {
          var vOnly = r.valuesOnly || r.pretty || r.text;
          var mi = matchInfo(vOnly);
          if (mi.hit) {
            var sc = scoreOf(mi);
            if (pairVal(r, "Nhân sự phụ trách")) sc += 6;
            if (pairVal(r, "Sự kiện")) sc += 5;
            if (pairVal(r, "Linh mục")) sc += 4;
            candidates.push({ type: "row", block: b, row: r, text: r.pretty || r.text, mi: mi, score: sc, ri: ri });
          }
        });
        return;
      }
      if (b.kind === "list") {
        b.items.forEach(function (it, ii) {
          var mi = matchInfo(it.text);
          if (mi.hit) candidates.push({ type: "listItem", block: b, item: it, text: it.text, mi: mi, score: scoreOf(mi) + 2, ri: ii });
        });
        return;
      }
      var sents = splitSentences(b.text);
      sents.forEach(function (s, si) {
        var mi = matchInfo(s);
        if (mi.hit) candidates.push({ type: "sent", block: b, sent: s, text: s, mi: mi, score: scoreOf(mi) - (q.asksBirthYear ? 0 : 2), ri: si });
      });
    });

    var pool = candidates;
    if (q.asksBirthYear) {
      pool = pool.filter(function (c) { return /sinh nam \d{4}/.test(norm(c.text)); });
    } else if (q.years.length && !q.isWho) {
      var withYear = pool.filter(function (c) { return q.years.some(function (y) { return c.text.indexOf(y) !== -1; }); });
      if (withYear.length) pool = withYear;
    }

    var strictAll = pool.filter(function (c) { return c.mi.all; });
    if (strictAll.length) {
      pool = strictAll;
    } else if (toks.length >= 3) {
      pool = pool.filter(function (c) { return c.mi.hit >= 2 && c.mi.ratio >= 0.67; });
    } else {
      pool = [];
    }

    if (!pool.length) return null;
    pool.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.block.id !== b.block.id) return a.block.id - b.block.id;
      return (a.ri || 0) - (b.ri || 0);
    });
    var topScore = pool[0].score;
    var cut = Math.min(topScore, Math.max(topScore * 0.45, 16));
    pool = pool.filter(function (c) { return c.score >= cut; }).slice(0, 10);
    if (!pool.length) return null;
    return { pool: pool, toks: toks };
  }

  function extractPersonEventRoles(nd, toks) {
    var lines = [];
    var segs = extractLabeledSegments(nd);
    segs.forEach(function (sg) {
      if (sg.value.length < 120 && matchAllTokens(norm(sg.value), toks)) {
        lines.push({ kind: "colon", label: sg.cleanLabel || sg.label, raw: sg.value });
      }
    });
    // Các nhóm trong ngoặc: "(... tên ...)" đứng sau nhãn như "4 trọng tài", "8 huấn luyện viên"
    var re = /\(([^()]+)\)/g, m;
    while ((m = re.exec(nd))) {
      var inside = m[1];
      if (!matchAllTokens(norm(inside), toks)) continue;
      var pre = nd.slice(Math.max(0, m.index - 70), m.index);
      var nmPre = normMap(pre);
      var sNorm = " " + nmPre.s + " ";
      var markers = [" gom ", " va ", " voi ", " cung voi ", " quy mo ", " bo phan "];
      var bestCut = -1, bestLen = 0;
      markers.forEach(function (mk) {
        var pos = sNorm.lastIndexOf(mk);
        if (pos >= 0 && pos > bestCut) { bestCut = pos; bestLen = mk.length; }
      });
      var labelPart = bestCut >= 0 ? sNorm.slice(bestCut + bestLen) : sNorm;
      labelPart = labelPart.replace(/^\d+\s+/, "").trim();
      if (!labelPart) continue;
      // Lấy lại dạng có dấu từ pre theo độ dài từ
      var toksLab = labelPart.split(" ");
      var labOrig = extractMatchedSpan(pre, toksLab) || labelPart;
      labOrig = labOrig.charAt(0).toUpperCase() + labOrig.slice(1);
      if (labOrig.length > 40) continue;
      if (!lines.some(function (x) { return norm(x.label) === norm(labOrig); })) {
        lines.push({ kind: "paren", label: labOrig, raw: inside });
      }
    }
    return lines;
  }

  function eventFactForHowMany(nd, q) {
    var nm = normMap(nd);
    var s = nm.s;
    if (/trai sinh/.test(q.nq)) {
      var mRaw = /quy t[uụ]\s+[^.;]*tr[ạ]i sinh[^.;]*/i.exec(nd) || /[^.;]*\b\d+\s+tr[ạ]i sinh[^.;]*/i.exec(nd);
      if (mRaw) return mRaw[0].replace(/^[\s,;:–—-]+|[\s,;]+$/g, "");
      var m2 = /[^.;]*\b\d+\s+trai sinh[^.;]*/.exec(s);
      if (m2) return sliceNorm(nm, m2.index, m2.index + m2[0].length);
    }
    if (/doi\b|doi thi dau/.test(q.nq)) {
      var md = /chia thanh\s+\d+\s+doi/.exec(s) || /quy mo\s+\d+\s+doi/.exec(s) || /chia\s+\d+\s+doi/.exec(s);
      if (md) return sliceNorm(nm, md.index, md.index + md[0].length);
    }
    // Tìm mệnh đề có chữ số và chứa từ khóa nội dung của câu hỏi
    var clauses = nd.split(/[;.]/).map(function (x) { return x.trim(); }).filter(function (x) { return /\d/.test(x); });
    var keys = q.qContent.filter(function (t) { return ["bao", "nhieu", "co", "trai", "giai", "cup"].indexOf(t) < 0; });
    for (var i = 0; i < clauses.length; i++) {
      var nc = norm(clauses[i]);
      if (keys.some(function (k) { return (" " + nc + " ").indexOf(" " + k + " ") !== -1; })) return clauses[i];
    }
    return "";
  }

  function boldNumbersInEscaped(escaped) {
    return escaped.replace(/\b\d[\d.,]*\s*(trại sinh|đội|giáo dân|gia đình|khu mục vụ|ngành|chi đoàn|huynh trưởng|dự trưởng)\b/gi, function (m) {
      return "<b>" + m + "</b>";
    });
  }

  function bestPersonDisplayName(pool, toks, raw) {
    var ph = toks.join(" ");
    var candidates = [], rowCandidates = [];
    function scanText(txt, bucket) {
      var words = String(txt || "").split(/\s+/).filter(Boolean);
      for (var i = 0; i <= words.length - toks.length; i++) {
        var seg = words.slice(i, i + toks.length).join(" ");
        if (norm(seg) !== ph) continue;
        var s = i;
        while (s > 0 && s > i - 2) {
          var prev = words[s - 1];
          if (!/^[A-ZÀ-ỸĐ]/.test(prev) || /[,;.:]$/.test(prev)) break;
          if (/^(Linh|Thầy|Cha|Ông|Bà|Cô|Anh|Em)$/.test(prev)) break;
          s--;
        }
        bucket.push(words.slice(s, i + toks.length).join(" ").replace(/[,;.:]+$/, ""));
      }
    }
    pool.forEach(function (c) {
      if (c.row && c.row.person) scanText(c.row.person, rowCandidates);
      if (c.row && pairVal(c.row, "Linh mục")) scanText(pairVal(c.row, "Linh mục"), rowCandidates);
      if (c.text) scanText(c.text, candidates);
    });
    var finalCand = rowCandidates.length ? rowCandidates : candidates;
    if (finalCand.length) {
      finalCand.sort(function (a, b) { return b.length - a.length; });
      return finalCand[0];
    }
    // Dự phòng: lấy chuỗi từ liên tiếp trong câu hỏi gốc thuộc toks
    var toksSet = {}, rawWords = String(raw || "").replace(/\?/g, "").trim().split(/\s+/);
    toks.forEach(function (t) { toksSet[t] = 1; });
    var best = "", cur = [];
    rawWords.forEach(function (w) {
      if (toksSet[norm(w)]) { cur.push(w); } else {
        if (cur.join(" ").length > best.length) best = cur.join(" ");
        cur = [];
      }
    });
    if (cur.join(" ").length > best.length) best = cur.join(" ");
    return best || raw.replace(/\?/g, "").trim();
  }

  function renderSpecificLookup(index, q, found) {
    if (!found || !found.pool || !found.pool.length) return null;
    var pool = found.pool, toks = found.toks;
    function refPriority(c) {
      if (c.type === "row" && c.row && (c.row.role || pairVal(c.row, "Linh mục"))) return 0;
      if (c.type === "row" && pairVal(c.row, "Sự kiện")) return 1;
      if (c.type === "infobox") return 2;
      if (c.type === "sent") return 3;
      return 4;
    }
    var sortedForRefs = pool.slice().sort(function (a, b) { return refPriority(a) - refPriority(b); });
    var refs = uniqueRefs(sortedForRefs.map(function (c) { return refOfBlock(c.block); }));
    var isEventTopic = /trai sinh|su kien|trai he|hoi trai|giai bong|cup\b/.test(q.nq);
    var isPersonLike = !q.isHowMany && !isEventTopic && (q.isWho || (toks.length >= 2 && !q.isWhat && !q.isWhere && !q.isWhen && !/samson|giai|cup/.test(q.nq)));

    if (q.asksBirthYear) {
      var bCand = pool[0];
      var nm = normMap(bCand.text);
      var bm = /sinh nam (\d{4})/.exec(nm.s);
      var om = /thu phong(?: linh muc)? nam (\d{4})/.exec(nm.s);
      if (bm) {
        var personName = (bCand.row && (pairVal(bCand.row, "Linh mục") || bCand.row.person)) || extractMatchedSpan(bCand.text, toks) || q.raw;
        var lead = "<b>" + escapeHtml(personName) + "</b> sinh năm <b>" + bm[1] + "</b>";
        if (om) lead += ", thụ phong năm " + om[1];
        lead += ".";
        var details = [];
        pool.forEach(function (c) {
          if (c.type === "row" && c.row) {
            var t = c.row.pretty || c.row.text;
            if (details.length < 2) details.push(escapeHtml(t));
          }
        });
        var body = "<div>" + lead + "</div>" + (details.length ? ulHtml(details) : "");
        return makeRes(body, refs, ["Chánh xứ hiện nay là ai?", "Danh sách linh mục phụ trách", "Cha Nhạn chuyển sang giáo xứ nào?"]);
      }
    }

    if (isPersonLike) {
      var displayName = bestPersonDisplayName(pool, toks, q.raw);
      var roleLines = [], lmLines = [], eventLines = [], listGroups = {}, sentLines = [], infLines = [];
      var seenR = {}, seenL = {}, seenE = {}, seenS = {};

      pool.forEach(function (c) {
        if (c.type === "row" && c.row) {
          var r = c.row;
          if (r.role && r.person && matchAllTokens(norm(r.person), toks)) {
            var rl = "<b>" + escapeHtml(r.role) + ":</b> " + escapeHtml(r.person);
            if (!seenR[rl]) { seenR[rl] = 1; roleLines.push(rl); }
            return;
          }
          if (pairVal(r, "Linh mục") && matchAllTokens(norm(pairVal(r, "Linh mục")), toks)) {
            var ll = escapeHtml(r.pretty || r.text);
            if (!seenL[ll]) { seenL[ll] = 1; lmLines.push(ll); }
            return;
          }
          if (pairVal(r, "Sự kiện")) {
            var sk = pairVal(r, "Sự kiện"), tg = pairVal(r, "Thời gian"), nd = pairVal(r, "Nội dung");
            var prs = extractPersonEventRoles(nd, toks);
            prs.forEach(function (pr) {
              var el = "<b>" + escapeHtml(pr.label) + "</b> — " + escapeHtml(sk) + (tg ? " (" + escapeHtml(tg) + ")" : "");
              if (!seenE[el]) { seenE[el] = 1; eventLines.push(el); }
            });
            return;
          }
        }
        if (c.type === "listItem") {
          var key = c.block.id;
          if (!listGroups[key]) listGroups[key] = { heading: c.block.heading, items: [], block: c.block };
          if (listGroups[key].items.indexOf(c.text) < 0) listGroups[key].items.push(c.text);
          return;
        }
        if (c.type === "infobox") {
          if (infLines.indexOf(escapeHtml(c.text)) < 0) infLines.push(escapeHtml(c.text));
          return;
        }
        var sk2 = norm(c.text).slice(0, 100);
        if (!seenS[sk2]) {
          seenS[sk2] = true;
          sentLines.push(highlight(c.text, [displayName]));
        }
      });

      var body2 = "<div>Thông tin trong 2 trang Wikipedia liên quan đến <b>" + escapeHtml(displayName) + "</b>:</div>";
      var allItems = roleLines.concat(lmLines, infLines);
      var lKeys = Object.keys(listGroups);
      lKeys.forEach(function (k) {
        var g = listGroups[k];
        allItems.push("Có tên trong danh sách <b>" + escapeHtml(g.heading) + "</b>" + (g.items.length > 1 ? ": " + escapeHtml(g.items.join(", ")) : ""));
      });
      allItems = allItems.concat(eventLines);
      if (allItems.length) body2 += ulHtml(allItems.slice(0, 6));
      if (sentLines.length) {
        body2 += "<div style='margin-top:4px'>" + sentLines.slice(0, 2).join("<br>") + "</div>";
      }
      if (!allItems.length && !sentLines.length) return null;
      var chips = ["Ban Thường trực gồm những ai?", "Danh sách huynh trưởng", "Chánh xứ hiện nay là ai?"];
      return makeRes(body2, refs, chips);
    }

    // Sự kiện / chủ đề cụ thể không hỏi ngường
    var evRows = pool.filter(function (c) { return c.type === "row" && pairVal(c.row, "Sự kiện"); });
    if (evRows.length) {
      if (q.isHowMany) {
        var facts = [];
        evRows.forEach(function (c) {
          var r = c.row, sk = pairVal(r, "Sự kiện"), tg = pairVal(r, "Thời gian"), nd = pairVal(r, "Nội dung");
          var f = eventFactForHowMany(nd, q);
          if (f) {
            var line = "<b>" + escapeHtml(sk) + "</b>" + (tg ? " (" + escapeHtml(tg) + ")" : "") + ": " + boldNumbersInEscaped(escapeHtml(f));
            if (!/[.!?]$/.test(line)) line += ".";
            facts.push(line);
          }
        });
        if (facts.length) {
          return makeRes("<div>" + facts.slice(0, 2).join("<br><br>") + "</div>", refs,
            ["Phó trại trại hè 2025 là ai?", "Trại trưởng là ai?", "Cúp Samson là giải gì?"]);
        }
      }
      var evHtml = evRows.slice(0, 3).map(function (c) {
        var r = c.row, sk = pairVal(r, "Sự kiện"), tg = pairVal(r, "Thời gian"), nd = pairVal(r, "Nội dung");
        return "<div style='margin-bottom:6px'><b>" + escapeHtml(sk) + "</b>" + (tg ? " (" + escapeHtml(tg) + ")" : "") + "<br>" + escapeHtml(nd) + "</div>";
      });
      return makeRes(evHtml.join(""), refs, ["Cúp Samson là giải gì?", "Các hoạt động tiêu biểu của xứ đoàn", "Tại sao Xứ đoàn tạm ngừng hoạt động?"]);
    }

    var otherList = [], seenO = {};
    pool.forEach(function (c) {
      var t = c.type === "infobox" ? c.text : c.text;
      var k = norm(t);
      if (!seenO[k]) { seenO[k] = 1; otherList.push(escapeHtml(t)); }
    });
    if (!otherList.length) return null;
    var body3 = "<div>Thông tin tìm thấy trong 2 trang Wikipedia:</div>" + ulHtml(otherList.slice(0, 5));
    return makeRes(body3, refs, defaultChips(4));
  }



  // ---------- Các luật trả lời trực tiếp bám sát cấu trúc bài viết ----------
  function answerLocation(index, q) {
    var g = gxIdx(index), x = xdIdx(index);
    var gxLoc = ibFind(index, g, "Địa điểm");
    var xdLoc = ibFind(index, x, "Địa điểm");
    var xdZone = ibFind(index, x, "Vùng hoạt động");
    var geoBlocks = findBlocks(index, g, function (b) {
      return b.kind === "p" && norm(b.heading) === "vi tri dia ly";
    });

    if (q.isRiver) {
      var sRiver = [];
      geoBlocks.forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          if (norm(s).indexOf("song") !== -1) sRiver.push(s);
        });
      });
      if (sRiver.length) {
        return makeRes("<div>" + highlight(sRiver[0], pickHighlightPhrases(q.raw, q)) + "</div>" +
          (gxLoc ? "<div style='margin-top:4px'><b>" + escapeHtml(gxLoc.label) + ":</b> " + escapeHtml(gxLoc.value) + "</div>" : ""),
          [geoBlocks[0] ? refOfBlock(geoBlocks[0]) : refOfInfobox(index, g)], ["Giáo xứ Thánh Anrê ở đâu?", "Xứ đoàn ở đâu?", "Giới thiệu Giáo xứ Thánh Anrê"]);
      }
    }

    var onlyXD = q.mentionsXuDoan && !q.mentionsGiaoXu;
    var onlyGX = q.mentionsGiaoXu && !q.mentionsXuDoan;

    if (onlyXD) {
      var b1 = xdLoc ? "<div><b>Địa điểm sinh hoạt:</b> " + escapeHtml(xdLoc.value) + ".</div>" : "";
      var zoneLine = xdZone ? "<div style='margin-top:4px'><b>" + escapeHtml(xdZone.label) + ":</b> " + escapeHtml(xdZone.value) + "</div>" : "";
      return makeRes(b1 + zoneLine, [refOfInfobox(index, x)], ["Xứ đoàn thành lập khi nào?", "Tại sao Xứ đoàn tạm ngừng hoạt động?", "Có bao nhiêu chi đoàn?"]);
    }

    var geoText = geoBlocks.length ? splitSentences(geoBlocks[0].text).slice(0, 2).join(" ") : "";
    var geoHtml = geoText ? "<div style='margin-top:4px'>" + escapeHtml(geoText) + "</div>" : "";
    var gxBlock = "<div><b>Giáo xứ Thánh Anrê</b>" + (gxLoc ? ": " + escapeHtml(gxLoc.value) : "") + ".</div>" + geoHtml;
    if (onlyGX) {
      var gRef = geoBlocks.length ? refOfBlock(geoBlocks[0]) : refOfInfobox(index, g);
      return makeRes(gxBlock, [refOfInfobox(index, g), gRef], ["Giáo xứ nằm gần sông nào?", "Giáo xứ thành lập khi nào?", "Giáo xứ có mấy khu mục vụ?"]);
    }
    var xdBlock = "<div style='margin-top:6px'><b>Xứ đoàn Thánh Anrê</b>" + (xdLoc ? ": " + escapeHtml(xdLoc.value) : "") + ".</div>";
    return makeRes(gxBlock + xdBlock, [refOfInfobox(index, g), refOfInfobox(index, x)], defaultChips(4));
  }

  function answerChurchBuild(index, q) {
    var g = gxIdx(index);
    var ibStart = ibFind(index, g, "Khởi công");
    var ibDone = ibFind(index, g, function (it, nl) { return nl.indexOf("hoan thanh") === 0 || nl.indexOf("khanh thanh") !== -1; });
    var b = findBlocks(index, g, function (bl) {
      return norm(bl.heading).indexOf("giai doan ho le") !== -1 || norm(bl.path.join(" ")).indexOf("giai doan ho le") !== -1;
    })[0];
    var items = [];
    if (ibStart) items.push("<b>" + escapeHtml(ibStart.label) + ":</b> " + escapeHtml(ibStart.value));
    if (ibDone) items.push("<b>" + escapeHtml(ibDone.label) + ":</b> " + escapeHtml(ibDone.value));
    if (!items.length && !b) return null;
    var body = ulHtml(items);
    if (b) {
      var sents = splitSentences(b.text).filter(function (s) {
        var ns = norm(s);
        return ns.indexOf("khoi cong") !== -1 || ns.indexOf("khanh thanh") !== -1;
      });
      if (sents.length) body += "<div style='margin-top:4px'>" + escapeHtml(sents[0]) + "</div>";
    }
    var refs = [refOfInfobox(index, g)];
    if (b) refs.push(refOfBlock(b));
    return makeRes(body, refs, ["Giáo xứ thành lập khi nào?", "Linh mục chánh xứ tiên khởi là ai?", "Giáo xứ Thánh Anrê ở đâu?"]);
  }

  function answerFounded(index, q) {
    var g = gxIdx(index), x = xdIdx(index);
    var wantsXdOnly = q.mentionsXuDoan && !q.mentionsGiaoXu;
    var wantsGxOnly = q.mentionsGiaoXu && !q.mentionsXuDoan;

    function gxPart() {
      var ib = ibFind(index, g, function (it, nl) { return nl.indexOf("ngay thanh lap") === 0 || nl === "thanh lap"; });
      var blk = findBlocks(index, g, function (b) {
        return b.kind === "p" && norm(b.path.length ? b.path[b.path.length - 1] : b.heading).indexOf("nang len hang giao xu") === 0;
      })[0];
      var ibValClean = ib ? ib.value.replace(/\s*\([^)]*\)\s*$/, "") : "";
      var html = "<div><b>Giáo xứ Thánh Anrê:</b>" + (ib ? " thành lập (nâng lên hàng giáo xứ) vào <b>" + escapeHtml(ibValClean) + "</b>" : "") + ".</div>";
      if (blk) html += "<div style='margin-top:4px'>" + boldParishes(escapeHtml(blk.text)) + "</div>";
      return { html: html, refs: [refOfInfobox(index, g), blk ? refOfBlock(blk) : refOfInfobox(index, g)] };
    }

    function xdPart() {
      var ib = ibFind(index, x, function (it, nl) { return nl === "thanh lap" || nl.indexOf("ngay thanh lap") === 0; });
      var blk = findBlocks(index, x, function (b) {
        return b.kind === "p" && norm(b.heading).indexOf("giai doan khoi dau") === 0;
      })[0];
      var headTxt = ib ? "<b>" + escapeHtml(ib.value) + "</b>" : "";
      var html = "<div><b>Xứ đoàn Thánh Anrê</b> được thành lập vào năm " + (headTxt || "(xem nội dung dưới)") + ":</div>";
      var refList = [refOfInfobox(index, x)];
      if (blk) {
        html += "<div style='margin-top:4px'>" + highlight(blk.text, pickHighlightPhrases(q.raw, q)) + "</div>";
        refList.push(refOfBlock(blk));
      } else {
        // Dự phòng lấy ở trang giáo xứ nếu bài XD không có mục khởi đầu
        var gxBlk = findBlocks(index, g, function (b) {
          return b.kind === "p" && norm(b.heading).indexOf("xu doan thieu nhi thanh the") === 0;
        })[0];
        if (gxBlk) {
          html += "<div style='margin-top:4px'>" + escapeHtml(gxBlk.text) + "</div>";
          refList.push(refOfBlock(gxBlk));
        }
      }
      return { html: html, refs: refList };
    }

    if (wantsXdOnly) {
      var r1 = xdPart();
      return makeRes(r1.html, r1.refs, ["Tôn chỉ của Xứ đoàn là gì?", "Giáo xứ thành lập khi nào?", "Tại sao Xứ đoàn tạm ngừng hoạt động?"]);
    }
    if (wantsGxOnly) {
      var r2 = gxPart();
      return makeRes(r2.html, r2.refs, ["Nhà thờ Thánh Anrê khánh thành ngày nào?", "Xứ đoàn thành lập khi nào?", "Linh mục chánh xứ tiên khởi là ai?"]);
    }
    // Không nêu rõ GX hay XD -> trả lời tách bạch cả hai
    var p1 = gxPart(), p2 = xdPart();
    return makeRes(p1.html + "<div style='margin-top:8px'></div>" + p2.html, p1.refs.concat(p2.refs), defaultChips(4));
  }

  function answerPriests(index, q) {
    var g = gxIdx(index);
    var tb = findLmTable(index);
    var lmRoles = lmRolesFromInfobox(index);

    // Cha Nhạn chuyển sang giáo xứ nào
    if ((norm(q.raw).indexOf("nhan") !== -1 && /chuyen|giao xu nao|di dau|ve dau/.test(q.nq)) || (/nhan/.test(q.nq) && /ben sieu/.test(q.nq))) {
      var sentMove = "";
      var bMove = null;
      findBlocks(index, g, function (b) { return b.kind === "p" || b.kind === "intro"; }).forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          var ns = norm(s);
          if (!sentMove && ns.indexOf("nhan") !== -1 && ns.indexOf("chuyen") !== -1 && ns.indexOf("giao xu") !== -1) {
            sentMove = s; bMove = b;
          }
        });
      });
      if (sentMove) {
        var extra = "";
        if (tb) {
          var rowN = tb.rows.filter(function (r) { return norm(pairVal(r, "Linh mục")).indexOf("nhan") !== -1 && norm(r.text).indexOf("chuyen") !== -1; })[0];
          if (rowN) extra = "<div style='margin-top:4px' class='xd-wc-sub'>" + escapeHtml(rowN.pretty || rowN.text) + "</div>";
        }
        return makeRes("<div>" + boldParishes(escapeHtml(sentMove)) + "</div>" + extra,
          [bMove ? refOfBlock(bMove) : refOfInfobox(index, g), tb ? refOfBlock(tb) : refOfInfobox(index, g)],
          ["Chánh xứ hiện nay là ai?", "Phó xứ là ai?", "Danh sách linh mục phụ trách"]);
      }
    }

    // Chánh xứ tiên khởi
    if (q.nq.indexOf("tien khoi") !== -1) {
      var sTk = "", bTk = null;
      findBlocks(index, g, function (b) { return b.kind === "p"; }).forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          if (!sTk && norm(s).indexOf("tien khoi") !== -1) { sTk = s; bTk = b; }
        });
      });
      var rowsTk = tb ? tb.rows.filter(function (r) { return norm(r.text).indexOf("tien khoi") !== -1; }) : [];
      var bodyTk = (sTk ? "<div>" + escapeHtml(sTk) + "</div>" : "") +
        (rowsTk.length ? ulHtml(rowsTk.map(function (r) { return escapeHtml(r.pretty || r.text); })) : "");
      if (!bodyTk) return null;
      return makeRes(bodyTk, [bTk ? refOfBlock(bTk) : refOfInfobox(index, g), tb ? refOfBlock(tb) : refOfInfobox(index, g)],
        ["Chánh xứ hiện nay là ai?", "Danh sách linh mục phụ trách", "Giáo xứ thành lập khi nào?"]);
    }

    // Danh sách linh mục phụ trách / các chánh xứ qua các thời kỳ
    var isLmList = (q.wantsList || /danh sach/.test(q.nq)) && /linh muc|chanh xu|phu trach/.test(q.nq);
    isLmList = isLmList || (/cac (linh muc|chanh xu)|linh muc.*(qua cac|cac giai doan|cac nhiem ky)/.test(q.nq) && !q.isCurrent && q.nq.indexOf("tien khoi") === -1);
    if (isLmList && tb) {
      var bodyL = "<div>Danh sách linh mục phụ trách Giáo xứ Thánh Anrê theo Wikipedia:</div>" +
        ulHtml(tb.rows.map(function (r) { return escapeHtml(r.pretty || r.text); }));
      return makeRes(bodyL, [refOfBlock(tb), refOfInfobox(index, g)],
        ["Chánh xứ hiện nay là ai?", "Cha Nhạn chuyển sang giáo xứ nào?", "Linh mục chánh xứ tiên khởi là ai?"]);
    }

    // Phó xứ
    var asksPhoXu = q.nq.indexOf("pho xu") !== -1;
    if (asksPhoXu) {
      var pxName = lmRoles.map["pho xu"] || "";
      var sPx = "";
      findBlocks(index, g, function (b) { return b.kind === "p"; }).forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          var ns = norm(s);
          if (!sPx && ns.indexOf("pho xu") !== -1 && (!pxName || ns.indexOf(norm(pxName)) !== -1)) sPx = s;
        });
      });
      var bodyPx = "";
      if (pxName) bodyPx += "<div><b>Phó xứ hiện nay:</b> Linh mục <b>" + escapeHtml(pxName) + "</b>.</div>";
      if (sPx) bodyPx += "<div style='margin-top:4px'>" + escapeHtml(sPx) + "</div>";
      if (!bodyPx && lmRoles.raw) bodyPx = "<div><b>Linh mục phụ trách:</b> " + escapeHtml(lmRoles.raw) + "</div>";
      return makeRes(bodyPx || ulHtml(tb ? tb.rows.slice(-1).map(function (r) { return escapeHtml(r.pretty || r.text); }) : []),
        [refOfInfobox(index, g), findBlocks(index, g, function (b) { return norm(b.text).indexOf("pho xu") !== -1; })[0] ? refOfBlock(findBlocks(index, g, function (b) { return norm(b.text).indexOf("pho xu") !== -1; })[0]) : refOfInfobox(index, g)],
        ["Chánh xứ hiện nay là ai?", "Danh sách linh mục phụ trách", "Cha Nhạn chuyển sang giáo xứ nào?"]);
    }

    // Chánh xứ / linh mục phụ trách là ai
    var asksChanhXu = q.nq.indexOf("chanh xu") !== -1 || /linh muc phu trach.*la ai|ai.*phu trach.*giao xu|cha su/.test(q.nq);
    if (asksChanhXu) {
      var cxName = lmRoles.map["chanh xu"] || "";
      var sCx = "";
      findBlocks(index, g, function (b) { return b.kind === "p"; }).forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          var ns = norm(s);
          if (ns.indexOf("chanh xu") !== -1 && ns.indexOf("tien khoi") === -1 && ns.indexOf("ben sieu") === -1) {
            if (!sCx || (cxName && ns.indexOf(norm(cxName)) !== -1)) sCx = s;
          }
        });
      });
      var bodyCx = "";
      if (/linh muc phu trach/.test(q.nq) && lmRoles.raw) {
        bodyCx += "<div><b>Linh mục phụ trách:</b> " + escapeHtml(lmRoles.raw) + "</div>";
      } else if (cxName) {
        bodyCx += "<div><b>Chánh xứ hiện nay:</b> Linh mục <b>" + escapeHtml(cxName) + "</b>.</div>";
      }
      if (sCx) bodyCx += "<div style='margin-top:4px'>" + escapeHtml(sCx) + "</div>";
      if (!bodyCx) return null;
      return makeRes(bodyCx, [refOfInfobox(index, g), tb ? refOfBlock(tb) : refOfInfobox(index, g)],
        ["Phó xứ là ai?", "Linh mục chánh xứ tiên khởi là ai?", "Danh sách linh mục phụ trách"]);
    }

    // Linh mục nào sinh năm... hoặc hỏi chung về linh mục phụ trách (fallback về bảng LM nếu liên quan)
    if (tb && /linh muc phu trach/.test(q.nq)) {
      return makeRes("<div>" + escapeHtml(lmRoles.raw) + "</div>" + ulHtml(tb.rows.map(function (r) { return escapeHtml(r.pretty || r.text); })),
        [refOfInfobox(index, g), refOfBlock(tb)], defaultChips(4));
    }
    return null;
  }

  function answerGxStats(index, q) {
    var g = gxIdx(index);
    if (/giao dan|dan so/.test(q.nq) || (/gia dinh/.test(q.nq) && (q.isHowMany || q.isWhen || /bao nhieu/.test(q.nq)))) {
      var sGd = "", bGd = null;
      findBlocks(index, g, function (b) { return b.kind === "intro" || b.kind === "p"; }).forEach(function (b) {
        splitSentences(b.text).forEach(function (s) {
          if (!sGd && norm(s).indexOf("giao dan") !== -1 && /\d/.test(s)) { sGd = s; bGd = b; }
        });
      });
      if (sGd) {
        var escaped = boldNumbersInEscaped(escapeHtml(sGd));
        return makeRes("<div>" + escaped + "</div>", [bGd ? refOfBlock(bGd) : refOfInfobox(index, g)],
          ["Giáo xứ có mấy khu mục vụ?", "Các hội đoàn trong giáo xứ", "Giáo xứ Thánh Anrê ở đâu?"]);
      }
    }

    if (/khu muc vu|co cau giao xu|may khu|bao nhieu khu/.test(q.nq)) {
      var bKm = findBlocks(index, g, function (b) { return norm(b.heading).indexOf("co cau giao xu") !== -1 && b.kind === "p"; })[0];
      if (bKm) {
        return makeRes("<div>" + boldNumbersInEscaped(escapeHtml(bKm.text)) + "</div>", [refOfBlock(bKm)],
          ["Giáo xứ có bao nhiêu giáo dân?", "Các hội đoàn trong giáo xứ", "Cơ cấu tổ chức Xứ đoàn"]);
      }
    }

    if (/hoi doan/.test(q.nq)) {
      var listB = findBlocks(index, g, function (b) {
        return b.kind === "list" && norm(b.path.join(" ")).indexOf("cac hoi doan") !== -1;
      })[0];
      var leadB = findBlocks(index, g, function (b) {
        return b.kind === "p" && norm(b.path.join(" ")).indexOf("cac hoi doan") !== -1 && norm(b.text).indexOf("hoi doan") !== -1;
      })[0];
      if (listB && listB.items && listB.items.length) {
        var leadTxt = leadB ? leadB.text : "";
        var bodyH = (leadTxt ? "<div>" + escapeHtml(leadTxt) + "</div>" : "") + ulHtml(listB.items.map(function (it) { return escapeHtml(it.text); }));
        return makeRes(bodyH, [leadB ? refOfBlock(leadB) : refOfBlock(listB), refOfBlock(listB)],
          ["Giáo xứ có mấy khu mục vụ?", "Giáo xứ có bao nhiêu giáo dân?", "Các hoạt động của giáo xứ"]);
      }
    }
    return null;
  }

  function answerMotto(index, q) {
    if (!/ton chi|phuong cham|khau hieu|muc dich/.test(q.nq)) return null;
    var x = xdIdx(index);
    var ib = ibFind(index, x, function (it, nl) {
      if (/muc dich/.test(q.nq) && !/ton chi|phuong cham/.test(q.nq)) return nl.indexOf("muc dich") === 0;
      return nl.indexOf("phuong cham") === 0;
    });
    var ibMd = ibFind(index, x, "Mục đích");
    if (!ib) return null;
    var body = "<div><b>" + escapeHtml(ib.label) + ":</b> <b>" + escapeHtml(ib.value) + "</b></div>";
    if (ibMd && norm(ib.label).indexOf("phuong cham") !== -1) {
      body += "<div style='margin-top:4px'><b>Mục đích:</b> " + escapeHtml(ibMd.value) + "</div>";
    }
    return makeRes(body, [refOfInfobox(index, x)], ["Xứ đoàn thành lập khi nào?", "Có bao nhiêu chi đoàn?", "Xứ đoàn trưởng là ai?"]);
  }

  function answerStatusStop(index, q) {
    var isStop = /tam ngung|ngung hoat dong|dung hoat dong|khong con hoat dong|con hoat dong|hoat dong tro lai|tinh trang/.test(q.nq) ||
      (q.isWhy && /ngung|dung/.test(q.nq));
    if (!isStop) return null;
    var x = xdIdx(index);
    var ib = ibFind(index, x, "Tình trạng");
    var blks = findBlocks(index, x, function (b) {
      return norm(b.heading).indexOf("tam ngung hoat dong") !== -1 && b.kind === "p";
    });
    if (!ib && !blks.length) return null;
    var body = ib ? "<div><b>Tình trạng:</b> <b>" + escapeHtml(ib.value) + "</b></div>" : "";
    var lines = [];
    blks.forEach(function (b) {
      var sents = splitSentences(b.text);
      if (q.isWhy) {
        if (sents[0]) lines.push(sents[0]);
      } else {
        sents.forEach(function (s) { lines.push(s); });
      }
    });
    if (lines.length) {
      body += "<div style='margin-top:4px'>" + lines.map(escapeHtml).join(" ") + "</div>";
    }
    var refs = blks.map(function (b) { return refOfBlock(b); });
    refs.push(refOfInfobox(index, x));
    return makeRes(body, refs, ["Chánh xứ hiện nay là ai?", "Cha Nhạn chuyển sang giáo xứ nào?", "Xứ đoàn thành lập khi nào?"]);
  }

  function answerTuyenUy(index, q) {
    if (q.nq.indexOf("tuyen uy") === -1 || q.nq.indexOf("tuyen uy trai") !== -1) return null;
    var x = xdIdx(index);
    if (q.nq.indexOf("tuyen uy lien doan") !== -1) {
      var bLd = findBlocks(index, x, function (b) { return norm(b.text).indexOf("tuyen uy lien doan") !== -1; })[0];
      if (bLd) {
        var sLd = splitSentences(bLd.text).filter(function (s) { return norm(s).indexOf("tuyen uy lien doan") !== -1; })[0] || bLd.text;
        return makeRes("<div>" + escapeHtml(sLd) + "</div>", [refOfBlock(bLd)], ["Tuyên úy Xứ đoàn là ai?", "Horeb và Tabor là gì?", "Cơ cấu tổ chức Xứ đoàn"]);
      }
    }
    var ib = ibFind(index, x, function (it, nl) { return nl.indexOf("tuyen uy") === 0; });
    var bXd = findBlocks(index, x, function (b) { return b.kind === "p" && norm(b.text).indexOf("tuyen uy xu doan") !== -1; })[0];
    var sXd = "";
    if (bXd) {
      sXd = splitSentences(bXd.text).filter(function (s) { return norm(s).indexOf("tuyen uy xu doan") !== -1; })[0] || "";
    }
    if (!ib && !sXd) return null;
    var body = ib ? "<div><b>" + escapeHtml(ib.label) + ":</b> <b>" + escapeHtml(ib.value) + "</b></div>" : "";
    if (sXd) body += "<div style='margin-top:4px'>" + highlight(sXd, ["Tuyên úy Xứ đoàn"]) + "</div>";
    var refs = [refOfInfobox(index, x)];
    if (bXd) refs.push(refOfBlock(bXd));
    return makeRes(body, refs, ["Chánh xứ hiện nay là ai?", "Cha Nhạn chuyển sang giáo xứ nào?", "Xứ đoàn trưởng là ai?"]);
  }

  function answerHoreb(index, q) {
    if (!/horeb|tabor|cap i\b|cap ii\b/.test(q.nq)) return null;
    var x = xdIdx(index);
    var b = findBlocks(index, x, function (bl) {
      return bl.kind === "p" && (norm(bl.heading).indexOf("lien ket huan luyen") !== -1 || /horeb|tabor/.test(norm(bl.text)));
    })[0];
    if (!b) return null;
    var sents = splitSentences(b.text);
    var pick = sents.filter(function (s) {
      var ns = norm(s);
      if (q.nq.indexOf("tuyen uy") !== -1) return ns.indexOf("tuyen uy lien doan") !== -1 || ns.indexOf("tuyen uy") !== -1;
      return ns.indexOf("horeb") !== -1 || ns.indexOf("tabor") !== -1 || ns.indexOf("cap i") !== -1;
    });
    if (!pick.length) pick = sents;
    return makeRes("<div>" + pick.map(escapeHtml).join(" ") + "</div>", [refOfBlock(b)],
      ["Các khóa sa mạc đã tổ chức?", "Học những kỹ năng gì trong huấn luyện?", "Danh sách huynh trưởng"]);
  }



  function formatTermFromLead(lead) {
    var m = /nhi[eệ]m k[yỳ]\s+(\d{4}\s*[–-]\s*\d{4})/i.exec(lead || "");
    return m ? m[1].replace(/\s+/g, "") : "";
  }

  function findStaffTableBTT(index) {
    return findStaffTable(index);
  }

  function answerStaff(index, q) {
    var nq = q.nq;
    var isXdContext = q.mentionsXuDoan || /ban thuong truc|xu doan|truong nganh|thu quy|thu ky|quan kho|ngoai vu|noi vu|nghien huan|ky luat|truyen thong|ki thuat|ky thuat|chuyen trach/.test(nq);
    if (!isXdContext) return null;

    var tb = findStaffTable(index);
    if (!tb) return null;
    var lead = findLeadSentence(index, tb);
    var term = formatTermFromLead(lead);
    var termNote = term ? " (nhiệm kỳ " + term + ")" : "";

    // Hỏi chung về cơ cấu tổ chức Xứ đoàn
    if (/co cau to chuc|co cau cua xu doan|to chuc nhan su|mo hinh to chuc|ban dieu hanh xu doan/.test(nq) && !/chi doan|huynh truong|du truong/.test(nq)) {
      var x = xdIdx(index);
      var modelB = findBlocks(index, x, function (b) { return b.kind === "p" && norm(b.heading) === "co cau to chuc va nhan su"; })[0];
      var bttRows = tb.rows.filter(function (r) { return norm(r.buPhan || "").indexOf("ban thuong truc") !== -1; });
      var otherGroups = {};
      tb.rows.forEach(function (r) {
        var bp = r.buPhan || "";
        if (!bp || norm(bp).indexOf("ban thuong truc") !== -1) return;
        if (!otherGroups[bp]) otherGroups[bp] = [];
        otherGroups[bp].push(r.role);
      });
      var body = modelB ? "<div>" + escapeHtml(modelB.text) + "</div>" : "";
      if (lead) body += "<div style='margin-top:4px'>" + escapeHtml(lead) + "</div>";
      var lines = [];
      if (bttRows.length) {
        lines.push("<b>Ban Thường trực (" + bttRows.length + " chức danh):</b> " + escapeHtml(bttRows.map(function (r) { return r.role; }).join(", ")));
      }
      Object.keys(otherGroups).forEach(function (bp) {
        lines.push("<b>" + escapeHtml(bp) + ":</b> " + escapeHtml(otherGroups[bp].join(", ")));
      });
      if (lines.length) body += ulHtml(lines);
      var refsC = [];
      if (modelB) refsC.push(refOfBlock(modelB));
      refsC.push(refOfBlock(tb));
      return makeRes(body, refsC, ["Ban Thường trực gồm những ai?", "Xứ đoàn trưởng là ai?", "Có bao nhiêu chi đoàn?"]);
    }

    // Ban Thường trực gồm những ai / danh sách BTT
    if (/ban thuong truc/.test(nq) && !/pho ngoai vu|pho noi vu|nghien huan/.test(nq)) {
      var btt = tb.rows.filter(function (r) { return norm(r.buPhan || "").indexOf("ban thuong truc") !== -1; });
      if (!btt.length) return null;
      var bodyB = (lead ? "<div>" + escapeHtml(lead) + "</div>" : "<div>Ban Thường trực Xứ đoàn" + escapeHtml(termNote) + " gồm:</div>") +
        ulHtml(btt.map(function (r) { return "<b>" + escapeHtml(r.role) + ":</b> " + escapeHtml(r.person); }));
      var otherBp = [], seenBp = {};
      tb.rows.forEach(function (r) {
        var bp = r.buPhan || "";
        if (bp && norm(bp).indexOf("ban thuong truc") === -1 && !seenBp[bp]) { seenBp[bp] = 1; otherBp.push(bp); }
      });
      if (otherBp.length) {
        bodyB += "<div class='xd-wc-sub' style='margin-top:6px'>Ngoài ra, bộ máy quản trị còn có <b>" + escapeHtml(otherBp.join(" và ")) + "</b>.</div>";
      }
      return makeRes(bodyB, [refOfBlock(tb)], ["Xứ đoàn trưởng là ai?", "Thủ quỹ là ai?", "Trưởng ngành Nghĩa là ai?"]);
    }

    // Các chức danh cụ thể -> map theo chuỗi đã chuẩn hóa của cột Chức vụ
    var roleDefs = [
      { re: /xu doan pho ngoai vu|pho ngoai vu|ngoai vu/, keys: ["ngoai vu"], label: "Xứ đoàn phó Ngoại vụ" },
      { re: /xu doan pho noi vu|pho noi vu|noi vu/, keys: ["noi vu"], label: "Xứ đoàn phó Nội vụ" },
      { re: /nghien huan/, keys: ["nghien huan"], label: "Xứ đoàn phó Nghiên huấn" },
      { re: /xu doan pho\b/, keys: ["xu doan pho"], allPrefix: true, label: "Xứ đoàn phó" },
      { re: /truong nganh.*nghia|nganh nghia.*la ai/, keys: ["truong nganh nghia"], label: "Trưởng ngành Nghĩa" },
      { re: /truong nganh.*thieu|nganh thieu.*la ai/, keys: ["truong nganh thieu"], label: "Trưởng ngành Thiếu" },
      { re: /truong nganh.*(au|chien)|(nganh au chien|au chien).*la ai/, keys: ["truong nganh au chien"], label: "Trưởng ngành Ấu – Chiên" },
      { re: /thu quy/, keys: ["thu quy"], label: "Thủ quỹ" },
      { re: /thu ky/, keys: ["thu ky"], label: "Thư ký" },
      { re: /quan kho/, keys: ["quan kho"], label: "Quản kho" },
      { re: /ky luat|ki luat/, keys: ["ky luat"], label: "Trưởng Kỷ luật" },
      { re: /truyen thong/, keys: ["truyen thong"], label: "Trưởng Truyền thông" },
      { re: /ky thuat|ki thuat/, keys: ["ky thuat"], label: "Trưởng Kỹ thuật" },
      { re: /xu doan truong/, keys: ["xu doan truong"], label: "Xứ đoàn trưởng" }
    ];

    for (var i = 0; i < roleDefs.length; i++) {
      var def = roleDefs[i];
      if (!def.re.test(nq)) continue;
      // Tránh bắt nhầm hỏi về chi đoàn / thành viên ngành thay vì trưởng ngành
      if (def.label.indexOf("Trưởng ngành") === 0 && /chi doan/.test(nq) && nq.indexOf("truong nganh") === -1) continue;

      var matched = tb.rows.filter(function (r) {
        var nr = norm(r.role || "");
        if (def.allPrefix) return nr.indexOf(def.keys[0]) === 0;
        return def.keys.some(function (k) { return nr === k || nr.indexOf(k) !== -1; });
      });
      if (!matched.length) continue;

      // Nếu hỏi lịch sử các XĐ trưởng/phó qua nhiệm kỳ thì lấy thêm đoạn văn tương ứng
      if (q.wantsList && /qua cac nhiem ky|cac nhiem ky|tu truoc den nay/.test(nq) && def.label.indexOf("Xứ đoàn") === 0) {
        var histB = findBlocks(index, xdIdx(index), function (b) { return b.kind === "p" && /qua cac nhiem ky/.test(norm(b.text)); })[0];
        if (histB) {
          return makeRes("<div>" + escapeHtml(histB.text) + "</div>", [refOfBlock(histB), refOfBlock(tb)],
            ["Xứ đoàn trưởng là ai?", "Xứ đoàn phó ngoại vụ là ai?", "Ban Thường trực gồm những ai?"]);
        }
      }

      var bodyS;
      if (matched.length === 1) {
        bodyS = "<div><b>" + escapeHtml(matched[0].role) + ":</b> <b>" + escapeHtml(matched[0].person) + "</b>" + escapeHtml(termNote) + ".</div>" +
          "<div class='xd-wc-sub' style='margin-top:4px'>Thuộc " + escapeHtml(matched[0].buPhan || "Ban Điều hành") + " của Xứ đoàn Thánh Anrê.</div>";
      } else {
        bodyS = "<div>Các chức danh <b>" + escapeHtml(def.label) + "</b>" + escapeHtml(termNote) + ":</div>" +
          ulHtml(matched.map(function (r) { return "<b>" + escapeHtml(r.role) + ":</b> " + escapeHtml(r.person); }));
      }
      var refsS = [refOfBlock(tb)];
      if (tb) refsS.push(refOfInfobox(index, xdIdx(index)));
      return makeRes(bodyS, refsS, ["Ban Thường trực gồm những ai?", "Xứ đoàn trưởng là ai?", "Có bao nhiêu chi đoàn?"]);
    }

    // Hỏi chung Nhóm Chuyên trách
    if (/chuyen trach|hanh chinh/.test(nq)) {
      var ct = tb.rows.filter(function (r) { return norm(r.buPhan || "").indexOf("chuyen trach") !== -1; });
      if (ct.length) {
        return makeRes(ulHtml(ct.map(function (r) { return "<b>" + escapeHtml(r.role) + ":</b> " + escapeHtml(r.person); })),
          [refOfBlock(tb)], ["Ban Thường trực gồm những ai?", "Thư ký là ai?", "Thủ quỹ là ai?"]);
      }
    }
    return null;
  }

  function answerChiDoan(index, q) {
    var nq = q.nq;
    if (!/chi doan|nganh nghia|nganh thieu|nganh au/.test(nq)) return null;
    // Không lẫn với trưởng ngành
    if (/truong nganh/.test(nq) && /la ai|ai$/.test(nq)) return null;

    var tb = findCdTable(index);
    if (!tb) return null;
    var lead = findLeadSentence(index, tb);
    var leadShort = "";
    if (lead) {
      var ss = splitSentences(lead);
      leadShort = ss.length ? ss[ss.length - 1] : lead;
    }

    var wantThieu = /nganh thieu/.test(nq);
    var wantNghia = /nganh nghia/.test(nq);
    var wantAu = /au chien|nganh au\b/.test(nq);

    var filtered = tb.rows.filter(function (r) {
      var ng = norm(pairVal(r, "Ngành") || r.pretty);
      if (wantThieu) return ng.indexOf("nganh thieu") !== -1;
      if (wantNghia) return ng.indexOf("nganh nghia") !== -1;
      if (wantAu) return ng.indexOf("nganh au") !== -1;
      return true;
    });
    if (!filtered.length) return null;

    if (filtered.length === 1 && (wantThieu || wantNghia || wantAu)) {
      var r0 = filtered[0];
      var ngName = pairVal(r0, "Ngành") || "";
      var cdVal = pairVal(r0, "Các chi đoàn trực thuộc") || "";
      var cnt = cdVal ? cdVal.split(",").length : 0;
      var bodyOne = "<div><b>" + escapeHtml(ngName) + "</b> gồm <b>" + cnt + " chi đoàn</b>:</div>" +
        "<div style='margin-top:4px'>" + escapeHtml(cdVal) + ".</div>";
      return makeRes(bodyOne, [refOfBlock(tb)], ["Có bao nhiêu chi đoàn?", "Trưởng ngành " + ngName.replace(/^Ngành\s+/i, "") + " là ai?", "Danh sách dự trưởng"]);
    }

    var lines = filtered.map(function (r) {
      var ngName = pairVal(r, "Ngành") || "";
      var cdVal = pairVal(r, "Các chi đoàn trực thuộc") || r.pretty;
      return "<b>" + escapeHtml(ngName) + ":</b> " + escapeHtml(cdVal);
    });
    var bodyAll = (leadShort ? "<div>" + boldNumbersInEscaped(escapeHtml(leadShort)) + "</div>" : "") + ulHtml(lines);
    return makeRes(bodyAll, [refOfBlock(tb)], ["Trưởng ngành Thiếu là ai?", "Danh sách dự trưởng", "Tôn chỉ của Xứ đoàn là gì?"]);
  }

  function answerLeaders(index, q) {
    var nq = q.nq;
    var hasDu = /du truong/.test(nq);
    var hasHt = /huynh truong/.test(nq);
    if (!hasDu && !hasHt) return null;

    var x = xdIdx(index);
    var htLists = findListBlocksByHeading(index, x, "huynh truong");
    var duLists = findListBlocksByHeading(index, x, "du truong");
    var leadB = findBlocks(index, x, function (b) {
      return b.kind === "p" && norm(b.heading) === "danh sach huynh truong va du truong";
    })[0];

    // Chỉ hỏi số lượng chung đội ngũ HT/DT -> lấy infobox Thành viên + câu dẫn nếu phù hợp
    var ibTv = ibFind(index, x, "Thành viên");
    var body = "", refs = [], leadHtml = leadB ? "<div" + (q.isHowMany ? " class='xd-wc-sub' style='margin-top:6px'" : "") + ">" + boldNumbersInEscaped(escapeHtml(leadB.text)) + "</div>" : "";
    if (leadB) refs.push(refOfBlock(leadB));
    if (!q.isHowMany && leadHtml) body += leadHtml;

    if (hasHt && htLists.length) {
      var htItems = htLists[0].items || [];
      var htHead = q.isHowMany
        ? "<div><b>Danh sách chi tiết</b> trên Wikipedia liệt kê <b>" + htItems.length + " Huynh trưởng</b>:</div>"
        : "<div style='margin-top:6px'><b>Danh sách Huynh trưởng</b> được nêu trên Wikipedia (" + htItems.length + " tên trong danh sách chi tiết):</div>";
      body += htHead + ulHtml(htItems.map(function (it) { return "<b>" + escapeHtml(it.text) + "</b>"; }));
      htLists.forEach(function (b) { refs.push(refOfBlock(b)); });
    }
    if (hasDu && duLists.length) {
      var duItems = duLists[0].items || [];
      var duHead = q.isHowMany
        ? "<div><b>Danh sách chi tiết</b> trên Wikipedia liệt kê <b>" + duItems.length + " Dự trưởng</b>:</div>"
        : "<div style='margin-top:6px'><b>Danh sách Dự trưởng</b> (" + duItems.length + " tên trong danh sách chi tiết):</div>";
      body += duHead + ulHtml(duItems.map(function (it) { return "<b>" + escapeHtml(it.text) + "</b>"; }));
      duLists.forEach(function (b) { refs.push(refOfBlock(b)); });
    }
    if (q.isHowMany && leadHtml) body += leadHtml;
    if (!body) return null;
    if (!refs.length && ibTv) refs.push(refOfInfobox(index, x));
    var chips = hasDu && !hasHt
      ? ["Danh sách huynh trưởng", "Có bao nhiêu chi đoàn?", "Học những kỹ năng gì trong huấn luyện?"]
      : ["Có những dự trưởng nào?", "Có bao nhiêu chi đoàn?", "Ban Thường trực gồm những ai?"];
    return makeRes(body, refs, chips);
  }

  function answerTraining(index, q) {
    var nq = q.nq;
    var isSkill = /ky nang|ki nang/.test(nq);
    var isTrainContent = /huan luyen|dao tao/.test(nq) && /hoc|noi dung|chuong trinh|day gi|nhung gi|gi trong/.test(nq) && !/sa mac|horeb|tabor|chi doan|tuyen uy/.test(nq);
    if (!isSkill && !isTrainContent) return null;
    var x = xdIdx(index);
    var b = findBlocks(index, x, function (bl) { return bl.kind === "p" && norm(bl.heading) === "huan luyen tai giao xu"; })[0];
    if (!b) return null;
    var sents = splitSentences(b.text);
    return makeRes("<div>" + sents.map(function (s) { return escapeHtml(s); }).join(" ") + "</div>", [refOfBlock(b)],
      ["Các khóa sa mạc đã tổ chức?", "Danh sách dự trưởng", "Horeb và Tabor là gì?"]);
  }

  function answerSamMac(index, q) {
    var nq = q.nq;
    if (!/sa mac/.test(nq)) return null;
    // Không lấy nhầm Horeb/Tabor nếu câu hỏi nói rõ Horeb/Tabor
    if (/horeb|tabor/.test(nq)) return null;

    var g = gxIdx(index), x = xdIdx(index);
    var gxListItem = "", gxBlock = null;
    findBlocks(index, g, function (b) { return b.kind === "list"; }).forEach(function (b) {
      (b.items || []).forEach(function (it) {
        if (!gxListItem && norm(it.text).indexOf("sa mac") !== -1) { gxListItem = it.text; gxBlock = b; }
      });
    });

    var body = "", refs = [];
    if (gxListItem) {
      var afterColon = gxListItem.indexOf(":") !== -1 ? gxListItem.slice(gxListItem.indexOf(":") + 1) : gxListItem;
      var parts = afterColon.split(/\s*,\s*|\s+và\s+|\s+va\s+/i).map(function (s) { return s.replace(/[.;]+$/, "").trim(); }).filter(Boolean);
      if (parts.length) {
        body += "<div>Các khóa <b>sa mạc huấn luyện</b> huynh trưởng và dự trưởng được Wikipedia ghi nhận:</div>" +
          ulHtml(parts.map(function (p) { return "<b>" + escapeHtml(p) + "</b>"; }));
        refs.push(refOfBlock(gxBlock));
      }
    }
    var xdSentences = [];
    findBlocks(index, x, function (b) { return b.kind === "p" || b.kind === "intro"; }).forEach(function (b) {
      splitSentences(b.text).forEach(function (s) {
        if (norm(s).indexOf("sa mac") !== -1 && xdSentences.indexOf(s) === -1) {
          // Ưu tiên câu có nêu tên khóa cụ thể
          if (/\([A-Za-zÀ-ỹ][^)]*\d{4}[^)]*\)/.test(s)) {
            xdSentences.push(s);
            if (!refs.some(function (r) { return r.url === refOfBlock(b).url; })) refs.push(refOfBlock(b));
          }
        }
      });
    });
    if (!body && xdSentences.length) {
      body = "<div>" + xdSentences.slice(0, 2).map(escapeHtml).join("<br>") + "</div>";
    } else if (!body) {
      // Dự phòng: bất kỳ câu nào nhắc sa mạc
      var anyS = [];
      [g, x].forEach(function (pi) {
        findBlocks(index, pi, function (b) { return b.kind === "p" || b.kind === "intro"; }).forEach(function (b) {
          splitSentences(b.text).forEach(function (s) {
            if (norm(s).indexOf("sa mac") !== -1 && anyS.length < 3) { anyS.push(s); refs.push(refOfBlock(b)); }
          });
        });
      });
      if (anyS.length) body = "<div>" + anyS.map(escapeHtml).join("<br>") + "</div>";
    }
    if (!body) return null;
    return makeRes(body, uniqueRefs(refs), ["Horeb và Tabor là gì?", "Học những kỹ năng gì trong huấn luyện?", "Trại hè Con Đường Hành Hương 2025"]);
  }

  function extractRolesGeneric(nd) {
    var out = [];
    var segs = extractLabeledSegments(nd);
    segs.forEach(function (sg) {
      var lab = sg.cleanLabel || sg.label;
      if (lab.length <= 35) out.push({ label: lab, value: sg.value.trim() });
    });
    var re = /\(([^()]+)\)/g, m;
    while ((m = re.exec(nd))) {
      var inside = m[1];
      var pre = nd.slice(Math.max(0, m.index - 70), m.index);
      var sNorm = " " + norm(pre) + " ";
      var markers = [" gom ", " va ", " voi ", " cung voi "];
      var bestCut = -1, bestLen = 0;
      markers.forEach(function (mk) {
        var pos = sNorm.lastIndexOf(mk);
        if (pos >= 0 && pos > bestCut) { bestCut = pos; bestLen = mk.length; }
      });
      var labelPart = bestCut >= 0 ? sNorm.slice(bestCut + bestLen) : sNorm;
      labelPart = labelPart.replace(/^\d+\s+/, "").trim();
      if (!labelPart) continue;
      var labOrig = extractMatchedSpan(pre, labelPart.split(" ")) || labelPart;
      labOrig = labOrig.charAt(0).toUpperCase() + labOrig.slice(1);
      if (labOrig.length > 35) continue;
      if (!out.some(function (x) { return norm(x.label) === norm(labOrig); })) {
        out.push({ label: labOrig, value: inside });
      }
    }
    return out;
  }

  function answerEventRole(index, q) {
    var nq = q.nq;
    var roleKeys = [];
    if (/tuyen uy trai/.test(nq)) roleKeys.push("tuyen uy trai");
    if (/pho trai/.test(nq)) roleKeys.push("pho trai");
    if (/trai truong/.test(nq)) roleKeys.push("trai truong");
    if (/trong tai/.test(nq)) roleKeys.push("trong tai");
    if (/huan luyen vien|hlv/.test(nq)) roleKeys.push("huan luyen vien");
    if (!roleKeys.length) return null;
    if (!(q.isWho || /la ai|nhung ai|gom|co nhung|la nhung/.test(nq))) return null;

    var tb = findEventTable(index);
    if (!tb) return null;

    var roleNameHints = { "tuyen uy trai": "Tuyên úy trại", "pho trai": "Phó trại", "trai truong": "Trại trưởng", "trong tai": "Trọng tài", "huan luyen vien": "Huấn luyện viên" };

    // Chấm điểm từng dòng sự kiện theo năm & tên riêng của sự kiện trong câu hỏi
    var evWords = ["hanh huong", "hiep nhat", "thanh xuan", "samson", "bong da", "ngon lua"];
    var scored = [];
    tb.rows.forEach(function (r) {
      var sk = pairVal(r, "Sự kiện") || "", tg = pairVal(r, "Thời gian") || "", nd = pairVal(r, "Nội dung") || "";
      var nsk = norm(sk), nall = norm(sk + " " + tg + " " + nd);
      var roles = extractRolesGeneric(nd).filter(function (ro) {
        var nl = norm(ro.label);
        return roleKeys.some(function (rk) { return nl === rk || nl.indexOf(rk) !== -1; });
      });
      if (!roles.length) return;
      var sc = 0, hasYearMatch = !q.years.length, hasNameMatch = false;
      if (q.years.length) {
        q.years.forEach(function (y) { if (nall.indexOf(y) !== -1) hasYearMatch = true; });
        if (!hasYearMatch) return;
        sc += 20;
      }
      var nameHits = 0;
      evWords.forEach(function (w) {
        if (nq.indexOf(w) !== -1 && nsk.indexOf(w) !== -1) nameHits++;
      });
      if (nameHits > 0) { sc += nameHits * 15; hasNameMatch = true; }
      scored.push({ r: r, roles: roles, sk: sk, tg: tg, score: sc });
    });
    if (!scored.length) return null;

    scored.sort(function (a, b) { return b.score - a.score; });
    var topSc = scored[0].score;
    var chosen = scored.filter(function (s) { return s.score === topSc; }).slice(0, 3);

    var items = [];
    chosen.forEach(function (c) {
      c.roles.forEach(function (ro) {
        var nmVal = ro.value.replace(/^linh mục\s+/i, "LM ").replace(/^thầy\s+/i, "thầy ");
        items.push("<b>" + escapeHtml(roleNameHints[norm(ro.label)] || ro.label) + ":</b> " + escapeHtml(ro.value) +
          " — <i>" + escapeHtml(c.sk) + "</i>" + (c.tg ? " (" + escapeHtml(c.tg) + ")" : ""));
      });
    });
    return makeRes(ulHtml(items), [refOfBlock(tb)],
      ["Phó trại trại hè 2025 là ai?", "Trại hè Con Đường Hành Hương 2025", "Cúp Samson là giải gì?"]);
  }

  function answerActivities(index, q) {
    var nq = q.nq;
    var isActAsk = /hoat dong tieu bieu|cac hoat dong|nhung hoat dong|sinh hoat tieu bieu|hoat dong gi|nhung su kien/.test(nq);
    if (!isActAsk) return null;
    if (/hoi doan|muc vu|tong do|pho xu/.test(nq)) return null;
    var x = xdIdx(index);
    var tb = findEventTable(index);
    var leadB = findBlocks(index, x, function (b) { return b.kind === "p" && norm(b.heading) === "cac hoat dong tieu bieu"; })[0];
    if (!tb && !leadB) return null;
    var body = leadB ? "<div>" + escapeHtml(leadB.text) + "</div>" : "";
    var refs = [];
    if (leadB) refs.push(refOfBlock(leadB));
    if (tb) {
      body += ulHtml(tb.rows.map(function (r) {
        var sk = pairVal(r, "Sự kiện") || r.pretty, tg = pairVal(r, "Thời gian") || "";
        return "<b>" + escapeHtml(sk) + "</b>" + (tg ? " — " + escapeHtml(tg) : "");
      }));
      refs.push(refOfBlock(tb));
    }
    return makeRes(body, refs, ["Trại hè Con Đường Hành Hương 2025", "Cúp Samson là giải gì?", "Các khóa sa mạc đã tổ chức?"]);
  }



  // ---------- Chào hỏi / danh tính bot & tổng quan ----------
  function answerSocial(q) {
    var refs = defaultRefs();
    if (q.isGreeting) {
      return makeRes("<div>Chào bạn! Mình là trợ lý tra cứu <b>Giáo xứ Thánh Anrê</b> và <b>Xứ đoàn Thánh Anrê</b> trên Wikipedia.<br>Bạn muốn hỏi về lịch sử, linh mục, nhân sự, chi đoàn hay các hoạt động — cứ nhắn mình nhé!</div>",
        refs, defaultChips(4));
    }
    if (q.isThanks) {
      return makeRes("<div>Rất vui được giúp bạn! Cần tra cứu thêm gì trong 2 trang Wikipedia thì cứ hỏi mình nhé.</div>",
        refs, defaultChips(4));
    }
    if (q.isBye) {
      return makeRes("<div>Chào bạn, chúc bạn một ngày bình an! Khi cần tra cứu lại cứ bấm vào biểu tượng trò chuyện nhé.</div>",
        refs, defaultChips(4));
    }
    if (q.isBotIdentity) {
      return makeRes("<div>Mình là <b>trợ lý hỏi đáp tự động</b> của ứng dụng Xứ Đoàn Thánh Anrê.<br>Mình chỉ dựa vào nội dung của đúng <b>2 trang Wikipedia</b> để trả lời:</div>" +
        ulHtml([
          "<b>Giáo xứ Thánh Anrê</b> (vị trí, lịch sử, linh mục, giáo dân, hội đoàn…)",
          "<b>Xứ đoàn Thánh Anrê</b> (thành lập, tôn chỉ, Ban Thường trực, chi đoàn, huynh/dự trưởng, trại hè…)"
        ]) + "<div>Nếu câu hỏi nằm ngoài 2 trang này, mình sẽ nói rõ là chưa tìm thấy chứ không đoán bừa.</div>",
        refs, defaultChips(4));
    }
    return null;
  }

  function answerOverviewIfAsked(index, q) {
    var g = gxIdx(index), x = xdIdx(index);
    var gTitle = norm(index.pages[g].title), xTitle = norm(index.pages[x].title);
    var bareGx = q.nq.length >= 4 && (q.nq === gTitle || (q.nq.indexOf("giao xu") === 0 && q.properTokens.length === 0 && q.tokens.length <= 5));
    var bareXd = q.nq.length >= 4 && (q.nq === xTitle || (q.nq.indexOf("xu doan") === 0 && q.properTokens.length === 0 && q.tokens.length <= 5 && !q.isWhen && !q.isWhere));

    if (bareXd && !bareGx) return buildOverview(index, x);
    if (bareGx && !bareXd) return buildOverview(index, g);

    if (q.wantsSummary || q.nq.indexOf("tong quan") !== -1) {
      // Nếu câu hỏi có chủ đề hẹp cụ thể (ví dụ "giới thiệu về các hoạt động") thì để luật chuyên môn xử lý
      var narrow = /chi doan|huynh truong|du truong|ban thuong truc|linh muc|tuyen uy|trai|sa mac|khoi cong|khanh thanh|tinh trang|tam ngung/.test(q.nq);
      if (narrow) return null;
      var onlyG = q.mentionsGiaoXu && !q.mentionsXuDoan;
      var onlyX = q.mentionsXuDoan && !q.mentionsGiaoXu;
      if (onlyG) return buildOverview(index, g);
      if (onlyX) return buildOverview(index, x);
      var gRes = buildOverview(index, g, defaultChips(4));
      var xRes = buildOverview(index, x, defaultChips(4));
      var gIntro = index.pages[g].introBlocks[0] ? index.pages[g].introBlocks[0].text : "";
      var xIntro = index.pages[x].introBlocks[0] ? index.pages[x].introBlocks[0].text : "";
      var body = "<div><b>Giáo xứ Thánh Anrê:</b> " + escapeHtml(gIntro) + "</div>" +
        "<div style='margin-top:6px'><b>Xứ đoàn Thánh Anrê:</b> " + escapeHtml(xIntro) + "</div>";
      return makeRes(body, [refOfInfobox(index, g), refOfInfobox(index, x)],
        ["Giáo xứ thành lập khi nào?", "Xứ đoàn thành lập khi nào?", "Chánh xứ hiện nay là ai?", "Có bao nhiêu chi đoàn?"]);
    }
    return null;
  }

  function answerJurisdiction(index, q) {
    var nq = q.nq;
    if (!/giao phan|giao hat|giao tinh/.test(nq)) return null;
    if (/tuyen uy|lien doan/.test(nq)) return null;
    var g = gxIdx(index);
    var rows = [];
    ["Giáo phận", "Giáo hạt", "Giáo tỉnh"].forEach(function (label) {
      var nlTarget = norm(label);
      var it = ibFind(index, g, function (itx, nl) { return nl === nlTarget; });
      if (it) rows.push("<li><b>" + escapeHtml(label) + ":</b> " + escapeHtml(it.value) + "</li>");
    });
    if (!rows.length) return null;
    var body = "<div>Theo thông tin Giáo xứ Thánh Anrê:</div><ul>" + rows.join("") + "</ul>";
    var introB = index.pages[g].introBlocks && index.pages[g].introBlocks[0];
    if (introB) {
      var s0 = splitSentences(introB.text)[0];
      if (s0) body += "<div class='xd-wc-sub' style='margin-top:4px'>" + escapeHtml(s0) + "</div>";
    }
    var introMeta = findBlocks(index, g, function (b) { return b.kind === "intro"; })[0];
    return makeRes(body, [refOfInfobox(index, g), refOfBlock(introMeta)],
      ["Chánh xứ hiện nay là ai?", "Giáo xứ ở đâu?", "Giáo xứ thành lập khi nào?"]);
  }

  function isClearlyOutOfScope(index, q) {
    var nq = q.nq;
    var suspects = [
      "vo dich", "world cup", "sea games", "doi tuyen", "thu do", "tong thong",
      "thu tuong", "thoi tiet", "ty gia", "gia vang", "chung khoan", "bitcoin", "ngoai giao"
    ];
    var hitSuspect = null;
    for (var i = 0; i < suspects.length; i++) {
      if ((" " + nq + " ").indexOf(" " + suspects[i] + " ") !== -1) { hitSuspect = suspects[i]; break; }
    }
    if (!hitSuspect) return false;
    if (!index._allNormCache) {
      var allTxt = [];
      index.blocks.forEach(function (b) {
        if (b.text) allTxt.push(b.text);
        if (b.infobox) b.infobox.forEach(function (it) { allTxt.push(it.value); });
        if (b.rows) b.rows.forEach(function (r) { allTxt.push(r.valuesOnly || r.pretty || r.text || ""); });
        if (b.items) b.items.forEach(function (it) { allTxt.push(it.text || ""); });
      });
      index._allNormCache = " " + norm(allTxt.join(" ")) + " ";
    }
    return index._allNormCache.indexOf(" " + hitSuspect + " ") === -1;
  }

  // ---------- Tìm kiếm chấm điểm dự phòng ----------
  function scoreUnit(u, q, idfFn) {
    var headT = norm(u.heading).split(" ").filter(Boolean);
    var pathT = norm((u.path || []).slice(0, -1).join(" ")).split(" ").filter(Boolean);
    var headSet = {}, pathSet = {};
    headT.forEach(function (t) { headSet[t] = 1; });
    pathT.forEach(function (t) { pathSet[t] = 1; });

    var matchedContent = [], score = 0;
    q.qContent.forEach(function (t) {
      var w = idfFn(t);
      var inText = u.padText.indexOf(" " + t + " ") !== -1;
      if (inText) {
        matchedContent.push(t);
        score += w * (DOMAIN_GENERIC[t] ? 0.5 : 2.0);
        if (headSet[t]) score += w * 2.2;
        else if (pathSet[t]) score += w * 0.6;
      } else if (u.padHead.indexOf(" " + t + " ") !== -1) {
        score += w * 1.8;
      }
    });

    // Cụm 2+ từ khớp liên tiếp trong nội dung hoặc tiêu đề
    var phraseHit = 0;
    (q.phrases || []).forEach(function (ph) {
      if (ph.length < 4) return;
      var pPh = " " + ph + " ";
      if (u.padText.indexOf(pPh) !== -1) {
        var ws = ph.split(" ").length;
        var b = ws >= 3 ? 14 : 6;
        score += b;
        if (ph.length > phraseHit) phraseHit = ph.length;
      } else if (u.padHead.indexOf(pPh) !== -1) {
        score += 8;
        if (ph.length + 2 > phraseHit) phraseHit = ph.length + 2;
      }
    });

    // Không thưởng cụm chỉ toàn từ nền tảng trang (đã loại ở phrases, kiểm tra lại)
    var nq = q.nq;
    var uh = norm(u.heading), up = norm((u.path || []).join(" "));

    // Phạt chéo Dự trưởng <-> Huynh trưởng
    if (/du truong/.test(nq) && uh.indexOf("huynh truong") !== -1 && uh.indexOf("du truong") === -1) score *= 0.25;
    if (/huynh truong/.test(nq) && !/du truong/.test(nq) && uh === "du truong") score *= 0.25;

    // Phạt chéo Phó xứ <-> Chánh xứ
    if (/pho xu/.test(nq) && /chanh xu/.test(uh) && /tien khoi/.test(uh) === false && u.text && norm(u.text).indexOf("pho xu") === -1) score *= 0.5;

    // Ưu tiên leaf heading trùng ý hỏi
    var headContent = contentTokens(u.heading).filter(function (t) { return DOMAIN_GENERIC[t] === undefined; });
    if (headContent.length) {
      var headHit = headContent.filter(function (t) { return q.qContent.indexOf(t) !== -1; }).length;
      if (headHit === headContent.length) score += 10;
      else if (headHit > 0) score += 4 * (headHit / headContent.length);
    }

    return { score: score, matched: matchedContent.length, phraseLen: phraseHit, leafAll: headContent.length > 0 && headContent.every(function (t) { return q.qContent.indexOf(t) !== -1; }) };
  }

  function groupScore(unitsScored) {
    unitsScored.sort(function (a, b) { return b.sc.score - a.sc.score; });
    var base = unitsScored[0].sc.score;
    if (unitsScored.length > 1) base += unitsScored[1].sc.score * 0.2;
    if (unitsScored.length > 2) base += unitsScored[2].sc.score * 0.1;
    return base;
  }

  function searchFallback(index, q) {
    var idfFn = index.idf || function () { return 5; };
    q.qContent = q.qContent.filter(function (t) { return !/^(hom|tiet|thoi|nay|nhu)$/.test(t); });
    if (!q.qContent.length && !(q.phrases && q.phrases.length)) return null;

    var scoredUnits = [];
    index.units.forEach(function (u) {
      var sc = scoreUnit(u, q, idfFn);
      if (sc.score > 0) scoredUnits.push({ u: u, sc: sc });
    });
    if (!scoredUnits.length) return null;
    scoredUnits.sort(function (a, b) { return b.sc.score - a.sc.score; });

    var top = scoredUnits[0];
    // Độ phủ từ khóa nội dung: chống khớp lan man 1 từ trùng âm (vd "Thủ" ~ "thư")
    var ratio = q.qContent.length ? top.sc.matched / q.qContent.length : 0;
    if (top.sc.score < 8) return null;
    if (q.qContent.length >= 2 && ratio < 0.5 && top.sc.phraseLen < 4 && !top.sc.leafAll) return null;
    if (q.qContent.length === 1 && top.sc.matched === 0 && top.sc.phraseLen < 3) return null;

    // Gom theo khối (blockId), tính điểm nhóm
    var groups = {}, groupOrder = [];
    scoredUnits.forEach(function (item) {
      var bid = item.u.blockId;
      if (!groups[bid]) { groups[bid] = { blockId: bid, items: [], score: 0 }; groupOrder.push(bid); }
      groups[bid].items.push(item);
    });
    var groupArr = groupOrder.map(function (k) {
      var gr = groups[k];
      gr.score = groupScore(gr.items);
      // Thưởng rất nhỏ nếu nhóm chứa unit đứng đầu toàn cục
      if (gr.items.some(function (it) { return it === top; })) gr.score += 3;
      return gr;
    });
    groupArr.sort(function (a, b) { return b.score - a.score; });

    var chosen = groupArr.slice(0, 2).filter(function (gr, i) { return i === 0 || gr.score >= groupArr[0].score * 0.85; });
    var bestBlock = index.blocks[chosen[0].blockId];
    if (!bestBlock) return null;

    var refs = [refOfBlock(bestBlock)];
    if (chosen[1] && index.blocks[chosen[1].blockId] && index.blocks[chosen[1].blockId].pageIdx !== bestBlock.pageIdx) {
      refs.push(refOfBlock(index.blocks[chosen[1].blockId]));
    }

    var ph = pickHighlightPhrases(q.raw, q);
    if (!ph.length && q.properTokens.length) ph = [q.properTokens.join(" ")];

    var body = "";
    if (bestBlock.kind === "table") {
      var rowsHtml = chosen[0].items.slice(0, q.wantsList ? 10 : 4).map(function (it) {
        var t = it.u.text;
        return boldLead(t);
      });
      var lead = findLeadSentence(index, bestBlock);
      if (q.isHowMany && lead) body += "<div>" + boldNumbersInEscaped(escapeHtml(lead)) + "</div>";
      body += ulHtml(rowsHtml);
    } else if (bestBlock.kind === "list") {
      var its = chosen[0].items.slice(0, 16).map(function (it) { return escapeHtml(it.u.text); });
      var leadL = findLeadSentence(index, bestBlock);
      if (leadL && leadL.length < 300) body += "<div>" + escapeHtml(leadL) + "</div>";
      body += ulHtml(its);
    } else {
      var sents = [];
      chosen.forEach(function (gr) {
        if (!index.blocks[gr.blockId] || index.blocks[gr.blockId].kind === "table" || index.blocks[gr.blockId].kind === "list") return;
        gr.items.slice(0, 2).forEach(function (it) {
          if (it.u.text && sents.indexOf(it.u.text) === -1 && sents.join(" ").length < 600) sents.push(it.u.text);
        });
      });
      body = "<div>" + sents.map(function (s) { return highlight(s, ph); }).join("<br>") + "</div>";
    }
    if (!body) return null;
    return makeRes(body, uniqueRefs(refs), followUpChips(bestBlock.pageIdx, bestBlock.heading));
  }

  // ---------- Bộ điều phối chính ----------
  function answerFromIndex(index, query) {
    if (!index || !index.pages || !index.pages.length) {
      return notFoundResponse(null);
    }
    var q = analyzeQuery(query);

    var social = answerSocial(q);
    if (social) return social;

    // Ưu tiên các luật có cấu trúc rõ ràng trước khi nhận diện tổng quan chung chung
    if ((q.isWhere || q.isRiver) && (q.mentionsGiaoXu || q.mentionsXuDoan || q.isRiver || q.nq.indexOf("anre") !== -1)) {
      var rLoc = answerLocation(index, q);
      if (rLoc) return rLoc;
    }

    if (/khanh thanh|khoi cong/.test(q.nq) && (q.mentionsGiaoXu || !q.mentionsXuDoan || /nha tho/.test(q.nq))) {
      var rCh = answerChurchBuild(index, q);
      if (rCh) return rCh;
    }

    if (/thanh lap|ra doi|nang len hang giao xu/.test(q.nq) && (q.mentionsGiaoXu || q.mentionsXuDoan || q.nq.indexOf("anre") !== -1 || q.properTokens.length === 0)) {
      var rF = answerFounded(index, q);
      if (rF) return rF;
    }

    var rPriest = answerPriests(index, q);
    if (rPriest) return rPriest;

    var rGxStats = answerGxStats(index, q);
    if (rGxStats) return rGxStats;

    var rJur = answerJurisdiction(index, q);
    if (rJur) return rJur;

    var rMotto = answerMotto(index, q);
    if (rMotto) return rMotto;

    var rStop = answerStatusStop(index, q);
    if (rStop) return rStop;

    var rEvRole = answerEventRole(index, q);
    if (rEvRole) return rEvRole;

    var rTu = answerTuyenUy(index, q);
    if (rTu) return rTu;

    var rStaff = answerStaff(index, q);
    if (rStaff) return rStaff;

    var rCd = answerChiDoan(index, q);
    if (rCd) return rCd;

    var rLead = answerLeaders(index, q);
    if (rLead) return rLead;

    var rHoreb = answerHoreb(index, q);
    if (rHoreb) return rHoreb;

    var rTrain = answerTraining(index, q);
    if (rTrain) return rTrain;

    var rSaMac = answerSamMac(index, q);
    if (rSaMac) return rSaMac;

    var rAct = answerActivities(index, q);
    if (rAct) return rAct;

    var rOv = answerOverviewIfAsked(index, q);
    if (rOv) return rOv;

    if (isClearlyOutOfScope(index, q)) return notFoundResponse(q);

    // Tra cứu thực thể cụ thể (tên riêng, tên sự kiện, năm sinh…)
    var found = lookupSpecific(index, q);
    if (found) {
      var rSpec = renderSpecificLookup(index, q, found);
      if (rSpec) return rSpec;
    }

    // Hỏi ngường/năm sinh có tên riêng cụ thể mà wiki không có -> nói rõ chưa tìm thấy, không đoán bừa
    var personQueryUnmatched = q.properTokens.length > 0 &&
      (q.asksBirthYear || q.isWho || /(^|\s)la ai(\s|$)/.test(q.nq));
    if (!personQueryUnmatched) {
      var rSearch = searchFallback(index, q);
      if (rSearch) return rSearch;
    }
    if (rSearch) return rSearch;

    return notFoundResponse(q);
  }

  // Xuất phần lõi để kiểm thử bằng Node (không ảnh hưởng trình duyệt)
  var Core = {
    norm: norm,
    parsePage: parsePage,
    buildIndex: buildIndex,
    answerFromIndex: answerFromIndex,
    analyzeQuery: analyzeQuery,
    SOURCES: SOURCES
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Core;
  }

  // ==========================================================================
  // PHẦN GIAO DIỆN TRÌNH DUYỆT (chỉ chạy khi có window & document)
  // ==========================================================================
  if (typeof window === "undefined" || typeof document === "undefined") return;

  var CACHE_KEY = "xd_wiki_cache_v1";
  var HIST_KEY = "xd_wiki_chat_hist_v1";
  var CACHE_TTL = 24 * 60 * 60 * 1000; // 24 giờ

  var state = {
    index: null,
    status: "Đang khởi tạo…",
    onlineFresh: false,
    open: false,
    sending: false,
    hist: [],
    builtOnce: false
  };

  function loadCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.t || !Array.isArray(obj.pages) || obj.pages.length !== 2) return null;
      return obj;
    } catch (e) { return null; }
  }

  function saveCache(pages) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), pages: pages }));
    } catch (e) {}
  }

  function buildFromPages(pagesRaw) {
    var parsed = pagesRaw.map(function (p, i) {
      return parsePage({ title: p.title || SOURCES[i].title, url: p.url || SOURCES[i].url, wikitext: p.wikitext });
    });
    return buildIndex(parsed);
  }

  function initEngine() {
    var cached = loadCache();
    if (cached) {
      try {
        state.index = buildFromPages(cached.pages);
        var ageMin = Math.round((Date.now() - cached.t) / 60000);
        state.status = "Dữ liệu Wikipedia · đã lưu trong máy" + (ageMin > 0 ? " (" + (ageMin < 60 ? ageMin + " phút" : Math.round(ageMin / 60) + " giờ") + " trước)" : "");
        state.builtOnce = true;
        return;
      } catch (e) {}
    }
    if (window.XD_WIKI_FALLBACK && window.XD_WIKI_FALLBACK.pages) {
      state.index = buildFromPages(window.XD_WIKI_FALLBACK.pages);
      state.status = "Sẵn sàng · Nguồn Wikipedia";
      state.builtOnce = true;
    }
  }

  function fetchWikitext(title) {
    var api = "https://vi.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&formatversion=2&origin=*&page=" + encodeURIComponent(title);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 12000);
    return fetch(api, { method: "GET", mode: "cors", signal: ctrl.signal, headers: { "Accept": "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        if (j && j.parse && typeof j.parse.wikitext === "string") return j.parse.wikitext;
        throw new Error("Không đọc được nội dung trang");
      })
      .finally(function () { clearTimeout(timer); });
  }

  function syncFreshFromWiki(force) {
    var cached = loadCache();
    var isFreshCache = cached && (Date.now() - cached.t < CACHE_TTL);
    if (isFreshCache && !force) {
      state.status = "Đã đồng bộ Wikipedia (" + new Date(cached.t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + ")";
      renderStatus();
      return Promise.resolve(false);
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      renderStatus();
      return Promise.resolve(false);
    }
    state.status = "Đang cập nhật nội dung mới từ Wikipedia…";
    renderStatus();
    return Promise.all(SOURCES.map(function (s) { return fetchWikitext(s.title); }))
      .then(function (wikis) {
        var pagesRaw = SOURCES.map(function (s, i) { return { title: s.title, url: s.url, wikitext: wikis[i] }; });
        var newIndex = buildFromPages(pagesRaw);
        state.index = newIndex;
        state.builtOnce = true;
        state.onlineFresh = true;
        saveCache(pagesRaw);
        state.status = "Đã cập nhật mới nhất từ Wikipedia";
        renderStatus();
        return true;
      })
      .catch(function () {
        if (!state.builtOnce && window.XD_WIKI_FALLBACK) {
          state.index = buildFromPages(window.XD_WIKI_FALLBACK.pages);
          state.builtOnce = true;
        }
        state.status = "Đang dùng bản lưu sẵn (chưa tải được wiki mới)";
        renderStatus();
        return false;
      });
  }

  // ---------- DOM helpers ----------
  function el(id) { return document.getElementById(id); }

  function loadHist() {
    try {
      var h = JSON.parse(sessionStorage.getItem(HIST_KEY) || "[]");
      if (Array.isArray(h)) state.hist = h.slice(-40);
    } catch (e) {}
  }
  function saveHist() {
    try { sessionStorage.setItem(HIST_KEY, JSON.stringify(state.hist.slice(-40))); } catch (e) {}
  }

  function renderStatus() {
    var s = el("xd-wc-status");
    if (s) {
      s.textContent = state.status;
      var dot = el("xd-wc-dot");
      if (dot) dot.className = "xd-wc-dot" + (state.onlineFresh ? " ok" : "");
    }
  }

  function bubbleHtml(role, html) {
    return '<div class="xd-wc-row ' + role + '"><div class="xd-wc-bubble">' + html + "</div></div>";
  }

  function renderChips(chips) {
    var box = el("xd-wc-chips");
    if (!box) return;
    if (!chips || !chips.length) { box.innerHTML = ""; return; }
    box.innerHTML = chips.map(function (c) {
      return '<button type="button" class="xd-wc-chip" data-q="' + escapeHtml(c) + '">' + escapeHtml(c) + "</button>";
    }).join("");
  }

  function scrollBottom() {
    var body = el("xd-wc-body");
    if (body) body.scrollTop = body.scrollHeight;
  }

  function appendMsg(role, html, skipSave) {
    var body = el("xd-wc-body");
    if (body) {
      var wrap = document.createElement("div");
      wrap.innerHTML = bubbleHtml(role, html);
      var node = wrap.firstChild;
      body.appendChild(node);
      scrollBottom();
    }
    if (!skipSave) {
      state.hist.push({ role: role, html: html });
      saveHist();
    }
  }

  function showTyping(show) {
    var t = el("xd-wc-typing");
    if (t) t.style.display = show ? "flex" : "none";
    if (show) scrollBottom();
  }

  function ask(questionText) {
    var q = String(questionText || "").trim();
    if (!q || state.sending) return;
    if (!state.index) initEngine();
    if (!state.index) {
      appendMsg("bot", "Mình chưa tải được dữ liệu Wikipedia. Bạn kiểm tra kết nối mạng rồi thử lại nhé!");
      return;
    }

    state.sending = true;
    appendMsg("me", escapeHtml(q));
    var input = el("xd-wc-input");
    if (input) input.value = "";
    renderChips([]);
    showTyping(true);

    var delay = Math.min(650, 220 + q.length * 5);
    setTimeout(function () {
      var res;
      try {
        res = answerFromIndex(state.index, q);
      } catch (e) {
        res = { text: "Có lỗi nhỏ khi xử lý câu hỏi. Bạn thử diễn đạt lại giúp mình nhé.", chips: defaultChips(4) };
      }
      showTyping(false);
      var html;
      if (res.html) html = res.html;
      else {
        html = "<div>" + (res.text || "") + "</div>";
        if (res.sources && res.sources.length) {
          html += sourceLinksHtml(res.sources.map(function (s) { return { url: s.url, pageTitle: s.title, heading: "", sectionUrl: s.url }; }));
        }
      }
      appendMsg("bot", html);
      renderChips(res.chips && res.chips.length ? res.chips : defaultChips(4));
      state.sending = false;
      var inp = el("xd-wc-input");
      if (inp && state.open) { try { inp.focus(); } catch (e) {} }
    }, delay);
  }

  function welcomeHtml() {
    return "Chào bạn! Mình là <b>Trợ lý Giáo xứ & Xứ đoàn Thánh Anrê</b>.<br>Mình đã đọc nội dung 2 trang Wikipedia của <b>Giáo xứ Thánh Anrê</b> và <b>Xứ đoàn Thánh Anrê</b> — bạn hỏi mình bất cứ điều gì trong 2 trang này nhé!"
      + sourceLinksHtml(SOURCES.map(function (s) { return { url: s.url, pageTitle: s.title, heading: "", sectionUrl: s.url }; }));
  }

  function openPanel() {
    ensureDom();
    state.open = true;
    var panel = el("xd-wc-panel");
    var fab = el("cbotFab");
    if (panel) { panel.style.display = "flex"; panel.classList.add("open"); }
    if (fab) { fab.classList.add("is-open"); fab.setAttribute("aria-expanded", "true"); }
    renderStatus();

    var body = el("xd-wc-body");
    if (body && !body.children.length) {
      if (state.hist.length) {
        body.innerHTML = state.hist.map(function (m) { return bubbleHtml(m.role, m.html); }).join("");
        renderChips(defaultChips(4));
      } else {
        body.innerHTML = bubbleHtml("bot", welcomeHtml());
        renderChips(defaultChips(4));
      }
    }
    scrollBottom();
    setTimeout(function () {
      // Trên mobile tránh tự bật bàn phím che mất nội dung lúc mới mở
      var isSmall = window.innerWidth < 700;
      var inp = el("xd-wc-input");
      if (!isSmall && inp) inp.focus();
    }, 120);

    // Đồng bộ wiki mới nếu cache đã cũ (>24h) hoặc chưa có cache
    syncFreshFromWiki(false);
  }

  function closePanel() {
    state.open = false;
    var panel = el("xd-wc-panel");
    var fab = el("cbotFab");
    if (panel) { panel.style.display = "none"; panel.classList.remove("open"); }
    if (fab) { fab.classList.remove("is-open"); fab.setAttribute("aria-expanded", "false"); }
  }

  function toggle() {
    if (state.open) closePanel(); else openPanel();
  }

  function clearChat() {
    state.hist = [];
    saveHist();
    var body = el("xd-wc-body");
    if (body) body.innerHTML = bubbleHtml("bot", welcomeHtml());
    renderChips(defaultChips(4));
    scrollBottom();
  }

  function ensureDom() {
    if (el("xd-wc-panel")) return;
    var wrap = document.createElement("div");
    wrap.id = "xd-wc-panel";
    wrap.className = "xd-wc-panel";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", "Trợ lý hỏi đáp Giáo xứ và Xứ đoàn Thánh Anrê");
    wrap.style.display = "none";
    wrap.innerHTML =
      '<div class="xd-wc-head">' +
        '<img src="icons/icon-512.png" class="xd-wc-avatar" alt="Logo Xứ Đoàn">' +
        '<div class="xd-wc-head-txt">' +
          '<div class="xd-wc-title">Trợ lý Thánh Anrê</div>' +
          '<div class="xd-wc-status-row"><span id="xd-wc-dot" class="xd-wc-dot"></span><span id="xd-wc-status">Đang tải dữ liệu…</span></div>' +
        '</div>' +
        '<button type="button" class="xd-wc-icon-btn" id="xd-wc-clear" title="Xóa hội thoại" aria-label="Xóa hội thoại"><i class="fas fa-rotate-right"></i></button>' +
        '<button type="button" class="xd-wc-icon-btn" id="xd-wc-close" title="Đóng" aria-label="Đóng chatbot">&times;</button>' +
      '</div>' +
      '<div class="xd-wc-body" id="xd-wc-body"></div>' +
      '<div class="xd-wc-typing" id="xd-wc-typing" style="display:none;"><span></span><span></span><span></span></div>' +
      '<div class="xd-wc-chips" id="xd-wc-chips"></div>' +
      '<form class="xd-wc-form" id="xd-wc-form" autocomplete="off">' +
        '<input type="text" id="xd-wc-input" class="xd-wc-input" placeholder="Hỏi về Giáo xứ, Xứ đoàn…" maxlength="400" enterkeyhint="send" aria-label="Nhập câu hỏi">' +
        '<button type="submit" class="xd-wc-send" id="xd-wc-send" title="Gửi" aria-label="Gửi câu hỏi"><i class="fas fa-paper-plane"></i></button>' +
      '</form>';

    // Gắn ngay sau nút logo để cùng container #main-app
    var fab = el("cbotFab");
    if (fab && fab.parentNode) fab.parentNode.insertBefore(wrap, fab.nextSibling);
    else document.body.appendChild(wrap);

    el("xd-wc-close").addEventListener("click", closePanel);
    el("xd-wc-clear").addEventListener("click", clearChat);
    el("xd-wc-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = el("xd-wc-input");
      ask(inp ? inp.value : "");
    });
    el("xd-wc-chips").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".xd-wc-chip") : null;
      if (btn) ask(btn.getAttribute("data-q"));
    });
    // Các nút hỏi gợi ý nhanh bên trong bubble nếu có
    el("xd-wc-body").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-wc-ask]") : null;
      if (btn) ask(btn.getAttribute("data-wc-ask"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && state.open) closePanel();
    });
  }

  function bindFab() {
    var fab = el("cbotFab");
    if (fab) {
      fab.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      });
      fab.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
          e.preventDefault();
          e.stopPropagation();
          toggle();
        }
      });
      fab.setAttribute("aria-expanded", "false");
    }
  }

  window.XDWikiChat = {
    toggle: toggle,
    open: openPanel,
    close: closePanel,
    ask: ask,
    refreshWiki: function () { return syncFreshFromWiki(true); },
    status: function () { return { status: state.status, onlineFresh: state.onlineFresh, hasIndex: !!state.index }; }
  };

  function boot() {
    loadHist();
    initEngine();
    ensureDom();
    bindFab();
    if (!state.onlineFresh) {
      // Cập nhật ngầm sau khi trang đã tải xong để không cạnh tranh tài nguyên lúc mở app
      setTimeout(function () { syncFreshFromWiki(false); }, 3500);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
