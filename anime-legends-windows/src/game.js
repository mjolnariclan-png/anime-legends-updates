/* Anime Legends: Guardians of the Realms — Multi-Battlefield Tower Defense */
import { BATTLEFIELDS, BATTLEFIELD_BOUNDS } from './data/battlefields.js';
import {
  BRANCHES,
  HEROES,
  STARTER_HEROES,
  evolutionName,
  evolutionCost,
  upgradeCost,
  upgradeLabel
} from './data/heroes.js';
import { DIFFICULTIES, ACHIEVEMENTS } from './data/achievements.js';
import {
  findAvailablePlatform,
  findPlatformAt,
  isPlatformOccupied,
  samplePathPoint
} from './logic/placement.js';
import {
  createInitialState,
  canBuyPath,
  spawnEnemyForWave,
  computeTowerRange,
  selectTarget,
  computeTowerDamage,
  applyDamageToEnemy
} from './logic/combat.js';
import {
  createCustomBattlefield,
  validateCustomBattlefield,
  addRoadPoint,
  undoRoadPoint,
  togglePlatformAt,
  loadCustomDataFromStorage,
  saveCustomDataToStorage
} from './logic/custom_assets.js';

const W = 720;
const H = 1280;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const C = {
  ink: '#09101f',
  panel: '#17243a',
  panel2: '#22334e',
  gold: '#f6c86a',
  cream: '#fff2d2',
  muted: '#9fb0c9',
  mint: '#78e0c0',
  red: '#ff7185',
  blue: '#78baff',
  purple: '#c5a0ff'
};

const portraitImages = {};
const battlefieldImages = {};

let trackIndex = 0;
let state = null;
let last = 0;
let raf = 0;
let mode = 'menu';
let selectedHero = 0;
let selectedTower = -1;
let message = 'Choose a guardian, then tap a dirt circle to deploy.';
let collectionBranch = 0;
let collectionPage = 0;
let achievementPage = 0;
let selectedPanel = 'upgrades';
let difficulty = 'EASY';
let selectionOpen = false;

let unlockedAchievements = [];
let achievementNotice = '';
let achievementNoticeTimer = 0;
let achievementLoadStarted = false;
let attackShards = 0;
let heroAttackPaths = {};
let unlockedHeroes = [...STARTER_HEROES];
let activeTeam = [...STARTER_HEROES];
let summonSeals = 0;
let evolutionShards = 0;
let heroEvolutions = {};
let playerDataLoaded = false;
let collectionNotice = 'Recruit guardians with 3 seals.';
let gameSpeed = 1;
let autoWave = true;
let invalidTap = null; // { x, y, timer }
let paramsRegistered = false;

let customBattlefields = [];
let customPortraits = {};
let collectionUploadMode = false;
let pendingUpload = null; // { type: 'map' } | { type: 'portrait', heroId }
let customDraft = {
  name: 'MY BATTLEFIELD',
  imageDataUrl: '',
  path: [],
  platforms: [],
  tool: 'road',
  notice: '1. Tap UPLOAD IMAGE  2. Draw road  3. Place dirt circles'
};
let customDraftImg = null;

function allBattlefields() {
  return [...BATTLEFIELDS, ...customBattlefields];
}

function currentBattlefield() {
  const list = allBattlefields();
  return list[trackIndex] || list[0];
}

function getConfigOverrides() {
  const cfg = window.gameConfig || {};
  return {
    startingGold: Number.isFinite(cfg.startingGold) ? cfg.startingGold : 260,
    startingLives: Number.isFinite(cfg.startingLives) ? cfg.startingLives : 20,
    defaultBattlefield: Number.isFinite(cfg.defaultBattlefield) ? cfg.defaultBattlefield : 0
  };
}

function loadAssets() {
  if (!window.lib?.getAsset) return;
  // Any uploaded portrait using the matching hero_<id> asset key loads automatically.
  for (const h of HEROES) {
    if (!h.portrait || portraitImages[h.id]) continue;
    const asset = lib.getAsset(h.portrait);
    if (asset?.url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = asset.url;
      portraitImages[h.id] = img;
    }
  }
  for (const bf of BATTLEFIELDS) {
    if (battlefieldImages[bf.id]) continue;
    const asset = lib.getAsset(bf.assetId);
    if (asset?.url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = asset.url;
      battlefieldImages[bf.id] = img;
    }
  }
}

function loadCustomAssets() {
  // Creator sandbox blocks browser storage. Custom assets are restored from lib user-game state in loadPlayerData().
  customBattlefields = [];
  customPortraits = {};
}

async function persistCustomAssets() {
  // Persist custom map geometry and image data through Astrocade's supported save API.
  return await savePlayerData();
}

function initFileInput() {
  if (document.getElementById('astro-custom-file-input')) return;
  const input = document.createElement('input');
  input.id = 'astro-custom-file-input';
  input.type = 'file';
  input.accept = 'image/*';
  input.style.display = 'none';
  input.addEventListener('change', (ev) => {
    const file = ev.target.files?.[0];
    input.value = '';
    if (!file || !pendingUpload) return;
    const target = pendingUpload;
    pendingUpload = null;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = target.type === 'map' ? 512 : 128;
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const octx = off.getContext('2d');
        octx.drawImage(img, 0, 0, size, size);
        let dataUrl = '';
        try {
          dataUrl = off.toDataURL('image/webp', 0.78);
        } catch {
          dataUrl = off.toDataURL('image/jpeg', 0.78);
        }
        if (target.type === 'map') {
          customDraft.imageDataUrl = dataUrl;
          customDraftImg = new Image();
          customDraftImg.src = dataUrl;
          customDraft.notice = 'Image loaded! Now tap to draw the road & dirt circles.';
        } else if (target.type === 'portrait' && target.heroId) {
          customPortraits[target.heroId] = dataUrl;
          const pImg = new Image();
          pImg.src = dataUrl;
          portraitImages[target.heroId] = pImg;
          persistCustomAssets();
          const h = HEROES.find((x) => x.id === target.heroId);
          collectionNotice = (h ? h.name : 'Guardian') + ' portrait updated!';
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  document.body.appendChild(input);
}

function triggerFileUpload(target) {
  pendingUpload = target;
  const input = document.getElementById('astro-custom-file-input');
  if (input) input.click();
}

async function savePlayerData() {
  if (!playerDataLoaded || !window.lib?.saveUserGameState) return false;
  try {
    const result = await lib.saveUserGameState({
      achievements: unlockedAchievements,
      unlockedHeroes,
      activeTeam,
      summonSeals,
      evolutionShards,
      heroEvolutions,
      runState: state || null,
      gameSpeed,
      autoWave,
      attackShards,
      heroAttackPaths,
      customBattlefields: customBattlefields.slice(-5),
      customPortraits,
      profileVersion: 2
    });
    return result?.success !== false;
  } catch (e) {
    lib.log?.('Progress save failed: ' + e.message);
    return false;
  }
}

function unlockAchievement(id) {
  if (unlockedAchievements.includes(id)) return;
  unlockedAchievements.push(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  achievementNotice = a ? a.name + ' unlocked!' : 'Achievement unlocked!';
  achievementNoticeTimer = 3;
  savePlayerData();
  if (window.lib?.haptics) lib.haptics.play('success');
}

async function loadPlayerData() {
  if (achievementLoadStarted) return;
  achievementLoadStarted = true;
  try {
    if (window.lib?.getUserGameState) {
      const result = await lib.getUserGameState();
      let saved = result?.state;
      if (saved && saved.profileVersion !== 2) {
        await lib.deleteUserGameState();
        saved = null;
      }
      if (Array.isArray(saved?.achievements)) {
        unlockedAchievements = [
          ...new Set(saved.achievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id)))
        ];
      }
      if (Array.isArray(saved?.unlockedHeroes)) {
        unlockedHeroes = [
          ...new Set([...STARTER_HEROES, ...saved.unlockedHeroes.filter((id) => HEROES.some((h) => h.id === id))])
        ];
      }
      if (Array.isArray(saved?.activeTeam)) {
        const valid = saved.activeTeam
          .filter((id) => unlockedHeroes.includes(id) && HEROES.some((h) => h.id === id))
          .slice(0, 12);
        activeTeam = valid.length ? valid : [...STARTER_HEROES];
      }
      if (Number.isFinite(saved?.summonSeals)) summonSeals = Math.max(0, Math.floor(saved.summonSeals));
      if (Number.isFinite(saved?.evolutionShards)) evolutionShards = Math.max(0, Math.floor(saved.evolutionShards));
      if (Number.isFinite(saved?.attackShards)) attackShards = Math.max(0, Math.floor(saved.attackShards));
      if (saved?.heroAttackPaths && typeof saved.heroAttackPaths === 'object') {
        heroAttackPaths = Object.fromEntries(
          Object.entries(saved.heroAttackPaths)
            .filter(([id, p]) => HEROES.some((h) => h.id === id) && Array.isArray(p))
            .map(([id, p]) => [id, p.slice(0, 3).map((v) => Math.max(0, Math.min(3, Math.floor(v || 0))))])
        );
      }
      if (Number.isFinite(saved?.gameSpeed)) {
        gameSpeed = [1, 2, 3].includes(saved.gameSpeed) ? saved.gameSpeed : 1;
      }
      if (typeof saved?.autoWave === 'boolean') autoWave = saved.autoWave;
      if (saved?.heroEvolutions && typeof saved.heroEvolutions === 'object') {
        heroEvolutions = Object.fromEntries(
          Object.entries(saved.heroEvolutions)
            .filter(([id, lv]) => HEROES.some((h) => h.id === id) && Number.isFinite(lv))
            .map(([id, lv]) => [id, Math.max(0, Math.min(3, Math.floor(lv)))])
        );
      }
      if (saved?.runState && typeof saved.runState === 'object' && Number.isFinite(saved.runState.wave)) {
        const r = saved.runState;
        state = {
          ...createInitialState(difficulty, trackIndex, getConfigOverrides()),
          ...r,
          enemies: Array.isArray(r.enemies) ? r.enemies : [],
          towers: Array.isArray(r.towers) ? r.towers : [],
          shots: Array.isArray(r.shots) ? r.shots : []
        };
        trackIndex = Math.max(0, Math.min(allBattlefields().length - 1, state.trackIndex || 0));
        difficulty = DIFFICULTIES[state.difficulty] ? state.difficulty : 'EASY';
      }
      if (Array.isArray(saved?.customBattlefields)) {
        customBattlefields = saved.customBattlefields.slice(-5);
        for (const bf of customBattlefields) {
          if (bf.customImage && !battlefieldImages[bf.id]) {
            const img = new Image();
            img.src = bf.customImage;
            battlefieldImages[bf.id] = img;
          }
        }
      }
      if (saved?.customPortraits && typeof saved.customPortraits === 'object') {
        customPortraits = saved.customPortraits;
        for (const [heroId, dataUrl] of Object.entries(customPortraits)) {
          if (dataUrl) {
            const img = new Image();
            img.src = dataUrl;
            portraitImages[heroId] = img;
          }
        }
      }
    }
  } catch (e) {
    if (window.lib?.log) lib.log('Save load error: ' + e.message);
  } finally {
    playerDataLoaded = true;
  }
}

function roundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function text(s, x, y, size = 22, color = C.cream, align = 'left', weight = '600') {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function line(x1, y1, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawBg() {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#0c1526');
  g.addColorStop(1, '#122434');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 32; i++) {
    const x = (i * 173) % W;
    const y = (i * 293) % H;
    ctx.fillStyle = 'rgba(177,205,255,.08)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBattlefield() {
  const bf = currentBattlefield();
  const b = BATTLEFIELD_BOUNDS;
  const img = battlefieldImages[bf.id];

  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();

  if (img?.complete && img.naturalWidth) {
    ctx.drawImage(img, b.x, b.y, b.w, b.h);
  } else {
    ctx.fillStyle = '#1b2b3a';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    // Fallback road rendering while image loads
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < bf.path.length - 1; i++) {
      line(
        b.x + bf.path[i].x,
        b.y + bf.path[i].y,
        b.x + bf.path[i + 1].x,
        b.y + bf.path[i + 1].y,
        '#7e765f',
        46
      );
    }
  }

  // Subtle route guide in edit mode or before wave 1
  if (mode === 'edit' || (state && state.wave === 0)) {
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 242, 210, 0.35)';
    ctx.beginPath();
    bf.path.forEach((pt, idx) => {
      const px = b.x + pt.x;
      const py = b.y + pt.y;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Entrance (left) & Fortress Destination (right) markers
  const startPt = bf.path[0];
  const endPt = bf.path[bf.path.length - 1];
  const pulse = 0.5 + 0.5 * Math.sin((state?.elapsed || performance.now() / 1000) * 4);

  // Left entrance indicator
  ctx.save();
  ctx.fillStyle = `rgba(255, 113, 133, ${0.22 + pulse * 0.18})`;
  ctx.beginPath();
  ctx.arc(b.x + startPt.x, b.y + startPt.y, 18 + pulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 173, 98, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text('▶', b.x + startPt.x + 1, b.y + startPt.y + 1, 14, '#fff2d2', 'center', '900');
  ctx.restore();

  // Right fortress indicator
  ctx.save();
  ctx.fillStyle = `rgba(120, 186, 255, ${0.22 + pulse * 0.18})`;
  ctx.beginPath();
  ctx.arc(b.x + endPt.x, b.y + endPt.y, 18 + pulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 200, 106, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text('🏰', b.x + endPt.x, b.y + endPt.y + 1, 15, '#fff2d2', 'center', '900');
  ctx.restore();

  // Designated circular dirt platforms
  const highlightAll = invalidTap && invalidTap.timer > 0;
  for (const p of bf.platforms) {
    const px = b.x + p.x;
    const py = b.y + p.y;
    const occupied = isPlatformOccupied(p, state.towers, b);
    if (!occupied) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = highlightAll
        ? `rgba(246, 200, 106, ${0.55 + pulse * 0.4})`
        : `rgba(255, 242, 210, ${0.26 + pulse * 0.16})`;
      ctx.lineWidth = highlightAll ? 3 : 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Invalid tap feedback
  if (invalidTap && invalidTap.timer > 0) {
    const alpha = Math.min(1, invalidTap.timer / 0.65);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 113, 133, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(invalidTap.x, invalidTap.y, 20 + (1 - alpha) * 14, 0, Math.PI * 2);
    ctx.stroke();
    text('✕', invalidTap.x, invalidTap.y, 20, `rgba(255, 113, 133, ${alpha})`, 'center', '900');
    ctx.restore();
  }

  ctx.restore();

  // Frame border
  ctx.strokeStyle = '#344b67';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x + 1, b.y, b.w - 2, b.h);
}

function drawHeader() {
  const bf = currentBattlefield();
  roundRect(18, 12, 684, 124, 20, '#111c30', '#344b67');
  roundRect(28, 24, 86, 36, 9, '#263a56', '#607995');
  text('MENU', 71, 42, 13, C.cream, 'center', '900');
  text('ANIME LEGENDS', 128, 42, 25, C.gold, 'left', '900');
  text(bf.name + '  •  ' + bf.subtitle, 32, 78, 13, bf.accent || C.mint, 'left', '800');
  text('PLACE GUARDIANS ON DIRT CIRCLES ONLY', 32, 104, 11, C.muted, 'left', '700');

  text('✦ ' + Math.floor(state.gold), 682, 34, 22, C.gold, 'right', '900');
  text('EV ◆ ' + evolutionShards, 682, 60, 14, '#a8e9df', 'right', '800');
  text('ATK ◆ ' + attackShards, 682, 82, 13, C.gold, 'right', '800');
  text('♥ ' + state.lives, 682, 106, 18, C.red, 'right', '900');

  roundRect(18, 144, 684, 54, 14, '#1b2a40', '#2d435f');
  const maxW = DIFFICULTIES[state.difficulty]?.waves === Infinity ? '∞' : DIFFICULTIES[state.difficulty]?.waves || '∞';
  text('WAVE ' + state.wave + '/' + maxW, 38, 171, 18, C.cream, 'left', '800');
  text('★ ' + unlockedAchievements.length + '/' + ACHIEVEMENTS.length, 290, 171, 15, C.gold, 'center', '800');
  text('COLLECTION', 485, 171, 15, C.mint, 'center', '800');
  text('KILLS ' + state.kills + ' • ' + (state.points || 0), 682, 171, 13, C.muted, 'right', '700');
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const colors = {
    swift: '#e6c35f',
    armored: '#879bb5',
    swarm: '#9e82d6',
    boss: '#c54e70',
    normal: '#5e7088'
  };
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e.stun > 0 ? '#9cecff' : colors[e.type] || colors.normal;
  ctx.beginPath();
  ctx.arc(0, 0, e.boss ? 24 : e.type === 'armored' ? 18 : 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = e.type === 'armored' ? '#d5e2f3' : '#101826';
  ctx.lineWidth = e.type === 'armored' ? 3.5 : 2;
  ctx.stroke();

  if (e.type === 'swift') line(-20, 0, -30, 0, '#ffe5a1', 3);
  if (e.type === 'swarm') {
    ctx.beginPath();
    ctx.arc(-9, -8, 4, 0, Math.PI * 2);
    ctx.arc(9, -8, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#d9c4ff';
    ctx.fill();
  }
  if ((e.layers || 1) > 1) {
    for (let k = 0; k < Math.min(4, e.layers - 1); k++) {
      ctx.strokeStyle = 'rgba(255,220,160,.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + k * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = e.boss ? '#ffcfdb' : '#ffcf9a';
  ctx.beginPath();
  ctx.arc(-5, -3, 2.5, 0, Math.PI * 2);
  ctx.arc(5, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  roundRect(-20, -30, 40, 5, 2.5, '#341d2a');
  roundRect(-20, -30, 40 * Math.max(0, e.hp / e.maxHp), 5, 2.5, C.mint);
  ctx.restore();
}

function evolutionLevel(t) {
  return Math.max(0, Math.min(3, heroEvolutions[HEROES[t.hero].id] || 0));
}

function drawTower(t, i) {
  const h = HEROES[t.hero];
  const evo = evolutionLevel(t);
  const pulse = 1 + Math.sin(state.elapsed * 4 + i) * 0.04;
  if (selectedTower === i) {
    const rng = computeTowerRange(h, t, evo);
    ctx.beginPath();
    ctx.arc(t.x, t.y, rng, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(120,186,255,.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,186,255,.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(pulse, pulse);
  ctx.shadowBlur = t.abilityActive > 0 ? 26 : 12;
  ctx.shadowColor = h.color;
  ctx.fillStyle = '#101a2a';
  ctx.beginPath();
  ctx.arc(0, 0, 24 + (t.path?.[2] || 0) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = evo >= 3 ? '#ffe49a' : evo === 2 ? '#d5a5ff' : evo === 1 ? '#8be8dc' : h.color;
  ctx.lineWidth = 3.5 + (t.path?.[0] || 0) + evo * 0.6;
  ctx.stroke();

  const portrait = portraitImages[h.id];
  if (portrait?.complete && portrait.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(portrait, -20, -20, 40, 40);
    ctx.restore();
  } else {
    text(h.glyph, 0, 1, 24 + (t.path?.[2] || 0), h.color, 'center', '900');
  }
  ctx.restore();

  text('★'.repeat(Math.min(t.level, 3)), t.x, t.y + 32, 12, C.gold, 'center', '900');
  if (t.path?.[2] >= 3) text('✦', t.x + 22, t.y - 22, 14, C.gold, 'center', '900');
  if (evo > 0) {
    text('▲'.repeat(evo), t.x, t.y - 32, 9, evo >= 3 ? '#ffe49a' : evo === 2 ? '#d5a5ff' : '#8be8dc', 'center', '900');
  }
}

function drawShots() {
  for (const s of state.shots) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, s.life / 0.16);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width || 5;
    ctx.shadowBlur = 14;
    ctx.shadowColor = s.color;
    line(s.x, s.y, s.tx, s.ty, s.color, s.width || 5);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(s.tx, s.ty, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCards() {
  if (selectedTower >= 0 && state.towers[selectedTower]) return;
  const hBox = selectionOpen ? 190 : 52;
  roundRect(18, 994, 684, hBox, 18, '#111c30', '#344b67');
  roundRect(28, 1000, 664, 38, 10, '#263a56', '#6683a6');
  const activeHero = HEROES[selectedHero];
  text(
    selectionOpen
      ? 'GUARDIAN SELECTION  ▲  TAP TO CLOSE'
      : 'GUARDIAN: ' + activeHero.name + ' (✦' + activeHero.cost + ')  ▼  TAP TO SWITCH',
    360,
    1019,
    13,
    C.mint,
    'center',
    '900'
  );
  if (!selectionOpen) return;
  activeTeam.forEach((id, i) => {
    const h = HEROES.find((v) => v.id === id);
    if (!h) return;
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 28 + col * 168;
    const y = 1046 + row * 42;
    const active = selectedHero === HEROES.indexOf(h);
    roundRect(x, y, 160, 36, 9, active ? '#344866' : '#1b2b43', active ? h.color : '#34445a');
    text(h.name, x + 80, y + 18, 12, active ? C.gold : C.cream, 'center', '800');
  });
  if (!activeTeam.length) text('No active guardians', 360, 1090, 15, C.muted, 'center');
}

function drawRunControls() {
  roundRect(18, 932, 684, 54, 15, '#111c30', '#405775');
  text('SPEED', 40, 959, 13, C.muted, 'left', '800');
  [1, 2, 3].forEach((v, i) => {
    const x = 120 + i * 74;
    const active = gameSpeed === v;
    roundRect(x, 940, 64, 38, 10, active ? '#536344' : '#26364d', active ? C.gold : '#52657e');
    text(v + '×', x + 32, 959, 16, active ? C.gold : C.cream, 'center', '900');
  });
  roundRect(430, 940, 252, 38, 10, autoWave ? '#31524b' : '#26364d', autoWave ? C.mint : '#52657e');
  text('AUTO-WAVE  ' + (autoWave ? 'ON' : 'OFF'), 556, 959, 15, autoWave ? C.mint : C.cream, 'center', '900');
}

function drawBottom() {
  roundRect(18, 1194, 684, 68, 18, '#1b2a40', '#344b67');
  text(message, 38, 1228, 13, C.muted, 'left', '700');
  roundRect(496, 1204, 194, 48, 12, state.waveActive ? '#24344c' : '#4a3d1f', state.waveActive ? '#445873' : C.gold);
  text(
    state.waveActive ? 'WAVE ACTIVE' : 'START WAVE ▶',
    593,
    1228,
    15,
    state.waveActive ? C.muted : C.gold,
    'center',
    '900'
  );
}

function drawEvolutionPanel(t, h) {
  const lv = evolutionLevel(t);
  const cost = evolutionCost(lv);
  text(h.name + '  •  EVOLUTION', 34, 984, 17, C.cream, 'left', '900');
  text('◆ ' + evolutionShards + ' SHARDS', 685, 984, 14, '#a8e9df', 'right', '900');
  roundRect(32, 1002, 656, 38, 12, '#293b56', '#6a819e');
  text('CURRENT  ' + evolutionName(h, lv), 360, 1021, 15, C.cream, 'center', '800');
  text(lv < 3 ? 'NEXT  ' + evolutionName(h, lv + 1) : 'MAXIMUM EVOLUTION REACHED', 360, 1060, 16, lv >= 3 ? C.gold : C.mint, 'center', '900');
  text(
    lv < 3 ? 'Bosses drop Evolution Shards  •  Cost: ' + cost + ' shards' : 'This guardian has reached their ultimate form.',
    360,
    1085,
    12,
    C.muted,
    'center'
  );
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lv ? h.color : '#53647b';
    ctx.beginPath();
    ctx.arc(322 + i * 38, 1107, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  roundRect(32, 1125, 656, 43, 12, lv < 3 && evolutionShards >= cost ? '#3d5b58' : '#26364d', lv < 3 ? C.mint : '#53647b');
  text(
    lv >= 3
      ? 'EVOLUTION COMPLETE'
      : lv < 3 && evolutionShards >= cost
        ? 'EVOLVE GUARDIAN  ◆ ' + cost
        : 'NEED ' + Math.max(0, cost - evolutionShards) + ' MORE SHARDS',
    360,
    1147,
    15,
    lv < 3 && evolutionShards >= cost ? C.cream : C.muted,
    'center',
    '900'
  );
}

function drawUpgradePanel() {
  const t = state.towers[selectedTower];
  if (!t) return;
  const h = HEROES[t.hero];
  roundRect(18, 932, 684, 252, 20, '#101b2e', '#516a89');
  text('TARGET', 425, 952, 11, C.muted, 'left', '800');
  ['FIRST', 'STRONGEST', 'CLOSEST'].forEach((v, i) => {
    const x = 470 + i * 72;
    const active = (t.targetPriority || 'FIRST') === v;
    roundRect(x, 938, 68, 28, 8, active ? '#425a73' : '#1b2b43', active ? C.gold : '#40516b');
    text(v, x + 34, 952, 9, active ? C.gold : C.muted, 'center', '900');
  });
  roundRect(30, 938, 185, 28, 9, selectedPanel === 'upgrades' ? '#3a506c' : '#1b2b43', selectedPanel === 'upgrades' ? C.gold : '#40516b');
  text('UPGRADES', 122, 952, 13, selectedPanel === 'upgrades' ? C.gold : C.muted, 'center', '900');
  roundRect(222, 938, 185, 28, 9, selectedPanel === 'evolution' ? '#3a506c' : '#1b2b43', selectedPanel === 'evolution' ? C.mint : '#40516b');
  text('EVOLUTION ◆', 314, 952, 13, selectedPanel === 'evolution' ? C.mint : C.muted, 'center', '900');
  roundRect(410, 938, 55, 28, 8, '#263b50', '#6683a6');
  text('DONE', 437, 952, 10, C.cream, 'center', '900');

  if (selectedPanel === 'evolution') {
    drawEvolutionPanel(t, h);
    return;
  }

  text(h.name + '  •  ' + h.specialization, 34, 982, 17, C.cream, 'left', '900');
  text('UPGRADE PATHS  ' + t.path.reduce((a, b) => a + b, 0) + '/5', 685, 982, 13, C.gold, 'right', '800');

  const names = ['POWER', 'TECHNIQUE', 'SIGNATURE'];
  for (let p = 0; p < 3; p++) {
    const x = 28 + p * 226;
    const lv = t.path[p];
    const ok = canBuyPath(t, p);
    const cost = upgradeCost(t, p);
    const label = lv < 3 ? upgradeLabel(h, p, lv) : 'PATH MAXED';
    roundRect(x, 998, 212, 124, 14, '#1c2c44', ok && attackShards >= cost ? h.color : '#40516b');
    text(names[p], x + 106, 1014, 15, p === 0 ? '#ffbd83' : p === 1 ? '#8fd5ff' : '#d4a8ff', 'center', '900');
    text('TIER ' + lv + ' / 3', x + 106, 1038, 12, C.muted, 'center');
    text(label, x + 106, 1068, 13, C.cream, 'center', '800');
    text(lv >= 3 ? 'COMPLETE' : ok ? 'UNLOCK  ◆ ' + cost : 'PATH LOCKED', x + 106, 1100, 12, ok && attackShards >= cost ? C.gold : C.muted, 'center', '900');
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k < lv ? h.color : '#53647b';
      ctx.beginPath();
      ctx.arc(x + 86 + k * 20, 1114, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const ready = t.path[2] >= 3;
  const ability = t.abilityCooldown || 0;
  roundRect(28, 1130, 664, 42, 12, ready && ability <= 0 ? '#59477a' : '#26364d', ready ? C.purple : '#40516b');
  text(
    ready
      ? ability > 0
        ? 'SIGNATURE RECHARGING  •  ' + Math.ceil(ability) + 's'
        : 'ACTIVATE ' + h.name.toUpperCase() + ' AWAKENING'
      : 'UNLOCK SIGNATURE TIER 3 TO AWAKEN',
    360,
    1151,
    14,
    ready && ability <= 0 ? C.cream : C.muted,
    'center',
    '900'
  );
}

function drawMenu() {
  drawBg();
  text('ANIME LEGENDS', 360, 175, 46, C.gold, 'center', '900');
  text('GUARDIANS OF THE REALMS', 360, 230, 22, C.cream, 'center', '700');
  text('MULTI-BATTLEFIELD TOWER DEFENSE', 360, 270, 15, C.muted, 'center', '700');

  roundRect(80, 330, 560, 175, 26, '#17263d', '#405775');
  text('DEFEND THE FORTRESS', 360, 385, 25, C.red, 'center', '900');
  text('Deploy guardians on dirt circles along winding village roads.', 360, 440, 16, C.cream, 'center');
  text(BATTLEFIELDS.length + ' Unique Battlefields • 52 Guardians', 360, 474, 14, C.mint, 'center', '800');

  roundRect(150, 555, 420, 76, 18, '#b98742', '#f6d48a');
  text(
    state && state.wave > 0 && !state.gameOver && !state.won && !state.levelComplete
      ? 'RESUME DEFENSE  •  WAVE ' + state.wave
      : 'CHOOSE BATTLEFIELD',
    360,
    593,
    21,
    '#171b27',
    'center',
    '900'
  );
  roundRect(150, 650, 420, 68, 18, '#223650', '#6683a6');
  text('GUARDIAN COLLECTION', 360, 684, 19, C.mint, 'center', '800');
  roundRect(150, 735, 420, 68, 18, '#223650', '#6683a6');
  text('ACHIEVEMENTS  ' + unlockedAchievements.length + '/' + ACHIEVEMENTS.length, 360, 769, 18, C.cream, 'center', '800');
  roundRect(150, 820, 420, 68, 18, '#382b3a', '#b77b87');
  text('RESET TO NEW PLAYER', 360, 854, 18, '#ffdce2', 'center', '900');

  text('✦ ' + summonSeals + ' SEALS   ◆ ' + evolutionShards + ' SHARDS   ◆ ' + attackShards + ' ATK', 360, 965, 16, C.gold, 'center', '800');
  text('POINTS ' + (state?.points || 0), 360, 1010, 16, C.muted, 'center', '700');
}

function drawLevelSelect() {
  drawBg();
  const list = allBattlefields();
  const bf = currentBattlefield();
  text('CHOOSE BATTLEFIELD', 360, 56, 32, C.gold, 'center', '900');

  // Battlefield preview card
  roundRect(60, 94, 600, 294, 20, '#17263d', bf.accent || C.mint);
  const img = battlefieldImages[bf.id];
  if (img?.complete && img.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(76, 108, 210, 210, 12);
    ctx.clip();
    ctx.drawImage(img, 76, 108, 210, 210);
    ctx.restore();
  } else {
    roundRect(76, 108, 210, 210, 12, '#223650', '#405775');
  }
  text(bf.name, 306, 140, 22, C.cream, 'left', '900');
  text(bf.subtitle, 306, 174, 14, bf.accent || C.mint, 'left', '700');
  text('Platforms: ' + bf.platforms.length + ' Dirt Circles', 306, 208, 14, C.muted, 'left', '700');
  text('Route: Left Gate → Fortress', 306, 234, 14, C.muted, 'left', '700');
  text('Map ' + (trackIndex + 1) + ' of ' + list.length, 306, 266, 14, C.gold, 'left', '800');
  if (bf.isCustom) {
    roundRect(306, 286, 140, 32, 8, '#4a2330', C.red);
    text('DELETE MAP', 376, 302, 12, '#ffdce2', 'center', '900');
  }

  roundRect(76, 334, 180, 42, 10, '#223650', '#6683a6');
  text('◀ PREV', 166, 355, 14, C.cream, 'center', '800');
  roundRect(270, 334, 180, 42, 10, '#2c4a43', C.mint);
  text('+ CUSTOM MAP', 360, 355, 13, C.mint, 'center', '900');
  roundRect(464, 334, 180, 42, 10, '#223650', '#6683a6');
  text('NEXT ▶', 554, 355, 14, C.cream, 'center', '800');

  // Difficulty cards
  [
    ['EASY', '25 WAVES', '1% BOSS SCALING'],
    ['MEDIUM', '50 WAVES', '5% BOSS SCALING'],
    ['HARD', '100 WAVES', '10% BOSS SCALING'],
    ['ENDLESS', 'NO LIMIT', '3% BOSS SCALING']
  ].forEach((v, i) => {
    const y = 415 + i * 142;
    roundRect(70, y, 580, 118, 18, '#1b2b43', C.gold);
    text(v[0], 360, y + 38, 24, C.cream, 'center', '900');
    text(v[1] + '  •  ' + v[2], 360, y + 80, 16, C.muted, 'center', '700');
  });

  roundRect(180, 1015, 360, 76, 18, '#223650', '#6683a6');
  text('BACK TO MAIN MENU', 360, 1053, 19, C.cream, 'center', '800');
}

function drawCustomMapBuilder() {
  drawBg();
  const b = BATTLEFIELD_BOUNDS;
  roundRect(18, 14, 684, 90, 16, '#111c30', '#344b67');
  roundRect(28, 28, 92, 38, 9, '#263a56', '#607995');
  text('BACK', 74, 47, 13, C.cream, 'center', '900');
  text('CUSTOM BATTLEFIELD', 320, 47, 22, C.gold, 'center', '900');
  roundRect(496, 26, 194, 44, 10, '#2c4a43', C.mint);
  text('UPLOAD IMAGE', 593, 48, 14, C.mint, 'center', '900');
  text(customDraft.notice, 360, 84, 12, C.muted, 'center', '700');

  // Tool bar
  roundRect(18, 116, 684, 72, 14, '#17263d', '#344b67');
  roundRect(28, 128, 206, 48, 10, customDraft.tool === 'road' ? '#3a506c' : '#1b2b43', customDraft.tool === 'road' ? C.gold : '#40516b');
  text('DRAW ROAD (' + customDraft.path.length + ')', 131, 152, 13, customDraft.tool === 'road' ? C.gold : C.cream, 'center', '900');
  roundRect(244, 128, 214, 48, 10, customDraft.tool === 'platforms' ? '#3a506c' : '#1b2b43', customDraft.tool === 'platforms' ? C.mint : '#40516b');
  text('DIRT CIRCLES (' + customDraft.platforms.length + ')', 351, 152, 13, customDraft.tool === 'platforms' ? C.mint : C.cream, 'center', '900');
  roundRect(468, 128, 106, 48, 10, '#26364d', '#6683a6');
  text('UNDO', 521, 152, 13, C.cream, 'center', '900');
  roundRect(584, 128, 108, 48, 10, '#382632', C.red);
  text('CLEAR', 638, 152, 13, '#ffdce2', 'center', '900');

  // Map canvas area (y = 206..926)
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x, b.y, b.w, b.h);
  ctx.clip();
  if (customDraftImg?.complete && customDraftImg.naturalWidth) {
    ctx.drawImage(customDraftImg, b.x, b.y, b.w, b.h);
  } else {
    ctx.fillStyle = '#142234';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    roundRect(120, 480, 480, 160, 20, '#1b2b43', '#405775');
    text('TAP "UPLOAD IMAGE" ABOVE', 360, 540, 20, C.gold, 'center', '900');
    text('Choose any map image from your device', 360, 580, 14, C.muted, 'center', '700');
  }

  // Draw road polyline
  if (customDraft.path.length >= 2) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(246, 200, 106, 0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    customDraft.path.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(b.x + pt.x, b.y + pt.y);
      else ctx.lineTo(b.x + pt.x, b.y + pt.y);
    });
    ctx.stroke();
  }
  customDraft.path.forEach((pt, idx) => {
    ctx.fillStyle = idx === 0 ? C.red : idx === customDraft.path.length - 1 ? C.blue : C.gold;
    ctx.beginPath();
    ctx.arc(b.x + pt.x, b.y + pt.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#101826';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Draw dirt circles
  for (const p of customDraft.platforms) {
    ctx.fillStyle = 'rgba(130, 230, 180, 0.25)';
    ctx.beginPath();
    ctx.arc(b.x + p.x, b.y + p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#344b67';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x + 1, b.y, b.w - 2, b.h);

  // Bottom actions
  roundRect(18, 940, 684, 320, 20, '#111c30', '#344b67');
  roundRect(38, 962, 644, 56, 12, '#1b2b43', '#52657e');
  text('MAP NAME: ' + customDraft.name + '  (TAP TO RENAME)', 360, 990, 15, C.cream, 'center', '800');

  const check = validateCustomBattlefield(
    createCustomBattlefield({
      name: customDraft.name,
      imageDataUrl: customDraft.imageDataUrl,
      path: customDraft.path,
      platforms: customDraft.platforms
    })
  );
  roundRect(38, 1040, 644, 78, 16, check.ok ? '#b98742' : '#26364d', check.ok ? '#f6d48a' : '#40516b');
  text(check.ok ? 'SAVE & USE BATTLEFIELD' : check.reason.toUpperCase(), 360, 1079, 17, check.ok ? '#171b27' : C.muted, 'center', '900');

  text('Tip: Tap a placed dirt circle again to remove it.', 360, 1152, 13, C.muted, 'center', '700');
}

function drawCollection() {
  drawBg();
  text('GUARDIAN COLLECTION', 360, 68, 32, C.gold, 'center', '900');
  text(unlockedHeroes.length + ' / ' + HEROES.length + ' COLLECTED  •  ✦ ' + summonSeals, 360, 112, 17, C.mint, 'center', '800');
  text('Choose up to 3 guardians per branch • 12 total', 360, 148, 15, C.muted, 'center');
  BRANCHES.forEach((b, i) => {
    const x = 18 + i * 171;
    const active = i === collectionBranch;
    roundRect(x, 178, 164, 58, 12, active ? '#3b506b' : '#17263d', active ? C.gold : '#405775');
    text(b, x + 82, 207, 15, active ? C.gold : C.muted, 'center', '800');
  });
  const list = HEROES.filter((h) => h.branch === BRANCHES[collectionBranch]);
  const pages = Math.ceil(list.length / 8);
  const start = collectionPage * 8;
  list.slice(start, start + 8).forEach((h, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 30 + col * 334;
    const y = 250 + row * 164;
    const owned = unlockedHeroes.includes(h.id);
    const active = activeTeam.includes(h.id);
    roundRect(x, y, 326, 150, 16, owned ? '#20394a' : '#172238', active ? h.color : '#405775');
    const portrait = owned ? portraitImages[h.id] : null;
    if (portrait?.complete && portrait.naturalWidth) ctx.drawImage(portrait, x + 12, y + 14, 46, 66);
    else text(owned ? h.glyph : '?', x + 34, y + 36, 27, owned ? h.color : C.muted, 'center', '900');
    text(owned ? h.name : '???', x + 70, y + 28, 18, owned ? C.cream : C.muted);
    text(h.universe + '  •  ' + h.specialization, x + 70, y + 57, 11, C.muted);
    text(owned ? h.desc : 'Recruit to reveal this guardian', x + 18, y + 94, 13, C.muted);
    text(
      !owned
        ? 'LOCKED'
        : collectionUploadMode
          ? 'TAP TO UPLOAD PORTRAIT'
          : active
            ? 'IN ACTIVE TEAM'
            : 'ADD TO TEAM',
      x + 163,
      y + 128,
      13,
      collectionUploadMode && owned ? C.gold : active ? C.mint : owned ? C.gold : C.muted,
      'center',
      '800'
    );
  });
  roundRect(170, 914, 170, 54, 12, '#223650', '#6683a6');
  text('◀ PREVIOUS', 255, 941, 14, C.cream, 'center', '800');
  text('PAGE ' + (collectionPage + 1) + ' / ' + pages, 360, 941, 15, C.gold, 'center', '800');
  roundRect(380, 914, 170, 54, 12, '#223650', '#6683a6');
  text('NEXT ▶', 465, 941, 14, C.cream, 'center', '800');
  roundRect(38, 984, 410, 82, 18, '#344866', C.gold);
  text('RECRUIT GUARDIAN • 3 SEALS', 243, 1025, 17, C.gold, 'center', '900');
  roundRect(462, 984, 220, 82, 18, collectionUploadMode ? '#3b5a4d' : '#223650', collectionUploadMode ? C.mint : '#6683a6');
  text('CUSTOM ART: ' + (collectionUploadMode ? 'ON' : 'OFF'), 572, 1025, 15, collectionUploadMode ? C.mint : C.cream, 'center', '900');
  text(collectionNotice, 360, 1100, 15, C.muted, 'center');
  roundRect(190, 1150, 340, 78, 18, '#b98742', '#f6d48a');
  text('BACK', 360, 1189, 22, '#171b27', 'center', '900');
}

function drawAchievements() {
  drawBg();
  text('ACHIEVEMENTS', 360, 100, 34, C.gold, 'center', '900');
  text(unlockedAchievements.length + ' / ' + ACHIEVEMENTS.length + ' UNLOCKED', 360, 145, 16, C.muted, 'center');
  const pages = Math.ceil(ACHIEVEMENTS.length / 8);
  ACHIEVEMENTS.slice(achievementPage * 8, achievementPage * 8 + 8).forEach((a, i) => {
    const y = 195 + i * 105;
    const done = unlockedAchievements.includes(a.id);
    roundRect(42, y, 636, 88, 16, done ? '#263f49' : '#17263d', done ? C.mint : '#405775');
    text(done ? '✦' : '◇', 76, y + 30, 25, done ? C.gold : C.muted, 'center', '900');
    text(a.name, 112, y + 27, 19, done ? C.cream : C.muted);
    text(a.desc, 112, y + 61, 14, C.muted);
    text(done ? 'UNLOCKED' : 'LOCKED', 640, y + 30, 12, done ? C.mint : C.muted, 'right', '800');
  });
  roundRect(55, 1060, 180, 58, 12, '#223650', '#6683a6');
  text('◀ PREVIOUS', 145, 1089, 14, C.cream, 'center', '800');
  text('PAGE ' + (achievementPage + 1) + ' / ' + pages, 360, 1089, 15, C.gold, 'center', '800');
  roundRect(485, 1060, 180, 58, 12, '#223650', '#6683a6');
  text('NEXT ▶', 575, 1089, 14, C.cream, 'center', '800');
  roundRect(190, 1150, 340, 78, 20, '#b98742', '#f6d48a');
  text('BACK TO MENU', 360, 1189, 22, '#171b27', 'center', '900');
}

function draw() {
  if (mode === 'menu') {
    drawMenu();
    return;
  }
  if (mode === 'levels') {
    drawLevelSelect();
    return;
  }
  if (mode === 'custom_map') {
    drawCustomMapBuilder();
    return;
  }
  if (mode === 'achievements') {
    drawAchievements();
    return;
  }
  if (mode === 'collection') {
    drawCollection();
    return;
  }
  drawBg();
  drawHeader();
  drawBattlefield();
  state.towers.forEach(drawTower);
  state.enemies.forEach(drawEnemy);
  drawShots();
  if (selectedTower >= 0 && state.towers[selectedTower]) drawUpgradePanel();
  else {
    drawRunControls();
    drawCards();
  }
  drawBottom();

  if (mode === 'edit') {
    roundRect(22, 214, 676, 40, 12, 'rgba(17, 28, 48, 0.88)', C.gold);
    text('EDIT MODE • TAP MAP TO SWITCH BATTLEFIELD', 360, 234, 13, C.gold, 'center', '900');
  }

  if (achievementNoticeTimer > 0) {
    roundRect(100, 250, 520, 62, 16, '#284b48', C.mint);
    text('✦ ' + achievementNotice, 360, 281, 19, C.cream, 'center', '800');
  }

  if (state.gameOver || state.won || state.levelComplete) {
    ctx.fillStyle = 'rgba(4,8,16,.82)';
    ctx.fillRect(0, 0, W, H);
    roundRect(60, 390, 600, 470, 28, '#1a2940', '#627b9b');
    text(
      state.gameOver ? 'THE FORTRESS HAS FALLEN' : state.levelComplete ? 'BATTLEFIELD COMPLETE!' : 'REALM DEFENDED!',
      360,
      465,
      28,
      state.gameOver ? C.red : C.mint,
      'center',
      '900'
    );
    const maxW = DIFFICULTIES[state.difficulty]?.waves === Infinity ? '∞' : DIFFICULTIES[state.difficulty]?.waves;
    text('Waves: ' + state.wave + '/' + maxW + '  •  Kills: ' + state.kills, 360, 525, 17, C.cream, 'center');
    text('POINTS EARNED: ' + state.points, 360, 565, 18, C.gold, 'center', '900');
    if (state.levelComplete) {
      if (state.difficulty === 'EASY') unlockAchievement('realm_easy');
      if (state.difficulty === 'MEDIUM') unlockAchievement('realm_medium');
      if (state.difficulty === 'HARD') unlockAchievement('realm_hard');
      roundRect(110, 635, 500, 76, 18, '#2d4758', C.mint);
      text('CONTINUE WITHOUT EXP', 360, 673, 19, C.cream, 'center', '900');
      roundRect(140, 735, 440, 72, 18, '#b98742', '#f6d48a');
      text('MAIN MENU', 360, 771, 20, '#171b27', 'center', '900');
    } else {
      roundRect(140, 660, 440, 78, 18, '#b98742', '#f6d48a');
      text('DEFEND AGAIN', 360, 699, 21, '#171b27', 'center', '900');
      roundRect(140, 758, 440, 68, 18, '#223650', '#6683a6');
      text('MAIN MENU', 360, 792, 18, C.cream, 'center', '800');
    }
  }
}

function checkRosterAchievements() {
  for (const b of BRANCHES) {
    const key = 'branch_' + b.toLowerCase();
    if (HEROES.filter((h) => h.branch === b).every((h) => unlockedHeroes.includes(h.id))) unlockAchievement(key);
  }
  if (unlockedHeroes.length === HEROES.length) unlockAchievement('full_roster');
  if (state?.towers && BRANCHES.every((b) => state.towers.some((t) => HEROES[t.hero]?.branch === b))) {
    unlockAchievement('team_unity');
  }
  if (activeTeam.length >= 12) unlockAchievement('full_formation');
}

function recruitGuardian() {
  const locked = HEROES.filter((h) => !unlockedHeroes.includes(h.id));
  if (!locked.length) {
    collectionNotice = 'Every guardian has joined your collection!';
    return;
  }
  if (summonSeals < 3) {
    collectionNotice = 'You need 3 seals. Clear waves to earn them.';
    return;
  }
  summonSeals -= 3;
  const h = locked[Math.floor(Math.random() * locked.length)];
  unlockedHeroes.push(h.id);
  if (activeTeam.length < 12 && activeTeam.filter((id) => HEROES.find((v) => v.id === id)?.branch === h.branch).length < 3) {
    activeTeam.push(h.id);
  }
  unlockAchievement('first_recruit');
  checkRosterAchievements();
  collectionNotice = h.name + ' joined your collection!';
  if (window.lib?.haptics) lib.haptics.play('success');
  savePlayerData();
}

function toggleTeam(id) {
  if (!unlockedHeroes.includes(id)) return;
  const hero = HEROES.find((h) => h.id === id);
  const branchCount = activeTeam.filter((x) => HEROES.find((h) => h.id === x)?.branch === hero.branch).length;
  if (activeTeam.includes(id)) {
    if (activeTeam.length === 1) {
      collectionNotice = 'Keep at least one guardian on your team.';
      return;
    }
    activeTeam = activeTeam.filter((x) => x !== id);
    collectionNotice = 'Guardian removed from active team.';
  } else if (branchCount < 3 && activeTeam.length < 12) {
    activeTeam.push(id);
    collectionNotice = 'Guardian added to team.';
  } else {
    collectionNotice = 'Maximum 3 guardians per branch (12 total).';
    return;
  }
  checkRosterAchievements();
  savePlayerData();
}

function startWave() {
  if (state.waveActive || state.gameOver || state.levelComplete || mode !== 'play') return;
  state.wave++;
  if (state.wave >= 5) unlockAchievement('wave_five');
  if (state.wave >= 20) unlockAchievement('realm_saved');
  state.waveActive = true;
  state.spawnLeft = 5 + state.wave * 2 + Math.floor(state.wave / 3);
  state.spawnTimer = 0.2;
  message = 'Wave ' + state.wave + ' incoming from the left gate!';
  savePlayerData();
}

function placeTower(x, y) {
  const bf = currentBattlefield();
  const anyPlatform = findPlatformAt(bf.platforms, x, y, BATTLEFIELD_BOUNDS);
  if (!anyPlatform) {
    invalidTap = { x, y, timer: 0.75 };
    message = 'Guardians can only be placed on dirt circles!';
    if (window.lib?.haptics) lib.haptics.play('warning');
    return;
  }
  const available = findAvailablePlatform(bf.platforms, state.towers, x, y, BATTLEFIELD_BOUNDS);
  if (!available) {
    message = 'That dirt circle already has a guardian.';
    return;
  }
  const hero = HEROES[selectedHero];
  if (state.gold < hero.cost) {
    message = 'Not enough crystals (need ✦' + hero.cost + ').';
    return;
  }
  const px = BATTLEFIELD_BOUNDS.x + available.x;
  const py = BATTLEFIELD_BOUNDS.y + available.y;
  state.gold -= hero.cost;
  state.towers.push({
    x: px,
    y: py,
    platformId: available.id,
    hero: selectedHero,
    level: 1,
    cooldown: 0,
    path: [...(heroAttackPaths[hero.id] || [0, 0, 0])],
    abilityCooldown: 0,
    abilityActive: 0,
    targetPriority: 'FIRST'
  });
  selectedTower = state.towers.length - 1;
  savePlayerData();
  unlockAchievement('first_deploy');
  checkRosterAchievements();
  message = hero.name + ' deployed! Tap a path to upgrade.';
  if (window.lib?.haptics) lib.haptics.play('tap');
}

function evolveSelected() {
  const t = state.towers[selectedTower];
  if (!t) return;
  const h = HEROES[t.hero];
  const lv = evolutionLevel(t);
  if (lv >= 3) {
    message = h.name + ' has reached their ultimate evolution.';
    return;
  }
  const cost = evolutionCost(lv);
  if (evolutionShards < cost) {
    message = 'Defeat boss enemies to earn more Evolution Shards.';
    return;
  }
  evolutionShards -= cost;
  heroEvolutions[h.id] = lv + 1;
  message = h.name + ' evolved into ' + evolutionName(h, lv + 1) + '!';
  unlockAchievement('first_evolution');
  const evolved = Object.values(heroEvolutions).filter((v) => v > 0).length;
  if (evolved >= 5) unlockAchievement('five_evolutions');
  if (lv + 1 >= 3) unlockAchievement('ultimate_evolution');
  savePlayerData();
  if (window.lib?.haptics) lib.haptics.play('success');
}

function buyPathUpgrade(p) {
  const t = state.towers[selectedTower];
  if (!t || !canBuyPath(t, p)) return;
  const cost = upgradeCost(t, p);
  if (attackShards < cost) {
    message = 'Not enough Attack Shards. Defeat boss waves.';
    return;
  }
  const h = HEROES[t.hero];
  const tier = t.path[p];
  attackShards -= cost;
  t.path[p]++;
  heroAttackPaths[h.id] = [...t.path];
  for (const ally of state.towers) if (HEROES[ally.hero].id === h.id) ally.path = [...t.path];
  t.level++;
  unlockAchievement('pathfinder');
  if (p === 2 && tier === 2) message = h.name + ' unlocked ' + h.name + ' Awakening!';
  else message = h.name + ' unlocked: ' + upgradeLabel(h, p, tier);
  unlockAchievement('first_upgrade');
  unlockAchievement('attack_tier');
  savePlayerData();
  if (window.lib?.haptics) lib.haptics.play('success');
}

function awardDefeat(e) {
  const idx = state.enemies.indexOf(e);
  if (idx < 0) return;
  state.gold += e.reward;
  if (e.boss) {
    evolutionShards += 2;
    attackShards += 1;
    state.bossScale = (state.bossScale || 1) * (1 + (DIFFICULTIES[state.difficulty]?.scale || 0.03));
    message = 'Boss defeated! Enemy strength increased.';
    savePlayerData();
  }
  state.kills++;
  state.score++;
  state.points = (state.points || 0) + 1;
  if (!state.continuedNoExp) state.exp = (state.exp || 0) + 1;
  unlockAchievement('first_blood');
  if (e.boss) unlockAchievement('boss_hunter');
  if ((state.points || 0) >= 1000) unlockAchievement('point_1000');
  if (state.difficulty === 'ENDLESS' && state.wave >= 100) unlockAchievement('endless_100');
  state.enemies.splice(idx, 1);
}

function strike(e, damage) {
  if (!state.enemies.includes(e)) return;
  const killed = applyDamageToEnemy(e, damage);
  if (killed) {
    if (e.type === 'armored' || e.type === 'swift') unlockAchievement('elite_slayer');
    awardDefeat(e);
  }
}

function activateSignature() {
  const t = state.towers[selectedTower];
  if (!t || t.path[2] < 3 || t.abilityCooldown > 0) return;
  const h = HEROES[t.hero];
  const spec = h.specialization;
  t.abilityCooldown = 24;
  t.abilityActive = 7;
  unlockAchievement('awakening');
  const enemies = [...state.enemies].sort((a, b) => b.progress - a.progress);
  const radius = spec === 'STAFF' || spec === 'CATAPULT' || spec === 'EXPLOSIVE' ? 190 : spec === 'CLUB' ? 135 : 115;
  let hit = 0;

  if (spec === 'SHIELD' || spec === 'CONSTRUCTION') {
    for (const ally of state.towers) if (Math.hypot(ally.x - t.x, ally.y - t.y) < 245) ally.abilityActive = 8;
    message = h.name + ' rallied nearby guardians!';
  } else if (spec === 'WAND' || spec === 'ASSAULT') {
    t.cooldown = 0;
    message = h.name + ' entered an overdrive frenzy!';
  } else if (spec === 'SNIPER' || spec === 'SINGLE ATTACK' || spec === 'LONG RANGE') {
    const target = [...state.enemies].sort((a, b) => b.hp - a.hp)[0];
    if (target) {
      strike(target, h.damage * 5.5);
      hit = 1;
    }
    message = h.name + ' unleashed a focused finisher!';
  } else if (spec === 'BALLISTA') {
    const target = enemies[0];
    if (target) {
      const dx = target.x - t.x;
      const dy = target.y - t.y;
      const len = Math.hypot(dx, dy) || 1;
      for (const e of enemies) {
        const along = ((e.x - t.x) * dx + (e.y - t.y) * dy) / len;
        const side = Math.abs((e.x - t.x) * dy - (e.y - t.y) * dx) / len;
        if (along > 0 && along < len + 110 && side < 24) {
          strike(e, h.damage * 3);
          hit++;
        }
      }
    }
    message = h.name + ' fired a piercing siege bolt!';
  } else if (spec === 'FIST') {
    for (const e of enemies) {
      if (Math.hypot(e.x - t.x, e.y - t.y) < radius) {
        e.stun = 3;
        hit++;
      }
    }
    message = h.name + ' stunned ' + hit + ' enemies!';
  } else if (spec === 'CLUB') {
    for (const e of enemies) {
      if (Math.hypot(e.x - t.x, e.y - t.y) < radius) {
        e.armor = 0;
        strike(e, h.damage * 3);
        hit++;
      }
    }
    message = h.name + ' shattered enemy armor!';
  } else if (spec === 'DUAL ATTACK' || spec === 'SWORD' || spec === 'ARCHER') {
    for (const e of enemies.slice(0, spec === 'ARCHER' ? 4 : 3)) {
      strike(e, h.damage * 2.6);
      hit++;
    }
    message = h.name + ' unleashed a multi-target combo!';
  } else {
    for (const e of enemies) {
      if (Math.hypot(e.x - t.x, e.y - t.y) < radius) {
        strike(e, h.damage * (spec === 'CATAPULT' || spec === 'EXPLOSIVE' ? 3.4 : 2.8));
        hit++;
      }
    }
    message = h.name + ' unleashed an area awakening!';
  }
  state.shots.push({ x: t.x, y: t.y, tx: t.x, ty: t.y, life: 0.3, color: '#fff1a8', width: 15 });
  if (window.lib?.haptics) lib.haptics.play('success');
}

async function finishScore() {
  try {
    if (window.lib?.addPlayerScoreToLeaderboard) {
      await lib.addPlayerScoreToLeaderboard(state.points || 0);
    }
  } catch (e) {
    if (window.lib?.log) lib.log('Leaderboard score was not submitted: ' + e.message);
  }
}

function update(dt) {
  if (invalidTap && invalidTap.timer > 0) {
    invalidTap.timer = Math.max(0, invalidTap.timer - dt);
  }
  if (mode !== 'play' || state.gameOver || state.won || state.levelComplete) return;
  const bf = currentBattlefield();
  state.elapsed += dt;
  state.autosave = (state.autosave || 0) + dt;
  if (state.autosave >= 5) {
    state.autosave = 0;
    savePlayerData();
  }
  if (achievementNoticeTimer > 0) achievementNoticeTimer = Math.max(0, achievementNoticeTimer - dt);

  if (state.waveActive) {
    state.spawnTimer -= dt;
    if (state.spawnLeft > 0 && state.spawnTimer <= 0) {
      const e = spawnEnemyForWave(state.wave, state.spawnLeft, state.bossScale || 1);
      const pt = samplePathPoint(bf.path, 0, BATTLEFIELD_BOUNDS);
      e.x = pt.x;
      e.y = pt.y;
      state.enemies.push(e);
      state.spawnLeft--;
      state.spawnTimer = Math.max(0.28, 1.05 - state.wave * 0.025);
    }
    if (state.spawnLeft === 0 && state.enemies.length === 0) {
      state.waveActive = false;
      state.gold += 24 + state.wave * 2;
      state.between = 2;
      message = 'Wave cleared! Bonus crystals earned.';
      if (state.wave === 1) unlockAchievement('wave_one');
      summonSeals++;
      collectionNotice = 'Wave cleared! You earned 1 recruitment seal.';
      const cap = DIFFICULTIES[state.difficulty]?.waves;
      if (Number.isFinite(cap) && state.wave >= cap) {
        state.levelComplete = true;
        message = 'Battlefield complete!';
        savePlayerData();
      } else {
        state.autoTimer = 1.15;
        savePlayerData();
      }
    }
  }

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
    else e.progress += (e.speed * dt) / 2200;
    const p = samplePathPoint(bf.path, Math.min(1, e.progress), BATTLEFIELD_BOUNDS);
    e.x = p.x;
    e.y = p.y;
    if (e.progress >= 1) {
      state.enemies.splice(i, 1);
      state.lives -= e.boss ? 5 : 1;
      if (window.lib?.haptics) lib.haptics.play('warning');
      if (state.lives <= 0) {
        state.lives = 0;
        state.gameOver = true;
        savePlayerData();
        finishScore();
      }
    }
  }

  for (let i = 0; i < state.towers.length; i++) {
    const t = state.towers[i];
    const h = HEROES[t.hero];
    const spec = h.specialization;
    t.abilityCooldown = Math.max(0, (t.abilityCooldown || 0) - dt);
    t.abilityActive = Math.max(0, (t.abilityActive || 0) - dt);
    t.cooldown -= dt;
    if (t.cooldown <= 0) {
      const evo = evolutionLevel(t);
      const target = selectTarget(state.enemies, t, h, evo);
      if (target) {
        let aura = 1;
        for (let j = 0; j < state.towers.length; j++) {
          if (i === j) continue;
          const ally = state.towers[j];
          const allySpec = HEROES[ally.hero].specialization;
          const d = Math.hypot(ally.x - t.x, ally.y - t.y);
          if (d < 155 && allySpec === 'SHIELD') aura *= 1.12;
          if (d < 175 && allySpec === 'CONSTRUCTION') aura *= 1.18;
        }
        const fireRate =
          (spec === 'WAND' || spec === 'ASSAULT' ? 1.28 : spec === 'FIST' ? 1.12 : 1) *
          (1 + evo * 0.05) *
          (1 + (t.path?.[1] || 0) * 0.14);
        t.cooldown = (h.rate * Math.pow(0.88, t.level - 1)) / fireRate;
        const damage = computeTowerDamage(t, h, evo, aura);
        state.shots.push({
          x: t.x,
          y: t.y,
          tx: target.x,
          ty: target.y,
          life: 0.16,
          color: h.color,
          width: spec === 'BALLISTA' || spec === 'CATAPULT' ? 8 : spec === 'WAND' ? 3 : 5
        });
        const splash = spec === 'STAFF' ? 58 : spec === 'CATAPULT' ? 82 : spec === 'EXPLOSIVE' ? 96 : 0;
        if (splash) {
          for (const e of [...state.enemies]) {
            if (Math.hypot(e.x - target.x, e.y - target.y) <= splash) {
              strike(e, e === target ? damage : damage * 0.62);
            }
          }
        } else {
          strike(target, damage);
          const extra = spec === 'DUAL ATTACK' ? 1 : spec === 'SWORD' ? 1 : spec === 'BALLISTA' ? 2 : 0;
          if (extra > 0) {
            const others = state.enemies.filter((e) => e !== target && Math.hypot(e.x - t.x, e.y - t.y) < computeTowerRange(h, t, evo));
            for (const o of others.slice(0, extra)) strike(o, damage * 0.72);
          }
        }
      }
    }
  }

  for (let i = state.shots.length - 1; i >= 0; i--) {
    state.shots[i].life -= dt;
    if (state.shots[i].life <= 0) state.shots.splice(i, 1);
  }
  if (state.between > 0) state.between -= dt;
  if (!state.waveActive && autoWave && !state.gameOver && !state.levelComplete && state.autoTimer > 0) {
    state.autoTimer -= dt;
    if (state.autoTimer <= 0) startWave();
  }
}

function coords(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) * W) / r.width, y: ((ev.clientY - r.top) * H) / r.height };
}

function handle(x, y) {
  if (mode === 'edit') {
    if (y >= BATTLEFIELD_BOUNDS.y && y <= BATTLEFIELD_BOUNDS.y + BATTLEFIELD_BOUNDS.h) {
      trackIndex = (trackIndex + 1) % BATTLEFIELDS.length;
      if (window.gameConfig) window.gameConfig.defaultBattlefield = trackIndex;
      message = 'Edit preview: ' + currentBattlefield().name;
    }
    return;
  }

  if (mode === 'menu') {
    if (y > 545 && y < 638) {
      if (state && state.wave > 0 && !state.gameOver && !state.won && !state.levelComplete) {
        mode = 'play';
        message = 'Defense resumed at wave ' + state.wave + '.';
      } else {
        mode = 'levels';
      }
      return;
    }
    if (y > 645 && y < 725) {
      mode = 'collection';
      return;
    }
    if (y > 730 && y < 810) {
      mode = 'achievements';
      return;
    }
    if (y > 815 && y < 895) {
      unlockedAchievements = [];
      unlockedHeroes = [...STARTER_HEROES];
      activeTeam = [...STARTER_HEROES];
      summonSeals = 0;
      evolutionShards = 0;
      attackShards = 0;
      heroAttackPaths = {};
      heroEvolutions = {};
      gameSpeed = 1;
      autoWave = true;
      trackIndex = 0;
      difficulty = 'EASY';
      state = createInitialState(difficulty, trackIndex, getConfigOverrides());
      mode = 'menu';
      playerDataLoaded = false;
      const resetSave = window.lib?.deleteUserGameState ? lib.deleteUserGameState() : Promise.resolve();
      Promise.resolve(resetSave)
        .then(() => {
          playerDataLoaded = true;
          savePlayerData();
        })
        .catch((e) => lib.log?.('New player reset failed: ' + e.message));
      return;
    }
    return;
  }

  if (mode === 'levels') {
    const list = allBattlefields();
    const bf = currentBattlefield();
    if (bf.isCustom && x >= 306 && x <= 446 && y >= 286 && y <= 318) {
      customBattlefields = customBattlefields.filter((c) => c.id !== bf.id);
      trackIndex = Math.max(0, Math.min(allBattlefields().length - 1, trackIndex - 1));
      persistCustomAssets();
      return;
    }
    if (y >= 330 && y <= 385) {
      if (x < 260) {
        trackIndex = (trackIndex + list.length - 1) % list.length;
      } else if (x <= 455) {
        customDraft = {
          name: 'MY BATTLEFIELD ' + (customBattlefields.length + 1),
          imageDataUrl: '',
          path: [],
          platforms: [],
          tool: 'road',
          notice: '1. Tap UPLOAD IMAGE  2. Draw road  3. Place dirt circles'
        };
        customDraftImg = null;
        mode = 'custom_map';
      } else {
        trackIndex = (trackIndex + 1) % list.length;
      }
      return;
    }
    if (y >= 410 && y <= 975) {
      const i = Math.floor((y - 415) / 142);
      const d = ['EASY', 'MEDIUM', 'HARD', 'ENDLESS'][i];
      if (d) {
        difficulty = d;
        state = createInitialState(d, trackIndex, getConfigOverrides());
        selectedTower = -1;
        mode = 'play';
        message = 'Defend ' + currentBattlefield().name + '! Tap a dirt circle to deploy.';
        savePlayerData();
      }
      return;
    }
    if (y > 1005) {
      mode = 'menu';
    }
    return;
  }

  if (mode === 'custom_map') {
    if (x >= 28 && x <= 120 && y >= 28 && y <= 66) {
      mode = 'levels';
      return;
    }
    // UPLOAD IMAGE button is handled in canvas click event for browser user-activation
    if (y >= 124 && y <= 180) {
      if (x >= 28 && x <= 234) customDraft.tool = 'road';
      else if (x >= 244 && x <= 458) customDraft.tool = 'platforms';
      else if (x >= 468 && x <= 574) {
        if (customDraft.tool === 'road') customDraft.path = undoRoadPoint(customDraft.path);
        else customDraft.platforms = customDraft.platforms.slice(0, -1);
      } else if (x >= 584 && x <= 692) {
        if (customDraft.tool === 'road') customDraft.path = [];
        else customDraft.platforms = [];
      }
      return;
    }
    if (y >= BATTLEFIELD_BOUNDS.y && y <= BATTLEFIELD_BOUNDS.y + BATTLEFIELD_BOUNDS.h) {
      const lx = x - BATTLEFIELD_BOUNDS.x;
      const ly = y - BATTLEFIELD_BOUNDS.y;
      if (customDraft.tool === 'road') {
        customDraft.path = addRoadPoint(customDraft.path, lx, ly);
        customDraft.notice = 'Road points: ' + customDraft.path.length + ' (tap DIRT CIRCLES next)';
      } else {
        const res = togglePlatformAt(customDraft.platforms, lx, ly);
        customDraft.platforms = res.platforms;
        customDraft.notice =
          res.action === 'added'
            ? 'Dirt circle added! (' + customDraft.platforms.length + ' total)'
            : 'Dirt circle removed.';
      }
      return;
    }
    if (y >= 960 && y <= 1020) {
      const nextName = window.prompt ? window.prompt('Name your battlefield:', customDraft.name) : null;
      if (nextName && nextName.trim()) customDraft.name = nextName.trim().toUpperCase().slice(0, 28);
      return;
    }
    if (y >= 1038 && y <= 1122) {
      const created = createCustomBattlefield({
        name: customDraft.name,
        imageDataUrl: customDraft.imageDataUrl,
        path: customDraft.path,
        platforms: customDraft.platforms
      });
      const check = validateCustomBattlefield(created);
      if (!check.ok) {
        customDraft.notice = check.reason;
        return;
      }
      customBattlefields.push(created);
      const img = new Image();
      img.src = created.customImage;
      battlefieldImages[created.id] = img;
      customDraft.notice = 'Saving battlefield to your Astrocade player data...';
      persistCustomAssets().then((saved) => {
        if (saved) {
          trackIndex = allBattlefields().length - 1;
          mode = 'levels';
          message = 'Custom battlefield saved and ready to play.';
        } else {
          customBattlefields = customBattlefields.filter((bf) => bf.id !== created.id);
          delete battlefieldImages[created.id];
          customDraft.notice = 'SAVE FAILED. Wait for player data to finish loading, then try again.';
        }
      });
      return;
    }
    return;
  }

  if (mode === 'collection') {
    if (y >= 178 && y <= 236) {
      const tab = Math.floor(x / 171);
      if (tab >= 0 && tab < 4) {
        collectionBranch = tab;
        collectionPage = 0;
      }
      return;
    }
    if (y >= 250 && y < 906) {
      const row = Math.floor((y - 250) / 164);
      const col = x < 356 ? 0 : 1;
      const idx = collectionPage * 8 + row * 2 + col;
      const list = HEROES.filter((h) => h.branch === BRANCHES[collectionBranch]);
      if (idx >= 0 && idx < list.length) {
        if (collectionUploadMode) {
          if (!unlockedHeroes.includes(list[idx].id)) {
            collectionNotice = 'Unlock this guardian first to customize its portrait.';
          }
          // File picker triggered in canvas click handler for browser user-activation
        } else {
          toggleTeam(list[idx].id);
        }
      }
      return;
    }
    if (y >= 914 && y <= 970) {
      const pages = Math.ceil(HEROES.filter((h) => h.branch === BRANCHES[collectionBranch]).length / 8);
      if (x < 340) collectionPage = Math.max(0, collectionPage - 1);
      else if (x > 380) collectionPage = Math.min(pages - 1, collectionPage + 1);
      return;
    }
    if (y >= 984 && y <= 1070) {
      if (x <= 450) {
        recruitGuardian();
      } else {
        collectionUploadMode = !collectionUploadMode;
        collectionNotice = collectionUploadMode
          ? 'Tap any owned guardian card to upload a custom portrait.'
          : 'Tap any owned guardian to add/remove from your team.';
      }
      return;
    }
    if (y >= 1140) {
      collectionUploadMode = false;
      mode = 'play';
      if (!state) state = createInitialState(difficulty, trackIndex, getConfigOverrides());
    }
    return;
  }

  if (mode === 'achievements') {
    const pages = Math.ceil(ACHIEVEMENTS.length / 8);
    if (y >= 1055 && y <= 1122) {
      if (x < 280) achievementPage = Math.max(0, achievementPage - 1);
      else if (x > 440) achievementPage = Math.min(pages - 1, achievementPage + 1);
      return;
    }
    if (y >= 1145) mode = 'menu';
    return;
  }

  // Play mode
  if (state.gameOver || state.won || state.levelComplete) {
    if (state.levelComplete) {
      if (y >= 635 && y <= 715) {
        state.levelComplete = false;
        state.continuedNoExp = true;
        message = 'Endless continuation active (no EXP earned).';
        savePlayerData();
        return;
      }
      if (y >= 735 && y <= 810) {
        mode = 'menu';
        savePlayerData();
        return;
      }
    } else {
      if (y >= 660 && y <= 740) {
        state = createInitialState(difficulty, trackIndex, getConfigOverrides());
        selectedTower = -1;
        message = 'Defend ' + currentBattlefield().name + '! Tap a dirt circle to deploy.';
        savePlayerData();
        return;
      }
      if (y >= 758 && y <= 830) {
        mode = 'menu';
        savePlayerData();
        return;
      }
    }
    return;
  }

  // Header buttons
  if (x >= 24 && x <= 122 && y >= 20 && y <= 66) {
    mode = 'menu';
    return;
  }
  if (y >= 144 && y <= 198 && x >= 220 && x <= 360) {
    mode = 'achievements';
    return;
  }
  if (y >= 144 && y <= 198 && x >= 410 && x <= 560) {
    mode = 'collection';
    return;
  }

  // Start Wave button
  if (y >= 1194 && x >= 490) {
    startWave();
    return;
  }

  // Selected tower upgrade panel
  if (selectedTower >= 0 && state.towers[selectedTower]) {
    if (y >= 932 && y <= 1184) {
      const t = state.towers[selectedTower];
      if (y <= 974) {
        if (x < 220) selectedPanel = 'upgrades';
        else if (x < 408) selectedPanel = 'evolution';
        else if (x < 468) selectedTower = -1;
        else {
          const idx = Math.floor((x - 470) / 72);
          if (idx >= 0 && idx < 3) t.targetPriority = ['FIRST', 'STRONGEST', 'CLOSEST'][idx];
        }
        return;
      }
      if (selectedPanel === 'evolution') {
        if (y >= 1120 && y <= 1172) evolveSelected();
        return;
      }
      if (y >= 998 && y <= 1122) {
        const p = Math.floor((x - 28) / 226);
        if (p >= 0 && p < 3) buyPathUpgrade(p);
        return;
      }
      if (y >= 1128 && y <= 1174) {
        activateSignature();
        return;
      }
      return;
    }
  } else {
    // Run controls
    if (y >= 932 && y <= 986) {
      if (x >= 115 && x <= 345) {
        const idx = Math.floor((x - 120) / 74);
        if (idx >= 0 && idx < 3) {
          gameSpeed = [1, 2, 3][idx];
          savePlayerData();
        }
        return;
      }
      if (x >= 425) {
        autoWave = !autoWave;
        savePlayerData();
        return;
      }
    }

    // Guardian selection drawer
    if (y >= 994 && y <= 1188) {
      if (y <= 1040) {
        selectionOpen = !selectionOpen;
        return;
      }
      if (selectionOpen) {
        const row = Math.floor((y - 1046) / 42);
        const col = Math.floor((x - 28) / 168);
        const idx = row * 4 + col;
        if (row >= 0 && col >= 0 && col < 4 && idx < activeTeam.length) {
          const heroIdx = HEROES.findIndex((h) => h.id === activeTeam[idx]);
          if (heroIdx >= 0) {
            selectedHero = heroIdx;
            message = HEROES[selectedHero].name + ' selected. Tap a dirt circle to deploy.';
          }
        }
        return;
      }
    }
  }

  // Battlefield tap: select existing tower OR deploy on dirt circle
  if (y >= BATTLEFIELD_BOUNDS.y && y <= BATTLEFIELD_BOUNDS.y + BATTLEFIELD_BOUNDS.h) {
    const existing = state.towers.findIndex((t) => Math.hypot(t.x - x, t.y - y) < 30);
    if (existing >= 0) {
      selectedTower = existing;
      selectedPanel = 'upgrades';
      message = HEROES[state.towers[existing].hero].name + ' selected.';
      return;
    }
    selectedTower = -1;
    placeTower(x, y);
  }
}

function onPointer(e) {
  e.preventDefault();
  const p = coords(e);
  handle(p.x, p.y);
}

function onCanvasClick(e) {
  const { x, y } = coords(e);
  if (mode === 'custom_map' && x >= 496 && x <= 690 && y >= 24 && y <= 72) {
    triggerFileUpload({ type: 'map' });
    return;
  }
  if (mode === 'collection' && collectionUploadMode && y >= 250 && y < 906) {
    const row = Math.floor((y - 250) / 164);
    const col = x < 356 ? 0 : 1;
    const idx = collectionPage * 8 + row * 2 + col;
    const list = HEROES.filter((h) => h.branch === BRANCHES[collectionBranch]);
    if (idx >= 0 && idx < list.length && unlockedHeroes.includes(list[idx].id)) {
      triggerFileUpload({ type: 'portrait', heroId: list[idx].id });
    }
  }
}

function onKey(e) {
  if (e.code === 'Space') {
    e.preventDefault();
    if (mode === 'menu') mode = 'play';
    if (!state) state = createInitialState(difficulty, trackIndex, getConfigOverrides());
    startWave();
  }
  if (e.key >= '1' && e.key <= '4') {
    const idx = Number(e.key) - 1;
    if (activeTeam[idx]) {
      const hIdx = HEROES.findIndex((h) => h.id === activeTeam[idx]);
      if (hIdx >= 0) selectedHero = hIdx;
    }
  }
  if (e.key === 'Escape') {
    if (mode === 'achievements') mode = 'play';
    else selectedTower = -1;
  }
}

function loop(ts) {
  const dt = Math.min(0.11, (ts - last) / 1000 || 0);
  last = ts;
  update(dt * gameSpeed);
  draw();
  raf = requestAnimationFrame(loop);
}

function registerGameParameters() {
  if (paramsRegistered || !window.lib?.showGameParameters) return;
  paramsRegistered = true;
  lib.showGameParameters({
    name: 'Battlefield Settings',
    params: {
      'Default Battlefield': {
        key: 'defaultBattlefield',
        type: 'dropdown',
        options: BATTLEFIELDS.map((bf, idx) => ({ label: bf.name, value: idx })),
        onChange: (val) => {
          trackIndex = Math.max(0, Math.min(BATTLEFIELDS.length - 1, Number(val) || 0));
          if (state) state.trackIndex = trackIndex;
        }
      },
      'Starting Crystals': {
        key: 'startingGold',
        type: 'slider',
        min: 150,
        max: 600,
        step: 10
      },
      'Fortress Lives': {
        key: 'startingLives',
        type: 'slider',
        min: 5,
        max: 50,
        step: 1
      }
    }
  });
}

function run(nextMode) {
  mode = nextMode === 'play' ? 'menu' : nextMode;
  initFileInput();
  loadAssets();
  loadCustomAssets();
  registerGameParameters();
  const cfg = getConfigOverrides();
  trackIndex = Math.max(0, Math.min(allBattlefields().length - 1, cfg.defaultBattlefield));
  if (!state) state = createInitialState(difficulty, trackIndex, cfg);
  if (nextMode === 'play' || mode === 'edit') loadPlayerData();
  if (mode === 'edit') {
    message = 'Edit mode: tap the battlefield to preview maps.';
  }
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
}

canvas.addEventListener('pointerdown', onPointer);
canvas.addEventListener('click', onCanvasClick);
window.addEventListener('keydown', onKey);
window.run = run;
