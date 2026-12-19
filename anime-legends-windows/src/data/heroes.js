export const BRANCHES = ['MAGIC', 'MELEE', 'RANGED', 'MILITARY'];
export const STARTER_HEROES = ['rimuru', 'goku', 'toothless', 'bulma'];

const hero = (id, name, universe, branch, specialization, cost, range, rate, damage, color, glyph, desc) => ({
  id,
  name,
  universe,
  branch,
  specialization,
  cost,
  range,
  rate,
  damage,
  color,
  glyph,
  desc,
  portrait: 'hero_' + id
});

export const HEROES = [
  hero('rimuru', 'Rimuru Tempest', 'TENSEI SLIME', 'MAGIC', 'SINGLE ATTACK', 125, 190, 1.2, 54, '#70c8ff', '粘', 'Focused skill magic'),
  hero('mewtwo', 'Mewtwo', 'POKÉMON', 'MAGIC', 'SINGLE ATTACK', 170, 230, 1.65, 92, '#c49aff', 'Ψ', 'Devastating psychic strike'),
  hero('julius', 'Julius Novachrono', 'BLACK CLOVER', 'MAGIC', 'SINGLE ATTACK', 155, 205, 1.45, 75, '#f4d477', '時', 'Concentrated time magic'),
  hero('naruto', 'Naruto Uzumaki', 'NARUTO', 'MAGIC', 'DUAL ATTACK', 145, 175, 0.9, 38, '#ffad62', '忍', 'Paired chakra strikes'),
  hero('gengar', 'Gengar', 'POKÉMON', 'MAGIC', 'DUAL ATTACK', 130, 165, 0.82, 44, '#b58aff', '影', 'Twin ghostly attacks'),
  hero('aqua', 'Aqua', 'KINGDOM HEARTS', 'MAGIC', 'DUAL ATTACK', 150, 190, 1.05, 49, '#78baff', '水', 'Linked spell bursts'),
  hero('serena', 'Serena (Adult)', 'POKÉMON', 'MAGIC', 'DUAL ATTACK', 135, 180, 0.95, 42, '#ff8fa3', '♡', 'Coordinated paired attacks'),
  hero('yuno', 'Yuno', 'BLACK CLOVER', 'MAGIC', 'WAND', 145, 220, 0.72, 35, '#82e6b4', '風', 'Rapid wind bolts'),
  hero('psyduck', 'Psyduck', 'POKÉMON', 'MAGIC', 'WAND', 90, 165, 0.58, 23, '#f4d477', '水', 'Quick psychic pulses'),
  hero('merlin', 'Merlin', 'KINGDOM HEARTS', 'MAGIC', 'WAND', 160, 205, 0.68, 41, '#c49aff', '✧', 'Fast arcane projectiles'),
  hero('aang', 'Aang', 'AVATAR', 'MAGIC', 'STAFF', 145, 185, 1.35, 58, '#82e6b4', '杖', 'Elemental area bursts'),
  hero('donald', 'Donald Duck', 'KINGDOM HEARTS', 'MAGIC', 'STAFF', 135, 195, 1.1, 51, '#78baff', '✦', 'Powerful staff spells'),
  hero('yen-sid', 'Yen Sid', 'KINGDOM HEARTS', 'MAGIC', 'STAFF', 180, 220, 1.65, 88, '#f4d477', '星', 'Master-level magic'),
  hero('goku', 'Goku', 'DRAGON BALL SUPER', 'MELEE', 'FIST', 150, 118, 0.58, 48, '#ffad62', '拳', 'Fast martial arts combos'),
  hero('vegeta', 'Vegeta', 'DRAGON BALL SUPER', 'MELEE', 'FIST', 155, 120, 0.72, 55, '#78baff', '王', 'Aggressive close combat'),
  hero('toph', 'Toph Beifong', 'AVATAR', 'MELEE', 'FIST', 135, 112, 0.8, 43, '#82e6b4', '土', 'Earth-enhanced strikes'),
  hero('oikatzo', 'OiKatzo', 'SHANGRI-LA FRONTIER', 'MELEE', 'FIST', 125, 116, 0.62, 45, '#c49aff', '闘', 'Combo-focused brawler'),
  hero('shion', 'Shion', 'TENSEI SLIME', 'MELEE', 'SWORD', 145, 132, 0.92, 59, '#c49aff', '刀', 'Heavy sword techniques'),
  hero('zoro', 'Roronoa Zoro', 'ONE PIECE', 'MELEE', 'SWORD', 165, 140, 1.08, 72, '#82e6b4', '三', 'Multi-sword slashes'),
  hero('sora', 'Sora', 'KINGDOM HEARTS', 'MELEE', 'SWORD', 145, 145, 0.85, 56, '#78baff', '鍵', 'Keyblade combos'),
  hero('sunraku', 'Sunraku', 'SHANGRI-LA FRONTIER', 'MELEE', 'SWORD', 150, 138, 0.72, 61, '#f4d477', '鳥', 'Agile weapon strikes'),
  hero('golem-pokemon', 'Golem', 'POKÉMON', 'MELEE', 'CLUB', 130, 105, 1.35, 78, '#b5a6ff', '岩', 'Crushing heavy blows'),
  hero('snorlax', 'Snorlax', 'POKÉMON', 'MELEE', 'CLUB', 145, 108, 1.55, 94, '#78baff', '眠', 'Massive impact attacks'),
  hero('boulder', 'The Boulder', 'AVATAR', 'MELEE', 'CLUB', 120, 108, 1.25, 70, '#82e6b4', '石', 'Ground-shaking smashes'),
  hero('goofy', 'Goofy', 'KINGDOM HEARTS', 'MELEE', 'SHIELD', 130, 125, 1.25, 30, '#78baff', '盾', 'Defensive shield bashes'),
  hero('bastiodon', 'Bastiodon', 'POKÉMON', 'MELEE', 'SHIELD', 150, 112, 1.5, 38, '#b5a6ff', '壁', 'Armored frontline defense'),
  hero('katara', 'Katara', 'AVATAR', 'MELEE', 'SHIELD', 140, 145, 1.2, 34, '#70c8ff', '水', 'Water barriers and control'),
  hero('valka', 'Valka', 'HOW TO TRAIN YOUR DRAGON', 'MELEE', 'SHIELD', 155, 150, 1.3, 40, '#ff8fa3', '翼', 'Dragon-rider protection'),
  hero('astrid', 'Astrid', 'HOW TO TRAIN YOUR DRAGON', 'RANGED', 'ARCHER', 140, 225, 1.05, 42, '#ff8fa3', '弓', 'Tactical precision shots'),
  hero('decidueye', 'Decidueye', 'POKÉMON', 'RANGED', 'ARCHER', 145, 240, 1.2, 48, '#82e6b4', '羽', 'Accurate spirit arrows'),
  hero('tenten', 'Tenten', 'NARUTO', 'RANGED', 'ARCHER', 130, 215, 0.95, 39, '#f4d477', '巻', 'Rapid weapon volleys'),
  hero('franky', 'Franky', 'ONE PIECE', 'RANGED', 'BALLISTA', 155, 225, 1.55, 86, '#78baff', '砲', 'Heavy mechanical bolts'),
  hero('blastoise', 'Blastoise', 'POKÉMON', 'RANGED', 'BALLISTA', 165, 235, 1.65, 92, '#70c8ff', '水', 'Piercing water cannons'),
  hero('hiccup', 'Hiccup', 'HOW TO TRAIN YOUR DRAGON', 'RANGED', 'BALLISTA', 145, 220, 1.45, 76, '#b5a6ff', '⚙', 'Engineered heavy launcher'),
  hero('stormfly', 'Stormfly', 'HOW TO TRAIN YOUR DRAGON', 'RANGED', 'CATAPULT', 155, 190, 1.8, 88, '#82e6b4', '棘', 'Explosive spine volleys'),
  hero('luffy', 'Monkey D. Luffy', 'ONE PIECE', 'RANGED', 'CATAPULT', 165, 180, 1.7, 96, '#ff8fa3', '伸', 'Wide-area impact attacks'),
  hero('rhyperior', 'Rhyperior', 'POKÉMON', 'RANGED', 'CATAPULT', 150, 185, 1.9, 90, '#ffad62', '岩', 'Heavy rock bombardment'),
  hero('toothless', 'Toothless', 'HOW TO TRAIN YOUR DRAGON', 'RANGED', 'LONG RANGE', 170, 270, 1.5, 84, '#c49aff', '竜', 'Long-range plasma blasts'),
  hero('usopp', 'Usopp', 'ONE PIECE', 'RANGED', 'LONG RANGE', 145, 280, 1.25, 68, '#f4d477', '狙', 'Precision long shots'),
  hero('inteleon', 'Inteleon', 'POKÉMON', 'RANGED', 'LONG RANGE', 160, 290, 1.4, 78, '#70c8ff', '水', 'Extreme-range water shots'),
  hero('kakashi', 'Kakashi Hatake', 'NARUTO', 'MILITARY', 'SNIPER', 160, 285, 1.8, 105, '#78baff', '雷', 'Tactical precision strike'),
  hero('van-augur', 'Van Augur', 'ONE PIECE', 'MILITARY', 'SNIPER', 155, 300, 1.95, 112, '#b5a6ff', '狙', 'Long-distance marksmanship'),
  hero('xigbar', 'Xigbar', 'KINGDOM HEARTS', 'MILITARY', 'SNIPER', 165, 280, 1.75, 98, '#c49aff', '弓', 'Precision ranged fire'),
  hero('benimaru', 'Benimaru', 'TENSEI SLIME', 'MILITARY', 'ASSAULT', 155, 175, 0.72, 63, '#ff7185', '炎', 'Relentless fire assaults'),
  hero('piccolo', 'Piccolo', 'DRAGON BALL SUPER', 'MILITARY', 'ASSAULT', 150, 190, 0.82, 57, '#82e6b4', '気', 'Sustained energy pressure'),
  hero('psyger-0', 'Psyger-0', 'SHANGRI-LA FRONTIER', 'MILITARY', 'ASSAULT', 170, 205, 0.9, 72, '#ff8fa3', '砲', 'High-output assault fire'),
  hero('deidara', 'Deidara', 'NARUTO', 'MILITARY', 'EXPLOSIVE', 150, 185, 1.8, 92, '#f4d477', '爆', 'Explosive clay blasts'),
  hero('electrode', 'Electrode', 'POKÉMON', 'MILITARY', 'EXPLOSIVE', 130, 170, 1.55, 78, '#ff7185', '⚡', 'Volatile area explosions'),
  hero('gotenks', 'Gotenks', 'DRAGON BALL SUPER', 'MILITARY', 'EXPLOSIVE', 155, 185, 1.7, 88, '#c49aff', '爆', 'Bursting energy attacks'),
  hero('bulma', 'Bulma', 'DRAGON BALL SUPER', 'MILITARY', 'CONSTRUCTION', 140, 175, 1.35, 35, '#70c8ff', '⚙', 'Deployable tech support'),
  hero('arthur', 'Arthur Pencilgon', 'SHANGRI-LA FRONTIER', 'MILITARY', 'CONSTRUCTION', 150, 180, 1.4, 42, '#ff8fa3', '戦', 'Tactical traps and devices'),
  hero('cid', 'Cid', 'KINGDOM HEARTS', 'MILITARY', 'CONSTRUCTION', 145, 170, 1.3, 38, '#82e6b4', '🔧', 'Battlefield gadgetry')
];

export function evolutionName(h, lv) {
  const chains = {
    goku: ['Base Form', 'Super Saiyan', 'Super Saiyan 2', 'Super Saiyan Blue'],
    rimuru: ['Slime Form', 'Demon Lord', 'Ultimate Slime', 'True Dragon Ascendant'],
    naruto: ['Base Form', 'Sage Mode', 'Kurama Chakra Mode', 'Six Paths Sage'],
    toothless: ['Night Fury', 'Alpha Dragon', 'Plasma Mastery', 'Titan Wing Legend']
  };
  return (chains[h.id] || ['Awakening I', 'Awakening II', 'Awakening III', 'Transcendent Form'])[lv];
}

export function evolutionCost(lv) {
  return [2, 3, 5][lv] || 0;
}

export function upgradeCost(t, p) {
  const tier = t.path[p] || 0;
  return tier + 1;
}

export function upgradeLabel(h, p, tier) {
  const labels = [
    ['Power Focus', 'Overwhelming Force', 'Limit Break'],
    ['Extended Reach', 'Rapid Technique', 'Perfect Flow'],
    [h.name + ' Signature', 'Awakened Potential', h.name + ' Ultimate']
  ];
  return labels[p][tier];
}
