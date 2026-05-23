// ============================================================
//  ENDLESS RUNNER – Kenney Edition
//  script.js  –  All game logic (FIXED)
//  Phaser 3.60 + Arcade Physics
// ============================================================

// ─── CONSTANTS ────────────────────────────────────────────────
const W = 960;
const H = 540;
const GROUND_TOP = H - 110;  // y where player stands (top of ground band)
const LAVA_Y     = H - 18;   // centre of lava strip

const COLORS = {
  blue:  0x4fc3f7,
  green: 0x66bb6a,
  red:   0xef5350,
  gold:  0xffd54f,
  dust:  0xd7ccc8,
  fire1: 0xff6f00,
  fire2: 0xff3d00,
  white: 0xffffff,
};

// ─── SCENE: BOOT ──────────────────────────────────────────────
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    this.cameras.main.setBackgroundColor('#87ceeb');

    // Images
    this.load.image('bg_clouds',    'assets/images/background_clouds.png');
    this.load.image('bg_mushrooms', 'assets/images/background_fade_mushrooms.png');
    this.load.image('ground',       'assets/images/terrain_grass_horizontal_middle.png');
    this.load.image('lava',         'assets/images/lava_top.png');
    this.load.image('coin',         'assets/images/coin_gold.png');
    this.load.image('gem_blue',     'assets/images/gem_blue.png');
    this.load.image('gem_green',    'assets/images/gem_green.png');
    this.load.image('gem_red',      'assets/images/gem_red.png');
    this.load.image('bush',         'assets/images/bush.png');
    this.load.image('cactus',       'assets/images/cactus.png');
    this.load.image('bee',          'assets/images/enemy_bee_a.png');
    this.load.image('barnacle',     'assets/images/enemy_barnacle_attack_a.png');
    this.load.image('worm',         'assets/images/worm_normal_move_b.png');
    this.load.image('saw',          'assets/images/saw_rest.png');
    this.load.image('heart',        'assets/images/heart.png');
    this.load.image('heart_empty',  'assets/images/hud_heart_empty.png');
    this.load.image('spring',       'assets/images/spring_out.png');
    this.load.image('star',         'assets/images/star.png');
    this.load.image('hill',         'assets/images/hill_top_smile.png');
    this.load.image('cloud_tile',   'assets/images/terrain_grass_cloud.png');
    this.load.image('grass_purple', 'assets/images/grass_purple.png');
    this.load.image('flag_green',   'assets/images/flag_green_a.png');
    this.load.image('sign_exit',    'assets/images/sign_exit.png');

    // Player frames
    this.load.image('player_idle',   'assets/images/player_idle.png');
    this.load.image('player_walk_a', 'assets/images/player_walk_a.png');
    this.load.image('player_walk_b', 'assets/images/player_walk_b.png');
    this.load.image('player_jump',   'assets/images/player_jump.png');

    // Audio
    this.load.audio('sfx_jump', 'assets/audio/sfx_jump.wav');
    this.load.audio('sfx_coin', 'assets/audio/sfx_coin.wav');
    this.load.audio('sfx_hurt', 'assets/audio/sfx_hurt.wav');

    // Loading bar
    const bgBar = this.add.graphics();
    bgBar.fillStyle(0x333333, 0.8);
    bgBar.fillRect(W/2 - 202, H/2 - 12, 404, 24);

    const bar = this.add.graphics();
    this.load.on('progress', (v) => {
      bar.clear();
      bar.fillStyle(0xffd54f);
      bar.fillRect(W/2 - 200, H/2 - 10, 400 * v, 20);
    });

    this.add.text(W/2, H/2 - 44, 'Loading…', {
      fontSize: '24px', color: '#ffffff', fontFamily: 'Arial'
    }).setOrigin(0.5);
  }

  create() {
    this.scene.start('Game');
  }
}

// ─── SCENE: GAME ──────────────────────────────────────────────
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  // Called before create() on every scene start / restart
  init() {
    this.score      = 0;
    this.gameSpeed  = 280;   // px/s
    this.isDead     = false;
    this.jumpCount  = 0;     // max 2
    this.isOnGround = false;
    this.walkFrame  = 0;
    this.walkTimer  = 0;
    this.spawnTimer = 0;
    this.itemTimer  = 0;
    this.decoTimer  = 0;
    this.speedTimer = 0;
    this.scoreTimer = 0;
  }

  create() {
    // ── Sky gradient ──
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x87ceeb, 0x87ceeb, 0xb8e4f5, 0xb8e4f5, 1);
    sky.fillRect(0, 0, W, H);

    // ── Parallax layer 1: mushroom silhouettes ──
    this.bgMush = [];
    for (let i = 0; i < 5; i++) {
      this.bgMush.push(
        this.add.image(i * 260 - 20, GROUND_TOP - 40, 'bg_mushrooms')
          .setAlpha(0.28).setScale(1.2).setDepth(0)
      );
    }

    // ── Parallax layer 2: clouds ──
    this.bgCloud = [];
    for (let i = 0; i < 7; i++) {
      this.bgCloud.push(
        this.add.image(i * 200, 55 + Math.random() * 100, 'bg_clouds')
          .setAlpha(0.55).setScale(0.7 + Math.random() * 0.5).setDepth(1)
      );
    }

    // ── Ground tile pool (two rows for depth) ──
    this.TILE_W    = 64;
    this.TILE_CNT  = Math.ceil(W / 64) + 4;
    this.groundTiles = [];
    for (let i = 0; i < this.TILE_CNT; i++) {
      this.groundTiles.push(
        this.add.image(i * 64 + 32, GROUND_TOP + 32, 'ground').setDepth(3),
        this.add.image(i * 64 + 32, GROUND_TOP + 96, 'ground').setDepth(3)
      );
    }

    // ── Lava strip ──
    this.lavaTiles = [];
    for (let i = 0; i < this.TILE_CNT + 3; i++) {
      this.lavaTiles.push(
        this.add.image(i * 64 + 32, LAVA_Y, 'lava').setDepth(3).setTint(0xff5500)
      );
    }
    // Pulse lava alpha (safe in all Phaser 3 versions)
    this.tweens.add({
      targets: this.lavaTiles, alpha: { from: 0.75, to: 1 },
      duration: 480, yoyo: true, repeat: -1
    });

    // ── Physics gravity ──
    this.physics.world.gravity.y = 1400;

    // ── Player ──
    this.player = this.physics.add.image(140, GROUND_TOP - 52, 'player_idle')
      .setDepth(10)
      .setScale(0.7)
      .setCollideWorldBounds(false);
    // Tighten hitbox (sprite is 128x128 at scale 0.7 → ~90x90 display)
    this.player.body.setSize(78, 96);
    this.player.body.setOffset(25, 16);

    // ── Dynamic groups (no gravity by default) ──
    this.enemies = this.physics.add.group({ allowGravity: false });
    this.items   = this.physics.add.group({ allowGravity: false });
    this.decoGroup = this.add.group();

    // ── Particle emitters ──
    // FIX: In Phaser 3.60, add.particles(x,y,key,config) returns the emitter.
    this.pDust  = this._mkEmitter('star', {
      speed:{min:30,max:90}, angle:{min:200,max:340},
      scale:{start:0.18,end:0}, alpha:{start:0.7,end:0},
      lifespan:300, tint:[COLORS.dust, 0xbcaaa4], quantity:5, emitting:false
    }, 9);

    this.pBurst = this._mkEmitter('star', {
      speed:{min:100,max:220}, angle:{min:0,max:360},
      scale:{start:0.3,end:0}, alpha:{start:1,end:0},
      lifespan:480, tint:[0xfff9c4, COLORS.gold, COLORS.white], quantity:14, emitting:false
    }, 9);

    this.pFire  = this._mkEmitter('star', {
      speed:{min:60,max:160}, angle:{min:230,max:310},
      scale:{start:0.4,end:0}, alpha:{start:1,end:0},
      lifespan:650, tint:[COLORS.fire1, COLORS.fire2, 0xffcc02], quantity:20, emitting:false
    }, 15);

    this.pSparks = {
      gold:  this._mkEmitter('star', { speed:{min:70,max:190}, angle:{min:0,max:360}, scale:{start:0.28,end:0}, alpha:{start:1,end:0}, lifespan:450, tint:[COLORS.gold,  COLORS.white], quantity:10, emitting:false }, 11),
      blue:  this._mkEmitter('star', { speed:{min:70,max:190}, angle:{min:0,max:360}, scale:{start:0.28,end:0}, alpha:{start:1,end:0}, lifespan:450, tint:[COLORS.blue,  COLORS.white], quantity:10, emitting:false }, 11),
      green: this._mkEmitter('star', { speed:{min:70,max:190}, angle:{min:0,max:360}, scale:{start:0.28,end:0}, alpha:{start:1,end:0}, lifespan:450, tint:[COLORS.green, COLORS.white], quantity:10, emitting:false }, 11),
      red:   this._mkEmitter('star', { speed:{min:70,max:190}, angle:{min:0,max:360}, scale:{start:0.28,end:0}, alpha:{start:1,end:0}, lifespan:450, tint:[COLORS.red,   COLORS.white], quantity:10, emitting:false }, 11),
    };

    // ── Sound ──
    this.sndJump = this.sound.add('sfx_jump', { volume: 0.55 });
    this.sndCoin = this.sound.add('sfx_coin', { volume: 0.65 });
    this.sndHurt = this.sound.add('sfx_hurt', { volume: 0.75 });

    // ── Input ──
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    // FIX: always remove before re-adding so restarts don't stack listeners
    this.input.off('pointerdown', this._ptrHandler, this);
    this._ptrHandler = () => this.tryJump();
    this.input.on('pointerdown', this._ptrHandler, this);

    // ── HUD ──
    this._buildHUD();

    this.cameras.main.setBackgroundColor('#87ceeb');
    this.cameras.main.fadeIn(380);
  }

  // ── Helpers ─────────────────────────────────────────────────

  _mkEmitter(tex, cfg, depth) {
    const em = this.add.particles(0, 0, tex, cfg);
    em.setDepth(depth);
    return em;
  }

  _buildHUD() {
    const txtCfg = {
      fontSize: '22px', color: '#ffffff', fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 4
    };
    this.add.image(34, 32, 'coin').setScale(0.55).setDepth(20).setScrollFactor(0);
    this.scoreTxt = this.add.text(62, 20, '0', txtCfg).setDepth(20).setScrollFactor(0);

    this.speedTxt = this.add.text(W - 14, 14, 'x1.0', {
      fontSize: '16px', color: '#b2ebf2', fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 3
    }).setOrigin(1, 0).setDepth(20).setScrollFactor(0);

    // Two dots showing remaining jumps
    this.jumpDots = [];
    for (let i = 0; i < 2; i++) {
      this.jumpDots.push(
        this.add.circle(W/2 - 12 + i * 24, H - 28, 7, 0xffffff)
          .setDepth(20).setScrollFactor(0)
      );
    }
    this._refreshDots();

    // Fade-out hint
    const hint = this.add.text(W/2, H - 60,
      'SPACE / TAP = jump  •  Double jump available!', {
        fontSize: '14px', color: '#ffffff', fontFamily: 'Arial',
        stroke: '#000000', strokeThickness: 2
      }).setOrigin(0.5).setDepth(20).setScrollFactor(0);
    this.tweens.add({ targets: hint, alpha: 0, delay: 3500, duration: 1000,
      onComplete: () => hint.destroy() });
  }

  _refreshDots() {
    for (let i = 0; i < 2; i++) {
      const used = i >= (2 - this.jumpCount);
      this.jumpDots[i].setFillStyle(used ? 0x444444 : 0xffffff, used ? 0.45 : 1);
      this.jumpDots[i].setScale(used ? 0.6 : 1);
    }
  }

  // ── Jump ────────────────────────────────────────────────────
  tryJump() {
    if (this.isDead || this.jumpCount >= 2) return;

    const dbl = this.jumpCount === 1;
    if (dbl) {
      this.player.body.setVelocityY(-870);
      this.pBurst.setPosition(this.player.x, this.player.y + 28);
      this.pBurst.explode(14);
      this.tweens.add({
        targets: this.player, angle: 360, duration: 320, ease: 'Quad.easeOut',
        onComplete: () => this.player.setAngle(0)
      });
      this.sndJump.play({ detune: 500 });
    } else {
      this.player.body.setVelocityY(-1060);
      this.pDust.setPosition(this.player.x, GROUND_TOP);
      this.pDust.explode(7);
      this.sndJump.play({ detune: 0 });
    }

    this.jumpCount++;
    this._refreshDots();
    this.player.setTexture('player_jump');
  }

  // ── Spawners ────────────────────────────────────────────────
  _spawnEnemy() {
    const mult  = this.gameSpeed / 280;
    const types = ['bee', 'barnacle', 'worm', 'saw'];
    const wts   = [3, 3, 3, mult > 1.5 ? 5 : 1];
    const total = wts.reduce((a, b) => a + b, 0);
    let r = Math.random() * total, type = 'worm';
    for (let i = 0; i < types.length; i++) { r -= wts[i]; if (r <= 0) { type = types[i]; break; } }

    const flying = type === 'bee';
    const yPos   = flying
      ? GROUND_TOP - Phaser.Math.Between(70, 190)
      : GROUND_TOP - 30;

    const e = this.enemies.create(W + 90, yPos, type).setDepth(8).setScale(0.8);
    e.body.allowGravity = false;
    e.body.setVelocityX(-(this.gameSpeed + Phaser.Math.Between(0, 70)));
    e.body.setSize(42, 42);

    if (flying) {
      this.tweens.add({ targets: e, y: yPos - 28,
        duration: 700 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (type === 'saw') {
      this.tweens.add({ targets: e, angle: 360, duration: 500, repeat: -1 });
    }
  }

  _spawnItem() {
    const roll = Math.random();
    let key, pts, col;
    if      (roll < 0.50) { key = 'coin';      pts = 3;  col = 'gold';  }
    else if (roll < 0.75) { key = 'gem_blue';  pts = 5;  col = 'blue';  }
    else if (roll < 0.90) { key = 'gem_green'; pts = 10; col = 'green'; }
    else                  { key = 'gem_red';   pts = 20; col = 'red';   }

    const lift = key === 'gem_red'
      ? Phaser.Math.Between(100, 180)
      : Phaser.Math.Between(20, 80);
    const y = GROUND_TOP - 44 - lift;

    const it = this.items.create(W + 90, y, key).setDepth(9).setScale(0.65);
    it.body.allowGravity = false;
    it.body.setVelocityX(-this.gameSpeed);
    it.itemPts = pts;
    it.itemCol = col;

    this.tweens.add({ targets: it, y: y - 10,
      duration: 820 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    if (key !== 'coin') {
      this.tweens.add({ targets: it, alpha: { from: 1, to: 0.6 },
        duration: 380, yoyo: true, repeat: -1 });
    }
  }

  _spawnDeco() {
    const pool = ['bush', 'cactus', 'hill', 'spring', 'sign_exit', 'flag_green'];
    const key  = pool[Math.floor(Math.random() * pool.length)];
    const d    = this.add.image(W + 60, GROUND_TOP - 14, key)
      .setDepth(4).setScale(0.75 + Math.random() * 0.35);
    d._spd = this.gameSpeed;
    this.decoGroup.add(d);
  }

  // ── UI helpers ──────────────────────────────────────────────
  _popup(x, y, label, hexColor) {
    const t = this.add.text(x, y, label, {
      fontSize: '20px', color: hexColor, fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 3
    }).setDepth(30).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0,
      duration: 850, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  _addScore(n) {
    this.score += n;
    this.scoreTxt.setText(this.score);
    this.tweens.add({
      targets: this.scoreTxt, scaleX: 1.4, scaleY: 1.4, duration: 90, yoyo: true
    });
  }

  // ── Collision callbacks ──────────────────────────────────────
  _hitEnemy(player, enemy) {
    if (this.isDead) return;
    enemy.destroy();  // FIX: destroy immediately to prevent re-trigger
    this._die('enemy');
  }

  _grabItem(player, item) {
    if (this.isDead || !item.active) return;
    const col = item.itemCol;
    const pts = item.itemPts;
    const hexMap = { gold:'#ffd54f', blue:'#4fc3f7', green:'#66bb6a', red:'#ef5350' };
    const lblMap = { gold:'+3', blue:'+5', green:'+10', red:'+20 🔥' };

    this.pSparks[col].setPosition(item.x, item.y);
    this.pSparks[col].explode(10);
    this._popup(item.x, item.y - 22, lblMap[col], hexMap[col]);
    this.sndCoin.play({ detune: col === 'red' ? 600 : col === 'green' ? 250 : 0 });
    this._addScore(pts);

    item.destroy();
  }

  // ── Death sequence ───────────────────────────────────────────
  _die(cause) {
    if (this.isDead) return;
    this.isDead = true;

    this.sndHurt.play();
    this.physics.world.timeScale = 5;   // slow-mo
    this.tweens.timeScale = 0.2;

    if (cause === 'lava') {
      this.pFire.setPosition(this.player.x, this.player.y + 28);
      this.pFire.explode(22);
      this.player.setTint(0x4a1800);
    }

    this.cameras.main.shake(400, cause === 'enemy' ? 0.016 : 0.010);

    this.time.delayedCall(650, () => {
      this.physics.world.timeScale = 1;
      this.tweens.timeScale = 1;
      this.cameras.main.fade(450, 0, 0, 0, false, (_c, prog) => {
        if (prog === 1) this.scene.start('GameOver', { score: this.score });
      });
    });
  }

  // ── Main update loop ────────────────────────────────────────
  update(_time, delta) {
    if (this.isDead) return;
    const dt = delta / 1000;

    // ── Speed escalation (every 8 s) ──
    this.speedTimer += delta;
    if (this.speedTimer > 8000) {
      this.speedTimer = 0;
      this.gameSpeed  = Math.min(this.gameSpeed + 22, 640);
      this.speedTxt.setText('x' + (this.gameSpeed / 280).toFixed(1));
      this.tweens.add({ targets: this.speedTxt, alpha: { from: 0.1, to: 1 }, duration: 350 });
    }

    // ── Survival score (every 0.5 s) ──
    this.scoreTimer += delta;
    if (this.scoreTimer > 500) { this.scoreTimer = 0; this._addScore(1); }

    // ── Scroll ground ──
    // FIX: wrap distance = TILE_CNT * TILE_W so tiles never leave a gap
    const gWrap = this.TILE_CNT * this.TILE_W;
    for (const t of this.groundTiles) {
      t.x -= this.gameSpeed * dt;
      if (t.x < -this.TILE_W / 2) t.x += gWrap;
    }

    // ── Scroll lava ──
    const lWrap = (this.TILE_CNT + 3) * this.TILE_W;
    for (const t of this.lavaTiles) {
      t.x -= this.gameSpeed * dt * 1.08;
      if (t.x < -this.TILE_W / 2) t.x += lWrap;
    }

    // ── Parallax ──
    for (const m of this.bgMush) {
      m.x -= this.gameSpeed * dt * 0.28;
      if (m.x < -160) m.x += 5 * 260;
    }
    for (const c of this.bgCloud) {
      c.x -= this.gameSpeed * dt * 0.12;
      if (c.x < -160) c.x += 7 * 200;
    }

    // ── Ground collision (manual, no static body needed) ──
    // FIX: check body.bottom against GROUND_TOP for accurate landing
    const body    = this.player.body;
    const botY    = body.y + body.height;
    const onGnd   = botY >= GROUND_TOP && body.velocity.y >= 0;

    if (onGnd) {
      body.y = GROUND_TOP - body.height;
      body.setVelocityY(0);
      if (!this.isOnGround) {
        // Just landed
        this.jumpCount = 0;
        this._refreshDots();
        this.pDust.setPosition(this.player.x, GROUND_TOP);
        this.pDust.explode(5);
      }
    }
    this.isOnGround = onGnd;

    // ── Lava / fall death ──
    if (this.player.y > GROUND_TOP + 90) {
      this._die('lava');
      return;
    }

    // ── Space key ──
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) this.tryJump();

    // ── Player walk animation ──
    if (this.isOnGround) {
      this.walkTimer += delta;
      if (this.walkTimer > 160) {
        this.walkTimer = 0;
        this.walkFrame = 1 - this.walkFrame;
        this.player.setTexture(this.walkFrame === 0 ? 'player_walk_a' : 'player_walk_b');
      }
    } else {
      this.player.setTexture('player_jump');
    }

    // ── Decorations ──
    this.decoTimer += delta;
    if (this.decoTimer > 1800 + Math.random() * 1400) {
      this.decoTimer = 0;
      this._spawnDeco();
    }
    const decos = this.decoGroup.getChildren();
    for (let i = decos.length - 1; i >= 0; i--) {
      decos[i].x -= (decos[i]._spd || this.gameSpeed) * dt;
      if (decos[i].x < -80) decos[i].destroy();
    }

    // ── Enemy spawn ──
    const enemyInterval = Math.max(900, 2600 - (this.gameSpeed - 280) * 4);
    this.spawnTimer += delta;
    if (this.spawnTimer > enemyInterval) {
      this.spawnTimer = 0;
      this._spawnEnemy();
      if (this.gameSpeed > 420 && Math.random() < 0.28) {
        this.time.delayedCall(480, () => { if (!this.isDead) this._spawnEnemy(); });
      }
    }

    // ── Item spawn ──
    const itemInterval = Math.max(800, 1900 - (this.gameSpeed - 280) * 3);
    this.itemTimer += delta;
    if (this.itemTimer > itemInterval) {
      this.itemTimer = 0;
      this._spawnItem();
    }

    // ── Sync enemy speeds & clean off-screen ──
    const allE = this.enemies.getChildren();
    for (let i = allE.length - 1; i >= 0; i--) {
      const e = allE[i];
      if (!e.active) continue;
      if (e.x < -120) { e.destroy(); continue; }
      // Continuously update velocity so speed-ups are felt
      if (e.body.velocity.x > -50) e.body.setVelocityX(-this.gameSpeed);
    }

    const allI = this.items.getChildren();
    for (let i = allI.length - 1; i >= 0; i--) {
      if (allI[i].x < -120) allI[i].destroy();
    }

    // ── Overlap checks ──
    // FIX: pass callbacks as arrow-bound methods so `this` is always GameScene
    this.physics.overlap(
      this.player, this.enemies,
      (p, e) => this._hitEnemy(p, e), null, this
    );
    this.physics.overlap(
      this.player, this.items,
      (p, it) => this._grabItem(p, it), null, this
    );
  }
}

// ─── SCENE: GAME OVER ─────────────────────────────────────────
class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }

  init(data) {
    this.finalScore = data.score || 0;
  }

  create() {
    this.cameras.main.setBackgroundColor('#0d1b2a');
    this.add.rectangle(W/2, H/2, W, H, 0x000000, 0.72).setDepth(0);

    // Confetti burst
    const burst = this.add.particles(W/2, H/2 - 60, 'star', {
      speed: { min: 80, max: 320 }, angle: { min: 0, max: 360 },
      scale: { start: 0.36, end: 0 }, alpha: { start: 1, end: 0 },
      lifespan: 1100,
      tint: [COLORS.gold, COLORS.fire1, COLORS.blue, COLORS.green, COLORS.red],
      quantity: 1, emitting: false
    }).setDepth(5);
    burst.explode(38);

    // Panel
    this.add.rectangle(W/2, H/2, 440, 318, 0x1a237e, 0.95)
      .setStrokeStyle(3, 0x7986cb).setDepth(1);

    this.add.text(W/2, H/2 - 118, 'GAME OVER', {
      fontSize: '48px', color: '#ef5350', fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 6
    }).setOrigin(0.5).setDepth(2);

    this.add.text(W/2, H/2 - 44, `Score: ${this.finalScore}`, {
      fontSize: '28px', color: '#ffd54f', fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 4
    }).setOrigin(0.5).setDepth(2);

    // Hi-score
    let hi = this.finalScore;
    try {
      hi = Math.max(this.finalScore, +(localStorage.getItem('runner_hi') || 0));
      localStorage.setItem('runner_hi', hi);
    } catch (_) {}

    this.add.text(W/2, H/2 + 10, `Best: ${hi}`, {
      fontSize: '20px', color: '#b2ebf2', fontFamily: 'Arial',
      stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setDepth(2);

    // Button
    const btn = this.add.rectangle(W/2, H/2 + 84, 212, 56, 0x43a047)
      .setInteractive({ useHandCursor: true })
      .setStrokeStyle(2, 0x81c784).setDepth(2);

    const btnTxt = this.add.text(W/2, H/2 + 84, '▶  PLAY AGAIN', {
      fontSize: '20px', color: '#ffffff', fontFamily: 'Arial',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setDepth(3).setInteractive({ useHandCursor: true });

    const doRestart = () => {
      this.cameras.main.fade(280, 0, 0, 0);
      this.time.delayedCall(280, () => this.scene.start('Game'));
    };

    btn.on('pointerover',  () => btn.setFillStyle(0x2e7d32));
    btn.on('pointerout',   () => btn.setFillStyle(0x43a047));
    btn.on('pointerdown',  doRestart);
    // FIX: text sits on top of button and blocks its events – add listener to both
    btnTxt.on('pointerdown', doRestart);

    this.input.keyboard.once('keydown-SPACE', doRestart);

    this.add.text(W/2, H/2 + 130, 'or press SPACE', {
      fontSize: '13px', color: '#aaaaaa', fontFamily: 'Arial'
    }).setOrigin(0.5).setDepth(2);

    this.cameras.main.fadeIn(360);
  }
}

// ─── CONFIG & BOOT ────────────────────────────────────────────
const config = {
  type: Phaser.AUTO,
  width:  W,
  height: H,
  parent: 'game-container',
  backgroundColor: '#87ceeb',
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false }
    // NOTE: world gravity is set to 1400 inside GameScene.create()
  },
  scene: [BootScene, GameScene, GameOverScene]
};

const game = new Phaser.Game(config);
