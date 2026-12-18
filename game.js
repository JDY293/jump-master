(() => {
  'use strict';

  const GAME_WIDTH = 450;
  const GAME_HEIGHT = 800;
  const BEST_KEY = 'jump_master_best_score_v1';

  const PHYSICS = {
    gravityY: 1180,
    jumpVelocity: -640,
    moveSpeed: 315,
    playerRadius: 24,
    platformHeight: 20,
    initialGap: 92,
    maxGap: 142
  };

  // 안전하게 localStorage 읽기/쓰기
  function loadBestScore() {
    try {
      const raw = window.localStorage.getItem(BEST_KEY);
      const parsed = Number.parseInt(raw || '0', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(Math.max(0, Math.floor(value))));
    } catch (_) {
      // 모바일 시크릿 모드 등 저장소 차단 환경 무시
    }
  }

  // UI 요소 참조
  const ui = {
    hud: document.getElementById('hud'),
    scoreValue: document.getElementById('score-value'),
    bestValue: document.getElementById('best-value'),
    titleOverlay: document.getElementById('title-overlay'),
    titleBestValue: document.getElementById('title-best-value'),
    startBtn: document.getElementById('start-btn'),
    gameoverOverlay: document.getElementById('gameover-overlay'),
    finalScoreValue: document.getElementById('final-score-value'),
    finalBestValue: document.getElementById('final-best-value'),
    restartBtn: document.getElementById('restart-btn')
  };

  let bestScore = loadBestScore();
  let gameInstance = null;

  function syncBestUI() {
    if (ui.bestValue) ui.bestValue.textContent = String(bestScore);
    if (ui.titleBestValue) ui.titleBestValue.textContent = String(bestScore);
    if (ui.finalBestValue) ui.finalBestValue.textContent = String(bestScore);
  }

  syncBestUI();

  class JumpMasterScene extends Phaser.Scene {
    constructor() {
      super({ key: 'JumpMasterScene' });
      this.isPlaying = false;
      this.score = 0;
      this.highestY = 0;
      this.startY = 640;
      this.highestPlatformY = 0;
      this.touchLeft = false;
      this.touchRight = false;
      this.bgGraphics = null;
      this.particles = [];
      this.platformPoolTextures = ['platform_mint', 'platform_peach', 'platform_sky', 'platform_lilac'];
      this.activePointers = new Map();
      this.lavaY = GAME_HEIGHT + 120;
      this.lavaSpeed = 55;
      this.lavaGraphics = null;
    }

    create() {
      this.cameras.main.setBackgroundColor('#6366f1');
      this.createProceduralTextures();

      // 고정 배경 (카메라 스크롤 영향 없음)
      this.bgGraphics = this.add.graphics().setScrollFactor(0).setDepth(-20);
      this.drawDynamicBackground(0);

      // 은은한 배경 파티클
      this.particles = [];
      for (let i = 0; i < 24; i++) {
        const p = this.add.circle(
          Phaser.Math.Between(10, GAME_WIDTH - 10),
          Phaser.Math.Between(10, GAME_HEIGHT - 10),
          Phaser.Math.Between(2, 5),
          0xffffff,
          Phaser.Math.FloatBetween(0.12, 0.35)
        );
        p.setScrollFactor(0).setDepth(-10);
        p.setData('speedY', Phaser.Math.FloatBetween(8, 22));
        this.particles.push(p);
      }

      // 월드 물리 경계: 좌우/상단/하단은 직접 제어
      this.physics.world.setBounds(0, -1000000, GAME_WIDTH, 1002000);
      this.physics.world.setBoundsCollision(false, false, false, false);

      this.platforms = this.physics.add.group({
        allowGravity: false,
        immovable: true
      });

      this.player = null;
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys({
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D
      });

      this.setupTouchInput();
      this.lavaGraphics = this.add.graphics().setDepth(15);
      this.prepareDemoWorld();
    }

    createProceduralTextures() {
      if (!this.textures.exists('jelly_player')) {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // 바닥 그림자
        g.fillStyle(0x1e1b4b, 0.18);
        g.fillEllipse(44, 74, 54, 14);
        // 젤리 외곽 베이스
        g.fillStyle(0x6d28d9, 1);
        g.fillRoundedRect(14, 14, 60, 58, 28);
        // 중간 바디 그라데이션 느낌
        g.fillStyle(0x8b5cf6, 1);
        g.fillRoundedRect(16, 15, 56, 50, 26);
        // 상단 밝은 광택층
        g.fillStyle(0xa78bfa, 0.85);
        g.fillEllipse(44, 29, 44, 24);
        // 좌상단 유리 하이라이트
        g.fillStyle(0xffffff, 0.65);
        g.fillEllipse(31, 24, 16, 9);
        g.fillStyle(0xffffff, 0.45);
        g.fillCircle(25, 34, 3.5);
        // 볼터치
        g.fillStyle(0xf472b6, 0.65);
        g.fillEllipse(27, 49, 11, 6);
        g.fillEllipse(61, 49, 11, 6);
        // 눈
        g.fillStyle(0x1e1b4b, 1);
        g.fillCircle(34, 41, 5.2);
        g.fillCircle(54, 41, 5.2);
        // 눈 하이라이트
        g.fillStyle(0xffffff, 1);
        g.fillCircle(35.8, 39.2, 2);
        g.fillCircle(55.8, 39.2, 2);
        // 미소
        g.lineStyle(2.8, 0x1e1b4b, 1);
        g.beginPath();
        g.arc(44, 47, 6.5, 0.2, Math.PI - 0.2, false);
        g.strokePath();
        g.generateTexture('jelly_player', 88, 88);
        g.destroy();
      }

      const palettes = [
        { key: 'platform_mint', base: 0x6ee7b7, side: 0x10b981, top: 0xd1fae5 },
        { key: 'platform_peach', base: 0xfdba74, side: 0xf97316, top: 0xffedd5 },
        { key: 'platform_sky', base: 0x7dd3fc, side: 0x0ea5e9, top: 0xe0f2fe },
        { key: 'platform_lilac', base: 0xd8b4fe, side: 0xa855f7, top: 0xf3e8ff }
      ];

      palettes.forEach((pal) => {
        if (this.textures.exists(pal.key)) return;
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // 드롭 그림자
        g.fillStyle(0x0f172a, 0.2);
        g.fillRoundedRect(4, 10, 112, 20, 10);
        // 입체 하단 면
        g.fillStyle(pal.side, 1);
        g.fillRoundedRect(2, 6, 116, 20, 10);
        // 상단 본체
        g.fillStyle(pal.base, 1);
        g.fillRoundedRect(2, 2, 116, 18, 9);
        // 하이라이트 라인
        g.fillStyle(pal.top, 0.85);
        g.fillRoundedRect(10, 4, 100, 6, 3);
        g.generateTexture(pal.key, 120, 32);
        g.destroy();
      });
    }

    drawDynamicBackground(altitudeScore) {
      if (!this.bgGraphics) return;
      // 고도에 따라 낮(파스텔 스카이) → 노을(인디고/코랄) → 밤하늘(딥 네이비)로 부드럽게 전환
      const t = Phaser.Math.Clamp(altitudeScore / 2200, 0, 1);
      const topColor = this.lerpHex(0x6366f1, 0x0f172a, t);
      const bottomColor = this.lerpHex(0xf0abfc, 0x312e81, t);

      this.bgGraphics.clear();
      this.bgGraphics.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
      this.bgGraphics.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      // 깊이감 있는 은은한 원형 오라
      this.bgGraphics.fillStyle(0xffffff, 0.08);
      this.bgGraphics.fillCircle(90, 160, 70);
      this.bgGraphics.fillCircle(360, 290, 95);
      this.bgGraphics.fillCircle(170, 610, 110);
    }

    lerpHex(c1, c2, t) {
      const r1 = (c1 >> 16) & 255;
      const g1 = (c1 >> 8) & 255;
      const b1 = c1 & 255;
      const r2 = (c2 >> 16) & 255;
      const g2 = (c2 >> 8) & 255;
      const b2 = c2 & 255;
      const r = Math.round(r1 + (r2 - r1) * t);
      const g = Math.round(g1 + (g2 - g1) * t);
      const b = Math.round(b1 + (b2 - b1) * t);
      return (r << 16) | (g << 8) | b;
    }

    setupTouchInput() {
      const updateDirections = () => {
        let left = false;
        let right = false;
        this.activePointers.forEach((xPos) => {
          if (xPos < this.scale.width * 0.5) {
            left = true;
          } else {
            right = true;
          }
        });
        this.touchLeft = left;
        this.touchRight = right;
      };

      this.input.on('pointerdown', (pointer) => {
        if (!this.isPlaying) return;
        this.activePointers.set(pointer.id, pointer.x);
        updateDirections();
      });

      this.input.on('pointermove', (pointer) => {
        if (!this.isPlaying || !this.activePointers.has(pointer.id)) return;
        this.activePointers.set(pointer.id, pointer.x);
        updateDirections();
      });

      const releasePointer = (pointer) => {
        this.activePointers.delete(pointer.id);
        updateDirections();
      };

      this.input.on('pointerup', releasePointer);
      this.input.on('pointerupoutside', releasePointer);
      this.input.on('pointercancel', releasePointer);
    }

    prepareDemoWorld() {
      this.isPlaying = false;
      this.resetObjects();
      this.spawnInitialPlatforms();
      this.spawnPlayer();
      if (this.player) {
        this.player.body.allowGravity = false;
        this.tweens.add({
          targets: this.player,
          y: this.player.y - 18,
          duration: 750,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
    }

    startNewGame() {
      this.isPlaying = true;
      this.score = 0;
      this.startY = 640;
      this.highestY = this.startY;
      this.touchLeft = false;
      this.touchRight = false;
      this.activePointers.clear();

      this.tweens.killAll();
      this.resetObjects();
      this.spawnInitialPlatforms();
      this.spawnPlayer();

      this.cameras.main.scrollY = 0;
      this.lavaY = this.startY + 260;
      this.lavaSpeed = 55;
      if (this.lavaGraphics) this.lavaGraphics.clear();

      this.drawDynamicBackground(0);
      this.updateHUD();

      ui.titleOverlay.classList.add('hidden');
      ui.gameoverOverlay.classList.add('hidden');
      ui.hud.classList.remove('hidden');

      if (this.player) {
        this.player.body.allowGravity = true;
        this.player.body.setVelocityY(PHYSICS.jumpVelocity);
        this.playJumpSquash();
      }
    }

    resetObjects() {
      if (this.platforms) {
        this.platforms.clear(true, true);
      }
      if (this.player) {
        this.player.destroy();
        this.player = null;
      }
    }

    spawnPlayer() {
      this.player = this.physics.add.sprite(GAME_WIDTH / 2, this.startY, 'jelly_player');
      this.player.setDepth(10);
      this.player.setScale(0.9);
      this.player.body.setSize(44, 44);
      this.player.body.setOffset(22, 24);
      this.player.body.setGravityY(PHYSICS.gravityY);
      this.player.body.checkCollision.up = false;
      this.player.body.checkCollision.left = false;
      this.player.body.checkCollision.right = false;
      this.player.body.checkCollision.down = true;
    }

    spawnInitialPlatforms() {
      // 시작 바로 아래 안전 발판
      this.createPlatform(GAME_WIDTH / 2, this.startY + 46, 136, 'platform_mint');
      this.highestPlatformY = this.startY + 46;

      // 상단으로 발판 미리 생성
      while (this.highestPlatformY > -260) {
        this.spawnNextPlatform();
      }
    }

    createPlatform(x, y, width, textureKey) {
      const key = textureKey || this.pickPlatformTexture();
      const plat = this.platforms.create(x, y, key);
      plat.setDepth(2);
      const scaleX = width / 120;
      plat.setScale(scaleX, 1);
      plat.refreshBody();
      plat.body.setSize(width - 6, PHYSICS.platformHeight - 4);
      plat.body.setOffset((120 - (width - 6)) / 2, 2);
      plat.body.checkCollision.up = true;
      plat.body.checkCollision.down = false;
      plat.body.checkCollision.left = false;
      plat.body.checkCollision.right = false;
      plat.setData('width', width);
      return plat;
    }

    pickPlatformTexture() {
      const tier = Math.min(Math.floor(this.score / 250), this.platformPoolTextures.length - 1);
      const idx = Phaser.Math.Between(0, tier);
      return this.platformPoolTextures[idx];
    }

    spawnNextPlatform() {
      const difficulty = Phaser.Math.Clamp(this.score / 1800, 0, 1);
      const minGap = Phaser.Math.Linear(74, 108, difficulty);
      const maxGap = Phaser.Math.Linear(PHYSICS.initialGap, PHYSICS.maxGap, difficulty);
      const gap = Phaser.Math.Between(Math.round(minGap), Math.round(maxGap));

      const width = Math.round(Phaser.Math.Linear(112, 76, difficulty));
      const margin = Math.max(width / 2 + 12, 56);
      const x = Phaser.Math.Between(margin, GAME_WIDTH - margin);
      const y = this.highestPlatformY - gap;

      this.createPlatform(x, y, width);
      this.highestPlatformY = y;
    }

    playJumpSquash() {
      if (!this.player) return;
      this.tweens.killTweensOf(this.player);
      this.player.setScale(1.06, 0.72);
      this.tweens.add({
        targets: this.player,
        scaleX: 0.82,
        scaleY: 1.06,
        duration: 140,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (!this.player) return;
          this.tweens.add({
            targets: this.player,
            scaleX: 0.9,
            scaleY: 0.9,
            duration: 180,
            ease: 'Back.easeOut'
          });
        }
      });
    }

    updateHUD() {
      if (ui.scoreValue) ui.scoreValue.textContent = String(this.score);
      if (ui.bestValue) ui.bestValue.textContent = String(bestScore);
    }

    triggerGameOver() {
      if (!this.isPlaying) return;
      this.isPlaying = false;
      this.touchLeft = false;
      this.touchRight = false;
      this.activePointers.clear();

      if (this.score > bestScore) {
        bestScore = this.score;
        saveBestScore(bestScore);
      }
      syncBestUI();
      if (ui.finalScoreValue) ui.finalScoreValue.textContent = String(this.score);
      ui.hud.classList.add('hidden');
      ui.gameoverOverlay.classList.remove('hidden');
    }

    update(_, delta) {
      const dt = Math.min(delta, 50) / 1000;

      // 배경 파티클 부드러운 이동
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.y += p.getData('speedY') * dt;
        if (p.y > GAME_HEIGHT + 12) {
          p.y = -12;
          p.x = Phaser.Math.Between(10, GAME_WIDTH - 10);
        }
      }

      if (!this.isPlaying || !this.player || !this.player.body) return;

      // 입력 계산 (모바일 터치 우선 + PC 키보드 보조)
      let dir = 0;
      if (this.touchLeft || this.cursors.left.isDown || this.wasd.left.isDown) dir -= 1;
      if (this.touchRight || this.cursors.right.isDown || this.wasd.right.isDown) dir += 1;
      this.player.body.setVelocityX(dir * PHYSICS.moveSpeed);

      // 화면 좌우 래핑
      if (this.player.x < -16) {
        this.player.x = GAME_WIDTH + 16;
      } else if (this.player.x > GAME_WIDTH + 16) {
        this.player.x = -16;
      }

      // 발판 단방향 충돌 판정 (하강 중일 때만 발판 위에서 착지)
      if (this.player.body.velocity.y > 0) {
        const playerBottom = this.player.body.bottom;
        const playerLeft = this.player.body.left;
        const playerRight = this.player.body.right;

        const list = this.platforms.getChildren();
        for (let i = 0; i < list.length; i++) {
          const plat = list[i];
          if (!plat.active || !plat.body) continue;

          const platTop = plat.body.top;
          const platLeft = plat.body.left;
          const platRight = plat.body.right;

          const horizontallyOverlapping = playerRight > platLeft + 4 && playerLeft < platRight - 4;
          const verticallyLanding = playerBottom >= platTop && playerBottom <= platTop + 26;

          if (horizontallyOverlapping && verticallyLanding) {
            this.player.y -= playerBottom - platTop;
            this.player.body.setVelocityY(PHYSICS.jumpVelocity);
            this.playJumpSquash();
            break;
          }
        }
      }

      // 카메라 상승 추적 (내려오지 않음)
      const targetScrollY = this.player.y - GAME_HEIGHT * 0.45;
      if (targetScrollY < this.cameras.main.scrollY) {
        this.cameras.main.scrollY = Phaser.Math.Linear(this.cameras.main.scrollY, targetScrollY, 0.16);
      }

      // 점수 계산 (최고 높이 기준, 감소 방지)
      if (this.player.y < this.highestY) {
        this.highestY = this.player.y;
        const newScore = Math.floor((this.startY - this.highestY) / 10);
        if (newScore > this.score) {
          this.score = newScore;
          if (this.score > bestScore) {
            bestScore = this.score;
            saveBestScore(bestScore);
          }
          this.updateHUD();
          this.drawDynamicBackground(this.score);
        }
      }

      // 위쪽 발판 자동 생성
      while (this.highestPlatformY > this.cameras.main.scrollY - 220) {
        this.spawnNextPlatform();
      }

      // 화면 아래로 사라진 발판 제거
      const removeY = this.cameras.main.scrollY + GAME_HEIGHT + 80;
      const children = this.platforms.getChildren();
      for (let i = children.length - 1; i >= 0; i--) {
        if (children[i].y > removeY) {
          children[i].destroy();
        }
      }

            // 올라오는 바닥(위험선) 업데이트
      const speedBoost = Math.min(this.score * 0.06, 95);
      this.lavaSpeed = 55 + speedBoost;
      this.lavaY -= this.lavaSpeed * dt;

      const maxLagY = this.cameras.main.scrollY + GAME_HEIGHT + 140;
      if (this.lavaY > maxLagY) {
        this.lavaY = maxLagY;
      }

      if (this.lavaGraphics) {
        this.lavaGraphics.clear();
        const topLineY = this.lavaY;
        const fillHeight = Math.max(0, this.cameras.main.scrollY + GAME_HEIGHT + 120 - topLineY);

        if (fillHeight > 0) {
          this.lavaGraphics.fillStyle(0xf43f5e, 0.42);
          this.lavaGraphics.fillRect(0, topLineY, GAME_WIDTH, fillHeight);
          this.lavaGraphics.fillStyle(0xfda4af, 0.9);
          this.lavaGraphics.fillRect(0, topLineY, GAME_WIDTH, 6);
        }
      }

      // 게임 오버 판정 (낙하 또는 올라오는 바닥에 닿음)
      if (
        this.player.y > this.cameras.main.scrollY + GAME_HEIGHT + 60 ||
        this.player.body.bottom >= this.lavaY
      ) {
        this.triggerGameOver();
      }
    }
  }

  const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#6366f1',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { y: 0 },
        debug: false
      }
    },
    scene: [JumpMasterScene]
  };

  function bootGame() {
    if (typeof Phaser === 'undefined') {
      alert('Phaser 3 엔진을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 열어주세요.');
      return;
    }

    gameInstance = new Phaser.Game(config);

    const handleStart = () => {
      const scene = gameInstance.scene.getScene('JumpMasterScene');
      if (scene) {
        scene.startNewGame();
      }
    };

    ui.startBtn.addEventListener('click', handleStart);
    ui.restartBtn.addEventListener('click', handleStart);

    // 화면 크기/회전 변경 시 정상 리사이즈
    window.addEventListener('resize', () => {
      if (gameInstance && gameInstance.scale) {
        gameInstance.scale.refresh();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootGame);
  } else {
    bootGame();
  }
})();
