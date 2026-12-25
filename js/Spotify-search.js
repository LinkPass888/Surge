// Browsita search/browse response, two sponsored formats:
// 1. Current: the ad is a section in the top-level field 1 list. Only ad
//    sections carry aet.spotify.com event-tracking URLs, so any section
//    containing that host is dropped and the wrapper re-encoded.
// 2. Legacy: a large top-level field 6 (>12KB; small field 6 values are
//    real data). Its tag is renamed to unknown field 15 so the client
//    skips it.
// Anything unexpected passes through unchanged.
// Based on Reukix/ukix Spotify-search.js (MIT).
(() => {
  const args = String(typeof $argument === "string" ? $argument : "");
  if (/(?:^|&)Ads=false(?:&|$)/.test(args)) return $done({});
  try {
    if (Number($response.status || $response.statusCode) !== 200) return $done({});
    const body = $response.body;
    let bytes;
    if (ArrayBuffer.isView(body)) bytes = new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
    else if (body instanceof ArrayBuffer) bytes = new Uint8Array(body);
    else if (Array.isArray(body)) bytes = new Uint8Array(body);
    else return $done({});

    const readVarint = (buf, offset) => {
      let value = 0;
      for (let i = 0; i < 5 && offset < buf.length; i++) {
        const byte = buf[offset++];
        value += (byte & 0x7f) * 2 ** (i * 7);
        if (value > 0xffffffff) throw new Error("varint overflow");
        if (byte < 0x80) return { value, offset };
      }
      throw new Error("invalid varint");
    };

    const fields = (buf) => {
      const result = [];
      let offset = 0;
      while (offset < buf.length) {
        const start = offset;
        const tag = readVarint(buf, offset);
        const number = Math.floor(tag.value / 8), wire = tag.value % 8;
        if (!number) throw new Error("invalid field");
        offset = tag.offset;
        let dataStart = offset;
        if (wire === 0) {
          let count = 0;
          while (true) {
            if (offset >= buf.length || count === 10) throw new Error("invalid scalar");
            const byte = buf[offset++];
            if (++count === 10 && byte > 1) throw new Error("scalar overflow");
            if (byte < 0x80) break;
          }
        } else if (wire === 1 || wire === 5) {
          offset += wire === 1 ? 8 : 4;
        } else if (wire === 2) {
          const length = readVarint(buf, offset);
          dataStart = length.offset;
          offset = dataStart + length.value;
        } else {
          throw new Error("unsupported wire type");
        }
        if (offset > buf.length) throw new Error("truncated field");
        result.push({ number, wire, start, tagEnd: tag.offset, dataStart, end: offset });
      }
      return result;
    };

    const concat = (parts) => {
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let offset = 0;
      for (const part of parts) { out.set(part, offset); offset += part.length; }
      return out;
    };

    const encodeLength = (value) => {
      const out = [];
      do {
        const next = value % 128;
        value = Math.floor(value / 128);
        out.push(next | (value ? 0x80 : 0));
      } while (value);
      return new Uint8Array(out);
    };

    // "aet.spotify.com"
    const AD_HOST = [97, 101, 116, 46, 115, 112, 111, 116, 105, 102, 121, 46, 99, 111, 109];
    const containsAdHost = (buf) => {
      outer: for (let i = 0; i + AD_HOST.length <= buf.length; i++) {
        for (let j = 0; j < AD_HOST.length; j++) {
          if (buf[i + j] !== AD_HOST[j]) continue outer;
        }
        return true;
      }
      return false;
    };

    let changed = false;
    let removed = 0;

    // Format 1: drop sponsored sections from the field 1 list.
    const top = fields(bytes);
    const parts = top.map((field) => {
      const original = bytes.subarray(field.start, field.end);
      if (field.number !== 1 || field.wire !== 2) return original;
      const list = bytes.subarray(field.dataStart, field.end);
      let sections;
      try { sections = fields(list); } catch (_) { return original; }
      const kept = [];
      let dropped = 0;
      for (const section of sections) {
        const raw = list.subarray(section.start, section.end);
        if (section.number === 1 && section.wire === 2 && containsAdHost(raw)) dropped++;
        else kept.push(raw);
      }
      if (!dropped) return original;
      removed += dropped;
      changed = true;
      const payload = concat(kept);
      return concat([bytes.subarray(field.start, field.tagEnd), encodeLength(payload.length), payload]);
    });
    if (changed) bytes = concat(parts);

    // Format 2: hide a large legacy field 6 by renaming its tag.
    const out = new Uint8Array(bytes);
    for (const field of fields(bytes)) {
      if (field.number === 6 && field.wire === 2 &&
          field.end - field.dataStart > 12000 && field.start + 1 === field.tagEnd) {
        out[field.start] = 0x7a; // field 15, wire 2: unknown to the client
        changed = true;
        removed++;
      }
    }

    if (changed) console.log(`Spotify Search: removed ${removed} sponsored item(s)`);
    $done(changed ? { body: out } : {});
  } catch (_) {
    $done({});
  }
})();
