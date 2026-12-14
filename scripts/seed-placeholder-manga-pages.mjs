import { createClient } from '@supabase/supabase-js';
import { deflateSync } from 'node:zlib';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !secretKey) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY before running this script.');
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const pageWidth = 360;
const pageHeight = 480;
const glyphs = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
};

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) {
    crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(typeName, data) {
  const type = Buffer.from(typeName, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([length, type, data, checksum]);
}

function setPixel(pixels, x, y, color) {
  if (x < 0 || y < 0 || x >= pageWidth || y >= pageHeight) return;
  const offset = y * (pageWidth * 3 + 1) + 1 + x * 3;
  pixels[offset] = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
}

function fillRect(pixels, x, y, width, height, color) {
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) {
      setPixel(pixels, column, row, color);
    }
  }
}

function drawText(pixels, text, y, scale, color) {
  const characterWidth = 6 * scale;
  const textWidth = text.length * characterWidth - scale;
  let x = Math.floor((pageWidth - textWidth) / 2);

  for (const character of text) {
    const glyph = glyphs[character];
    if (glyph) {
      glyph.forEach((line, row) => {
        [...line].forEach((pixel, column) => {
          if (pixel === '1') {
            fillRect(pixels, x + column * scale, y + row * scale, scale, scale, color);
          }
        });
      });
    }
    x += characterWidth;
  }
}

function createPlaceholderPng(pageNumber) {
  const rowLength = pageWidth * 3 + 1;
  const pixels = Buffer.alloc(rowLength * pageHeight);
  const paper = [249, 244, 235];

  for (let y = 0; y < pageHeight; y++) {
    const rowStart = y * rowLength;
    pixels[rowStart] = 0;
    for (let x = 0; x < pageWidth; x++) setPixel(pixels, x, y, paper);
  }

  const terracotta = [174, 101, 77];
  const sage = [166, 175, 151];
  fillRect(pixels, 24, 24, pageWidth - 48, 4, terracotta);
  fillRect(pixels, 24, pageHeight - 28, pageWidth - 48, 4, terracotta);
  fillRect(pixels, 24, 24, 4, pageHeight - 48, terracotta);
  fillRect(pixels, pageWidth - 28, 24, 4, pageHeight - 48, terracotta);
  fillRect(pixels, 96, 156, pageWidth - 192, 2, sage);
  fillRect(pixels, 96, 316, pageWidth - 192, 2, sage);
  drawText(pixels, 'DEMO', 210, 6, terracotta);
  drawText(pixels, `PAGE ${String(pageNumber).padStart(2, '0')}`, 252, 4, [89, 84, 74]);

  const header = Buffer.alloc(13);
  header.writeUInt32BE(pageWidth, 0);
  header.writeUInt32BE(pageHeight, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(pixels)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function loadPublishedMangaChapters() {
  const { data: series, error: seriesError } = await supabase
    .from('manga_series')
    .select('id')
    .eq('series_type', 'manga')
    .eq('publication_status', 'published');
  if (seriesError) throw new Error(`Could not load published manga series: ${seriesError.message}`);

  const seriesIds = (series ?? []).map((item) => item.id);
  if (!seriesIds.length) return [];

  const { data: chapters, error: chaptersError } = await supabase
    .from('chapters')
    .select('id,series_id')
    .eq('status', 'published')
    .in('series_id', seriesIds)
    .order('id');
  if (chaptersError) throw new Error(`Could not load published manga chapters: ${chaptersError.message}`);
  return chapters ?? [];
}

async function loadExistingPages() {
  const pages = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase
      .from('chapter_pages')
      .select('chapter_id,page_number')
      .order('id')
      .range(start, start + 999);
    if (error) throw new Error(`Could not load existing chapter pages: ${error.message}`);
    pages.push(...(data ?? []));
    if ((data ?? []).length < 1000) return pages;
  }
}

const chapters = await loadPublishedMangaChapters();
const existingPages = await loadExistingPages();
const pagesByChapter = new Map();
for (const page of existingPages) {
  const pageNumbers = pagesByChapter.get(page.chapter_id) ?? new Set();
  pageNumbers.add(page.page_number);
  pagesByChapter.set(page.chapter_id, pageNumbers);
}

let insertedCount = 0;
for (const chapter of chapters) {
  const pageCount = 5 + (chapter.id % 4);
  const presentPages = pagesByChapter.get(chapter.id) ?? new Set();
  const folder = `demo-placeholders/chapter-${chapter.id}`;
  const { data: storedObjects, error: listError } = await supabase.storage
    .from('loxada-pages')
    .list(folder, { limit: 100 });
  if (listError) throw new Error(`Could not check placeholder objects for chapter ${chapter.id}: ${listError.message}`);

  const objectNames = new Set((storedObjects ?? []).map((object) => object.name));
  const rowsToInsert = [];
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    if (presentPages.has(pageNumber)) continue;

    const fileName = `page-${String(pageNumber).padStart(2, '0')}.png`;
    const imagePath = `${folder}/${fileName}`;
    if (!objectNames.has(fileName)) {
      const { error: uploadError } = await supabase.storage
        .from('loxada-pages')
        .upload(imagePath, createPlaceholderPng(pageNumber), {
          contentType: 'image/png',
          upsert: false,
        });
      if (uploadError) {
        throw new Error(`Could not upload placeholder for chapter ${chapter.id}, page ${pageNumber}: ${uploadError.message}`);
      }
    }

    rowsToInsert.push({
      chapter_id: chapter.id,
      page_number: pageNumber,
      image_path: imagePath,
    });
  }

  if (rowsToInsert.length) {
    const { error: insertError } = await supabase
      .from('chapter_pages')
      .upsert(rowsToInsert, {
        onConflict: 'chapter_id,page_number',
        ignoreDuplicates: true,
      });
    if (insertError) {
      throw new Error(`Could not save page records for chapter ${chapter.id}: ${insertError.message}`);
    }
    insertedCount += rowsToInsert.length;
  }
}

console.log(
  `Processed ${chapters.length} published manga chapters; inserted ${insertedCount} missing placeholder page records.`,
);
