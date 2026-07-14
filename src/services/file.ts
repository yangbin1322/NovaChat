// Browser-side document parsing. No Python / no server needed.
// Supported: pdf, txt, md, csv, docx, xlsx

export interface ParsedFile {
  name: string;
  mime: string;
  size: number;
  text: string;
}

const MAX_CHARS = 60_000; // guard against huge files blowing the prompt

function truncate(text: string): string {
  if (text.length <= MAX_CHARS) return text;
  return text.slice(0, MAX_CHARS) + '\n\n…[内容过长已截断]…';
}

async function readAsText(file: File): Promise<string> {
  return await file.text();
}

async function parsePdf(file: File): Promise<string> {
  // Dynamic import so pdfjs (and its worker) only load in the browser.
  const pdfjs = await import('pdfjs-dist');
  // Use the bundled worker via URL (works with Next/webpack).
  // @ts-expect-error - worker entry has no types
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs');
  pdfjs.GlobalWorkerOptions.workerPort = new worker.default();

  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((it: any) => ('str' in it ? it.str : ''))
      .join(' ');
    out += strings + '\n\n';
    if (out.length > MAX_CHARS) break;
  }
  return out;
}

async function parseDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

async function parseXlsx(file: File): Promise<string> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  let out = '';
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    out += `# 工作表: ${sheetName}\n${csv}\n\n`;
    if (out.length > MAX_CHARS) break;
  }
  return out;
}

export async function parseFile(file: File): Promise<ParsedFile> {
  const name = file.name;
  const ext = name.split('.').pop()?.toLowerCase() || '';
  let text = '';

  try {
    switch (ext) {
      case 'pdf':
        text = await parsePdf(file);
        break;
      case 'docx':
        text = await parseDocx(file);
        break;
      case 'xlsx':
      case 'xls':
        text = await parseXlsx(file);
        break;
      case 'csv':
      case 'txt':
      case 'md':
      case 'json':
      case 'log':
        text = await readAsText(file);
        break;
      default:
        // Best-effort: try reading as text.
        text = await readAsText(file);
    }
  } catch (e) {
    throw new Error(`解析文件「${name}」失败: ${(e as Error).message}`);
  }

  return {
    name,
    mime: file.type || ext,
    size: file.size,
    text: truncate(text.trim()),
  };
}

// Convert an image File to a base64 data URL for Vision requests.
export function imageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
}

export const SUPPORTED_IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
export const SUPPORTED_FILE_TYPES = [
  'pdf',
  'txt',
  'md',
  'csv',
  'docx',
  'xlsx',
  'xls',
  'json',
];

export function isImageFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return file.type.startsWith('image/') || SUPPORTED_IMAGE_TYPES.includes(ext);
}
