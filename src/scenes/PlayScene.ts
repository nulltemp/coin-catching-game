import Phaser from "phaser";
import {
  CENTER_X,
  COIN_SPAWN_MARGIN,
  COIN_SPAWN_Y,
  FONT_FAMILY,
  GAME_HEIGHT,
  GAME_WIDTH,
  HIGH_SCORE_Y,
  HUD_MARGIN,
  PLAYER_SPEED,
  PLAYER_Y,
  SCENE_PLAY,
  SCENE_RESULT,
  SCENE_TITLE,
  TIME_LIMIT,
} from "../constants";
import { coinInitialVelocity, levelAt, spawnDelay } from "../difficulty";
import { loadHighScore, saveHighScore, settleHighScore } from "../highScore";
import { announce } from "../announce";
import { track } from "../analytics";
import { gameEndEvent, gameStartEvent } from "../analyticsEvents";
import { currentLanguage, t } from "../i18n";
import { latestPressed } from "../pointers";
import type { ResultData } from "./ResultScene";

export interface PlayData {
  // true ならスタート画面（TitleScene）を重ねて待ち、false ならすぐ始める（リスタート時）
  showTitle?: boolean;
}

// プレイ画面：プレイヤー・コイン・HUD とゲームの進行を持つ。
// スタート画面（TitleScene）と結果画面（ResultScene）はこのシーンの上に重ねて表示する
export class PlayScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerBody!: Phaser.Physics.Arcade.Body;
  private coins!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private scoreText!: Phaser.GameObjects.Text;
  private highScoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private spawnEvent?: Phaser.Time.TimerEvent;
  private countdownEvent?: Phaser.Time.TimerEvent;

  private score = 0;
  private highScore = loadHighScore();
  private level = 1;
  private remainingTime = TIME_LIMIT;
  private isPlaying = false;
  // ページを開いてから何回目のプレイか。create（リスタート）ではリセットしない（GA4 のリトライ率用、#26）
  private playNumber = 0;
  private startedAt = 0;

  constructor() {
    super(SCENE_PLAY);
  }

  preload() {
    this.load.image("player", "assets/player.png");
    this.load.image("coin", "assets/coin.png");
  }

  create(data: PlayData) {
    // index.html の「読み込み中」の表示を消す（リスタート時は既に無い）
    document.getElementById("loading")?.remove();

    // 状態のリセット（scene.restart() での再実行に対応）
    this.score = 0;
    this.remainingTime = TIME_LIMIT;
    this.level = 1;
    // 別のタブで更新されたハイスコアを HUD に出すため、リスタートや言語の切り替えのたびに読み直す（#102）
    this.highScore = Math.max(this.highScore, loadHighScore());
    this.setPlaying(false);

    // プレイヤーの作成
    this.player = this.physics.add.sprite(CENTER_X, PLAYER_Y, "player");
    this.playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    this.playerBody.setCollideWorldBounds(true);
    this.playerBody.allowGravity = false;
    this.playerBody.setImmovable(true);

    // コインのグループ作成
    this.coins = this.physics.add.group();

    // スコア表示
    this.scoreText = this.add.text(HUD_MARGIN, HUD_MARGIN, "", {
      fontFamily: FONT_FAMILY,
      fontSize: "32px",
      color: "#fff",
    });

    // ハイスコア表示
    this.highScoreText = this.add.text(HUD_MARGIN, HIGH_SCORE_Y, "", {
      fontFamily: FONT_FAMILY,
      fontSize: "24px",
      color: "#ff0",
    });

    // 制限時間表示（右端から16pxの位置に右揃えで配置し、桁数が変わっても見切れないようにする）
    this.timerText = this.add
      .text(GAME_WIDTH - HUD_MARGIN, HUD_MARGIN, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "32px",
        color: "#fff",
      })
      .setOrigin(1, 0);

    // レベル表示
    this.levelText = this.add
      .text(CENTER_X, HUD_MARGIN, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "32px",
        color: "#0ff",
      })
      .setOrigin(0.5, 0);

    this.refreshHud();

    // カーソルキーの割り当て
    this.cursors = this.input.keyboard!.createCursorKeys();

    // プレイヤーとコインの衝突判定
    this.physics.add.overlap(this.player, this.coins, this.collectCoin, undefined, this);

    if (data.showTitle === false) {
      this.startGame();
    } else {
      this.scene.launch(SCENE_TITLE);
    }
  }

  // HUD の文言を現在の言語と値で書き直す（言語の切り替え時にも呼ぶ）
  refreshHud() {
    this.scoreText.setText(t.score(this.score));
    this.highScoreText.setText(t.highScore(this.highScore));
    this.timerText.setText(t.time(this.remainingTime));
    this.levelText.setText(t.level(this.level));
  }

  // プレイ中はフッターのリンク（プライバシーポリシー）を誤タップしないよう、body のクラスで隠す（src/style.css）
  private setPlaying(value: boolean) {
    this.isPlaying = value;
    document.body.classList.toggle("is-playing", value);
  }

  startGame() {
    this.setPlaying(true);
    this.playNumber += 1;
    this.startedAt = this.time.now;
    track(gameStartEvent(this.playNumber, currentLanguage()));
    // 開始だけを読み上げる（毎秒の残り時間は読み上げると操作の邪魔になるので伝えない、#81）
    announce(t.announceStart(this.remainingTime));

    // コインを生成するタイマー（レベルに応じて間隔が変わるので毎回スケジュールし直す）
    this.scheduleSpawn();

    // 制限時間をカウントダウンするタイマーイベント
    this.countdownEvent = this.time.addEvent({
      delay: 1000,
      callback: () => {
        this.remainingTime -= 1;
        this.timerText.setText(t.time(this.remainingTime));
        if (this.remainingTime <= 0) {
          this.endGame();
        } else {
          this.updateLevel();
        }
      },
      loop: true,
    });
  }

  private scheduleSpawn() {
    this.spawnEvent = this.time.delayedCall(spawnDelay(this.level), () => {
      this.generateCoin();
      this.scheduleSpawn();
    });
  }

  private updateLevel() {
    const newLevel = levelAt(TIME_LIMIT - this.remainingTime);
    if (newLevel !== this.level) {
      this.level = newLevel;
      this.levelText.setText(t.level(this.level));
    }
  }

  private endGame() {
    if (!this.isPlaying) return;
    this.setPlaying(false);

    this.spawnEvent?.remove();
    this.countdownEvent?.remove();
    this.physics.pause();

    // 別のタブで更新されたハイスコアを消さないよう、保存値を読み直してから比べる（#102）
    const settled = settleHighScore(this.score, this.highScore, loadHighScore());
    const { isNewRecord } = settled;
    this.highScore = settled.highScore;
    if (isNewRecord) saveHighScore(this.highScore);
    this.highScoreText.setText(t.highScore(this.highScore));

    track(
      gameEndEvent({
        playNumber: this.playNumber,
        score: this.score,
        level: this.level,
        isNewRecord,
        durationMs: this.time.now - this.startedAt,
      })
    );

    const result: ResultData = { score: this.score, highScore: this.highScore, isNewRecord };
    this.scene.launch(SCENE_RESULT, result);
  }

  update() {
    if (!this.isPlaying) return;

    // プレイヤーの移動（キーボード優先、なければタッチ／マウスの位置へ追従。
    // 2 本の指で触れているときは、あとから触れたほうを優先する、#112）
    const pointer = latestPressed(this.input.manager.pointers);
    if (this.cursors.left.isDown) {
      this.playerBody.setVelocityX(-PLAYER_SPEED);
    } else if (this.cursors.right.isDown) {
      this.playerBody.setVelocityX(PLAYER_SPEED);
    } else if (pointer) {
      const dx = pointer.worldX - this.player.x;
      this.playerBody.setVelocityX(Phaser.Math.Clamp(dx * 10, -PLAYER_SPEED, PLAYER_SPEED));
    } else {
      this.playerBody.setVelocityX(0);
    }

    // 画面下部に到達したコインを削除
    const coinArray = this.coins.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (let i = coinArray.length - 1; i >= 0; i--) {
      const coin = coinArray[i];
      if (coin.y > GAME_HEIGHT) {
        coin.destroy(); // 画面外に出たら削除（タイマーが次を生成するのでここでは生成しない）
      }
    }
  }

  private generateCoin() {
    const x = Phaser.Math.Between(COIN_SPAWN_MARGIN, GAME_WIDTH - COIN_SPAWN_MARGIN); // ランダムなX座標
    const coin = this.coins.create(x, COIN_SPAWN_Y, "coin") as Phaser.Physics.Arcade.Sprite;
    const coinBody = coin.body as Phaser.Physics.Arcade.Body;
    coinBody.setCollideWorldBounds(false);
    coinBody.setVelocityY(coinInitialVelocity(this.level));
  }

  private collectCoin(
    _player: Phaser.Types.Physics.Arcade.GameObjectWithBody | Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | Phaser.Tilemaps.Tile,
    coinObj: Phaser.Types.Physics.Arcade.GameObjectWithBody | Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | Phaser.Tilemaps.Tile
  ) {
    const coin = coinObj as Phaser.Physics.Arcade.Sprite;
    coin.destroy();
    this.score += 1;
    this.scoreText.setText(t.score(this.score));
    // キャッチ時の補充はしない（うまいプレイヤーほどコインが増え、レベルによる出現間隔の調整が効かなくなるため、#7）
  }
}
