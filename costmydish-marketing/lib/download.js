'use client';

// Browser side of the downloads: save a file, make a PDF of a printable page, or open the print window for it.

import { countryOf, countryRules, isCountry } from './country.js';
import { getSupabase } from './supabase.js';

/** Countries that print on US Letter, besides the ones a person can pick. */
const LETTER = /-(US|CA|MX|PH|PR|CO|CL|CR|GT|PA|VE|DO|SV|HN|NI)$/i;

/** 'letter' or 'a4': by the country of the account, else the one picked in this browser, else the browser's language. */
export async function paperSize() {
  try {
    const { data } = await getSupabase().auth.getSession();
    const country = countryOf(data?.session?.user) || window.localStorage.getItem('cmd-country');
    if (isCountry(country)) return countryRules(country).paper;
  } catch {
    // No storage or no connection: the language says enough
  }
  const language = navigator.language || 'en-US';
  return LETTER.test(language) || !language.includes('-') ? 'letter' : 'a4';
}

/** "Quote 5: Emily / Bo" → "Quote 5 Emily Bo.pdf" */
export const pdfFilename = (title) => `${String(title ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'CostMyDish'}.pdf`;

/** Makes a PDF of a page built by lib/print-doc.js and saves it. */
export async function downloadPdf(html, title) {
  const [{ htmlToPdf }, paper] = await Promise.all([import('./html-pdf.js'), paperSize()]);
  downloadFile(await htmlToPdf(html, { title, paper }), pdfFilename(title));
}

/** Saves `contents` as a file. */
export const downloadTextFile = (contents, filename, mimeType = 'text/csv;charset=utf-8') => downloadFile(new Blob([contents], { type: mimeType }), filename);

/** Saves a Blob through a temporary object URL. */
export function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // A phone may still be asking where to save it
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Prints a full HTML document from a hidden frame, so the dashboard stays as it is.
 * The page title is swapped while the print window is open: browsers use it as the PDF's file name.
 */
export function printHtml(html, title) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', visibility: 'hidden' });
    const previousTitle = document.title;
    let finished = false;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      document.title = previousTitle;
      // Removing the frame right away can cancel the print dialog in some browsers
      setTimeout(() => frame.remove(), 1000);
    };

    frame.onload = () => {
      const view = frame.contentWindow;
      if (!view) {
        cleanup();
        reject(new Error('print_frame_unavailable'));
        return;
      }
      try {
        document.title = title;
        view.addEventListener('afterprint', cleanup, { once: true });
        view.focus();
        view.print();
        // Safari's print() returns before the dialog closes; afterprint cleans up, this is a backstop
        setTimeout(cleanup, 60000);
        resolve();
      } catch (error) {
        cleanup();
        reject(error);
      }
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
