/** Office attachment check: made-up files only, nothing is run. */
import { zipSync, zlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readOffice, sampleDocx, samplePdf } from '../src/office';

const ids = (data: Uint8Array) => {
  const r = readOffice(data);
  if (!r.ok) throw new Error(r.problem);
  return r.findings.map((f) => f.id);
};
const enc = (s: string) => new TextEncoder().encode(s);

/** A minimal OLE header followed by UTF-16LE stream names. */
function ole(...streams: string[]): Uint8Array {
  const head = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  const body: number[] = [];
  for (const s of streams) for (const ch of s) body.push(ch.charCodeAt(0), 0);
  return new Uint8Array([...head, ...new Array(504).fill(0), ...body]);
}

describe('readOffice', () => {
  it('a plain document has no findings', () => {
    const r = readOffice(sampleDocx());
    expect(r).toMatchObject({ ok: true, format: 'ooxml', app: 'word', findings: [] });
  });

  it.each([
    [{ macros: true }, 'office.macros'],
    [{ remoteTemplate: true }, 'office.remote_template'],
    [{ dde: true }, 'office.dde'],
    [{ embedded: true }, 'office.embedded_object'],
  ] as const)('finds %o', (spec, id) => {
    expect(ids(sampleDocx(spec))).toEqual([id]);
  });

  it('reports everything at once, critical first, and never quotes the file', () => {
    const r = readOffice(sampleDocx({ macros: true, remoteTemplate: true, dde: true }));
    expect(r.ok && r.findings.map((f) => f.level)).toEqual(['critical', 'critical', 'critical']);
    const text = JSON.stringify(r);
    expect(text).not.toContain('template.example');
    expect(text).not.toContain('notepad');
    expect(text).not.toMatch(/\bsafe\b/i);
  });

  it('a hyperlink to a website is not a remote template', () => {
    const data = zipSync({
      '[Content_Types].xml': enc('<Types/>'),
      'word/document.xml': enc('<w:document/>'),
      'word/_rels/document.xml.rels': enc(
        '<Relationships><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://bank.example" TargetMode="External"/></Relationships>',
      ),
    });
    expect(ids(data)).toEqual([]);
  });

  it('Excel: ActiveX, DDE links and an embedded program', () => {
    const data = zipSync({
      '[Content_Types].xml': enc('<Types/>'),
      'xl/workbook.xml': enc('<workbook/>'),
      'xl/activeX/activeX1.xml': enc('<ax/>'),
      'xl/externalLinks/externalLink1.xml': enc(
        '<externalLink><ddeLink ddeService="x"/></externalLink>',
      ),
      'xl/embeddings/invoice.exe': new Uint8Array([0x4d, 0x5a]),
    });
    const r = readOffice(data);
    expect(r).toMatchObject({ ok: true, app: 'excel' });
    expect(ids(data).sort()).toEqual(['office.activex', 'office.dde', 'office.embedded_object']);
  });

  it('old binary files: macros and password protection', () => {
    expect(ids(ole('WordDocument', '_VBA_PROJECT'))).toEqual(['office.macros']);
    expect(ids(ole('EncryptedPackage', 'EncryptionInfo'))).toEqual(['office.encrypted']);
    expect(readOffice(ole('WordDocument'))).toMatchObject({
      ok: true,
      format: 'ole',
      app: 'word',
      findings: [],
    });
  });

  it('other files are refused', () => {
    expect(readOffice(enc('GIF89a'))).toEqual({ ok: false, problem: 'not_office' });
    expect(readOffice(zipSync({ 'a.txt': enc('hi') }))).toEqual({
      ok: false,
      problem: 'not_office',
    });
    expect(readOffice(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2]))).toEqual({
      ok: false,
      problem: 'not_office',
    });
  });
});

describe('PDF attachments', () => {
  const pdfIds = (data: Uint8Array) => {
    const r = readOffice(data);
    if (!r.ok) throw new Error(r.problem);
    expect(r).toMatchObject({ format: 'pdf', app: 'pdf' });
    return r.findings.map((f) => f.id);
  };

  it('a plain PDF has no findings', () => {
    expect(pdfIds(samplePdf())).toEqual([]);
  });

  it('finds code that runs on opening, later edits and editing tools', () => {
    expect(pdfIds(samplePdf({ javascript: true }))).toEqual(['pdf.javascript']);
    expect(pdfIds(samplePdf({ edited: true }))).toEqual(['pdf.edited']);
    expect(pdfIds(samplePdf({ editor: 'Canva' }))).toEqual(['pdf.editor_tool']);
    expect(pdfIds(samplePdf({ editor: 'Bank statement generator v2' }))).toEqual([]);
  });

  it('sees actions hidden in a compressed object stream', () => {
    const hidden = zlibSync(
      enc('<< /Type /Action /S /Launch /F (x) >> << /EmbeddedFiles 9 0 R >>'),
    );
    const head = enc(
      '%PDF-1.7\n5 0 obj << /Type /ObjStm /Filter /FlateDecode /Length 9 >>\nstream\n',
    );
    const tail = enc('\nendstream endobj\ntrailer << >>\n%%EOF\n');
    const data = new Uint8Array([...head, ...hidden, ...tail]);
    expect(pdfIds(data)).toEqual(['pdf.launch', 'pdf.embedded_file']);
  });

  it('never quotes the file, and never calls it safe', () => {
    const r = readOffice(samplePdf({ javascript: true, editor: 'Canva', edited: true }));
    const text = JSON.stringify(r);
    expect(text).not.toContain('app.alert');
    expect(text).not.toContain('Canva');
    expect(text).not.toMatch(/\bsafe\b/i);
  });
});
