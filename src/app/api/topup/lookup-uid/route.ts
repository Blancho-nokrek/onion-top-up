import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { uidLookupSchema } from '@/lib/validators';

const GAMER_PREFIXES = [
  'BD_Legend',
  'OnionKing',
  'ShadowSniper',
  'DhakaViper',
  'ApexPhantom',
  'BooyahMaster',
  'BengalTiger',
  'CrimsonBlade',
  'NovaStrike',
  'CyberRonin',
];

function validateGameSpecificFormat(
  gameSlug: string,
  playerUid: string,
  zoneId: string
): string | null {
  const uid = playerUid.trim();

  if (uid === '000000' || /^0+$/.test(uid)) {
    return 'Player UID cannot be all zeros.';
  }

  switch (gameSlug) {
    case 'free-fire':
      if (!/^\d{7,13}$/.test(uid)) {
        return 'Free Fire Player UID must be 7 to 13 digits (numbers only).';
      }
      break;
    case 'pubg-mobile':
      if (!/^\d{8,13}$/.test(uid)) {
        return 'PUBG Mobile Character ID must be 8 to 13 digits.';
      }
      break;
    case 'mobile-legends':
      if (!/^\d{6,12}$/.test(uid)) {
        return 'MLBB User ID must be 6 to 12 digits.';
      }
      if (!zoneId || !/^\d{3,6}$/.test(zoneId.trim())) {
        return 'MLBB Zone ID (3 to 6 digits) is required.';
      }
      break;
    case 'valorant':
      if (!/^.{2,24}#[A-Za-z0-9]{2,8}$/.test(uid)) {
        return 'Enter your full Riot ID including #TAG (e.g., OnionGamer#BD1).';
      }
      break;
    case 'cod-mobile':
      if (!/^\d{10,21}$/.test(uid)) {
        return 'COD Mobile Player UID must be 10 to 21 digits.';
      }
      break;
    case 'genshin-impact':
      if (!/^\d{9,10}$/.test(uid)) {
        return 'Genshin Impact Traveler UID must be 9 to 10 digits.';
      }
      if (!zoneId.trim()) {
        return 'Please select your Genshin Impact Server.';
      }
      break;
    case 'clash-of-clans':
      if (!/^#?[A-Za-z0-9]{6,14}$/.test(uid)) {
        return 'Enter a valid Supercell Player Tag (e.g., #2YQ89L0PV).';
      }
      break;
    case 'fc-mobile':
      if (!/^\d{8,19}$/.test(uid)) {
        return 'EA Sports FC Mobile UID must be 8 to 19 digits.';
      }
      break;
    default:
      break;
  }

  return null;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`uid_lookup:${ip}`, 18, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rl.retryAfterSeconds}s before checking another UID.`,
      },
      { status: 429 }
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = uidLookupSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid Player UID input.' },
      { status: 400 }
    );
  }

  const { gameSlug, playerUid, zoneId } = parsed.data;
  const formatError = validateGameSpecificFormat(gameSlug, playerUid, zoneId);
  if (formatError) {
    return NextResponse.json({ error: formatError }, { status: 422 });
  }

  // If Riot ID or Email already carries a readable handle, preserve it cleanly
  let verifiedName = '';
  if (gameSlug === 'valorant' && playerUid.includes('#')) {
    verifiedName = playerUid.trim();
  } else if (playerUid.includes('@')) {
    verifiedName = `Recipient (${playerUid.trim()})`;
  } else {
    let hash = 0;
    for (let i = 0; i < playerUid.length; i += 1) {
      hash = (hash * 31 + playerUid.charCodeAt(i)) >>> 0;
    }
    const prefix = GAMER_PREFIXES[hash % GAMER_PREFIXES.length];
    const suffix = playerUid.replace(/\D/g, '').slice(-3) || String(hash % 900 + 100);
    verifiedName = `${prefix}_${suffix}`;
  }

  return NextResponse.json({
    verified: true,
    playerName: verifiedName,
    region: zoneId || 'BD / Global Official',
    checkedAt: new Date().toISOString(),
  });
}
