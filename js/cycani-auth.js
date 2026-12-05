/**
 * 次元城 cycani 登录态注入 —— Surge http-response 脚本
 * 作者: LinkPass888
 *
 * 作用: 在 www.cycani.org 的 HTML 文档响应里注入一段内联脚本,
 *       把登录态写进 localStorage, 让页面自己去请求 /api/v2/sections/:id/play-url
 *       拿到 mp4 直链, 从而让 Kazumi 的无头 webview 能正常解析播放。
 *
 * 为什么不能靠"补 Cookie":
 *   - 站点鉴权用的是 Authorization: Bearer <token>, 不是 Cookie。
 *   - 响应里的 __ct_cya_ckt 只是反爬指纹, 与播放权限无关。
 *   - /api/v2/sections/:id/play-url 游客直接 401, 且页面在本地没有登录态时
 *     根本不会发起这个请求 —— 所以必须先把登录态塞进 localStorage。
 *
 * 参数: $argument = "账号|密码"
 *   模块侧写法: #!arguments=username,password
 *               argument="{{{username}}}|{{{password}}}"
 *   注意 Surge 模块参数表用「逗号」分隔参数、用「冒号」给默认值，
 *   占位符是三花括号 {{{name}}}；旧式的 %name% 与 & 连接写法在参数表里不支持。
 */

var CACHE_KEY = 'cycani_auth_v1';
var LOGIN_URL = 'https://www.cycani.org/api/auth/login';
var REFRESH_URL = 'https://www.cycani.org/api/auth/refresh';
var AUTH_KEY = 'cycweb:auth:v2';
var GATE_KEY = 'cycweb:ios-app-gate:v1';
var GATE_VAL = 'dismissed';
var RENEW_AHEAD = 6 * 3600 * 1000;
var FALLBACK_DAYS = 7;

function appHeaders(extra) {
  var h = {
    'Accept': 'application/json',
    'X-App-Name': 'cyc_web',
    'X-App-Version': 'cycweb',
    'X-Time-Zone': 'Asia/Shanghai',
    'Content-Type': 'application/json'
  };
  if (extra) { for (var k in extra) { h[k] = extra[k]; } }
  return h;
}

function post(url, body, headers) {
  return new Promise(function (resolve, reject) {
    $httpClient.post(
      { url: url, headers: headers, body: JSON.stringify(body), timeout: 15 },
      function (err, resp, data) {
        if (err) { return reject(new Error(String(err))); }
        if (!resp || resp.status !== 200) {
          return reject(new Error('HTTP ' + (resp && resp.status)));
        }
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      }
    );
  });
}

function readCache() {
  try {
    var raw = $persistentStore.read(CACHE_KEY);
    if (!raw) { return null; }
    var o = JSON.parse(raw);
    if (!o || typeof o.token !== 'string' || !o.token) { return null; }
    return o;
  } catch (e) { return null; }
}

function saveCache(token, expiresAt) {
  try {
    $persistentStore.write(
      JSON.stringify({ token: token, expiresAt: expiresAt || '' }),
      CACHE_KEY
    );
  } catch (e) {}
}

function parseCredentials() {
  var raw = '';
  try { raw = ($argument || '').trim(); } catch (e) { raw = ''; }
  if (!raw) { return null; }
  var i = raw.indexOf('|');
  if (i < 0) { return null; }
  var u = raw.slice(0, i).trim();
  var p = raw.slice(i + 1);
  if (!u || !p) { return null; }
  return { username: u, password: p };
}

// scope 必须固定：SPA 会校验内存会话与 localStorage 的 scope 一致，
// 随机 scope 在 webview 复用页面时会失配导致 play-url 被拒
var FIXED_SCOPE = 'surge-cycani-fixed-scope';

function normExpiry(s) {
  var t = Date.parse(String(s));
  return isNaN(t) ? new Date(Date.now() + FALLBACK_DAYS * 864e5).toISOString()
                  : new Date(t).toISOString();
}

function inject(html, token, expiresAt) {
  // 注意：d 必须是对象字面量。若先 JSON.stringify 成字符串再注入，
  // 页面里 JSON.stringify(d) 会二次编码，SPA 解析后得到字符串，
  // 判定登录态损坏并清除（已在真机 HAR 上复现）。
  var objLiteral = JSON.stringify({
    version: 2,
    scope: FIXED_SCOPE,
    token: token,
    expiresAt: normExpiry(expiresAt)
  });

  var js =
    '(function(){try{var d=' + objLiteral + ';' +
    "localStorage.setItem('" + AUTH_KEY + "',JSON.stringify(d));" +
    "localStorage.setItem('" + GATE_KEY + "','" + GATE_VAL + "');" +
    '}catch(e){}})();';

  var tag = '<script>' + js + '</script>';

  if (html.indexOf('</head>') >= 0) {
    return html.replace('</head>', tag + '</head>');
  }
  if (html.indexOf('</body>') >= 0) {
    return html.replace('</body>', tag + '</body>');
  }
  return html + tag;
}

function finish(html, token, expiresAt) {
  var headers = $response.headers || {};
  delete headers['Content-Length'];
  delete headers['content-length'];
  // 原响应可能是 gzip；body 已被 Surge 解压，去掉编码声明以免客户端误解码
  delete headers['Content-Encoding'];
  delete headers['content-encoding'];
  if (token) {
    $done({ headers: headers, body: inject(html, token, expiresAt) });
  } else {
    // 没有可用凭证: 只解锁网页版门控, 不做登录态注入
    var only = '<script>(function(){try{' +
      "localStorage.setItem('" + GATE_KEY + "','" + GATE_VAL + "');" +
      '}catch(e){}})();</script>';
    var out = html.indexOf('</head>') >= 0
      ? html.replace('</head>', only + '</head>')
      : html + only;
    $done({ headers: headers, body: out });
  }
}

(async function main() {
  try {
    var headers = $response.headers || {};
    var ct = headers['Content-Type'] || headers['content-type'] || '';
    var html = $response.body || '';

    // 只处理 HTML 文档
    if (String(ct).indexOf('text/html') < 0 || !html) {
      return $done({});
    }

    var now = Date.now();
    var cache = readCache();
    var token = cache && cache.token;
    var expAt = cache && cache.expiresAt ? Date.parse(cache.expiresAt) : 0;
    var expMs = isNaN(expAt) ? 0 : expAt;

    // 缓存仍然充足, 直接注入
    if (token && expMs && expMs - now > RENEW_AHEAD) {
      return finish(html, token, cache.expiresAt);
    }

    // 先尝试续期: 旧 token 在 refresh 后依然有效, 失败再走登录
    if (token && expMs > now) {
      try {
        var rf = await post(REFRESH_URL, {}, appHeaders({ 'Authorization': token }));
        if (rf && rf.code === 0 && rf.data && rf.data.token) {
          saveCache(rf.data.token, rf.data.expires_at);
          return finish(html, rf.data.token, rf.data.expires_at);
        }
      } catch (e) {}
    }

    // 用账号密码登录
    var cred = parseCredentials();
    if (!cred) {
      return finish(html, null, null);
    }

    try {
      var lg = await post(LOGIN_URL, { username: cred.username, password: cred.password }, appHeaders());
      if (lg && lg.code === 0 && lg.data && lg.data.token) {
        saveCache(lg.data.token, lg.data.expires_at);
        return finish(html, lg.data.token, lg.data.expires_at);
      }
      console.log('cycani login failed: ' + JSON.stringify(lg));
    } catch (e) {
      console.log('cycani login error: ' + String(e));
    }

    // 登录失败但有旧 token 就照旧注入
    return finish(html, token || null, cache ? cache.expiresAt : null);
  } catch (err) {
    console.log('cycani inject error: ' + String(err));
    return $done({});
  }
})();
