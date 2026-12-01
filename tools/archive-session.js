// archive-session.js — 把 DSH 会话原文完整落盘，不做任何摘要或截断。
//
// 用法:
//   node tools/archive-session.js <session.v4.jsonl.zstd> <输出目录>
//
// 产出:
//   <输出目录>/raw.jsonl    解码后的原始记录，逐行原样保留
//   <输出目录>/dialog.md    人类可读的对话原文（用户/助手/思考/工具调用）
//
// 设计原则: 不丢字。任何无法归类的片段都按 JSON 原样贴出，绝不省略。

const fs = require('node:fs');
const path = require('node:path');
const z = require('node:zlib');

const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

function splitFrames(buf) {
  const offsets = [];
  let i = 0;
  while (i <= buf.length - 4) {
    const at = buf.indexOf(MAGIC, i);
    if (at < 0) break;
    offsets.push(at);
    i = at + 4;
  }
  return offsets.map((start, k) => buf.subarray(start, k + 1 < offsets.length ? offsets[k + 1] : buf.length));
}

// 会话存储按记录追加 zstd 帧；Node 的流式解码器在第一帧后就停，所以按 magic 切帧。
function decodeSession(file) {
  const src = fs.readFileSync(file);
  const frames = splitFrames(src);
  const parts = [];
  let pending = null;
  for (const frame of frames) {
    const merged = pending ? Buffer.concat([pending, frame]) : frame;
    try {
      parts.push(z.zstdDecompressSync(merged).toString('utf8'));
      pending = null;
    } catch {
      pending = merged;
    }
  }
  if (pending) throw new Error(`有 ${pending.length} 字节无法解码，拒绝静默丢弃`);
  return parts.join('');
}

function ts(value) {
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) value = parsed;
  }
  if (typeof value === 'number' && value < 1e12) value *= 1000; // 秒级时间戳
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function renderPart(part) {
  const t = part.type;
  if (t === 'text') return { kind: 'text', body: part.text ?? '' };
  if (t === 'reasoning') return { kind: 'reasoning', body: part.text ?? part.reasoning ?? '' };
  if (t === 'tool-call' || t === 'tool_use' || t === 'tool_call') {
    return { kind: 'tool', body: JSON.stringify(part, null, 2) };
  }
  return { kind: `json:${t}`, body: JSON.stringify(part, null, 2) };
}

function contentParts(record) {
  const c = record?.data?.content ?? record?.data?.message?.content ?? record?.data?.message?.content;
  if (Array.isArray(c)) return c;
  if (typeof c === 'string') return [{ type: 'text', text: c }];
  const m = record?.data?.message;
  if (m && Array.isArray(m.content)) return m.content;
  return [];
}

function main() {
  const [, , srcFile, outDir] = process.argv;
  if (!srcFile || !outDir) {
    console.error('用法: node tools/archive-session.js <session.v4.jsonl.zstd> <输出目录>');
    process.exit(2);
  }

  const text = decodeSession(srcFile);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'raw.jsonl'), text, 'utf8');

  const lines = text.split('\n').filter((l) => l.trim());
  const records = [];
  for (const line of lines) {
    try { records.push(JSON.parse(line)); } catch { records.push({ type: 'unparsed', raw: line }); }
  }

  const head = records.find((r) => r.type === 'session');
  const md = [];
  md.push('# 会话原文');
  md.push('');
  md.push(`- 会话 ID: \`${head?.id ?? 'unknown'}\``);
  md.push(`- 开始时间: ${head?.createdAt ? ts(head.createdAt) : 'unknown'}`);
  md.push(`- 工作目录: \`${head?.cwd ?? 'unknown'}\``);
  md.push(`- 记录条数: ${records.length}`);
  md.push('');
  md.push('> 本文件由 `tools/archive-session.js` 从会话存储解码生成，原文照录，未做缩写、摘要或截断。');
  md.push('');

  let turn = 0;
  for (const r of records) {
    if (r.type === 'turn/start') { turn += 1; md.push(`---`, '', `## 第 ${turn} 轮`, ''); continue; }
    if (r.type !== 'user/message' && r.type !== 'assistant/message') continue;

    const who = r.type === 'user/message' ? '我' : 'rat';
    const when = r.time ? ts(r.time) : '';
    md.push(`### ${who} · ${when}`);
    md.push('');

    const parts = contentParts(r);
    if (parts.length === 0) {
      md.push('```json');
      md.push(JSON.stringify(r.data ?? r, null, 2));
      md.push('```');
      md.push('');
      continue;
    }

    for (const part of parts) {
      const { kind, body } = renderPart(part);
      if (kind === 'text') {
        md.push(body);
      } else if (kind === 'reasoning') {
        md.push('<details><summary>思考</summary>');
        md.push('');
        md.push(body);
        md.push('');
        md.push('</details>');
      } else {
        const lang = kind === 'tool' ? 'json' : 'json';
        md.push(`<details><summary>${kind}</summary>`);
        md.push('');
        md.push('```' + lang);
        md.push(body);
        md.push('```');
        md.push('');
        md.push('</details>');
      }
      md.push('');
    }
  }

  fs.writeFileSync(path.join(outDir, 'dialog.md'), md.join('\n'), 'utf8');
  console.log(`records=${records.length} -> ${outDir}`);
}

main();
