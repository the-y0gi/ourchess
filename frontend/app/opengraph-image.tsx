import { renderOurChessOgImage } from '@/lib/seo/ogImageRenderer';

export const alt =
  'Our Chess — Play Free Online Chess with Live Voice Chat & 3D Showdowns';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return renderOurChessOgImage();
}
