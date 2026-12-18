'use client';

// Browser side of the dashboard downloads: save a text file, or open the print window
// for a printable page (where "Save as PDF" makes the PDF).

/** Saves `contents` as a file through a temporary object URL. */
export function downloadTextFile(contents, filename, mimeType = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
