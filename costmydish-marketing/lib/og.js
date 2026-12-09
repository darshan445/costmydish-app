import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export { OG_PAGES } from '@/lib/og-pages';

export const OG_SIZE = { width: 1200, height: 630 };


/** Share image in the site's style (dark green, white title, orange tagline), built at build time. */
export async function ogImage({ title, tagline }) {
  const logo = await readFile(join(process.cwd(), 'public/logo.png'));
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 56,
          padding: '0 80px',
          background: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
          color: 'white',
          fontFamily: 'sans-serif',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img only */}
        <img src={logoSrc} width={220} height={220} style={{ borderRadius: 110 }} alt="" />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 30, fontWeight: 700, color: '#b7e4c7' }}>CostMyDish</div>
          <div style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.1, marginTop: 12 }}>{title}</div>
          <div style={{ fontSize: 34, fontWeight: 700, color: '#f4a261', marginTop: 24 }}>{tagline}</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
