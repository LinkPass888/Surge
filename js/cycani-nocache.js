/**
 * 次元城 cycani —— http-request 脚本：剥掉 webview 的缓存校验头
 * 作者: LinkPass888
 *
 * 为什么需要它：
 *   Kazumi 的 webview 加载播放页时带 If-None-Match，服务器回 304（无响应体），
 *   cycani-auth.js 是 http-response 脚本、要改 body —— 304 没有 body，
 *   登录态永远注入不进去（HAR 实锤：播放页 304，且全程无 play-url 请求）。
 *   剥掉校验头后服务器每次都回 200 完整 HTML，注入才能生效。
 *
 * 无需参数。
 */
var headers = $request.headers || {};
delete headers['If-None-Match'];
delete headers['if-none-match'];
delete headers['If-Modified-Since'];
delete headers['if-modified-since'];
$done({ headers: headers });
