// Amap (高德地图) ad removal for Surge.
//
// Rewritten against the JSON shapes the 17.7 app actually sends, taken from a
// real-device capture on 2026-12-27. The list of ad slots follows the AmapAds
// rewrite list by ddgksf2013, with the changes the owner asked for:
//   - 我的 page: 猜你喜欢 (the content feed card), the activity banner, the
//     activity tile row, the 借钱 entry and the ad popup go. Orders, footprint,
//     car owner, member tasks, emblems and the rest stay.
//   - 车主中心: the ad window that opens with the page is removed entirely.
//   - Home quick-entry tools (打车, 订酒店, 代驾...): only the rotating ad
//     animation (lottieV2) is stripped; the tools and their own animated icons
//     (lottie_oper_*, e.g. 高德扫街榜) stay.
// The Alibaba device-fingerprint rewrite (amdc) from that list is left out on
// purpose: ads are already removed elsewhere and it may disturb Alipay calls
// made inside the taxi flow.
//
// Every handler only touches the keys it knows about. A response with an
// unknown or changed shape is passed through untouched, so a future app update
// cannot be broken by a blind rewrite.

(() => {
  // Splash creatives are parked in a window far in the future (2041-01-01 UTC)
  // instead of being deleted: the client still gets a well-formed answer and
  // simply has no creative that is due. Same approach as the reference rules.
  const SPLASH_FAR_FUTURE = 2240150400;

  // Nearby page ad slots (search/nearbyrec_smart).
  const NEARBY_AD_KEYS = ["coupon", "scene", "activity", "commodity_rec", "operation_activity"];
  // Home config keys that only carry ads or operation layers (frogserver/aocs).
  const AOCS_AD_KEYS = ["gd_notch_logo", "home_business_position_config", "his_input_tip", "operation_layer"];
  // Promotion containers of the taxi page (promotion-web/resource).
  const TAXI_PROMO_KEYS = ["banner", "icon", "tips", "popup", "bubble", "other", "push"];
  // 我的 page cards that are pure promotion: the content feed (猜你喜欢), the
  // activity banner and the activity tile row.
  const PROFILE_AD_CARDS = /^(ContentCenterFeed|CommonActivityCard|PopularActivitiesCard)/;
  // 我的 page entry the owner does not want at all.
  const PROFILE_DROP_ENTRY = "借钱";
  // Essential home_qs tools to keep when filtering the ai_rec SSE stream.
  const HOME_QS_KEEP_SCHEMAS = new Set([
    "导航接续和行程中工具",
    "通勤路线规划",
    "常去地点工具",
  ]);


  const url = String($request.url || "");

  try {
    if (Number($response.status || $response.statusCode) !== 200) return $done({});
    let body = $response.body;
    if (typeof body !== "string") {
      if (typeof TextDecoder !== "function") return $done({});
      body = ArrayBuffer.isView(body)
        ? new TextDecoder().decode(body)
        : new TextDecoder().decode(new Uint8Array(body));
    }

    if (/\/v[0-9]+\/ai_rec\/home_qs/.test(url)) {
      const collectSchemas = (node, out) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) collectSchemas(item, out);
          return;
        }
        if (typeof node.__agent_schema_name === "string" && node.__agent_schema_name) {
          out.push(node.__agent_schema_name);
        }
        for (const k of Object.keys(node)) collectSchemas(node[k], out);
      };

      const blocks = body.split(/\r?\n\r?\n/);
      const kept = [];
      const dropped = [];
      let seq = 1;
      for (const block of blocks) {
        const trimmed = block.trim();
        if (!trimmed) continue;
        const lines = trimmed.split(/\r?\n/);
        const dataIdx = lines.findIndex((l) => l.startsWith("data:"));
        if (dataIdx === -1) {
          kept.push(trimmed);
          continue;
        }
        let parsed = null;
        try {
          parsed = JSON.parse(lines[dataIdx].slice(5).trim());
        } catch (e) {
          kept.push(trimmed);
          continue;
        }
        const schemas = [];
        collectSchemas(parsed, schemas);
        if (!schemas.length || schemas.every((s) => HOME_QS_KEEP_SCHEMAS.has(s))) {
          let changed = false;
          if (parsed && typeof parsed === "object" && "seq" in parsed) {
            parsed.seq = String(seq);
            changed = true;
          }
          if (parsed && typeof parsed === "object" && parsed.is_done === true && "has_more" in parsed) {
            parsed.has_more = false;
            changed = true;
          }
          seq += 1;
          if (changed) {
            lines[dataIdx] = "data: " + JSON.stringify(parsed);
            kept.push(lines.join("\n"));
          } else {
            kept.push(trimmed);
          }
        } else {
          dropped.push(schemas.join("+"));
        }
      }
      if (!dropped.length) return $done({});
      const path = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
      console.log(`Amap Ads ${path}: dropped ${dropped.join(", ")}`);
      const headers = Object.assign({}, $response.headers || {});
      for (const key of Object.keys(headers)) {
        if (["content-length", "content-encoding", "transfer-encoding", "etag"].includes(key.toLowerCase())) {
          delete headers[key];
        }
      }
      headers["Content-Type"] = "text/event-stream; charset=utf-8";
      headers["Cache-Control"] = "private, no-store";
      return $done({ status: 200, headers, body: kept.join("\n\n") + "\n\n" });
    }

    const obj = JSON.parse(body);
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return $done({});
    const data =
      obj.data && typeof obj.data === "object" && !Array.isArray(obj.data) ? obj.data : null;
    const notes = [];

    // Empty a non-empty list in place and remember it.
    const drop = (holder, key) => {
      if (holder && Array.isArray(holder[key]) && holder[key].length) {
        holder[key] = [];
        notes.push(key);
      }
    };

    // Home quick-entry tool: remove the rotating ad animation (lottieV2*) and its
    // play limit. The tool's own animated icon (lottie_oper_*) stays.
    const stripToolAnimation = tool => {
      let stripped = false;
      if (!tool || typeof tool !== "object") return false;
      for (const key of Object.keys(tool)) {
        if (!/^lottieV2|^lottie_limit$/.test(key)) continue;
        const value = tool[key];
        if (typeof value === "number" && value) {
          tool[key] = 0;
          stripped = true;
        } else if (typeof value === "string" && value) {
          tool[key] = key === "lottie_limit" ? "0" : "";
          stripped = true;
        }
      }
      return stripped;
    };

    // Promotion container: empty every list inside it (banner lists, icon lists,
    // popup lists, schema lists...). Text fields such as colours are left alone.
    const clearPromo = node => {
      let changed = false;
      const clear = (holder, depth) => {
        if (!holder || typeof holder !== "object") return;
        for (const key of Object.keys(holder)) {
          const value = holder[key];
          if (Array.isArray(value)) {
            if (value.length) {
              holder[key] = [];
              changed = true;
            }
          } else if (value && typeof value === "object" && depth < 3) {
            clear(value, depth + 1);
          }
        }
      };
      clear(node, 1);
      return changed;
    };

    if (/\/ws\/shield\/dsp\/profile\/index\/nodefaas/.test(url)) {
      // 我的页面: drop 猜你喜欢, the activity banner and tiles, the 借钱 entry
      // and the popup. Orders, footprint, car owner, member tasks, emblems stay.
      if (data) {
        const tip = data.tipData;
        if (tip && (typeof tip !== "object" || Object.keys(tip).length)) {
          delete data.tipData;
          notes.push("popup");
        }
        if (Array.isArray(data.cardList)) {
          const kept = [];
          for (const card of data.cardList) {
            if (card && PROFILE_AD_CARDS.test(String(card.dataType || ""))) continue;
            if (card && card.content && typeof card.content === "object") {
              for (const key of Object.keys(card.content)) {
                const list = card.content[key];
                if (!/^entranceList/.test(key) || !Array.isArray(list)) continue;
                const entries = list.filter(entry => !(entry && entry.title === PROFILE_DROP_ENTRY));
                if (entries.length !== list.length) {
                  notes.push(`入口「${PROFILE_DROP_ENTRY}」`);
                  card.content[key] = entries;
                }
              }
            }
            kept.push(card);
          }
          if (kept.length !== data.cardList.length) {
            notes.push(`卡片 x${data.cardList.length - kept.length}`);
            data.cardList = kept;
          }
        }
      }
    } else if (/\/ws\/faas\/amap-navigation\/main-page/.test(url)) {
      // 首页 (main page and its assets / aiqs split endpoints).
      if (data) {
        if (data.pull3) drop(data.pull3, "msgs"); // top promo message bar
        drop(data, "business_position"); // business positions
        drop(data, "mapBizList"); // promo bubbles and recommended cards on the map
        if (Array.isArray(data.cardList)) {
          const kept = data.cardList.filter(
            card => card && (card.dataType === "LoginCard" || card.dataType === "FrequentLocation")
          );
          if (kept.length !== data.cardList.length) {
            notes.push("home cards");
            data.cardList = kept;
          }
        }
      }
    } else if (/\/ws\/valueadded\/alimama\/splash_screen/.test(url)) {
      // 开屏广告.
      if (data && Array.isArray(data.ad) && data.ad.length) {
        for (const ad of data.ad) {
          const set = ad && ad.set && typeof ad.set === "object" ? ad.set : null;
          // The display-time field lives under set.setting in 17.7; older builds used set.animation.
          for (const part of ["setting", "animation"]) {
            const block = set && set[part];
            if (block && typeof block === "object" && "display_time" in block) block.display_time = 0;
          }
          for (const creative of ad && Array.isArray(ad.creative) ? ad.creative : []) {
            if (!creative || typeof creative !== "object") continue;
            creative.start_time = SPLASH_FAR_FUTURE;
            creative.end_time = SPLASH_FAR_FUTURE;
            // Follow-up promo message tied to this splash (it targets the 我的 slot).
            if ("linkage_material" in creative) delete creative.linkage_material;
          }
        }
        notes.push(`开屏广告 x${data.ad.length}`);
      }
    } else if (/\/ws\/msgbox\/pull/.test(url)) {
      // 首页顶部推广.
      drop(obj, "msgs");
      if (obj.pull3) drop(obj.pull3, "msgs");
    } else if (/\/ws\/message\/notice\/list/.test(url)) {
      // 底部 tab 栏角标.
      if (data) drop(data, "noticeList");
    } else if (/\/ws\/shield\/frogserver\/aocs\/updatable/.test(url)) {
      // 首页右中广告位等运营配置.
      if (data) {
        for (const key of AOCS_AD_KEYS) {
          const current = data[key];
          if (current && typeof current === "object" && current.value) {
            // status 1 = "here is a new value", an empty one clears the cached config.
            data[key] = { status: 1, version: "", value: "" };
            notes.push(key);
          }
        }
      }
    } else if (/\/ws\/shield\/search\/nearbyrec_smart/.test(url)) {
      // 附近页面广告位.
      if (data) {
        for (const key of NEARBY_AD_KEYS) {
          if (key in data) {
            delete data[key];
            notes.push(key);
          }
        }
        if (Array.isArray(data.modules)) {
          const kept = data.modules.filter(name => !NEARBY_AD_KEYS.includes(name));
          if (kept.length !== data.modules.length) {
            notes.push("modules");
            data.modules = kept;
          }
        }
      }
    } else if (/\/ws\/shield\/search\/new_hotword/.test(url)) {
      // 搜索框热词.
      if (data) drop(data, "header_hotword");
    } else if (/\/ws\/shield\/scene\/recommend/.test(url)) {
      // 首页金刚位按钮上的动态广告, and the mall video banner served by the same endpoint.
      if (data) {
        const tools = data.toolsRecommend && data.toolsRecommend.data;
        if (tools && typeof tools === "object") {
          let stripped = 0;
          for (const list of [tools.default, tools.choiceTools]) {
            if (!Array.isArray(list)) continue;
            for (const tool of list) {
              if (stripToolAnimation(tool)) stripped += 1;
            }
          }
          if (stripped) notes.push(`按钮动态广告 x${stripped}`);
          drop(tools, "promotion");
        }
        const mall = data.mallVideoBanner;
        if (
          mall &&
          typeof mall === "object" &&
          mall.data &&
          typeof mall.data === "object" &&
          Object.keys(mall.data).length
        ) {
          mall.data = {};
          notes.push("mallVideoBanner");
        }
      }
    } else if (/\/ws\/info_bff\/CarOwnerCenterRevamp/.test(url)) {
      // 车主中心: the ad window shown on entry is a popup module of the page.
      if (data && data.regions && Array.isArray(data.regions.popup) && data.regions.popup.length) {
        for (const name of data.regions.popup) {
          if (data.modules && data.modules[name]) delete data.modules[name];
        }
        notes.push(`车主中心弹窗 (${data.regions.popup.join(", ")})`);
        data.regions.popup = [];
      }
    } else if (/\/ws\/promotion-web\/resource/.test(url)) {
      // 打车页推广资源: banner, icons, tips, popups, bubbles, push.
      if (data) {
        for (const key of TAXI_PROMO_KEYS) {
          if (key in data && clearPromo(data[key])) notes.push(key);
        }
      }
    }

    if (!notes.length) return $done({});
    const path = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    console.log(`Amap Ads ${path}: removed ${notes.join(", ")}`);

    const headers = Object.assign({}, $response.headers || {});
    for (const key of Object.keys(headers)) {
      if (["content-length", "content-encoding", "transfer-encoding", "etag"].includes(key.toLowerCase())) {
        delete headers[key];
      }
    }
    headers["Content-Type"] = "application/json; charset=utf-8";
    headers["Cache-Control"] = "private, no-store";
    $done({ status: 200, headers, body: JSON.stringify(obj) });
  } catch (e) {
    $done({});
  }
})();
