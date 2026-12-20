import { siDiscord, siEtsy, siInstagram, siTiktok } from 'simple-icons';

/** Profile text and links. This is the only file to edit for content. */
export const profile = {
  name: 'Alyssa Ohata',
  handle: '@alyssaoh__',
  bio: '✝️ | Girl Mom | Esthetician | Content Creator',
};

export interface Link {
  /** Names the brand colours in site.css and the optional card photo. */
  id: 'tiktok' | 'instagram' | 'discord' | 'etsy' | 'kai';
  /** The platform, read out for the round icon. */
  platform: string;
  /** Card title. */
  name: string;
  /** Optional second line on the card. */
  detail?: string;
  /**
   * Optional silent video that loops inside the card while it is on screen.
   * Hosted in the R2 bucket, which serves it in byte ranges (Safari needs that).
   * The card's photo shows until the video plays.
   */
  video?: string;
  href: string;
  /** SVG path on a 24×24 viewBox. */
  icon: string;
  /** Show the card only, and leave it out of the row of round icons. */
  cardOnly?: boolean;
}

/**
 * Listed in display order. A card shows a photo when src/assets/photos/ holds
 * a file named after its id (tiktok.jpg, etsy.webp, …); otherwise a colour tile.
 */
export const links: Link[] = [
  {
    id: 'tiktok',
    platform: 'TikTok',
    name: 'TikTok',
    href: 'https://www.tiktok.com/@alyssaoh__',
    icon: siTiktok.path,
    video: 'https://media.alyssaohata.com/tiktok-live.mp4',
  },
  { id: 'instagram', platform: 'Instagram', name: 'Instagram', href: 'https://instagram.com/alyssaoh__', icon: siInstagram.path },
  // A second Instagram account, so it gets a card but not a second Instagram icon.
  {
    id: 'kai',
    platform: 'Instagram',
    name: 'Kai Beauty Aesthetics',
    href: 'https://www.instagram.com/kaibeautyaesthetics/',
    icon: siInstagram.path,
    cardOnly: true,
  },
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
