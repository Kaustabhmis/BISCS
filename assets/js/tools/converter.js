/*
 * BISCS Tools — File Converter.
 * One drop zone for any file: detects the type and offers every conversion.
 * Simple conversions run here; bigger jobs open the specialist tool with the
 * file already loaded (BT.handoff). Everything stays on the visitor's device.
 */
(function () {
  'use strict';
  var BT = window.BT;
  var h = BT.h, esc = BT.esc;

  var CSS = [
    '.cv-file{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface-2);margin-bottom:16px}',
    '.cv-file .cv-ic{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;color:#fff;flex:none}',
    '.cv-file .cv-ic .icon{width:24px;height:24px}',
    '.cv-file .cv-meta{flex:1;min-width:0}',
    '.cv-file .cv-meta b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.cv-file .cv-meta span{font-size:.85rem;color:var(--text-3)}',
    '.cv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
    '.cv-opt{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:12px 14px;border:1.5px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);color:var(--text);font:inherit;text-align:left;cursor:pointer;min-height:76px;transition:border-color .15s,transform .15s}',
    '.cv-opt:hover,.cv-opt:focus-visible{border-color:var(--brand);transform:translateY(-1px)}',
    '.cv-opt b{font-size:1.05rem;font-weight:800;letter-spacing:-.01em}',
    '.cv-opt span{font-size:.78rem;color:var(--text-3);line-height:1.35}',
    '.cv-opt .cv-go{display:inline-flex;align-items:center;gap:4px;font-size:.72rem;font-weight:700;color:var(--brand)}',
    '.cv-opt .cv-go .icon{width:12px;height:12px}',
    '.cv-h{font-size:.82rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--text-3);margin:18px 0 8px}',
    '.cv-row{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:14px 0 0}',
    '.cv-row label{display:inline-flex;align-items:center;gap:6px;font-size:.88rem;font-weight:600;color:var(--text-2)}',
    '.cv-row select{width:auto;min-height:36px}',
    '.cv-done{margin-top:16px}',
    '.cv-formats{display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;justify-content:center}',
    '.cv-formats span{font-size:.75rem;font-weight:700;padding:3px 9px;border-radius:99px;background:var(--surface-2);border:1px solid var(--border);color:var(--text-2)}'
  ].join('\n');
  function injectCSS() {
    if (document.getElementById('cv-css')) return;
    document.head.appendChild(h('style', { id: 'cv-css', text: CSS }));
  }

  var EXT = {
    pdf: ['pdf'],
    image: ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'bmp', 'avif', 'svg', 'ico'],
    heic: ['heic', 'heif'],
    docx: ['docx'],
    doc: ['doc', 'odt', 'rtf', 'pages'],
    xlsx: ['xlsx', 'xlsm'],
    xls: ['xls', 'ods', 'numbers'],
    csv: ['csv', 'tsv'],
    json: ['json'],
    text: ['txt', 'md', 'markdown', 'log'],
    html: ['html', 'htm'],
    ppt: ['ppt', 'pptx', 'odp', 'key'],
    video: ['mp4', 'mov', 'webm', 'mkv', 'avi', '3gp', 'm4v', 'mpeg', 'mpg', 'wmv', 'flv'],
    audio: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'wma', 'amr']
  };
  var KIND = {
    pdf: { name: 'PDF document', color: '#e5484d', icon: 'file-text' },
    image: { name: 'Image', color: '#f76b15', icon: 'image' },
    docx: { name: 'Word document', color: '#2563eb', icon: 'file-type' },
    xlsx: { name: 'Excel spreadsheet', color: '#15803d', icon: 'sheet' },
    csv: { name: 'CSV data', color: '#15803d', icon: 'sheet' },
    json: { name: 'JSON data', color: '#0090ff', icon: 'braces' },
    text: { name: 'Text file', color: '#8e4ec6', icon: 'type' },
    html: { name: 'Web page (HTML)', color: '#c2410c', icon: 'code' },
    video: { name: 'Video', color: '#e5484d', icon: 'clapperboard' },
    audio: { name: 'Audio', color: '#d6409f', icon: 'music' },
    heic: { name: 'iPhone photo (HEIC)', color: '#64748b', icon: 'image' },
    doc: { name: 'Old Word / RTF document', color: '#64748b', icon: 'file-text' },
    xls: { name: 'Old Excel / OpenDocument sheet', color: '#64748b', icon: 'sheet' },
    ppt: { name: 'Presentation', color: '#64748b', icon: 'file' }
  };
  var UNSUPPORTED = {
    heic: 'HEIC photos from iPhones cannot be opened by most browsers. On your iPhone, go to Settings › Camera › Formats and choose “Most Compatible”, or share the photo as JPG, then convert it here.',
    doc: 'Old Word (.doc), OpenDocument and RTF files cannot be read in the browser. Open the file in Word, Google Docs or LibreOffice and save it as .docx or PDF, then convert it here.',
    xls: 'Old Excel (.xls), OpenDocument and Numbers files cannot be read in the browser. Open the file in Excel, Google Sheets or LibreOffice and save it as .xlsx or CSV, then convert it here.',
    ppt: 'PowerPoint files cannot be converted in the browser yet. In PowerPoint or Google Slides, use File › Download › PDF, then convert the PDF here (for example to JPG images).'
  };

  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }
  function kindOf(file) {
    var e = extOf(file.name), t = (file.type || '').toLowerCase();
    for (var k in EXT) if (EXT[k].indexOf(e) > -1) return k;
    if (t === 'application/pdf') return 'pdf';
    if (/^image\/hei[cf]/.test(t)) return 'heic';
    if (t.indexOf('image/') === 0) return 'image';
    if (t.indexOf('video/') === 0) return 'video';
    if (t.indexOf('audio/') === 0) return 'audio';
    if (t === 'text/csv') return 'csv';
    if (t === 'application/json') return 'json';
    if (t.indexOf('text/') === 0) return 'text';
    return null;
  }
  var base = BT.baseName;
  function fixed(n) { return n < 10 ? '0' + n : String(n); }

  // ------------------------------------------------------------ images
  function drawToCanvas(img, bg) {
    var w = img.naturalWidth || img.width || 800, hh = img.naturalHeight || img.height || 600;
    if (/\.svg$/i.test(img.src) || !img.naturalWidth) { var sc = Math.max(1, 1600 / Math.max(w, hh)); w = Math.round(w * sc); hh = Math.round(hh * sc); }
    var c = document.createElement('canvas');
    c.width = w; c.height = hh;
    var g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, hh); }
    g.drawImage(img, 0, 0, w, hh);
    return c;
  }
  var IMG_OUT = { jpg: ['image/jpeg', 'jpg'], png: ['image/png', 'png'], webp: ['image/webp', 'webp'] };
  function imageTo(files, fmt, q) {
    var spec = IMG_OUT[fmt], out = [];
    return files.reduce(function (pr, f) {
      return pr.then(function () { return BT.loadImage(f); }).then(function (img) {
        var c = drawToCanvas(img, fmt === 'jpg' ? '#ffffff' : null);
        return BT.canvasToBlob(c, spec[0], q);
      }).then(function (blob) {
        if (!blob || (fmt === 'webp' && blob.type !== 'image/webp')) throw new Error('This browser cannot save WebP images. Please choose JPG or PNG.');
        out.push({ name: base(f.name) + '.' + spec[1], data: blob });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function imagesToPdf(files, size) {
    return BT.loadLib('pdflib').then(function (PDFLib) {
      return PDFLib.PDFDocument.create().then(function (doc) {
        return files.reduce(function (pr, f) {
          return pr.then(function () { return BT.loadImage(f); }).then(function (img) {
            var c = drawToCanvas(img, '#ffffff');
            return BT.canvasToBlob(c, 'image/jpeg', 0.92).then(function (b) { return b.arrayBuffer(); }).then(function (buf) {
              return doc.embedJpg(buf).then(function (im) {
                var pw, ph;
                if (size === 'fit') { pw = im.width * 0.75; ph = im.height * 0.75; }
                else { pw = 595.28; ph = 841.89; if (im.width > im.height) { pw = 841.89; ph = 595.28; } }
                var page = doc.addPage([pw, ph]), m = size === 'fit' ? 0 : 24;
                var s = Math.min((pw - m * 2) / im.width, (ph - m * 2) / im.height);
                var w = im.width * s, hh = im.height * s;
                page.drawImage(im, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
              });
            });
          });
        }, Promise.resolve()).then(function () { return doc.save(); });
      });
    }).then(function (bytes) { return [{ name: (files.length > 1 ? 'images' : base(files[0].name)) + '.pdf', data: new Blob([bytes], { type: 'application/pdf' }) }]; });
  }

  // --------------------------------------------------------------- PDF
  function pdfToImages(file, fmt, dpi, onProg) {
    var mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
    return BT.readFile(file).then(function (buf) { return BT.openPdfjs(new Uint8Array(buf)); }).then(function (pdf) {
      var out = [], n = pdf.numPages, pad = String(n).length;
      var seq = Promise.resolve();
      for (var i = 1; i <= n; i++) (function (i) {
        seq = seq.then(function () { return pdf.getPage(i); }).then(function (page) {
          return BT.renderPdfPage(page, dpi / 72);
        }).then(function (r) {
          var c = r.canvas;
          if (fmt !== 'png') { var w = document.createElement('canvas'); w.width = c.width; w.height = c.height; var g = w.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height); g.drawImage(c, 0, 0); c = w; }
          return BT.canvasToBlob(c, mime, 0.92);
        }).then(function (b) {
          out.push({ name: base(file.name) + (n > 1 ? '-page-' + ('000' + i).slice(-pad) : '') + '.' + fmt, data: b });
          if (onProg) onProg(i, n);
        });
      })(i);
      return seq.then(function () { pdf.destroy(); return out; });
    });
  }
  function pdfToText(file) {
    return BT.readFile(file).then(function (buf) { return BT.openPdfjs(new Uint8Array(buf)); }).then(function (pdf) {
      var parts = [], seq = Promise.resolve();
      for (var i = 1; i <= pdf.numPages; i++) (function (i) {
        seq = seq.then(function () { return pdf.getPage(i); }).then(function (p) { return p.getTextContent(); }).then(function (tc) {
          var lines = [], line = '', lastY = null;
          tc.items.forEach(function (it) {
            var y = it.transform ? Math.round(it.transform[5]) : 0;
            if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line.replace(/\s+$/, '')); line = ''; }
            line += it.str + (it.hasEOL ? '' : '');
            lastY = y;
          });
          lines.push(line);
          parts.push('--- Page ' + i + ' ---\n' + lines.join('\n').trim());
        });
      })(i);
      return seq.then(function () {
        var txt = parts.join('\n\n');
        if (!txt.replace(/--- Page \d+ ---/g, '').trim()) throw new Error('This PDF has no selectable text (it is probably a scan). Use “Text from scan (OCR)” instead.');
        return [{ name: base(file.name) + '.txt', data: new Blob([txt], { type: 'text/plain;charset=utf-8' }) }];
      });
    });
  }

  // ------------------------------------------------------------- Word
  function docxTo(file, fmt) {
    return Promise.all([BT.readFile(file), BT.loadLib('mammoth')]).then(function (r) {
      var mammoth = r[1];
      if (fmt === 'txt') return mammoth.extractRawText({ arrayBuffer: r[0] }).then(function (res) {
        return [{ name: base(file.name) + '.txt', data: new Blob([res.value], { type: 'text/plain;charset=utf-8' }) }];
      });
      return mammoth.convertToHtml({ arrayBuffer: r[0] }).then(function (res) {
        var html = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(base(file.name)) +
          '</title><style>body{font-family:Calibri,Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 16px;line-height:1.5;color:#111}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}</style></head><body>\n' +
          res.value + '\n</body></html>\n';
        return [{ name: base(file.name) + '.html', data: new Blob([html], { type: 'text/html;charset=utf-8' }) }];
      });
    });
  }

  // ------------------------------------------------------- spreadsheets
  function cellText(v) {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
      if (v.richText) return v.richText.map(function (t) { return t.text; }).join('');
      if (v.text != null) return String(v.text);
      if (v.result != null) return cellText(v.result);
      if (v.error) return String(v.error);
      return '';
    }
    return String(v);
  }
  function readXlsx(file) {
    return Promise.all([BT.readFile(file), BT.loadLib('exceljs')]).then(function (r) {
      var wb = new r[1].Workbook();
      return wb.xlsx.load(r[0]).then(function () {
        var sheets = [];
        wb.eachSheet(function (ws) {
          var rows = [], width = 0;
          ws.eachRow({ includeEmpty: true }, function (row, n) {
            var vals = [];
            for (var c = 1; c <= row.cellCount; c++) vals.push(cellText(row.getCell(c).value));
            while (vals.length && vals[vals.length - 1] === '') vals.pop();
            rows[n - 1] = vals; width = Math.max(width, vals.length);
          });
          for (var i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
          while (rows.length && !rows[rows.length - 1].length) rows.pop();
          sheets.push({ name: ws.name, rows: rows.map(function (rw) { while (rw.length < width) rw.push(''); return rw; }) });
        });
        return sheets;
      });
    });
  }
  function parseCsv(text, delim) {
    text = text.replace(/^﻿/, '');
    if (!delim) {
      var first = text.split(/\r?\n/)[0] || '';
      delim = [',', ';', '\t', '|'].reduce(function (best, d) { return first.split(d).length > first.split(best).length ? d : best; }, ',');
    }
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch;
      } else if (ch === '"' && f === '') q = true;
      else if (ch === delim) { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || r[0] !== ''; });
  }
  function toCsv(rows) {
    return '﻿' + rows.map(function (r) {
      return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
    }).join('\r\n') + '\r\n';
  }
  function rowsToObjects(rows) {
    var head = (rows[0] || []).map(function (k, i) { return String(k).trim() || 'column_' + (i + 1); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (k, i) { var v = r[i] == null ? '' : r[i]; o[k] = v !== '' && !isNaN(v) && /^-?\d+(\.\d+)?$/.test(String(v).trim()) && String(v).trim().length < 16 ? Number(v) : v; });
      return o;
    });
  }
  function objectsToRows(data) {
    if (!Array.isArray(data)) {
      var arr = data && typeof data === 'object' ? Object.keys(data).map(function (k) { return data[k]; }).filter(Array.isArray)[0] : null;
      if (arr) data = arr; else if (data && typeof data === 'object') data = [data];
      else throw new Error('The JSON must be an array of objects, for example [{"name":"Asha","age":30}].');
    }
    var keys = [];
    function flat(o, pre, out) {
      Object.keys(o).forEach(function (k) {
        var v = o[k], key = pre ? pre + '.' + k : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, out);
        else out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
      });
      return out;
    }
    var flatRows = data.map(function (o) { return o && typeof o === 'object' ? flat(o, '', {}) : { value: o }; });
    flatRows.forEach(function (o) { Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    return [keys].concat(flatRows.map(function (o) { return keys.map(function (k) { return o[k] == null ? '' : o[k]; }); }));
  }
  function rowsToXlsx(sheets, name) {
    return BT.loadLib('exceljs').then(function (ExcelJS) {
      var wb = new ExcelJS.Workbook();
      sheets.forEach(function (s) {
        var ws = wb.addWorksheet((s.name || 'Sheet1').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sheet1');
        s.rows.forEach(function (r) { ws.addRow(r.map(function (v) { return typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && v.length < 16 && !/^0\d/.test(v) ? Number(v) : v; })); });
        if (s.rows.length) { ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1 }]; }
        ws.columns.forEach(function (col) { var m = 8; col.eachCell({ includeEmpty: false }, function (c) { m = Math.max(m, Math.min(50, String(c.value == null ? '' : c.value).length + 2)); }); col.width = m; });
      });
      return wb.xlsx.writeBuffer();
    }).then(function (buf) { return [{ name: name + '.xlsx', data: new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) }]; });
  }
  function rowsToHtml(sheets, title) {
    var body = sheets.map(function (s) {
      return (sheets.length > 1 ? '<h2>' + esc(s.name) + '</h2>' : '') + '<table><thead><tr>' + (s.rows[0] || []).map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + s.rows.slice(1).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('\n') + '</tbody></table>';
    }).join('\n');
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Arial,sans-serif;margin:24px}table{border-collapse:collapse;margin-bottom:24px}th,td{border:1px solid #ccc;padding:6px 10px;text-align:left}th{background:#f3f4f6}</style></head><body>\n' + body + '\n</body></html>\n';
  }
  function sheetsFrom(file, kind) {
    if (kind === 'xlsx') return readXlsx(file);
    return BT.readFile(file, 'text').then(function (t) {
      if (kind === 'csv') return [{ name: base(file.name), rows: parseCsv(t, extOf(file.name) === 'tsv' ? '\t' : null) }];
      var data;
      try { data = JSON.parse(t); } catch (e) { throw new Error('This JSON file is not valid: ' + e.message); }
      return [{ name: base(file.name), rows: objectsToRows(data) }];
    });
  }
  function dataTo(file, kind, fmt, sheetIdx) {
    return sheetsFrom(file, kind).then(function (sheets) {
      if (!sheets.length || !sheets.some(function (s) { return s.rows.length; })) throw new Error('No data found in this file.');
      var pick = sheetIdx === 'all' ? sheets : [sheets[+sheetIdx || 0]];
      var nm = base(file.name);
      if (fmt === 'xlsx') return rowsToXlsx(pick, nm);
      if (fmt === 'html') return [{ name: nm + '.html', data: new Blob([rowsToHtml(pick, nm)], { type: 'text/html;charset=utf-8' }) }];
      return pick.map(function (s) {
        var n = nm + (pick.length > 1 ? '-' + s.name.replace(/[^\w\-]+/g, '_') : '');
        if (fmt === 'csv') return { name: n + '.csv', data: new Blob([toCsv(s.rows)], { type: 'text/csv;charset=utf-8' }) };
        return { name: n + '.json', data: new Blob([JSON.stringify(rowsToObjects(s.rows), null, 2)], { type: 'application/json' }) };
      });
    });
  }

  // -------------------------------------------------------- text / html
  function textTo(file, kind, fmt) {
    return BT.readFile(file, 'text').then(function (t) {
      var nm = base(file.name), isMd = /^(md|markdown)$/.test(extOf(file.name));
      if (kind === 'html') {
        var d = new DOMParser().parseFromString(t, 'text/html');
        BT.$$('script,style,noscript,template', d).forEach(function (n) { n.remove(); });
        // A parsed document has no layout, so add line breaks around block elements ourselves.
        BT.$$('br', d).forEach(function (n) { n.replaceWith('\n'); });
        BT.$$('p,div,h1,h2,h3,h4,h5,h6,li,tr,section,article,header,footer,blockquote,pre,table,ul,ol', d).forEach(function (n) { n.prepend('\n'); n.append('\n'); });
        BT.$$('td,th', d).forEach(function (n) { n.append('\t'); });
        var txt = (d.body ? d.body.textContent : '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        if (fmt === 'txt') return [{ name: nm + '.txt', data: new Blob([txt], { type: 'text/plain;charset=utf-8' }) }];
        t = txt;
      }
      if (fmt === 'html') {
        return BT.loadLib('marked').then(function (marked) {
          var bodyHtml = isMd ? marked.parse(t, { gfm: true }) : '<pre style="white-space:pre-wrap;font-family:inherit">' + esc(t) + '</pre>';
          var html = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>' + esc(nm) + '</title><style>body{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 16px;line-height:1.6}</style></head><body>\n' + bodyHtml + '\n</body></html>\n';
          return [{ name: nm + '.html', data: new Blob([html], { type: 'text/html;charset=utf-8' }) }];
        });
      }
      if (fmt === 'docx') {
        return BT.loadLib('docx').then(function (docx) {
          var paras = t.replace(/\r\n/g, '\n').split('\n').map(function (line) {
            var hm = isMd && /^(#{1,3})\s+(.*)$/.exec(line);
            if (hm) return new docx.Paragraph({ text: hm[2], heading: [docx.HeadingLevel.HEADING_1, docx.HeadingLevel.HEADING_2, docx.HeadingLevel.HEADING_3][hm[1].length - 1] });
            return new docx.Paragraph({ children: [new docx.TextRun(line)] });
          });
          var d = new docx.Document({ sections: [{ children: paras }] });
          return docx.Packer.toBlob(d);
        }).then(function (blob) { return [{ name: nm + '.docx', data: blob }]; });
      }
      if (fmt === 'pdf') return textToPdf(t, nm);
      throw new Error('Unknown format');
    });
  }
  /** Text to an A4 PDF. Uses real (selectable) text for Latin scripts, page images otherwise. */
  function textToPdf(t, nm) {
    t = t.replace(/\r\n/g, '\n').replace(/\t/g, '    ');
    var latin = /^[\x09\x0a\x0d\x20-\x7e -ÿ–—‘’“”•€…]*$/.test(t);
    return BT.loadLib('pdflib').then(function (PDFLib) {
      return PDFLib.PDFDocument.create().then(function (doc) {
        var W = 595.28, H = 841.89, M = 56, size = 11, lh = size * 1.45;
        if (latin) {
          return doc.embedFont(PDFLib.StandardFonts.Helvetica).then(function (font) {
            var lines = [];
            t.split('\n').forEach(function (para) {
              if (!para) { lines.push(''); return; }
              var cur = '';
              para.split(/(\s+)/).forEach(function (w) {
                var tryL = cur + w;
                if (font.widthOfTextAtSize(tryL, size) > W - M * 2 && cur.trim()) { lines.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, ''); }
                else cur = tryL;
              });
              lines.push(cur);
            });
            var per = Math.floor((H - M * 2) / lh);
            for (var i = 0; i < lines.length; i += per) {
              var pg = doc.addPage([W, H]);
              lines.slice(i, i + per).forEach(function (ln, j) { if (ln) pg.drawText(ln, { x: M, y: H - M - size - j * lh, size: size, font: font }); });
            }
            if (!lines.length) doc.addPage([W, H]);
            return doc.save();
          });
        }
        // Non-Latin text (Hindi, Bengali…): draw with the device's fonts onto page images.
        var scale = 2, cw = W * scale, ch = H * scale, c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        var g = c.getContext('2d');
        g.font = (size * scale) + 'px "Noto Sans", "Nirmala UI", "Segoe UI", Arial, sans-serif';
        var lines2 = [];
        t.split('\n').forEach(function (para) {
          if (!para) { lines2.push(''); return; }
          var cur = '';
          para.split(/(\s+)/).forEach(function (w) {
            var tryL = cur + w;
            if (g.measureText(tryL).width > (W - M * 2) * scale && cur.trim()) { lines2.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, ''); }
            else cur = tryL;
          });
          lines2.push(cur);
        });
        var per2 = Math.floor((H - M * 2) / lh), chain = Promise.resolve();
        for (var p = 0; p < Math.max(1, lines2.length); p += per2) (function (chunk) {
          chain = chain.then(function () {
            g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#111'; g.textBaseline = 'alphabetic';
            chunk.forEach(function (ln, j) { g.fillText(ln, M * scale, (M + size + j * lh) * scale); });
            return BT.canvasToBlob(c, 'image/png').then(function (b) { return b.arrayBuffer(); }).then(function (buf) { return doc.embedPng(buf); })
              .then(function (im) { doc.addPage([W, H]).drawImage(im, { x: 0, y: 0, width: W, height: H }); });
          });
        })(lines2.slice(p, p + per2));
        return chain.then(function () { return doc.save(); });
      });
    }).then(function (bytes) { return [{ name: nm + '.pdf', data: new Blob([bytes], { type: 'application/pdf' }) }]; });
  }

  // --------------------------------------------------------- the menu
  function options(kind, files) {
    var multi = files.length > 1, o = [];
    function add(id, label, desc, extra) { o.push(Object.assign({ id: id, label: label, desc: desc }, extra || {})); }
    function open(tool, label, desc) { add('go:' + tool, label, desc, { tool: tool }); }
    if (kind === 'image') {
      add('img:pdf', 'PDF', multi ? 'All ' + files.length + ' images in one PDF' : 'A4 page with your image');
      add('img:jpg', 'JPG', 'Smaller file, best for photos');
      add('img:png', 'PNG', 'Lossless, keeps transparency');
      add('img:webp', 'WebP', 'Modern format, very small');
      if (!multi) {
        open('image-to-text', 'Text (OCR)', 'Read the words in the image');
        open('image-compressor', 'Compress', 'Reduce the file size in KB');
        open('image-resizer', 'Resize', 'Change width and height');
        open('ai-background-remover', 'Remove background', 'Transparent PNG with AI');
        open('image-to-base64', 'Base64', 'Data URL for HTML or CSS');
        open('favicon-generator', 'Favicon (ICO)', 'Website icon in all sizes');
      }
    } else if (kind === 'pdf') {
      add('pdf:jpg', 'JPG', 'Every page as an image');
      add('pdf:png', 'PNG', 'Every page, lossless');
      add('pdf:txt', 'Text (TXT)', 'All selectable text');
      open('pdf-to-word', 'Word (DOCX)', 'Editable Word document');
      open('image-to-text', 'Text from scan (OCR)', 'For scanned PDFs');
      open('compress-pdf', 'Compress PDF', 'Make the file smaller');
      open('grayscale-pdf', 'Black & white', 'Convert to grayscale');
      open('pdf-editor', 'Edit PDF', 'Change text, add images');
    } else if (kind === 'docx') {
      open('word-to-pdf', 'PDF', 'Keeps headings, tables and images');
      add('docx:html', 'HTML', 'Web page with formatting');
      add('docx:txt', 'Text (TXT)', 'Plain text only');
    } else if (kind === 'xlsx' || kind === 'csv' || kind === 'json') {
      if (kind !== 'xlsx') add('data:xlsx', 'Excel (XLSX)', 'Spreadsheet with a bold header row');
      if (kind !== 'csv') add('data:csv', 'CSV', 'Opens in Excel and Google Sheets');
      if (kind !== 'json') add('data:json', 'JSON', 'Array of objects for apps');
      add('data:html', 'HTML table', 'Table for a web page or email');
      if (kind !== 'json') open('excel-csv-converter', 'View & edit', 'See the data before converting');
    } else if (kind === 'text' || kind === 'html') {
      if (kind === 'text') { add('text:pdf', 'PDF', 'A4 document'); add('text:docx', 'Word (DOCX)', 'Editable document'); add('text:html', 'HTML', /^(md|markdown)$/.test(extOf(files[0].name)) ? 'Markdown rendered as a web page' : 'Simple web page'); }
      else { add('text:txt', 'Text (TXT)', 'Visible text only'); add('text:pdf', 'PDF', 'The page text as a PDF'); add('text:docx', 'Word (DOCX)', 'The page text, editable'); }
    } else if (kind === 'video') {
      open('video-converter', 'MP4 / WebM / MOV', 'Change the video format');
      open('video-converter', 'MP3 (audio only)', 'Extract the sound');
      open('video-to-gif', 'GIF', 'Animated GIF from a clip');
      open('video-compressor', 'Compress', 'Smaller file for WhatsApp or email');
      open('video-aspect-converter', '9:16 / 1:1', 'Resize for Reels and Shorts');
      open('video-frame-grabber', 'JPG frames', 'Save still images');
    } else if (kind === 'audio') {
      open('video-converter', 'MP3 / WAV / M4A', 'Change the audio format');
    }
    return o;
  }

  BT.impl('file-converter', function (root) {
    injectCSS();
    var files = null, kind = null;

    function start() {
      files = null; kind = null;
      root.innerHTML = '';
      root.appendChild(BT.dropzone({
        multiple: true, title: 'Choose a file to convert', icon: 'arrow-left-right', color: '#4f46e5',
        hint: 'PDF, Word, Excel, CSV, JSON, JPG, PNG, WebP, text, video or audio. Or drag and drop it here.',
        onFiles: pick
      }));
      root.appendChild(h('div.cv-formats', { 'aria-label': 'Supported formats', html: ['PDF', 'DOCX', 'XLSX', 'CSV', 'JSON', 'JPG', 'PNG', 'WebP', 'GIF', 'SVG', 'TXT', 'MD', 'HTML', 'MP4', 'MOV', 'MP3', 'WAV'].map(function (f) { return '<span>' + f + '</span>'; }).join('') }));
      root.appendChild(h('p.muted.small', { style: { textAlign: 'center', marginTop: '10px' }, html: BT.icon('lock') + ' Files are converted on your device and never uploaded.' }));
    }

    function pick(list) {
      var kinds = list.map(kindOf);
      var k = kinds[0];
      if (list.length > 1 && !kinds.every(function (x) { return x === 'image'; })) {
        BT.toast('You can convert several files at once only when they are all images. Converting the first file.', 'error');
        list = [list[0]];
      }
      files = list; kind = k;
      render();
    }

    function render() {
      root.innerHTML = '';
      var f = files[0];
      var info = KIND[kind] || { name: 'Unknown file', color: '#64748b', icon: 'file' };
      var total = files.reduce(function (s, x) { return s + x.size; }, 0);
      root.appendChild(h('div.cv-file', null, [
        h('span.cv-ic', { style: { background: info.color }, html: BT.icon(info.icon) }),
        h('div.cv-meta', null, [h('b', { text: files.length > 1 ? files.length + ' images' : f.name }), h('span', { text: info.name + ' · ' + BT.fmtBytes(total) })]),
        h('button.btn.btn-sm.btn-ghost', { type: 'button', html: BT.icon('x') + ' Change file', onclick: start })
      ]));
      if (!kind || UNSUPPORTED[kind]) {
        root.appendChild(h('div.notice.warn', { html: BT.icon('info') + '<span>' + esc(UNSUPPORTED[kind] || 'This file type is not supported. Try a PDF, Word (.docx), Excel (.xlsx), CSV, JSON, image, text, video or audio file.') + '</span>' }));
        return;
      }
      var opts = options(kind, files);
      var direct = opts.filter(function (o) { return !o.tool; }), tools = opts.filter(function (o) { return o.tool; });
      var settings = h('div.cv-row');
      var st = { q: 0.9, dpi: 150, size: 'a4', sheet: '0' };
      if (kind === 'image') {
        var qs = h('select', { 'aria-label': 'JPG and WebP quality' }, [['0.95', 'High'], ['0.9', 'Good'], ['0.75', 'Smaller file']].map(function (o) { return h('option', { value: o[0], text: o[1], selected: o[0] === '0.9' }); }));
        qs.addEventListener('change', function () { st.q = +qs.value; });
        var ps = h('select', { 'aria-label': 'PDF page size' }, [['a4', 'A4 pages'], ['fit', 'Page fits image']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
        ps.addEventListener('change', function () { st.size = ps.value; });
        settings.appendChild(h('label', {}, ['Quality', qs]));
        settings.appendChild(h('label', {}, ['PDF', ps]));
      } else if (kind === 'pdf') {
        var ds = h('select', { 'aria-label': 'Image resolution' }, [['96', 'Screen (96 DPI)'], ['150', 'Standard (150 DPI)'], ['300', 'Print (300 DPI)']].map(function (o) { return h('option', { value: o[0], text: o[1], selected: o[0] === '150' }); }));
        ds.addEventListener('change', function () { st.dpi = +ds.value; });
        settings.appendChild(h('label', {}, ['Image quality', ds]));
      } else if (kind === 'xlsx') {
        var sheetSel = h('select', { 'aria-label': 'Sheet', disabled: true }, [h('option', { text: 'Reading sheets…' })]);
        sheetSel.addEventListener('change', function () { st.sheet = sheetSel.value; });
        settings.appendChild(h('label', {}, ['Sheet', sheetSel]));
        readXlsx(f).then(function (sheets) {
          sheetSel.innerHTML = '';
          sheets.forEach(function (s, i) { sheetSel.appendChild(h('option', { value: String(i), text: s.name + ' (' + Math.max(0, s.rows.length - 1) + ' rows)' })); });
          if (sheets.length > 1) sheetSel.appendChild(h('option', { value: 'all', text: 'All sheets' }));
          sheetSel.disabled = false;
        }).catch(function () { sheetSel.innerHTML = '<option>Could not read sheets</option>'; });
      }
      var out = h('div.cv-done', { 'aria-live': 'polite' });

      function card(o) {
        var b = h('button.cv-opt', { type: 'button', html: '<b>' + esc(o.label) + '</b><span>' + esc(o.desc) + '</span>' + (o.tool ? '<span class="cv-go">' + BT.icon('arrow-right') + 'Opens the tool</span>' : '') });
        b.addEventListener('click', function () { o.tool ? BT.handoff(o.tool, files) : run(o, b); });
        return b;
      }
      root.appendChild(h('h2.cv-h', { text: 'Convert to' }));
      root.appendChild(h('div.cv-grid', null, direct.map(card)));
      if (settings.childNodes.length) root.appendChild(settings);
      if (tools.length) {
        root.appendChild(h('h2.cv-h', { text: direct.length ? 'More options' : 'Convert with' }));
        root.appendChild(h('div.cv-grid', null, tools.map(card)));
      }
      root.appendChild(out);

      function run(o, btn) {
        var parts = o.id.split(':'), group = parts[0], fmt = parts[1];
        out.innerHTML = '';
        var job = function () {
          var pr;
          if (group === 'img') pr = fmt === 'pdf' ? imagesToPdf(files, st.size) : imageTo(files, fmt, st.q);
          else if (group === 'pdf') pr = fmt === 'txt' ? pdfToText(f) : pdfToImages(f, fmt, st.dpi, function (i, n) { btn.querySelector('span').textContent = 'Page ' + i + ' of ' + n + '…'; });
          else if (group === 'docx') pr = docxTo(f, fmt);
          else if (group === 'data') pr = dataTo(f, kind, fmt, st.sheet);
          else pr = textTo(f, kind, fmt);
          return pr.then(function (res) {
            btn.querySelector('span').textContent = o.desc;
            var size = res.reduce(function (s, r) { return s + (r.data.size || 0); }, 0);
            var dl = function () { return res.length === 1 ? (BT.download(res[0].data, res[0].name), Promise.resolve()) : BT.downloadZip(res, (files.length > 1 ? 'images' : base(f.name)) + '-' + fmt + '.zip'); };
            dl();
            out.innerHTML = '';
            out.appendChild(h('div.notice.ok', { html: BT.icon('check') + '<span><b>Done.</b> ' + (res.length === 1 ? esc(res[0].name) : res.length + ' files in a ZIP') + ' (' + BT.fmtBytes(size) + ') downloaded.</span>' }));
            out.appendChild(h('div.btn-group', { style: { marginTop: '10px' } }, [
              h('button.btn.btn-sm', { type: 'button', html: BT.icon('download') + ' Download again', onclick: dl }),
              h('button.btn.btn-sm.btn-ghost', { type: 'button', html: BT.icon('refresh-cw') + ' Convert another file', onclick: start })
            ]));
          }).catch(function (e) {
            btn.querySelector('span').textContent = o.desc;
            console.error(e);
            out.innerHTML = '';
            out.appendChild(h('div.notice.error', { html: BT.icon('info') + '<span>' + esc(e && e.message ? e.message : 'Could not convert this file.') + '</span>' }));
          });
        };
        BT.$$('.cv-opt', root).forEach(function (x) { x.disabled = true; });
        btn.querySelector('span').textContent = 'Converting…';
        job().then(function () { BT.$$('.cv-opt', root).forEach(function (x) { x.disabled = false; }); });
      }
    }
    start();
  });

  // Exposed for automated checks.
  BT._cv = { kindOf: kindOf, parseCsv: parseCsv, toCsv: toCsv, objectsToRows: objectsToRows, rowsToObjects: rowsToObjects, options: options };
})();
