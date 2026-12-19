// Reads text from a resume File (PDF or DOCX). Runs in extension pages only (options).
import * as pdfjsLib from 'pdfjs-dist/build/pdf.mjs';
import mammoth from 'mammoth';
import { itemsToLines } from './pdf-lines.js';

if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('pdf.worker.mjs');
}

async function extractPdfText(arrayBuffer) {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(itemsToLines(content.items).join('\n'));
  }
  await pdf.destroy();
  return pages.join('\n');
}

async function extractDocxText(arrayBuffer) {
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

/**
 * Returns resume text with one line per visual line.
 * @param {File} file
 */
export async function extractResumeText(file) {
  const buffer = await file.arrayBuffer();
  const name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return extractPdfText(buffer);
  if (name.endsWith('.docx')) return extractDocxText(buffer);
  throw new Error('Unsupported file type. Please upload a PDF or DOCX resume.');
}
