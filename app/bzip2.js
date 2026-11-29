/*
 * Small readers for the public-contract snapshot: bzip2 decompression, tar
 * archives and CSV. Written from the format specs (no third-party code), loaded
 * as a classic script (window.Unpack) and require-able from Node for tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Unpack = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- bzip2 ----------

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i << 24;
      for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04c11db7 : c << 1;
      t[i] = c >>> 0;
    }
    return t;
  })();

  const MAX_GROUPS = 6;
  const MAX_ALPHA = 258;
  const MAX_CODE_LEN = 23;
  const GROUP_SIZE = 50;

  /** Decompress a .bz2 file (one or more concatenated streams) to bytes. */
  function bunzip2(input) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    let pos = 0; // next byte to load
    let bitBuf = 0;
    let bitCount = 0;

    function bits(n) {
      while (bitCount < n) {
        if (pos >= data.length) throw new Error('bzip2: unexpected end of data');
        bitBuf = ((bitBuf << 8) | data[pos++]) >>> 0;
        bitCount += 8;
      }
      bitCount -= n;
      return (bitBuf >>> bitCount) & ((1 << n) - 1);
    }
    const bit = () => bits(1);
    const alignToByte = () => {
      bitCount -= bitCount % 8;
    };

    let out = new Uint8Array(Math.max(1 << 20, data.length * 8));
    let outLen = 0;
    function ensure(extra) {
      if (outLen + extra <= out.length) return;
      let size = out.length * 2;
      while (size < outLen + extra) size *= 2;
      const next = new Uint8Array(size);
      next.set(out.subarray(0, outLen));
      out = next;
    }

    let tt = null;
    const ll = { buf: null };

    while (true) {
      // stream header "BZh1".."BZh9"
      if (bits(8) !== 0x42 || bits(8) !== 0x5a || bits(8) !== 0x68) throw new Error('bzip2: bad header');
      const level = bits(8) - 0x30;
      if (level < 1 || level > 9) throw new Error('bzip2: bad block size');
      const blockMax = level * 100000;
      if (!tt || tt.length < blockMax) {
        tt = new Uint32Array(blockMax);
        ll.buf = new Uint8Array(blockMax);
      }

      while (true) {
        const m1 = bits(24);
        const m2 = bits(24);
        if (m1 === 0x177245 && m2 === 0x385090) {
          bits(16); // combined CRC (two halves: the bit buffer holds 31 bits)
          bits(16);
          alignToByte();
          break;
        }
        if (m1 !== 0x314159 || m2 !== 0x265359) throw new Error('bzip2: bad block magic');
        const blockCrc = (bits(16) * 65536 + bits(16)) >>> 0;
        if (bit()) throw new Error('bzip2: randomised blocks are not supported');
        const origPtr = bits(24);

        // symbol map
        const seqToUnseq = new Uint8Array(256);
        let nInUse = 0;
        const used16 = bits(16);
        for (let i = 0; i < 16; i++) {
          if (used16 & (0x8000 >> i)) {
            const u = bits(16);
            for (let j = 0; j < 16; j++) if (u & (0x8000 >> j)) seqToUnseq[nInUse++] = i * 16 + j;
          }
        }
        if (!nInUse) throw new Error('bzip2: empty symbol map');
        const alphaSize = nInUse + 2;
        const nGroups = bits(3);
        if (nGroups < 2 || nGroups > MAX_GROUPS) throw new Error('bzip2: bad group count');
        const nSelectors = bits(15);
        if (!nSelectors) throw new Error('bzip2: no selectors');
        const mtfGroups = [0, 1, 2, 3, 4, 5].slice(0, nGroups);
        const selectors = new Uint8Array(nSelectors);
        for (let i = 0; i < nSelectors; i++) {
          let j = 0;
          while (bit()) {
            j++;
            if (j >= nGroups) throw new Error('bzip2: bad selector');
          }
          const v = mtfGroups[j];
          for (let k = j; k > 0; k--) mtfGroups[k] = mtfGroups[k - 1];
          mtfGroups[0] = v;
          selectors[i] = v;
        }

        // Huffman tables per group
        const limits = [];
        const bases = [];
        const perms = [];
        const minLens = [];
        for (let t = 0; t < nGroups; t++) {
          const len = new Uint8Array(alphaSize);
          let cur = bits(5);
          for (let i = 0; i < alphaSize; i++) {
            while (true) {
              if (cur < 1 || cur > 20) throw new Error('bzip2: bad code length');
              if (!bit()) break;
              cur += bit() ? -1 : 1;
            }
            len[i] = cur;
          }
          let minLen = 32;
          let maxLen = 0;
          for (let i = 0; i < alphaSize; i++) {
            if (len[i] > maxLen) maxLen = len[i];
            if (len[i] < minLen) minLen = len[i];
          }
          const perm = new Int32Array(MAX_ALPHA);
          const base = new Int32Array(MAX_CODE_LEN + 1);
          const limit = new Int32Array(MAX_CODE_LEN + 1).fill(-1);
          let pp = 0;
          for (let i = minLen; i <= maxLen; i++) for (let j = 0; j < alphaSize; j++) if (len[j] === i) perm[pp++] = j;
          for (let i = 0; i < alphaSize; i++) base[len[i] + 1]++;
          for (let i = 1; i <= MAX_CODE_LEN; i++) base[i] += base[i - 1];
          let vec = 0;
          for (let i = minLen; i <= maxLen; i++) {
            vec += base[i + 1] - base[i];
            limit[i] = vec - 1;
            vec <<= 1;
          }
          for (let i = minLen + 1; i <= maxLen; i++) base[i] = ((limit[i - 1] + 1) << 1) - base[i];
          limits.push(limit);
          bases.push(base);
          perms.push(perm);
          minLens.push(minLen);
        }

        // MTF + run-length symbols -> block bytes
        const EOB = nInUse + 1;
        const unzftab = new Int32Array(256);
        const mtf = new Uint8Array(256);
        for (let i = 0; i < 256; i++) mtf[i] = i;
        const block = ll.buf;
        let nblock = 0;
        let groupNo = -1;
        let groupPos = 0;
        let limit;
        let base;
        let perm;
        let minLen;
        const nextSym = () => {
          if (groupPos === 0) {
            groupNo++;
            if (groupNo >= nSelectors) throw new Error('bzip2: ran out of selectors');
            groupPos = GROUP_SIZE;
            const g = selectors[groupNo];
            limit = limits[g];
            base = bases[g];
            perm = perms[g];
            minLen = minLens[g];
          }
          groupPos--;
          let zn = minLen;
          let zvec = bits(zn);
          while (zvec > limit[zn]) {
            zn++;
            if (zn > 20) throw new Error('bzip2: bad Huffman code');
            zvec = (zvec << 1) | bit();
          }
          return perm[zvec - base[zn]];
        };
        let sym = nextSym();
        while (sym !== EOB) {
          if (sym <= 1) {
            let es = -1;
            let N = 1;
            do {
              es += (sym + 1) * N;
              N <<= 1;
              sym = nextSym();
            } while (sym <= 1);
            es++;
            const uc = seqToUnseq[mtf[0]];
            unzftab[uc] += es;
            if (nblock + es > blockMax) throw new Error('bzip2: block overflow');
            block.fill(uc, nblock, nblock + es);
            nblock += es;
            continue;
          }
          const idx = sym - 1;
          const v = mtf[idx];
          for (let k = idx; k > 0; k--) mtf[k] = mtf[k - 1];
          mtf[0] = v;
          const uc = seqToUnseq[v];
          unzftab[uc]++;
          if (nblock >= blockMax) throw new Error('bzip2: block overflow');
          block[nblock++] = uc;
          sym = nextSym();
        }
        if (origPtr >= nblock) throw new Error('bzip2: bad origin pointer');

        // inverse Burrows-Wheeler
        const cftab = new Int32Array(257);
        for (let i = 1; i <= 256; i++) cftab[i] = cftab[i - 1] + unzftab[i - 1];
        // tt[j]: low byte = block byte at j, high bits = where its successor sits
        for (let i = 0; i < nblock; i++) tt[i] = block[i];
        for (let i = 0; i < nblock; i++) tt[cftab[block[i]]++] |= i << 8;
        // undo the initial run-length encoding while walking the chain, with the block CRC
        ensure(nblock * 2 + 256);
        let tPos = tt[origPtr] >>> 8;
        let crc = 0xffffffff;
        let last = -1;
        let run = 0;
        for (let i = 0; i < nblock; i++) {
          const e = tt[tPos];
          const b = e & 0xff;
          tPos = e >>> 8;
          if (run === 4) {
            if (b) {
              ensure(b);
              for (let k = 0; k < b; k++) {
                out[outLen++] = last;
                crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ last) & 0xff]) >>> 0;
              }
            }
            run = 0;
            last = -1;
            continue;
          }
          if (b === last) run++;
          else {
            run = 1;
            last = b;
          }
          if (outLen >= out.length) ensure(1);
          out[outLen++] = b;
          crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ b) & 0xff]) >>> 0;
        }
        if ((~crc >>> 0) !== blockCrc) throw new Error('bzip2: block CRC mismatch');
      }
      // another stream may follow
      const left = data.length - pos + Math.floor(bitCount / 8);
      if (left < 4) break;
      const at = pos - Math.floor(bitCount / 8);
      if (data[at] !== 0x42 || data[at + 1] !== 0x5a || data[at + 2] !== 0x68) break;
      pos = at;
      bitCount = 0;
      bitBuf = 0;
    }
    return out.subarray(0, outLen);
  }

  // ---------- tar ----------

  /** Files of a (ustar) tar archive: [{name, data}] (data is a view into the archive). */
  function untar(bytes) {
    const files = [];
    const text = (a, b) => {
      let s = '';
      for (let i = a; i < b && bytes[i]; i++) s += String.fromCharCode(bytes[i]);
      return s;
    };
    let off = 0;
    while (off + 512 <= bytes.length) {
      if (bytes[off] === 0) break; // end-of-archive blocks
      const name = text(off, off + 100);
      const prefix = text(off + 345, off + 500);
      const size = parseInt(text(off + 124, off + 136).trim() || '0', 8);
      const type = String.fromCharCode(bytes[off + 156] || 48);
      off += 512;
      if (type === '0' || type === '\0') files.push({ name: prefix ? `${prefix}/${name}` : name, data: bytes.subarray(off, off + size) });
      off += Math.ceil(size / 512) * 512;
    }
    return files;
  }

  // ---------- CSV ----------

  /**
   * Parse CSV text (RFC 4180: quoted fields, doubled quotes, newlines inside quotes).
   * Calls onRow(fields, header) for each data row; header is the first row.
   */
  function parseCsv(text, onRow) {
    let header = null;
    let row = [];
    let field = '';
    let i = 0;
    const n = text.length;
    const endRow = () => {
      row.push(field);
      field = '';
      if (!header) header = row;
      else if (row.length > 1 || row[0] !== '') onRow(row, header);
      row = [];
    };
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 34 && field === '') {
        // quoted field
        i++;
        let start = i;
        let buf = '';
        while (i < n) {
          const q = text.indexOf('"', i);
          if (q < 0) throw new Error('csv: unterminated quote');
          if (text.charCodeAt(q + 1) === 34) {
            buf += text.slice(start, q + 1);
            i = q + 2;
            start = i;
          } else {
            buf += text.slice(start, q);
            i = q + 1;
            break;
          }
        }
        field = buf;
        continue;
      }
      if (c === 44) {
        row.push(field);
        field = '';
        i++;
        continue;
      }
      if (c === 10 || c === 13) {
        endRow();
        i++;
        if (c === 13 && text.charCodeAt(i) === 10) i++;
        continue;
      }
      // plain run of characters up to the next separator
      let j = i + 1;
      while (j < n) {
        const d = text.charCodeAt(j);
        if (d === 44 || d === 10 || d === 13) break;
        j++;
      }
      field += text.slice(i, j);
      i = j;
    }
    if (field !== '' || row.length) endRow();
    return header;
  }

  return { bunzip2, untar, parseCsv };
});
