/**
 * 菜鸟取件码 Surge 面板脚本（改自 csjoyxy/cainiao-loon-reminder 的 Loon 插件）
 * 原作：csjoyxy https://github.com/csjoyxy/cainiao-loon-reminder
 * 二改：Sunny（适配 Surge 原生面板 / cron 定时 / http-request 捕获）
 *
 * 安全设计说明：
 * 1. 零第三方服务器：所有网络请求仅发往官方 https://h5api.m.taobao.com 且强制 policy: "DIRECT" 直连。
 * 2. 常开静默捕获与保活：MitM 仅挂 4 个淘宝 H5 域名，捕获由 enable_capture=1 开启且 CK 未变化不打扰（仅首次捕获/过期恢复时通知）；
 *    配合定时轻量保活吸收 Set-Cookie 延寿，遇风控（RGV587/punish）立即停止不重试轰炸。
 * 3. 本地存储加密隔离：使用模块参数 vault_pin 派生存储键名并加密 Cookie。Surge 的 $crypto 没有 AES 接口，
 *    自动走纯 JS 的 CTR 流式混淆 + 校验 MAC 分支，防止其它脚本遍历 $persistentStore 偷取明文凭证。
 * 4. Surge 面板：面板模式返回 { title, content, icon, "icon-color" }，点击刷新即查询待取快递。
 */

const HOST = "https://h5api.m.taobao.com";
const APP_KEY = "12574478";
const JSV = "2.7.4";
const REFERER = "https://h5.m.taobao.com/";
const ORIGIN = "https://h5.m.taobao.com";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const API_PDS_LIST = "mtop.cainiao.lpc.packageservice.queryPdsPackageDataList";
const NEED_DYN_INFO = "{'needFindTemporality':true,'needAppointment':true}";
// 2026-12-25 真机验证：淘宝 App 内嵌 H5 不走 MitM，taobao:// 跳转抓不到 CK；改用 Safari HTTPS，必然经过 MitM 四域名
const SESSION_RECOVERY_URL = "https://h5.m.taobao.com/mlapp/olist.html";
const SESSION_RECOVERY_FALLBACK_URL = "https://h5.m.taobao.com/mlapp/olist.html";
const RETRY_MARKERS = ["TOKEN_EMPTY", "TOKEN_EXPIRED", "TOKEN_EXOIRED", "ILLEGAL_ACCESS"];
const SESSION_EXPIRED_MARKERS = [
  "SESSION_EXPIRED",
  "FAIL_SYS_SESSION_EXPIRED",
  "NOT_LOGIN",
  "USER_NOT_LOGIN",
  "NEED_LOGIN",
];
const RISK_MARKERS = ["RGV587", "RGV587_ERROR", "TRAFFIC_LIMIT", "FAIL_BIZ_SYS_LIMIT"];
const DONE_STATUS = new Set(["SIGN", "CANCEL", "REJECT", "RETURN", "LOST"]);
const MAX_PAGES = 5;

// ───────────────────────── UTF-8 & RFC 1321 MD5 ─────────────────────────

function utf8ToBytes(str) {
  const s = String(str == null ? "" : str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const c2 = s.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) {
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
        i++;
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return new Uint8Array(out);
}

function bytesToUtf8(bytes) {
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] & 0x3f;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
    } else {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      const b3 = bytes[i++] & 0x3f;
      const cp = (((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function bytesToHex(bytes) {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  }
  return hex;
}

function hexToBytes(hex) {
  const clean = String(hex || "").trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const MD5_K = new Int32Array(64);
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
for (let i = 0; i < 64; i++) {
  MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
}

function md5Bytes(inputBytes) {
  const len = inputBytes.length;
  const bitLenLo = (len * 8) >>> 0;
  const bitLenHi = Math.floor((len * 8) / 4294967296) >>> 0;
  const totalLen = (((len + 8) >>> 6) + 1) << 6;
  const buf = new Uint8Array(totalLen);
  buf.set(inputBytes);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLenLo, true);
  view.setUint32(totalLen - 4, bitLenHi, true);

  let a0 = 0x67452301 | 0;
  let b0 = 0xefcdab89 | 0;
  let c0 = 0x98badcfe | 0;
  let d0 = 0x10325476 | 0;
  const M = new Int32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = view.getInt32(offset + j * 4, true);
    }
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const sum = (A + F + MD5_K[i] + M[g]) | 0;
      A = D;
      D = C;
      C = B;
      const s = MD5_S[i];
      B = (B + ((sum << s) | (sum >>> (32 - s)))) | 0;
    }

    a0 = (a0 + A) | 0;
    b0 = (b0 + B) | 0;
    c0 = (c0 + C) | 0;
    d0 = (d0 + D) | 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setInt32(0, a0, true);
  outView.setInt32(4, b0, true);
  outView.setInt32(8, c0, true);
  outView.setInt32(12, d0, true);
  return out;
}

function md5(str) {
  return bytesToHex(md5Bytes(utf8ToBytes(str)));
}

// ───────────────────────── 本地隔离加密存储 ─────────────────────────

function deriveKey32(vaultPin) {
  const p = String(vaultPin || "cainiao-vault");
  const k1 = md5Bytes(utf8ToBytes("cainiao-k1:" + p));
  const k2 = md5Bytes(utf8ToBytes("cainiao-k2:" + p));
  const key = new Uint8Array(32);
  key.set(k1, 0);
  key.set(k2, 16);
  return key;
}

function storageKeys(vaultPin) {
  const suffix = md5("cainiao-slot-v1:" + String(vaultPin || "cainiao-vault")).slice(0, 16);
  return {
    vaultKey: "cn_vault_" + suffix,
    metaKey: "cn_meta_" + suffix,
  };
}

function randomBytes(n) {
  const b = new Uint8Array(n);
  let seed = Date.now() ^ Math.floor(Math.random() * 0xffffffff);
  for (let i = 0; i < n; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    b[i] = (seed ^ Math.floor(Math.random() * 256)) & 0xff;
  }
  return b;
}

function ctrTransform(dataBytes, key32, nonce8) {
  const out = new Uint8Array(dataBytes.length);
  let blockIndex = 0;
  for (let offset = 0; offset < dataBytes.length; offset += 16) {
    const blockInput = new Uint8Array(44);
    blockInput.set(key32, 0);
    blockInput.set(nonce8, 32);
    new DataView(blockInput.buffer).setUint32(40, blockIndex++, true);
    const stream = md5Bytes(blockInput);
    const end = Math.min(16, dataBytes.length - offset);
    for (let j = 0; j < end; j++) {
      out[offset + j] = dataBytes[offset + j] ^ stream[j];
    }
  }
  return out;
}

function encryptText(plainText, vaultPin) {
  const plainBytes = utf8ToBytes(plainText);
  const key32 = deriveKey32(vaultPin);

  if (
    typeof $crypto !== "undefined" &&
    $crypto &&
    $crypto.aes &&
    typeof $crypto.aes.encrypt === "function"
  ) {
    try {
      const iv = randomBytes(12);
      const enc = $crypto.aes.encrypt(plainBytes, {
        mode: "gcm",
        key: key32,
        iv: iv,
      });
      if (enc && enc.ciphertext && enc.tag) {
        return "gcm1:" + bytesToHex(iv) + ":" + bytesToHex(enc.tag) + ":" + bytesToHex(enc.ciphertext);
      }
    } catch (_) {
      // 降级到流式混淆
    }
  }

  const nonce = randomBytes(8);
  const cipher = ctrTransform(plainBytes, key32, nonce);
  const mac = md5Bytes(
    utf8ToBytes("mac:" + bytesToHex(key32) + ":" + bytesToHex(nonce) + ":" + bytesToHex(cipher))
  ).slice(0, 8);
  return "ctr1:" + bytesToHex(nonce) + ":" + bytesToHex(mac) + ":" + bytesToHex(cipher);
}

function decryptText(payload, vaultPin) {
  if (!payload || typeof payload !== "string") return "";
  const key32 = deriveKey32(vaultPin);
  const parts = payload.split(":");

  if (parts[0] === "gcm1" && parts.length === 4) {
    if (
      typeof $crypto !== "undefined" &&
      $crypto &&
      $crypto.aes &&
      typeof $crypto.aes.decrypt === "function"
    ) {
      try {
        const iv = hexToBytes(parts[1]);
        const tag = hexToBytes(parts[2]);
        const ciphertext = hexToBytes(parts[3]);
        const plain = $crypto.aes.decrypt(ciphertext, {
          mode: "gcm",
          key: key32,
          iv: iv,
          tag: tag,
        });
        return bytesToUtf8(plain);
      } catch (_) {
        return "";
      }
    }
    return "";
  }

  if (parts[0] === "ctr1" && parts.length === 4) {
    const nonce = hexToBytes(parts[1]);
    const macHex = parts[2];
    const cipher = hexToBytes(parts[3]);
    if (nonce.length !== 8) return "";
    const expectedMac = bytesToHex(
      md5Bytes(
        utf8ToBytes("mac:" + bytesToHex(key32) + ":" + parts[1] + ":" + parts[3])
      ).slice(0, 8)
    );
    if (expectedMac !== macHex) return "";
    return bytesToUtf8(ctrTransform(cipher, key32, nonce));
  }

  return "";
}

function readCookieJar(cfg) {
  if (cfg.manualCookie) {
    return parseCookieHeader(cfg.manualCookie);
  }
  if (typeof $persistentStore === "undefined") return {};
  const { vaultKey } = storageKeys(cfg.vaultPin);
  const raw = $persistentStore.read(vaultKey);
  if (!raw) return {};
  const jsonText = decryptText(raw, cfg.vaultPin);
  if (!jsonText) return {};
  try {
    const parsed = JSON.parse(jsonText);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeCookieJar(jar, cfg) {
  if (typeof $persistentStore === "undefined") return false;
  const { vaultKey } = storageKeys(cfg.vaultPin);
  const enc = encryptText(JSON.stringify(jar), cfg.vaultPin);
  return Boolean($persistentStore.write(enc, vaultKey));
}

// ───────────────────────── Cookie 解析与合并 ─────────────────────────

function parseCookieHeader(rawHeader) {
  const jar = {};
  if (!rawHeader || typeof rawHeader !== "string") return jar;
  const parts = rawHeader.split(";");
  for (let i = 0; i < parts.length; i++) {
    const item = parts[i].trim();
    if (!item) continue;
    const eq = item.indexOf("=");
    if (eq <= 0) continue;
    const name = item.slice(0, eq).trim();
    const value = item.slice(eq + 1).trim();
    if (name && value) {
      jar[name] = value;
    }
  }
  return jar;
}

function serializeCookieJar(jar) {
  const pairs = [];
  const keys = Object.keys(jar || {});
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = jar[k];
    if (k && v != null && String(v) !== "") {
      pairs.push(k + "=" + String(v));
    }
  }
  return pairs.join("; ");
}

/**
 * 兼容 iOS NSHTTPURLResponse 将多条 Set-Cookie 用 ", " 拼接的情况，
 * 避免把 Expires=Thu, 03-Dec-2026 里的逗号误切开。
 */
function splitSetCookieHeader(rawSetCookie) {
  if (!rawSetCookie) return [];
  const items = Array.isArray(rawSetCookie) ? rawSetCookie : [String(rawSetCookie)];
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const s = String(items[i] || "").trim();
    if (!s) continue;
    const segments = s.split(/,(?=\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+=)/);
    for (let j = 0; j < segments.length; j++) {
      const trimmed = segments[j].trim();
      if (trimmed) out.push(trimmed);
    }
  }
  return out;
}

function absorbSetCookiesFromHeaders(headers, jar) {
  if (!headers || typeof headers !== "object") return false;
  let changed = false;
  const keys = Object.keys(headers);
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() !== "set-cookie") continue;
    const lines = splitSetCookieHeader(headers[keys[i]]);
    for (let j = 0; j < lines.length; j++) {
      const segs = lines[j].split(";");
      const nv = segs[0].trim();
      const eq = nv.indexOf("=");
      if (eq <= 0) continue;
      const name = nv.slice(0, eq).trim();
      const value = nv.slice(eq + 1).trim();
      if (!name) continue;
      const deleted =
        !value ||
        value === "deleted" ||
        segs.some((attr) => /^max-age\s*=\s*0$/i.test(attr.trim()));
      if (deleted) {
        if (name in jar) {
          delete jar[name];
          changed = true;
        }
      } else if (jar[name] !== value) {
        jar[name] = value;
        changed = true;
      }
    }
  }
  return changed;
}

function isAuthenticatedTaobaoJar(jar) {
  if (!jar || typeof jar !== "object") return false;
  const hasUserMarker = Boolean(jar.unb || jar.sgcookie || jar.lgc || jar.tracknick || jar._nk_);
  const hasSessionMarker = Boolean(jar.cookie2 || jar._tb_token_ || jar._samesite_flag_ || jar.uc1);
  return hasUserMarker && hasSessionMarker;
}

function accountLabelFromJar(jar) {
  const rawNick = jar.tracknick || jar.lgc || jar._nk_ || "";
  if (rawNick) {
    try {
      const unescaped = decodeURIComponent(
        rawNick.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      );
      if (unescaped) return unescaped;
    } catch (_) {
      return rawNick;
    }
  }
  if (jar.unb) {
    const u = String(jar.unb);
    return u.length > 4 ? "UID ***" + u.slice(-4) : "UID " + u;
  }
  return "已登录淘宝账号";
}

// ───────────────────────── 参数与运行环境 ─────────────────────────

function safeDecode(s) {
  const raw = String(s == null ? "" : s);
  try {
    return decodeURIComponent(raw);
  } catch (_) {
    return raw;
  }
}

function parseConfig(rawArg) {
  let obj = {};
  if (rawArg && typeof rawArg === "object") {
    obj = rawArg;
  } else if (typeof rawArg === "string" && rawArg.trim()) {
    const s = rawArg.trim();
    if (s.startsWith("{")) {
      try {
        obj = JSON.parse(s);
      } catch (_) {}
    } else {
      s.split("&").forEach((pair) => {
        const eq = pair.indexOf("=");
        if (eq > 0) {
          obj[safeDecode(pair.slice(0, eq))] = safeDecode(pair.slice(eq + 1));
        }
      });
    }
  }

  const toBool = (v, def) => {
    if (typeof v === "boolean") return v;
    if (typeof v === "string") {
      if (v.toLowerCase() === "true" || v === "1") return true;
      if (v.toLowerCase() === "false" || v === "0") return false;
    }
    return def;
  };

  // Surge 模块参数使用 enable_capture=1/0；兼容旧版 disable_capture（以及存量 capture_cookie）
  const hasEnableCapture = obj.enable_capture !== undefined && String(obj.enable_capture) !== "";
  const disableCapture = hasEnableCapture
    ? !toBool(obj.enable_capture, true)
    : toBool(obj.disable_capture, false);

  return {
    mode: String(obj.mode || "").trim().toLowerCase(),
    disableCapture: disableCapture,
    captureCookie: !disableCapture,
    enableDailyCron: toBool(obj.enable_daily_cron, true),
    enableKeepalive: toBool(obj.enable_keepalive, true),
    notifyEmpty: toBool(obj.notify_empty, false),
    openTarget: String(obj.open_target || "cainiao://desktop/station_code").trim() || "cainiao://desktop/station_code",
    vaultPin: String(obj.vault_pin || "cainiao-vault").trim() || "cainiao-vault",
    manualCookie: ((v) => (v.toLowerCase() === "auto" ? "" : v))(String(obj.manual_cookie || "").trim()),
  };
}

function isManualTrigger() {
  if (typeof $script !== "undefined" && $script) {
    if (typeof $script.type === "string" && $script.type.toLowerCase() === "generic") {
      return true;
    }
    if (typeof $script.name === "string" && $script.name.indexOf("立即检测") !== -1) {
      return true;
    }
  }
  return false;
}

function isKeepAliveTrigger() {
  if (isManualTrigger()) return false;
  if (typeof $script !== "undefined" && $script && typeof $script.name === "string") {
    const type = typeof $script.type === "string" ? $script.type.toLowerCase() : "";
    if (type && type !== "cron") return false;
    if ($script.name.indexOf("保活") !== -1 || /keepalive/i.test($script.name)) return true;
  }
  return false;
}

function computeAuthSig(jar) {
  const j = jar || {};
  return md5((j.unb || "") + "|" + (j.cookie2 || "") + "|" + (j.sgcookie || ""));
}

function hasJarChanges(prevJar, nextJar) {
  const prev = prevJar || {};
  const next = nextJar || {};
  const keys = Object.keys(next);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (prev[k] !== next[k]) return true;
  }
  return false;
}

function readMeta(cfg) {
  if (typeof $persistentStore === "undefined") return {};
  const { metaKey } = storageKeys(cfg.vaultPin);
  try {
    const parsed = JSON.parse($persistentStore.read(metaKey) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeMeta(meta, cfg) {
  if (typeof $persistentStore === "undefined") return false;
  const { metaKey } = storageKeys(cfg.vaultPin);
  return Boolean($persistentStore.write(JSON.stringify(meta || {}), metaKey));
}

function markSessionExpired(cfg, jar) {
  const meta = readMeta(cfg);
  writeMeta(
    {
      sig: meta.sig || computeAuthSig(jar),
      at: Number(meta.at || 0),
      expired: true,
      expiredAt: Date.now(),
    },
    cfg
  );
}

function clearSessionExpired(cfg, jar) {
  const meta = readMeta(cfg);
  if (!meta.expired) return;
  writeMeta(
    {
      sig: meta.sig || computeAuthSig(jar),
      at: Number(meta.at || 0),
      expired: false,
    },
    cfg
  );
}

// Loon 的 attach 写法 { openUrl, clipboard } 转成 Surge 通知 options。
// Surge 点击通知只支持单个 action：优先 open-url（取件码已写在通知正文里）。
function toSurgeNotificationOptions(attach) {
  if (!attach || typeof attach !== "object") return undefined;
  if (attach.openUrl) {
    return { action: "open-url", url: String(attach.openUrl) };
  }
  if (attach.clipboard) {
    return { action: "clipboard", text: String(attach.clipboard) };
  }
  return undefined;
}

function sendNotification(title, subtitle, content, attach) {
  if (typeof $notification !== "undefined" && $notification && typeof $notification.post === "function") {
    $notification.post(title || "", subtitle || "", content || "", toSurgeNotificationOptions(attach));
  } else {
    console.log("[通知] " + [title, subtitle, content].filter(Boolean).join(" | "));
  }
}

// ───────────────────────── 1. 请求阶段：捕获 Cookie ─────────────────────────

function handleCaptureRequest(cfg, done) {
  try {
    // 脚本内恒常捕获，仅当用户显式开启逃生阀 disable_capture=true 时停用（忽略存量 capture_cookie=false）
    if (cfg && cfg.disableCapture === true) {
      done({});
      return;
    }

    const headers = ($request && $request.headers) || {};
    let cookieHeader = "";
    const hKeys = Object.keys(headers);
    for (let i = 0; i < hKeys.length; i++) {
      if (hKeys[i].toLowerCase() === "cookie") {
        cookieHeader = String(headers[hKeys[i]] || "");
        break;
      }
    }

    if (!cookieHeader) {
      done({});
      return;
    }

    const incoming = parseCookieHeader(cookieHeader);
    if (!isAuthenticatedTaobaoJar(incoming)) {
      console.log("[菜鸟提醒] 检测到匿名请求，等待完成淘宝登录...");
      done({});
      return;
    }

    const prevJar = readCookieJar({ vaultPin: cfg.vaultPin, manualCookie: "" });
    const hadAuth = isAuthenticatedTaobaoJar(prevJar);
    const merged = Object.assign({}, prevJar, incoming);
    const jarChanged = hasJarChanges(prevJar, merged);
    const sig = computeAuthSig(merged);
    const lastMeta = readMeta(cfg);
    const wasExpired = Boolean(lastMeta.expired);
    const now = Date.now();

    // 过期状态下若浏览器仍发送完全未变化的旧 CK，不视为恢复，等待刷新后的新 CK
    if (hadAuth && wasExpired && !jarChanged && lastMeta.sig === sig) {
      done({});
      return;
    }

    // 已有有效 CK 且本次未变化：静默跳过，避免重复写入与打扰
    if (hadAuth && !wasExpired && !jarChanged) {
      done({});
      return;
    }

    const saved = writeCookieJar(merged, cfg);
    if (!saved) {
      done({});
      return;
    }

    writeMeta({ sig: sig, at: now, expired: false }, cfg);

    if (!hadAuth) {
      sendNotification(
        "✅ 菜鸟/淘宝登录态捕获成功",
        "账号：" + accountLabelFromJar(merged),
        "已加密保存登录态，可直接关闭页面。后续访问淘宝 H5 会静默自动更新，无需关闭 MitM；可在 Surge 面板点刷新验证。"
      );
      console.log("[菜鸟提醒] 已加密保存登录 Cookie（键数：" + Object.keys(merged).length + "）");
    } else if (wasExpired) {
      sendNotification(
        "✅ 菜鸟/淘宝登录态已恢复",
        "账号：" + accountLabelFromJar(merged),
        "新 Cookie 已加密保存，可直接关闭页面。后续访问淘宝 H5 会静默自动更新，无需关闭 MitM。"
      );
      console.log("[菜鸟提醒] 登录态过期恢复，已加密保存新 Cookie（键数：" + Object.keys(merged).length + "）");
    } else {
      console.log("[菜鸟提醒] 静默更新登录 Cookie（键数：" + Object.keys(merged).length + "）");
    }
  } catch (e) {
    console.log("[菜鸟提醒] 捕获 Cookie 异常: " + String(e));
  }
  done({});
}

// ───────────────────────── 2. MTOP H5 网关客户端 ─────────────────────────

function buildMtopUrl(api, version, dataObj, jar) {
  const dataStr = JSON.stringify(dataObj);
  const t = String(Date.now());
  const rawTk = String((jar && jar._m_h5_tk) || "");
  const token = rawTk.split("_")[0] || "";
  const sign = md5(token + "&" + t + "&" + APP_KEY + "&" + dataStr);
  const params = [
    ["jsv", JSV],
    ["appKey", APP_KEY],
    ["t", t],
    ["sign", sign],
    ["api", api],
    ["v", version],
    ["type", "originaljson"],
    ["dataType", "json"],
    ["data", dataStr],
  ]
    .map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v))
    .join("&");

  return HOST + "/h5/" + api.toLowerCase() + "/" + version + "/?" + params;
}

function httpGetDirect(url, cookieHeader) {
  return new Promise((resolve) => {
    $httpClient.get(
      {
        url: url,
        timeout: 15,
        policy: "DIRECT",
        "auto-cookie": false,
        headers: {
          Cookie: cookieHeader,
          Referer: REFERER,
          Origin: ORIGIN,
          "User-Agent": UA,
          Accept: "application/json, text/plain, */*",
          "Accept-Language": "zh-CN,zh-Hans;q=0.9",
        },
      },
      (error, response, data) => {
        resolve({ error: error, response: response, data: typeof data === "string" ? data : "" });
      }
    );
  });
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRiskResponse(ret0, data, response) {
  const upperRet = String(ret0 || "").toUpperCase();
  if (RISK_MARKERS.some((m) => upperRet.indexOf(m) !== -1)) {
    return true;
  }
  const lowerData = String(data || "").toLowerCase();
  if (lowerData.indexOf("punish") !== -1 || lowerData.indexOf("rgv587") !== -1) {
    return true;
  }
  const headers = (response && response.headers) || {};
  const hKeys = Object.keys(headers);
  for (let i = 0; i < hKeys.length; i++) {
    if (hKeys[i].toLowerCase() === "location") {
      const loc = String(headers[hKeys[i]] || "").toLowerCase();
      if (loc.indexOf("punish") !== -1 || loc.indexOf("rgv587") !== -1) {
        return true;
      }
    }
  }
  return false;
}

async function callMtop(api, dataObj, jar, cfg, version = "1.0", maxRetries = 4) {
  let jarUpdated = false;
  let lastJson = null;
  let lastError = "";

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const url = buildMtopUrl(api, version, dataObj, jar);
    const { error, response, data } = await httpGetDirect(url, serializeCookieJar(jar));

    if (response && response.headers) {
      if (absorbSetCookiesFromHeaders(response.headers, jar)) {
        jarUpdated = true;
      }
    }

    if (error) {
      lastError = String(error);
      await sleepMs(400 * (attempt + 1));
      continue;
    }

    let json = null;
    try {
      json = JSON.parse(data);
    } catch (_) {
      if (isRiskResponse("", data, response)) {
        return { ok: false, kind: "risk", message: "触发淘宝网关滑块验证（punish）" };
      }
      lastError = "响应非 JSON (HTTP " + ((response && response.status) || "?") + ")";
      await sleepMs(400 * (attempt + 1));
      continue;
    }

    lastJson = json;
    const ret0 = String((Array.isArray(json.ret) && json.ret[0]) || "");
    const upper = ret0.toUpperCase();

    if (upper.startsWith("SUCCESS")) {
      if (jarUpdated && !cfg.manualCookie) {
        writeCookieJar(jar, cfg);
      }
      return { ok: true, json: json, ret0: ret0, jarUpdated: jarUpdated };
    }

    if (SESSION_EXPIRED_MARKERS.some((m) => upper.indexOf(m) !== -1)) {
      return { ok: false, kind: "session_expired", message: ret0 };
    }

    if (isRiskResponse(ret0, data, response)) {
      return { ok: false, kind: "risk", message: ret0 || "触发接口风控限流" };
    }

    if (RETRY_MARKERS.some((m) => upper.indexOf(m) !== -1)) {
      await sleepMs(300 + attempt * 250);
      continue;
    }

    return { ok: false, kind: "business", message: ret0 || "未知网关返回" };
  }

  if (jarUpdated && !cfg.manualCookie) {
    writeCookieJar(jar, cfg);
  }
  const fallbackRet = lastJson && Array.isArray(lastJson.ret) ? lastJson.ret[0] : "";
  return {
    ok: false,
    kind: "network",
    message: fallbackRet || lastError || "请求重试耗尽",
  };
}

// ───────────────────────── 3. 包裹列表解析与分类 ─────────────────────────

function firstStr(obj, keys) {
  if (!obj || typeof obj !== "object") return "";
  for (let i = 0; i < keys.length; i++) {
    const v = obj[keys[i]];
    if (typeof v === "string") {
      const t = v.trim();
      if (t && t !== "null" && t !== "undefined" && t !== "0" && t !== "-1") {
        return t;
      }
    } else if (typeof v === "number" && v > 0) {
      return String(v);
    }
  }
  return "";
}

function extractPackagesArray(payload) {
  if (!payload || typeof payload !== "object") return [];
  const inner = (payload.data && payload.data.data) || payload.data || payload;
  const candidates = ["packages", "packageList", "packageInfoList", "packageDataList", "list", "items"];
  for (let i = 0; i < candidates.length; i++) {
    const arr = inner[candidates[i]];
    if (Array.isArray(arr)) return arr;
  }
  return [];
}

function extractTotalPages(payload) {
  const inner = (payload && payload.data && payload.data.data) || (payload && payload.data) || {};
  const n = Number(inner.totalPage || inner.totalPages || 1);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_PAGES) : 1;
}

function parsePickupCode(pkg, stationObj) {
  const rawAuth = firstStr(stationObj, ["authCode", "auth_code"]);
  const isNeedSms = /^needsms|need_sms$/i.test(rawAuth);

  const candidates = [
    !isNeedSms ? rawAuth : "",
    firstStr(stationObj, ["showPickupCode", "show_pickup_code", "pickUpCode", "pickupCode", "pickup_code", "takeCode"]),
    firstStr(pkg.feature || {}, ["stationOrderPickUpCode", "station_order_pick_up_code"]),
    firstStr(pkg, ["pickupCode", "pickup_code", "takeCode", "pickCode"]),
  ];

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;
    if (/^(true|false|needsms|need_sms|null|none|-1|0)$/i.test(c)) continue;
    return { code: c, needsSms: false };
  }

  return { code: "", needsSms: isNeedSms };
}

function parseDwellDays(pkg, stationObj) {
  const rawTime =
    firstStr(stationObj, ["arrivalTime", "arriveTime", "inTime", "inStationTime", "stationArrivalTime"]) ||
    firstStr(pkg, ["arrivalTime", "arriveTime", "inStationTime", "stationArrivalTime"]) ||
    firstStr(pkg, ["lastLogisticDetail", "last_logistic_detail"]);
  if (!rawTime) return 0;

  if (/^\d{10,13}$/.test(rawTime)) {
    const ts = rawTime.length === 10 ? Number(rawTime) * 1000 : Number(rawTime);
    const diff = Date.now() - ts;
    return diff > 0 ? Math.floor(diff / 86400000) : 0;
  }

  const m = rawTime.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!m) return 0;
  const arrivalDate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(arrivalDate.getTime())) return 0;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.floor((todayStart.getTime() - arrivalDate.getTime()) / 86400000);
  return diffDays > 0 ? diffDays : 0;
}

function parsePackageTitle(pkg) {
  const feature = (pkg && pkg.feature) || {};
  const items = Array.isArray(pkg && pkg.packageItem) ? pkg.packageItem : [];
  const item0 = (items[0] && typeof items[0] === "object" ? items[0] : {}) || {};
  const title =
    firstStr(feature, ["recommendPackageTitle", "recommend_package_title"]) ||
    firstStr(pkg, ["userRemark", "title", "tradeOrderTitle", "goodsTitle", "itemTitle"]) ||
    firstStr(item0, ["itemTitle", "item_title", "title"]);
  if (!title) return "";
  return title.length > 14 ? title.slice(0, 14) + "…" : title;
}

function classifyPackages(rawPackages) {
  const pending = [];
  const transit = [];
  const seen = new Set();

  for (let i = 0; i < rawPackages.length; i++) {
    const o = rawPackages[i];
    if (!o || typeof o !== "object") continue;

    const st =
      [o.packageStation, o.package_station, o.station, o.pkgStation, o.pickupPoint].find(
        (x) => x && typeof x === "object" && !Array.isArray(x)
      ) || {};

    const mailNo = firstStr(o, ["mailNo", "mail_no", "waybillCode", "expressNo"]);
    const status = firstStr(o, ["logisticsStatus", "logistics_status", "status"]).toUpperCase();
    const statusDesc = firstStr(o, ["logisticsStatusDesc", "packageStatusDesc", "statusDesc", "stateDesc"]);
    const lastDetail = firstStr(o, ["lastLogisticDetail", "last_logistic_detail"]);
    const stationId = firstStr(st, ["stationId", "station_id"]);
    const stationName = firstStr(st, ["stationName", "station_name", "pointName", "point_name", "name"]);
    const cp = firstStr(o, ["partnerName", "partner_name", "cpName", "companyName"]) || "快递";
    const { code, needsSms } = parsePickupCode(o, st);

    const dedupKey = mailNo || (code ? stationName + "#" + code : "");
    if (dedupKey) {
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
    }

    if (DONE_STATUS.has(status) || /已签收|已取出|本人签收|退回/.test(statusDesc)) {
      continue;
    }

    const isAtStation =
      Boolean(stationId) ||
      Boolean(code) ||
      needsSms ||
      /待取|驿站代收|已到站|代收点|自提柜|快递柜|请凭.*取/.test(statusDesc + " " + lastDetail);

    if (isAtStation) {
      pending.push({
        mailNo: mailNo,
        cp: cp,
        code: code,
        needsSms: needsSms,
        station: stationName || "驿站/代收点",
        title: parsePackageTitle(o),
        dwellDays: parseDwellDays(o, st),
      });
    } else {
      transit.push({
        mailNo: mailNo,
        cp: cp,
        title: parsePackageTitle(o),
        statusDesc: statusDesc,
      });
    }
  }

  return { pending: pending, transit: transit };
}

function formatPendingNotification(pending, transitCount, cfg) {
  const stations = [];
  const codes = [];
  const lines = [];

  for (let i = 0; i < pending.length; i++) {
    const p = pending[i];
    if (p.station && stations.indexOf(p.station) === -1) {
      stations.push(p.station);
    }
    if (p.code) {
      codes.push(p.code);
    }

    const codeTag = p.code ? "【" + p.code + "】" : p.needsSms ? "【需看App取件码】" : "【待取】";
    const tailParts = [p.cp];
    if (p.title) tailParts.push(p.title);
    if (p.dwellDays >= 1) tailParts.push("已到" + p.dwellDays + "天");
    const multiStationPrefix = stations.length > 1 || i > 0 ? "" : "";
    lines.push(i + 1 + ". " + codeTag + tailParts.join(" · ") + multiStationPrefix);
  }

  // 若存在多个不同驿站，在每行末尾补充驿站简称以免跑错点
  if (stations.length > 1) {
    for (let i = 0; i < pending.length; i++) {
      lines[i] += " @" + pending[i].station;
    }
  }

  const title = "📦 你有 " + pending.length + " 个快递待取";
  let subtitle = stations.length === 1 ? "📍 " + stations[0] : "📍 共 " + stations.length + " 个取件点";
  if (transitCount > 0) {
    subtitle += "（另有 " + transitCount + " 件在途）";
  }

  const attach = { openUrl: cfg.openTarget };
  if (codes.length > 0) {
    attach.clipboard = codes.join(" ");
  }

  return {
    title: title,
    subtitle: subtitle,
    content: lines.join("\n"),
    attach: attach,
  };
}

// ───────────────────────── 4. 定时 / 手动查询主流程 ─────────────────────────

async function runKeepAlive(cfg, done) {
  const jar = readCookieJar(cfg);
  if (!isAuthenticatedTaobaoJar(jar)) {
    console.log("[菜鸟提醒] 保活跳过：尚未配置有效登录态");
    done({ title: "保活跳过", content: "尚未配置有效登录态" });
    return;
  }

  // 复用已验证的包裹查询接口（最小分页 pageSize=1），最多 2 次（仅允许令牌续期 1 次，遇风控/过期立即停）
  const res = await callMtop(
    API_PDS_LIST,
    {
      pageSize: 1,
      currentPage: 1,
      needTemporality: false,
      needDynInfo: NEED_DYN_INFO,
    },
    jar,
    cfg,
    "1.0",
    2
  );

  if (res.ok) {
    clearSessionExpired(cfg, jar);
    const note = res.jarUpdated ? "已吸收并回写新 Cookie" : "Cookie 无变化";
    console.log("[菜鸟提醒] 定时保活成功（" + note + "）");
    done({ title: "保活成功", content: note });
    return;
  }

  if (res.kind === "risk") {
    console.log("[菜鸟提醒] 定时保活命中风控，已立即停止: " + res.message);
    done({ title: "保活风控停手", content: res.message });
    return;
  }

  if (res.kind === "session_expired") {
    markSessionExpired(cfg, jar);
    console.log("[菜鸟提醒] 定时保活检测到登录态过期，已标记待恢复: " + res.message);
    done({ title: "保活登录态过期", content: res.message });
    return;
  }

  console.log("[菜鸟提醒] 定时保活异常（已静默退出）: " + res.message);
  done({ title: "保活异常", content: res.message });
}

async function fetchPackages(cfg, jar) {
  const allPackages = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await callMtop(
      API_PDS_LIST,
      {
        pageSize: 50,
        currentPage: page,
        needTemporality: false,
        needDynInfo: NEED_DYN_INFO,
      },
      jar,
      cfg
    );

    if (!res.ok) {
      return { ok: false, kind: res.kind, message: res.message };
    }

    if (page === 1) {
      clearSessionExpired(cfg, jar);
    }

    const list = extractPackagesArray(res.json);
    for (let i = 0; i < list.length; i++) {
      allPackages.push(list[i]);
    }

    const totalPages = extractTotalPages(res.json);
    if (page >= totalPages || list.length === 0) {
      break;
    }
  }

  const { pending, transit } = classifyPackages(allPackages);
  return { ok: true, pending: pending, transit: transit };
}

async function runDailyCheck(cfg, done) {
  const manual = isManualTrigger();
  const jar = readCookieJar(cfg);

  if (!isAuthenticatedTaobaoJar(jar)) {
    sendNotification(
      "⚠️ 菜鸟提醒尚未配置登录态",
      "点此打开淘宝 H5 自动捕获 Cookie",
      "请确保 Surge 的 MitM 已开启且 enable_capture=1，点开页面登录并等加载完成即可关闭。",
      { openUrl: SESSION_RECOVERY_URL }
    );
    done({ title: "未登录", content: "请先抓取或填写淘宝 Cookie" });
    return;
  }

  const result = await fetchPackages(cfg, jar);
  if (!result.ok) {
    if (result.kind === "session_expired") {
      markSessionExpired(cfg, jar);
      sendNotification(
        "⚠️ 菜鸟/淘宝登录态已过期",
        "点此一键打开淘宝 H5 刷新 Cookie",
        "点开页面等待加载完成即可关闭，常开捕获会自动静默保存新 Cookie，无需手动开关 MitM。",
        { openUrl: SESSION_RECOVERY_URL }
      );
    } else if (result.kind === "risk") {
      sendNotification(
        "⚠️ 菜鸟查询遇到风控验证",
        result.message,
        "已立即停止请求，请先不要再点了。点开页面完成正常浏览或滑块验证后等待加载完成即可关闭。",
        { openUrl: SESSION_RECOVERY_URL }
      );
    } else if (manual) {
      sendNotification("⚠️ 菜鸟查询失败", result.message, "请检查当前网络连接后重试。");
    } else {
      console.log("[菜鸟提醒] 查询异常: " + result.message);
    }
    done({ title: "查询异常", content: result.message });
    return;
  }

  const pending = result.pending;
  const transit = result.transit;
  console.log(
    "[菜鸟提醒] 检测完成：待取 " + pending.length + " 件，在途 " + transit.length + " 件"
  );

  if (pending.length > 0) {
    const msg = formatPendingNotification(pending, transit.length, cfg);
    sendNotification(msg.title, msg.subtitle, msg.content, msg.attach);
    done({ title: msg.title, content: msg.content });
    return;
  }

  if (manual || cfg.notifyEmpty) {
    const sub = transit.length > 0 ? "另有 " + transit.length + " 个包裹正在路上" : "名下暂无未签收包裹";
    sendNotification(
      "📭 今日暂无待取快递",
      sub,
      manual ? "连接与登录态正常！每天到设定时间若有待取件会自动通知你。" : "下班可以直接回家啦～",
      { openUrl: cfg.openTarget }
    );
  }

  done({
    title: "暂无待取快递",
    content: "待取 0 件，在途 " + transit.length + " 件",
  });
}

// ───────────────────────── Surge 面板 ─────────────────────────

function isPanelTrigger(cfg) {
  if (cfg && cfg.mode === "panel") return true;
  if (typeof $input !== "undefined" && $input && $input.purpose === "panel") return true;
  if (typeof $trigger !== "undefined" && ($trigger === "button" || $trigger === "auto-interval")) return true;
  return false;
}

function shortStationName(name) {
  const s = String(name || "").trim();
  if (!s) return "";
  const cleaned = s.replace(/^菜鸟驿站[·.\-]?/, "") || s;
  return cleaned.length > 12 ? cleaned.slice(0, 11) + "…" : cleaned;
}

function formatPendingPanel(pending) {
  const groups = [];
  const groupMap = {};
  for (let i = 0; i < pending.length; i++) {
    const p = pending[i];
    const key = p.station || "未命名取件点";
    if (!groupMap[key]) {
      groupMap[key] = [];
      groups.push(key);
    }
    groupMap[key].push(p);
  }

  const lines = [];
  for (let g = 0; g < groups.length; g++) {
    const st = groups[g];
    const items = groupMap[st];
    if (st !== "未命名取件点" || groups.length > 1) {
      lines.push("📍 " + st);
    }
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      const codeTag = p.code ? "【" + p.code + "】" : p.needsSms ? "【需看App取件码】" : "【待取】";
      const parts = [p.cp || "快递"];
      if (p.title) parts.push(p.title);
      if (p.dwellDays >= 1) parts.push("滞留" + p.dwellDays + "天");
      const row = codeTag + " " + parts.join(" · ");
      lines.push(items.length > 1 ? i + 1 + ". " + row : row);
    }
  }
  return lines.join("\n");
}

function panelPending(pending) {
  return {
    title: "菜鸟待取 · " + pending.length + " 件",
    content: formatPendingPanel(pending),
    icon: "shippingbox.fill",
    "icon-color": "#1E50A2",
  };
}

function panelEmpty() {
  return {
    title: "菜鸟待取 (0)",
    content: "暂无待取快递 · 点击刷新",
    icon: "shippingbox",
    "icon-color": "#34C759",
  };
}

function panelNotLoggedIn() {
  return {
    title: "菜鸟未登录",
    content: "用 Safari 打开 https://h5.m.taobao.com/mlapp/olist.html 登录一次，自动捕获 Cookie 后回来点刷新",
    icon: "exclamationmark.triangle.fill",
    "icon-color": "#FF9500",
  };
}

function panelRisk() {
  return {
    title: "菜鸟触发风控",
    content: "触发淘宝风控（RGV587），已暂停请求、不要连点，稍后再点刷新重试",
    icon: "xmark.shield.fill",
    "icon-color": "#FF3B30",
  };
}

function panelError(message) {
  return {
    title: "菜鸟查询失败",
    content: "查询失败，稍后再点刷新重试" + (message ? "（" + message + "）" : ""),
    icon: "exclamationmark.triangle.fill",
    "icon-color": "#FF9500",
  };
}

async function runPanel(cfg, done) {
  const jar = readCookieJar(cfg);
  if (!isAuthenticatedTaobaoJar(jar)) {
    done(panelNotLoggedIn());
    return;
  }

  const result = await fetchPackages(cfg, jar);
  if (!result.ok) {
    if (result.kind === "session_expired") {
      markSessionExpired(cfg, jar);
      done(panelNotLoggedIn());
      return;
    }
    if (result.kind === "risk") {
      done(panelRisk());
      return;
    }
    done(panelError(result.message));
    return;
  }

  if (result.pending.length > 0) {
    done(panelPending(result.pending));
    return;
  }
  done(panelEmpty());
}

// ───────────────────────── 入口分发 ─────────────────────────

function main() {
  let finished = false;
  const safeDone = (val) => {
    if (finished) return;
    finished = true;
    if (typeof $done === "function") {
      $done(val);
    }
  };

  const cfg = parseConfig(typeof $argument !== "undefined" ? $argument : undefined);

  if (typeof $request !== "undefined" && $request && $request.url) {
    handleCaptureRequest(cfg, safeDone);
    return;
  }

  if (cfg.mode === "capture") {
    // 被手动触发但没有请求上下文时直接跳过
    safeDone({});
    return;
  }

  if (isPanelTrigger(cfg)) {
    runPanel(cfg, safeDone).catch((err) => {
      console.log("[菜鸟提醒] 面板查询未捕获异常: " + String(err));
      safeDone(panelError(""));
    });
    return;
  }

  if (cfg.mode === "keepalive" || isKeepAliveTrigger()) {
    if (!cfg.enableKeepalive) {
      console.log("[菜鸟提醒] 定时保活已在参数中关闭（enable_keepalive=0），跳过");
      safeDone({});
      return;
    }
    runKeepAlive(cfg, safeDone).catch((err) => {
      console.log("[菜鸟提醒] 保活未捕获异常: " + String(err));
      safeDone({ title: "保活异常", content: String(err) });
    });
    return;
  }

  if (!cfg.enableDailyCron) {
    console.log("[菜鸟提醒] 每日检测已在参数中关闭（enable_daily_cron=0），跳过");
    safeDone({});
    return;
  }

  runDailyCheck(cfg, safeDone).catch((err) => {
    console.log("[菜鸟提醒] 未捕获异常: " + String(err));
    safeDone({ title: "执行异常", content: String(err) });
  });
}

if (typeof $done === "function") {
  main();
} else if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    SESSION_RECOVERY_URL,
    SESSION_RECOVERY_FALLBACK_URL,
    md5,
    encryptText,
    decryptText,
    parseCookieHeader,
    serializeCookieJar,
    splitSetCookieHeader,
    absorbSetCookiesFromHeaders,
    isAuthenticatedTaobaoJar,
    isManualTrigger,
    isKeepAliveTrigger,
    isRiskResponse,
    isPanelTrigger,
    toSurgeNotificationOptions,
    readMeta,
    buildMtopUrl,
    classifyPackages,
    formatPendingNotification,
    formatPendingPanel,
    parseConfig,
    fetchPackages,
    runKeepAlive,
    runDailyCheck,
    runPanel,
    panelEmpty,
    panelNotLoggedIn,
    panelRisk,
    panelPending,
    handleCaptureRequest,
    main,
  };
}
