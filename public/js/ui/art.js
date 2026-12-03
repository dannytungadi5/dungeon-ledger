/**
 * SVG Art - Inline SVG strings for dungeon UI
 * No DOM dependencies at import time
 */

/**
 * Stone floor tile pattern
 */
export const floorTile = `
<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect fill="#1a1518" width="100" height="100"/>
  <path d="M20,30 L40,25 L60,35 L50,50 Z" fill="#241d21" opacity="0.6"/>
  <path d="M60,60 L80,55 L90,70 L70,80 Z" fill="#241d21" opacity="0.4"/>
  <path d="M10,70 L30,75 L25,90 L5,85 Z" fill="#241d21" opacity="0.5"/>
</svg>`;

/**
 * Animated torch with flicker
 */
export const torch = `
<svg viewBox="0 0 60 100" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="torch-glow">
      <stop offset="0%" stop-color="#ff9a3c" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#ff9a3c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <!-- Torch handle -->
  <rect x="25" y="45" width="10" height="50" fill="#9b8f86" rx="2"/>
  <!-- Flame (apply CSS animation externally) -->
  <ellipse class="torch-flame" cx="30" cy="35" rx="15" ry="20" fill="#ff9a3c"/>
  <ellipse class="torch-flame-core" cx="30" cy="38" rx="8" ry="12" fill="#d8453b"/>
  <!-- Glow -->
  <circle cx="30" cy="35" r="30" fill="url(#torch-glow)" opacity="0.3"/>
</svg>`;

/**
 * Title mark: ledger book with a sword (40 × 40 viewBox)
 */
export const titleMark = `
<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <!-- Book body -->
  <rect x="4" y="8" width="22" height="28" rx="2" fill="#241d21" stroke="#ff9a3c" stroke-width="1.5"/>
  <!-- Spine -->
  <rect x="4" y="8" width="4" height="28" rx="1" fill="#ff9a3c" opacity="0.7"/>
  <!-- Page lines -->
  <line x1="12" y1="14" x2="24" y2="14" stroke="#9b8f86" stroke-width="1"/>
  <line x1="12" y1="18" x2="24" y2="18" stroke="#9b8f86" stroke-width="1"/>
  <line x1="12" y1="22" x2="20" y2="22" stroke="#9b8f86" stroke-width="1"/>
  <!-- Sword over book -->
  <line x1="28" y1="2" x2="20" y2="38" stroke="#efe6d8" stroke-width="2.5" stroke-linecap="round"/>
  <!-- Crossguard -->
  <line x1="23" y1="12" x2="33" y2="20" stroke="#ff9a3c" stroke-width="2" stroke-linecap="round"/>
  <!-- Pommel -->
  <circle cx="21" cy="37" r="2" fill="#ff9a3c"/>
</svg>`;

/**
 * Hero knight glyph
 */
export const hero = `
<svg viewBox="0 0 60 80" xmlns="http://www.w3.org/2000/svg">
  <!-- Shield -->
  <path d="M20,35 L30,30 L40,35 L40,50 L30,55 L20,50 Z" fill="#9b8f86" stroke="#efe6d8" stroke-width="2"/>
  <!-- Helmet -->
  <circle cx="30" cy="25" r="10" fill="#efe6d8" stroke="#9b8f86" stroke-width="2"/>
  <rect x="25" y="22" width="10" height="3" fill="#241d21"/>
  <!-- Body -->
  <rect x="22" y="40" width="16" height="25" fill="#6fbf73" stroke="#9b8f86" stroke-width="1.5" rx="2"/>
  <!-- Sword -->
  <line x1="45" y1="30" x2="45" y2="55" stroke="#efe6d8" stroke-width="3"/>
  <rect x="43" y="27" width="4" height="6" fill="#ff9a3c"/>
</svg>`;

/**
 * Slime (Food category)
 */
export const monsterSlime = `
<svg viewBox="0 0 60 50" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="30" cy="35" rx="25" ry="15" fill="#6fbf73" opacity="0.8"/>
  <ellipse cx="30" cy="25" rx="20" ry="20" fill="#6fbf73"/>
  <circle cx="22" cy="22" r="4" fill="#241d21"/>
  <circle cx="38" cy="22" r="4" fill="#241d21"/>
  <ellipse cx="30" cy="30" rx="8" ry="4" fill="#1a1518" opacity="0.5"/>
</svg>`;

/**
 * Bat (Transport category)
 */
export const monsterBat = `
<svg viewBox="0 0 70 50" xmlns="http://www.w3.org/2000/svg">
  <!-- Wings -->
  <path d="M10,25 Q5,15 15,20 L25,25 Z" fill="#241d21"/>
  <path d="M60,25 Q65,15 55,20 L45,25 Z" fill="#241d21"/>
  <!-- Body -->
  <ellipse cx="35" cy="25" rx="10" ry="8" fill="#1a1518"/>
  <!-- Head -->
  <circle cx="35" cy="20" r="6" fill="#1a1518"/>
  <circle cx="32" cy="19" r="2" fill="#d8453b"/>
  <circle cx="38" cy="19" r="2" fill="#d8453b"/>
  <!-- Ears -->
  <path d="M30,15 L28,10 L32,16 Z" fill="#241d21"/>
  <path d="M40,15 L42,10 L38,16 Z" fill="#241d21"/>
</svg>`;

/**
 * Wisp (Utilities category)
 */
export const monsterWisp = `
<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="wisp-glow">
      <stop offset="0%" stop-color="#ff9a3c" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#ff9a3c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="30" cy="30" r="20" fill="url(#wisp-glow)"/>
  <circle cx="30" cy="30" r="12" fill="#ff9a3c" opacity="0.7"/>
  <circle cx="27" cy="27" r="3" fill="#efe6d8"/>
  <circle cx="33" cy="27" r="3" fill="#efe6d8"/>
  <path d="M25,35 Q30,38 35,35" stroke="#efe6d8" stroke-width="2" fill="none"/>
</svg>`;

/**
 * Wraith (Health/Healthcare category)
 */
export const monsterWraith = `
<svg viewBox="0 0 60 80" xmlns="http://www.w3.org/2000/svg">
  <!-- Hood -->
  <path d="M20,20 Q30,10 40,20 L40,35 Q30,30 20,35 Z" fill="#241d21"/>
  <!-- Face (shadowed) -->
  <ellipse cx="30" cy="30" rx="8" ry="10" fill="#0d0a0c"/>
  <circle cx="27" cy="28" r="2" fill="#d8453b"/>
  <circle cx="33" cy="28" r="2" fill="#d8453b"/>
  <!-- Wispy body -->
  <path d="M20,35 Q25,45 20,55 Q22,65 18,75" stroke="#241d21" stroke-width="8" fill="none" opacity="0.7"/>
  <path d="M40,35 Q35,45 40,55 Q38,65 42,75" stroke="#241d21" stroke-width="8" fill="none" opacity="0.7"/>
  <path d="M30,40 Q30,50 30,65 Q28,70 30,78" stroke="#241d21" stroke-width="6" fill="none" opacity="0.6"/>
</svg>`;

/**
 * Goblin Thief (Shopping category)
 */
export const monsterGoblinThief = `
<svg viewBox="0 0 60 70" xmlns="http://www.w3.org/2000/svg">
  <!-- Body -->
  <ellipse cx="30" cy="45" rx="12" ry="15" fill="#6fbf73"/>
  <!-- Head -->
  <circle cx="30" cy="25" r="12" fill="#6fbf73"/>
  <!-- Eyes -->
  <circle cx="26" cy="23" r="3" fill="#ff9a3c"/>
  <circle cx="34" cy="23" r="3" fill="#ff9a3c"/>
  <!-- Nose -->
  <path d="M30,26 L28,30 L32,30 Z" fill="#1a1518"/>
  <!-- Ears -->
  <ellipse cx="18" cy="22" rx="4" ry="7" fill="#6fbf73"/>
  <ellipse cx="42" cy="22" rx="4" ry="7" fill="#6fbf73"/>
  <!-- Hat -->
  <path d="M20,20 L30,10 L40,20 Z" fill="#241d21"/>
  <!-- Bag of loot -->
  <circle cx="45" cy="50" r="6" fill="#9b8f86"/>
  <text x="45" y="53" text-anchor="middle" font-size="10" fill="#ff9a3c">Rp</text>
</svg>`;

/**
 * Mimic (Entertainment category)
 */
export const monsterMimic = `
<svg viewBox="0 0 70 60" xmlns="http://www.w3.org/2000/svg">
  <!-- Chest (closed) -->
  <rect x="15" y="30" width="40" height="25" fill="#9b8f86" stroke="#241d21" stroke-width="2" rx="2"/>
  <rect x="15" y="30" width="40" height="5" fill="#ff9a3c"/>
  <!-- Lock -->
  <circle cx="35" cy="42" r="4" fill="#ff9a3c"/>
  <!-- Teeth (surprise!) -->
  <path d="M20,30 L25,25 L30,30 L35,25 L40,30 L45,25 L50,30" stroke="#efe6d8" stroke-width="2" fill="none"/>
  <!-- Eyes (peeking) -->
  <circle cx="27" cy="40" r="3" fill="#d8453b"/>
  <circle cx="43" cy="40" r="3" fill="#d8453b"/>
  <!-- Tongue -->
  <ellipse cx="35" cy="50" rx="6" ry="3" fill="#d8453b"/>
</svg>`;

/**
 * Lich (Subscriptions category)
 */
export const monsterLich = `
<svg viewBox="0 0 60 90" xmlns="http://www.w3.org/2000/svg">
  <!-- Robe -->
  <path d="M20,40 L25,90 L35,90 L40,40 Z" fill="#241d21"/>
  <!-- Skull -->
  <ellipse cx="30" cy="25" rx="12" ry="14" fill="#efe6d8"/>
  <circle cx="26" cy="22" r="3" fill="#0d0a0c"/>
  <circle cx="34" cy="22" r="3" fill="#0d0a0c"/>
  <path d="M25,30 L27,32 L29,30 L31,32 L33,30 L35,32" stroke="#0d0a0c" stroke-width="1.5" fill="none"/>
  <!-- Hood -->
  <path d="M18,20 Q30,8 42,20 L40,35 L20,35 Z" fill="#241d21"/>
  <!-- Staff -->
  <line x1="10" y1="30" x2="10" y2="80" stroke="#9b8f86" stroke-width="3"/>
  <circle cx="10" cy="25" r="5" fill="#ff9a3c"/>
  <!-- Floating -->
  <ellipse cx="30" cy="88" rx="10" ry="3" fill="#241d21" opacity="0.3"/>
</svg>`;

/**
 * Skeleton (Other category)
 */
export const monsterSkeleton = `
<svg viewBox="0 0 60 90" xmlns="http://www.w3.org/2000/svg">
  <!-- Skull -->
  <ellipse cx="30" cy="20" rx="10" ry="12" fill="#efe6d8"/>
  <circle cx="26" cy="18" r="3" fill="#0d0a0c"/>
  <circle cx="34" cy="18" r="3" fill="#0d0a0c"/>
  <path d="M24,25 L26,27 L28,25 L30,27 L32,25 L34,27 L36,25" stroke="#0d0a0c" stroke-width="1" fill="none"/>
  <!-- Ribcage -->
  <ellipse cx="30" cy="45" rx="12" ry="15" fill="none" stroke="#efe6d8" stroke-width="2"/>
  <line x1="22" y1="38" x2="38" y2="38" stroke="#efe6d8" stroke-width="2"/>
  <line x1="22" y1="45" x2="38" y2="45" stroke="#efe6d8" stroke-width="2"/>
  <line x1="22" y1="52" x2="38" y2="52" stroke="#efe6d8" stroke-width="2"/>
  <!-- Spine -->
  <line x1="30" y1="30" x2="30" y2="60" stroke="#efe6d8" stroke-width="2"/>
  <!-- Pelvis -->
  <ellipse cx="30" cy="65" rx="10" ry="6" fill="none" stroke="#efe6d8" stroke-width="2"/>
  <!-- Legs -->
  <line x1="26" y1="70" x2="24" y2="88" stroke="#efe6d8" stroke-width="2"/>
  <line x1="34" y1="70" x2="36" y2="88" stroke="#efe6d8" stroke-width="2"/>
  <!-- Arms -->
  <line x1="20" y1="35" x2="12" y2="50" stroke="#efe6d8" stroke-width="2"/>
  <line x1="40" y1="35" x2="48" y2="50" stroke="#efe6d8" stroke-width="2"/>
</svg>`;

/**
 * Rent Golem (Rent category - boss-sized)
 */
export const monsterRentGolem = `
<svg viewBox="0 0 100 90" xmlns="http://www.w3.org/2000/svg">
  <!-- Body -->
  <ellipse cx="50" cy="50" rx="30" ry="20" fill="#d8453b"/>
  <!-- Head -->
  <ellipse cx="30" cy="35" rx="18" ry="15" fill="#d8453b"/>
  <!-- Eyes -->
  <circle cx="25" cy="32" r="4" fill="#ff9a3c"/>
  <circle cx="35" cy="32" r="4" fill="#ff9a3c"/>
  <!-- Nostrils -->
  <circle cx="20" cy="38" r="2" fill="#241d21"/>
  <circle cx="22" cy="40" r="2" fill="#241d21"/>
  <!-- Horns -->
  <path d="M20,25 L18,15 L22,23 Z" fill="#241d21"/>
  <path d="M40,25 L42,15 L38,23 Z" fill="#241d21"/>
  <!-- Wings -->
  <path d="M50,40 L70,25 L75,35 L65,45 Z" fill="#241d21" opacity="0.7"/>
  <path d="M50,40 L70,25 L72,32 L60,42 Z" fill="#d8453b" opacity="0.5"/>
  <!-- Tail -->
  <path d="M75,50 Q85,55 90,45 Q92,50 88,52" stroke="#d8453b" stroke-width="6" fill="none"/>
  <!-- Spikes -->
  <path d="M45,35 L47,30 L49,35 L51,30 L53,35 L55,30 L57,35" stroke="#241d21" stroke-width="2" fill="none"/>
  <!-- Fire breath hint -->
  <circle cx="15" cy="40" r="3" fill="#ff9a3c" opacity="0.6"/>
  <circle cx="12" cy="43" r="2" fill="#ff9a3c" opacity="0.4"/>
</svg>`;

/**
 * Map of monster ID to SVG string
 */
export const monsters = {
  slime: monsterSlime,
  bat: monsterBat,
  wisp: monsterWisp,
  wraith: monsterWraith,
  goblin_thief: monsterGoblinThief,
  mimic: monsterMimic,
  lich: monsterLich,
  skeleton: monsterSkeleton,
  dragon: monsterRentGolem,     // legacy key kept for safety
  rent_golem: monsterRentGolem,
};

/**
 * Victory badge icon
 */
export const victoryIcon = `
<svg viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
  <circle cx="25" cy="25" r="20" fill="#6fbf73" stroke="#efe6d8" stroke-width="2"/>
  <path d="M15,25 L22,32 L35,18" stroke="#efe6d8" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;

/**
 * Death/skull icon
 */
export const deathIcon = `
<svg viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="25" cy="22" rx="12" ry="14" fill="#efe6d8"/>
  <circle cx="21" cy="20" r="3" fill="#d8453b"/>
  <circle cx="29" cy="20" r="3" fill="#d8453b"/>
  <path d="M18,28 L20,30 L22,28 L24,30 L26,28 L28,30 L30,28 L32,30" stroke="#0d0a0c" stroke-width="1.5" fill="none"/>
  <line x1="10" y1="40" x2="40" y2="40" stroke="#d8453b" stroke-width="3"/>
</svg>`;

/**
 * Treasure chest icon
 */
export const treasureIcon = `
<svg viewBox="0 0 50 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="20" width="30" height="18" fill="#ff9a3c" stroke="#241d21" stroke-width="2" rx="2"/>
  <rect x="10" y="20" width="30" height="4" fill="#9b8f86"/>
  <circle cx="25" cy="29" r="3" fill="#efe6d8"/>
</svg>`;

/**
 * Shrine/rest icon
 */
export const shrineIcon = `
<svg viewBox="0 0 50 50" xmlns="http://www.w3.org/2000/svg">
  <rect x="22" y="30" width="6" height="15" fill="#9b8f86"/>
  <path d="M15,30 L25,15 L35,30 Z" fill="#6fbf73"/>
  <circle cx="25" cy="22" r="4" fill="#ff9a3c"/>
</svg>`;
