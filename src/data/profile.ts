import { siDiscord, siEtsy, siInstagram, siTiktok } from 'simple-icons';

/** Profile text and links. This is the only file to edit for content. */
export const profile = {
  name: 'Alyssa Ohata',
  handle: '@alyssaoh__',
  bio: 'God | Girl Mom | Entrepreneur | Streamer',
};

export interface Link {
  /** Names the brand colours in site.css and the optional card photo. */
  id: 'tiktok' | 'instagram' | 'discord' | 'etsy';
  /** The platform, read out for the round icon. */
  platform: string;
  /** Card title. */
  name: string;
  /** Optional second line on the card. */
  detail?: string;
  href: string;
  /** SVG path on a 24×24 viewBox. */
  icon: string;
}

/**
 * Listed in display order. A card shows a photo when src/assets/photos/ holds
 * a file named after its id (tiktok.jpg, etsy.webp, …); otherwise a colour tile.
 */
export const links: Link[] = [
  { id: 'tiktok', platform: 'TikTok', name: 'TikTok', href: 'https://www.tiktok.com/@alyssaoh__', icon: siTiktok.path },
  { id: 'instagram', platform: 'Instagram', name: 'Instagram', href: 'https://instagram.com/alyssaoh__', icon: siInstagram.path },
  { id: 'discord', platform: 'Discord', name: 'Discord', href: 'https://discord.gg/W3ytHrtXJY', icon: siDiscord.path },
  {
    id: 'etsy',
    platform: 'Etsy',
    name: 'Custom Journals',
    detail: 'ArleneCreatesBooks',
    href: 'https://www.etsy.com/shop/ArleneCreatesBooks?etsrc=sdt',
    icon: siEtsy.path,
  },
];
