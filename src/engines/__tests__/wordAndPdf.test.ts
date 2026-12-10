import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { detectFileCategory } from '../formatUtils';
import { matchToolRoute } from '../routes';
import { convertWordFile } from '../wordEngine';

async function makeTestDocxFile(name = 'sample.docx'): Promise<File> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: 'LokalConvert Document Title',
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [new TextRun('Halo dunia, ini uji konversi Word ke PDF secara lokal.')],
          }),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return new File([bytes], name, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

describe('wordEngine and Word/PDF routes', () => {
  beforeEach(() => {
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-word');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:mock-word');
    }
  });

  it('detects .docx files as word category and matches /pdf-to-word & /word-to-pdf routes', () => {
    expect(
      detectFileCategory({
        name: 'laporan.docx',
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    ).toBe('word');
    expect(detectFileCategory({ name: 'notes.DOCX', type: '' })).toBe('word');
    expect(matchToolRoute('/pdf-to-word')?.pdfOptions?.operation).toBe('to-word');
    expect(matchToolRoute('/word-to-pdf')?.wordOptions?.format).toBe('pdf');
  });

  it('converts a real .docx file to plain text (.txt)', async () => {
    const file = await makeTestDocxFile('surat.docx');
    const res = await convertWordFile(file, { format: 'txt', pageSize: 'a4' });

    expect(res.filename).toBe('surat.txt');
    const text = await res.blob.text();
    expect(text).toContain('LokalConvert Document Title');
    expect(text).toContain('uji konversi Word ke PDF');
  });

  it('converts a real .docx file to a valid PDF document', async () => {
    const file = await makeTestDocxFile('proposal.docx');
    const res = await convertWordFile(file, { format: 'pdf', pageSize: 'a4' });

    expect(res.filename).toBe('proposal.pdf');
    expect(res.blob.type).toBe('application/pdf');
    expect(res.size).toBeGreaterThan(200);

    const header = new Uint8Array(await res.blob.arrayBuffer()).slice(0, 5);
    expect(String.fromCharCode(...header)).toBe('%PDF-');
  });
});
