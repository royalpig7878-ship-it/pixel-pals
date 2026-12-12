import Phaser from 'phaser';
import { SCENES, EVENTS, NEEDS_TICK_MS, AUTOSAVE_INTERVAL_MS, DEPTH } from '../config/constants.js';
import { DEBUG } from '../config/debug.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { RoomSystem } from '../systems/RoomSystem.js';
import { BehaviorSystem } from '../systems/BehaviorSystem.js';
import { dayPhaseFor, DAY_PHASES, formatDuration } from '../systems/TimeSystem.js';
import { Pet } from '../entities/Pet.js';
import { EggView } from '../entities/EggView.js';
import { roomList, roomWithAction } from '../systems/HomeNavigation.js';
import { pick } from '../core/Cancel.js';
import { dirtLevel, isTired } from '../systems/CareSystem.js';
import { sfx, music } from '../systems/sfx.js';

/**
 * The player's home. Owns the ONE Pet instance and swaps rooms around it (RoomSystem),
 * so the pet's identity and state never get duplicated per room. Gameplay state is read
 * from / written to GameState; this scene only presents it and routes input.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super(SCENES.HOME);
  }

  create() {
    if (!gameState.isLoaded) {
      this.scene.start(SCENES.MENU);
      return;
    }
    music('home');
    this.cameras.main.fadeIn(400, 26, 20, 35);
    this.phaseOverride = null;
    this.lastPetTap = 0;
    this.transitioning = false;
    this.modal = false;
    this.wand = null;
    this.bowlFood = null;

    // --- room: the view always shows the room the pet is in (ADR-14)
    this.rooms = new RoomSystem(this, Data);
    const roomId = this.startingRoom();
    gameState.setCurrentRoom(roomId);
    this.rooms.build(roomId, gameState.roomState(roomId));

    this.setupInput();
    this.createTapMarker();
    this.applyTimeOfDay();
    this.time.addEvent({ delay: 30_000, loop: true, callback: () => this.applyTimeOfDay() });

    // --- simulation & persistence
    this.time.addEvent({ delay: NEEDS_TICK_MS, loop: true, callback: () => gameState.update(Date.now()) });
    this.time.addEvent({ delay: AUTOSAVE_INTERVAL_MS, loop: true, callback: () => this.saveNow() });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shutdown());

    // Before hatching there is no pet yet: the home shows the egg instead (ADR-12).
    if (gameState.hasEgg) this.createEggMode();
    else this.createPetMode();
    this.scene.launch(SCENES.UI);
  }

  /** Which room to open on: where the pet was (a sleeping pet always wakes up in a room with a bed). */
  startingRoom() {
    const home = gameState.data.home;
    const valid = (id) => (Data.rooms[id] ? id : null);
    if (!gameState.pet) return valid(home.currentRoom) ?? roomList(Data.rooms)[0].id;
    const room = valid(gameState.pet.position.room) ?? valid(home.currentRoom) ?? roomList(Data.rooms)[0].id;
    if (gameState.pet.sleeping) return roomWithAction(Data.rooms, Data.furniture, 'nap', room) ?? room;
    return room;
  }

  createPetMode() {
    const roomId = this.rooms.current.id;
    // --- the pet (single persistent instance)
    const petState = gameState.pet;
    const start = petState.position.room === roomId
      ? this.rooms.clampToWalkable(petState.position.x, petState.position.y)
      : this.rooms.clampToWalkable(...this.rooms.current.def.spawn);
    this.pet = new Pet(this, {
      creature: gameState.creature,
      spriteDef: gameState.spriteDef,
      speed: this.petSpeed(),
      x: start.x,
      y: start.y,
      facing: petState.position.facing,
    });

    this.behavior = new BehaviorSystem(this, {
      pet: this.pet,
      rooms: this.rooms,
      getPhase: () => this.phase,
      hooks: {
        toggleLight: (f) => this.toggleLamp(f),
        passThroughDoor: (door, hop) => this.passThroughDoor(door, hop),
        toast: (text) => gameState.events.emit(EVENTS.TOAST, text, 2600),
        setLights: (on) => this.setLights(on),
        chooseFood: (t) => this.chooseFood(t),
        chooseGame: (t) => this.chooseGame(t),
        playMiniGame: (gameId) => this.playMiniGame(gameId),
        bowlRoom: () => this.bowlRoom(),
        showBowlFood: (bowl, foodId) => this.showBowlFood(bowl, foodId),
        startWand: () => this.startWand(),
        stopWand: () => this.stopWand(),
        wandPoint: () => (this.wand ? { x: this.wand.x, y: this.wand.y } : null),
        wandDone: () => !this.wand || this.wand.getData('done'),
      },
    });

    const ev = gameState.events;
    // the pet's look follows its care state (dirt, sickness, tiredness)
    const refreshCare = () => this.refreshCareVisuals();
    ev.on(EVENTS.NEEDS_CHANGED, refreshCare, this);
    ev.on(EVENTS.PET_CONDITION_CHANGED, refreshCare, this);
    refreshCare();
    ev.on(EVENTS.PET_STAGE_CHANGED, (change) => this.onStageChanged(change), this);
    // Phase 6: items used from the bag, trophies on the playroom shelf
    ev.on(EVENTS.USE_ITEM, (id) => this.useItem(id), this);
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, () => this.refreshTrophies(), this);
    ev.on(EVENTS.ROOM_CHANGED, () => this.refreshTrophies(), this);
    this.refreshTrophies();
    ev.on(EVENTS.GO_TO_ROOM, (id) => this.requestRoom(id), this);
    ev.on(EVENTS.DO_ACTIVITY, (activity) => this.requestActivity(activity), this);

    if (petState.sleeping) this.behavior.resumeSleep();
    this.behavior.start();
    this.time.delayedCall(700, () => this.greet());
  }

  // ------------------------------------------------------------------ rooms & travel
  requestRoom(roomId) {
    if (!this.pet || !Data.rooms[roomId]) return;
    if (roomId === this.rooms.current.id && !this.transitioning) {
      this.pet.showEmote('question', 900);
      return;
    }
    this.behavior.goToRoomCommand(roomId);
  }

  requestActivity(activity) {
    if (!this.pet) return;
    this.behavior.activityCommand(activity);
  }

  tween(config) {
    return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
  }

  /**
   * One hop of a journey (ADR-14): the door opens, the pet steps into the doorway and fades,
   * the camera fades, the room is rebuilt AROUND the same Pet instance, and the pet steps out
   * of the matching door in the next room. Never cancelled half-way (see BehaviorSystem).
   */
  async passThroughDoor(door, hop) {
    this.transitioning = true;
    this.setHover(null);
    const pet = this.pet;
    try {
      door.setState('open');
      sfx('door');
      pet.play('walk');
      await this.tween({ targets: pet, x: door.x, y: door.y + 6, duration: 340, ease: 'Sine.In' });
      await this.tween({ targets: pet, alpha: 0, duration: 160, onUpdate: () => pet.setAlpha(pet.alpha) });
      await new Promise((resolve) => {
        this.cameras.main.fadeOut(200, 26, 20, 35);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, resolve);
      });
      if (!this.sys.isActive() && !this.sys.isPaused()) return;

      this.rooms.build(hop.to, gameState.roomState(hop.to));
      gameState.setCurrentRoom(hop.to);
      this.applyTimeOfDay();
      const arrive = this.rooms.byUid(hop.arrive) ?? this.rooms.doorTo(hop.from);
      const out = arrive ? arrive.approachPoint() : this.rooms.clampToWalkable(...this.rooms.current.def.spawn);
      if (arrive) {
        arrive.setState('open');
        pet.setPosition(arrive.x, arrive.y + 6);
      } else {
        pet.setPosition(out.x, out.y);
      }
      gameState.setPetPosition(hop.to, out.x, out.y, pet.facing);
      this.cameras.main.fadeIn(220, 26, 20, 35);
      pet.play('walk');
      pet.alpha = 0;
      await this.tween({ targets: pet, alpha: 1, duration: 160, onUpdate: () => pet.setAlpha(pet.alpha) });
      const p = this.rooms.clampToWalkable(out.x, out.y + 4);
      await this.tween({ targets: pet, x: p.x, y: p.y, duration: 340, ease: 'Sine.Out' });
      pet.play('idle');
      arrive?.setState('closed');
    } finally {
      pet.setAlpha(1);
      this.transitioning = false;
    }
  }

  // ------------------------------------------------------------------ egg phase
  createEggMode() {
    const [x, y] = this.rooms.current.def.eggSpot ?? this.rooms.current.def.spawn;
    this.egg = new EggView(this, { eggDef: gameState.eggDef, x, y });
    this.hatching = false;
    this.refreshEgg();
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshEgg() });
    this.time.delayedCall(700, () => this.greetEgg());
  }

  refreshEgg() {
    const status = gameState.eggStatus(Date.now());
    if (!status || !this.egg) return;
    const wasReady = this.egg.ready;
    this.egg.setProgress(status);
    if (status.ready && !wasReady && this.eggGreeted) {
      gameState.events.emit(EVENTS.TOAST, 'Your egg is ready to hatch! Tap it.', 4000);
    }
  }

  greetEgg() {
    this.eggGreeted = true;
    const flags = gameState.data.flags;
    const toast = (text, ms) => gameState.events.emit(EVENTS.TOAST, text, ms);
    const name = gameState.eggDef.name;
    if (this.egg.ready) {
      toast(`The ${name} is ready to hatch! Tap it.`, 4500);
    } else if (flags.justGotEgg) {
      flags.justGotEgg = false;
      toast(`Your ${name} is snug in its nest. Tap it to keep it warm!`, 5000);
    } else {
      toast(`Welcome back! The ${name} is still incubating.`, 3500);
    }
  }

  onEggTapped() {
    if (!this.egg || this.hatching) return;
    if (this.egg.ready) return this.startHatch();
    const gained = gameState.warmEgg(Date.now());
    this.egg.warmFx(gained);
    this.refreshEgg();
    if (gained === 0 && !this.warmCapToastShown) {
      this.warmCapToastShown = true;
      gameState.events.emit(EVENTS.TOAST, "It's toasty already. Now it just needs time.", 2600);
    }
  }

  /** Hand over to the hatching overlay; Home and the HUD pause underneath it. */
  startHatch() {
    this.hatching = true;
    gameState.save();
    this.scene.pause(SCENES.UI);
    this.scene.setVisible(false, SCENES.UI);
    this.scene.pause();
    this.scene.launch(SCENES.HATCH, {
      eggType: gameState.egg.type,
      creatureId: gameState.egg.creatureId,
      from: { x: this.egg.x, y: this.egg.y - 3 },
    });
    this.egg.sprite.setVisible(false);
    this.egg.emote.setVisible(false);
  }

  get phase() {
    return this.phaseOverride ?? dayPhaseFor(new Date());
  }

  applyTimeOfDay() {
    const lampOn = gameState.roomState(this.rooms.current.id).lampOn !== false;
    this.rooms.applyLighting(this.phase, { lampOn });
  }

  /** Turn the current room's lights on/off. Returns true if it changed anything. */
  setLights(on) {
    const state = gameState.roomState(this.rooms.current.id);
    const was = state.lampOn !== false;
    if (was === on) return false;
    state.lampOn = on;
    this.applyTimeOfDay();
    return true;
  }

  /** Walk speed: creature x personality x growth stage. */
  petSpeed() {
    return gameState.creature.baseStats.walkSpeed * gameState.personality.walkSpeedMultiplier * (gameState.stageDef?.walkSpeed ?? 1);
  }

  // ------------------------------------------------------------------ growing up (Phase 5)
  /**
   * The pet grew into a new stage (or evolved): a short glow-and-sparkle moment, then the new
   * sheet. Runs as an uninterruptible behaviour command so the pet stands still for it.
   */
  onStageChanged({ to, form }) {
    if (!this.pet || !this.behavior) return;
    const run = async (t) => {
      const pet = this.pet;
      if (gameState.pet.sleeping) {
        // asleep: just swap quietly, it will wake up bigger
        pet.setLook(gameState.spriteDef, this.petSpeed());
        return;
      }
      pet.play('idle');
      pet.showEmote('sparkle', 1600);
      gameState.events.emit(EVENTS.TOAST, form ? `${gameState.pet.name} is evolving...!` : `${gameState.pet.name} is growing...!`, 2200);
      for (let i = 0; i < 6; i++) {
        pet.sprite.setTintFill(0xffffff);
        await new Promise((r) => this.time.delayedCall(110 + i * 15, r));
        pet.sprite.clearTint();
        await new Promise((r) => this.time.delayedCall(140 - i * 10, r));
      }
      pet.burst('sparkle', 8, { spread: 14, rise: 18, delayStep: 40 });
      pet.burst('star', 4, { spread: 12, rise: 22, delayStep: 70 });
      pet.setLook(gameState.spriteDef, this.petSpeed());
      this.refreshCareVisuals();
      this.cameras.main.flash(240, 255, 250, 230);
      await new Promise((r) => this.time.delayedCall(250, r));
      await pet.playOnce('happy');
      pet.play('idle');
      const name = gameState.pet.name;
      const label = gameState.evo.stages[to]?.label ?? to;
      gameState.events.emit(EVENTS.TOAST, form ? `${name} evolved into a ${gameState.formName}!` : `${name} is now ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.toLowerCase()}!`, 4200);
      await new Promise((r) => this.time.delayedCall(1200, r));
    };
    this.behavior.command(run, { uninterruptible: true });
  }

  // ------------------------------------------------------------------ care (Phase 4)
  refreshCareVisuals() {
    if (!this.pet || !gameState.pet) return;
    const cfg = gameState.content.needs;
    const needs = gameState.pet.needs;
    const sick = gameState.isSick;
    this.pet.setCareState({
      dirt: dirtLevel(needs.hygiene, cfg),
      sick,
      tired: isTired(needs, cfg),
      speedMultiplier: (sick ? cfg.sickness.walkSpeedMultiplier : 1) * (isTired(needs, cfg) ? 0.85 : 1),
    });
  }

  /** Ask the UI for a food; resolves with a food id or null (also null if the pet is interrupted). */
  chooseFood(token) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (id) => {
        if (done) return;
        done = true;
        off();
        resolve(id);
      };
      const off = token.onCancel(() => {
        gameState.events.emit(EVENTS.FOOD_MENU, null);
        finish(null);
      });
      gameState.events.emit(EVENTS.FOOD_MENU, { resolve: finish });
    });
  }

  /** Ask the UI for a mini-game at the arcade; resolves with a game id or null. */
  chooseGame(token) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (id) => {
        if (done) return;
        done = true;
        off();
        resolve(id);
      };
      const off = token.onCancel(() => {
        gameState.events.emit(EVENTS.GAMES_MENU, null);
        finish(null);
      });
      gameState.events.emit(EVENTS.GAMES_MENU, { resolve: finish });
    });
  }

  /** Run a mini-game over the paused home. Resolves with the results (null if quit). */
  playMiniGame(gameId) {
    return new Promise((resolve) => {
      this.saveNow();
      this.scene.pause(SCENES.UI);
      this.scene.setVisible(false, SCENES.UI);
      this.scene.pause();
      gameState.events.once(EVENTS.MINIGAME_DONE, (result) => {
        music('home');
        this.scene.resume();
        this.scene.resume(SCENES.UI);
        this.scene.setVisible(true, SCENES.UI);
        this.cameras.main.fadeIn(250, 26, 20, 35);
        resolve(result);
      });
      this.scene.launch(SCENES.MINIGAME, { gameId });
    });
  }

  /** The room with the food bowl (where meals from the bag are served). */
  bowlRoom() {
    for (const [id, room] of Object.entries(Data.rooms)) {
      if (room.furniture.some((p) => Data.furniture[p.id]?.actions?.eat?.select === 'food')) return id;
    }
    return null;
  }

  /** An item chosen in the bag: food goes in the bowl, the rest is used on the spot. */
  useItem(id) {
    if (!this.pet || !this.behavior) return;
    const def = gameState.itemDef(id);
    if (def?.kind === 'food') this.behavior.feedCommand(id);
    else this.behavior.itemCommand(id);
  }

  /** The playroom's trophy shelf fills up as achievements are unlocked. */
  refreshTrophies() {
    const count = Object.keys(gameState.player.achievements ?? {}).length;
    for (const f of this.rooms?.furniture ?? []) {
      const steps = f.def.trophyStates;
      if (!steps) continue;
      let state = steps[0][1];
      for (const [min, name] of steps) if (count >= min) state = name;
      f.setState(state);
    }
  }

  /** Show (or clear) the chosen food in the bowl. */
  showBowlFood(bowl, foodId) {
    this.bowlFood?.destroy();
    this.bowlFood = null;
    if (!foodId || !bowl) return;
    const def = gameState.itemDef(foodId);
    this.bowlFood = this.add.image(Math.round(bowl.x), Math.round(bowl.y) - 7, 'food', def.icon)
      .setOrigin(0.5, 1).setScale(0.75).setDepth(bowl.sprite.depth + 0.5);
  }

  /** Play-together: a feather wand that follows the pointer / arrow keys (see BehaviorSystem.playTogether). */
  startWand() {
    this.stopWand();
    const p = this.pet;
    this.wand = this.add.image(Math.round(p.x + p.facing * 40), Math.round(p.y - 30), 'feather_wand')
      .setOrigin(0.3, 0.35).setDepth(DEPTH.FX);
    this.wandWiggle = this.tweens.add({ targets: this.wand, angle: { from: -8, to: 8 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.setHover(null);
    gameState.events.emit(EVENTS.WAND_MODE, true);
  }

  stopWand() {
    if (!this.wand) return;
    this.wandWiggle?.stop();
    this.wand.destroy();
    this.wand = null;
    gameState.events.emit(EVENTS.WAND_MODE, false);
  }

  moveWand(x, y) {
    if (!this.wand) return;
    const b = this.rooms.walkable;
    this.wand.setPosition(Phaser.Math.Clamp(Math.round(x), b.x1, b.x2), Phaser.Math.Clamp(Math.round(y), 60, b.y2 - 6));
  }

  toggleLamp() {
    if (this.transitioning) return;
    sfx('switch');
    const state = gameState.roomState(this.rooms.current.id);
    state.lampOn = state.lampOn === false;
    this.applyTimeOfDay();
  }

  greet() {
    const name = gameState.pet.name;
    const flags = gameState.data.flags;
    const toast = (text, ms) => gameState.events.emit(EVENTS.TOAST, text, ms);
    if (flags.justHatched || flags.justAdopted) {
      flags.justHatched = false;
      flags.justAdopted = false;
      this.pet.play('happy');
      this.pet.burst('heart', 3);
      toast(`Welcome home, ${name}! Tap the floor to walk, tap ${name} to pet.`, 5200);
      return;
    }
    const report = gameState.lastOfflineReport;
    if (report && report.awaySeconds > 120) {
      const away = formatDuration(report.awaySeconds * 1000);
      const msg = report.sleeping ? `You were away ${away}. ${name} is fast asleep.` : `You were away ${away}. ${name} missed you!`;
      toast(msg, 4500);
      if (!report.sleeping) {
        this.pet.showEmote('heart', 1800);
        this.pet.burst('heart', 2);
      }
    } else {
      toast(`Welcome back! ${name} is happy to see you.`, 3200);
    }
  }

  // ------------------------------------------------------------------ input
  setupInput() {
    const floorTop = this.rooms.current.def.surfaces.floor.top;
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer) => {
      if (this.wand && !this.blocked) this.moveWand(pointer.worldX, pointer.worldY);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer, over) => {
      if (this.scene.isPaused() || this.blocked) return;
      if (this.wand) {
        this.moveWand(pointer.worldX, pointer.worldY);
        return;
      }
      const target = over[0];
      if (target?.getData('kind') === 'egg') return this.onEggTapped();
      if (target?.getData('kind') === 'pet') return this.onPetTapped();
      const furniture = target?.getData('furniture');
      if (furniture) return this.onFurnitureTapped(furniture);
      if (pointer.worldY >= floorTop) this.onFloorTapped(pointer.worldX, pointer.worldY);
    });
    this.input.on(Phaser.Input.Events.GAMEOBJECT_OVER, (_, obj) => this.setHover(obj.getData('furniture') ?? null));
    this.input.on(Phaser.Input.Events.GAMEOBJECT_OUT, (_, obj) => {
      if (this.hovered && obj.getData('furniture') === this.hovered) this.setHover(null);
    });

    // (Esc / P pause keys are owned by the UIScene, which keeps running while this scene is paused.)
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E');
    const endWand = () => {
      if (!this.wand) return false;
      this.wand.setData('done', true);
      return true;
    };
    this.keys.SPACE.on('down', () => !this.blocked && !endWand() && (this.egg ? this.onEggTapped() : this.onPetTapped()));
    this.keys.E.on('down', () => !this.blocked && !endWand() && (this.egg ? this.onEggTapped() : this.interactNearest()));
    // 1-4: go to a room (in menu order)
    const rooms = roomList(Data.rooms);
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].slice(0, rooms.length).forEach((name, i) => {
      this.input.keyboard.addKey(name).on('down', () => !this.blocked && this.requestRoom(rooms[i].id));
    });
    gameState.events.on(EVENTS.UI_MODAL, (open) => { this.modal = open; if (open) this.setHover(null); }, this);

    if (DEBUG) this.setupDebugKeys();

    this.hoverPointer = this.add.image(0, 0, 'pointer').setDepth(DEPTH.FX).setVisible(false);
  }

  /** World input is ignored while a popup menu is open or a door transition is running. */
  get blocked() {
    return this.modal || this.transitioning;
  }

  setHover(furniture) {
    if (this.blocked && furniture) return;
    this.hovered = furniture;
    this.hoverTween?.stop();
    if (!furniture || furniture.layer === 'decal') {
      this.hoverPointer.setVisible(false);
      return;
    }
    const top = furniture.topCenter;
    const y = Math.max(6, top.y - 6);
    this.hoverPointer.setPosition(Math.round(top.x), y).setVisible(true);
    this.hoverTween = this.tweens.add({ targets: this.hoverPointer, y: y - 3, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  createTapMarker() {
    this.tapMarker = this.add.image(0, 0, 'fx', frameIndex('fx', 'dust')).setDepth(DEPTH.FLOOR_DECAL + 1).setVisible(false);
  }

  onFloorTapped(x, y) {
    const p = this.rooms.clampToWalkable(x, y);
    this.tapMarker.setPosition(p.x, p.y).setVisible(true).setAlpha(1).setScale(1);
    this.tweens.killTweensOf(this.tapMarker);
    this.tweens.add({ targets: this.tapMarker, alpha: 0, scale: 2, duration: 500, onComplete: () => this.tapMarker.setVisible(false) });
    if (!this.pet) return;
    if (gameState.pet.sleeping) return this.behavior.wakeCommand();
    this.behavior.walkCommand(p.x, p.y);
  }

  onPetTapped() {
    if (!this.pet) return;
    const now = this.time.now;
    if (now - this.lastPetTap < 600) return;
    this.lastPetTap = now;
    if (gameState.pet.sleeping) this.behavior.wakeCommand();
    else this.behavior.petCommand();
  }

  onFurnitureTapped(f) {
    if (!this.pet) {
      // Egg phase: the lamp still works, doors stay shut, everything else just jiggles.
      if (f.def.category === 'light') this.toggleLamp(f);
      else if (f.door) gameState.events.emit(EVENTS.TOAST, 'Stay close to your egg for now.', 2200);
      else f.wobble();
      return;
    }
    if (f.door) return this.requestRoom(f.door.to);
    if (f.knocked) return this.tidyUp(f);
    if (f.def.category === 'light') return this.behavior.furnitureCommand(f); // lamp switch: instant
    if (gameState.pet.sleeping && this.behavior.onBed === f) return this.behavior.wakeCommand();
    this.behavior.furnitureCommand(f);
  }

  /** The player stands a knocked-over plant back up. */
  tidyUp(f) {
    f.setKnocked(false);
    sfx('tidy');
    const state = gameState.roomState(this.rooms.current.id);
    if (state.objects[f.uid]) delete state.objects[f.uid].knocked;
    this.pet.showEmote(pick(['question', 'dots']), 1000);
    gameState.events.emit(EVENTS.TOAST, `You put the ${f.def.name.toLowerCase()} back. ${gameState.pet.name} looks innocent.`, 2600);
  }

  interactNearest() {
    let best = null;
    let bestDist = 48;
    for (const f of this.rooms.furniture) {
      if (!f.primaryAction) continue;
      const ap = f.approachPoint(this.pet.x);
      const d = Phaser.Math.Distance.Between(ap.x, ap.y, this.pet.x, this.pet.y);
      if (d < bestDist) { best = f; bestDist = d; }
    }
    if (best) this.onFurnitureTapped(best);
    else this.pet.showEmote('question', 900);
  }

  setupDebugKeys() {
    const k = this.input.keyboard.addKeys('T,L,R,F,H,G');
    // G: grow up to the next stage (moves the birth time back)
    k.G.on('down', () => {
      const pet = gameState.pet;
      if (!pet) return;
      const stages = gameState.creature.growthStages;
      const next = stages[stages.findIndex((g) => g.stage === pet.stage) + 1];
      if (!next) return gameState.events.emit(EVENTS.TOAST, 'Debug: already fully grown', 1500);
      const hours = next.minAgeHours - (Date.now() - pet.bornAt) / 3_600_000 + 0.01;
      gameState.agePet(Math.max(0, hours));
    });
    k.H.on('down', () => {
      if (!this.egg) return;
      gameState.debugFinishEgg(Date.now());
      this.refreshEgg();
    });
    k.T.on('down', () => {
      const i = this.phaseOverride ? DAY_PHASES.indexOf(this.phaseOverride) : -1;
      this.phaseOverride = i + 1 < DAY_PHASES.length ? DAY_PHASES[i + 1] : null;
      this.applyTimeOfDay();
      gameState.events.emit(EVENTS.DEBUG_TIME_PHASE, this.phase, !!this.phaseOverride);
    });
    k.L.on('down', () => gameState.pet && gameState.adjustNeeds({ hunger: -20, happiness: -20, energy: -20, hygiene: -20, affection: -10 }, 'debug'));
    k.R.on('down', () => gameState.pet && gameState.adjustNeeds({ hunger: 100, happiness: 100, energy: 100, hygiene: 100, health: 100, affection: 100 }, 'debug'));
    k.F.on('down', () => {
      gameState.timeScale = gameState.timeScale === 1 ? 60 : gameState.timeScale === 60 ? 600 : 1;
      gameState.events.emit(EVENTS.TOAST, `Debug: needs time x${gameState.timeScale}`, 1500);
    });
  }

  update(time, delta) {
    if (this.egg) return this.egg.update(delta);
    if (!this.pet) return;
    if (this.blocked) {
      this.pet.update(delta);
      return;
    }
    const k = this.keys;
    const vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (this.wand) {
      if (vx || vy) this.moveWand(this.wand.x + vx * delta * 0.14, this.wand.y + vy * delta * 0.1);
    } else if (gameState.pet.sleeping && (vx || vy)) {
      if (time - this.lastPetTap > 1500) { this.lastPetTap = time; this.behavior.wakeCommand(); }
    } else {
      this.behavior.setManualInput(vx, vy, time);
    }
    this.pet.update(delta);
  }

  saveNow() {
    if (!gameState.isLoaded) return;
    // (egg phase: nothing positional to record, but warmth/pats still need saving)
    if (this.pet && !this.behavior.onBed && !this.behavior.onFurniture && !this.transitioning) gameState.setPetPosition(this.rooms.current.id, this.pet.x, this.pet.y, this.pet.facing);
    gameState.save();
  }

  shutdown() {
    this.saveNow();
    if (this.pet) this.pet.destroyed = true; // sprites are already gone at this point
    this.behavior?.stop();
    this.stopWand();
    this.bowlFood?.destroy();
    this.bowlFood = null;
    this.pet?.destroy();
    this.egg?.destroy();
    this.rooms?.destroy();
    this.pet = null;
    this.egg = null;
    this.behavior = null;
    this.rooms = null;
    gameState.events.offContext(this);
  }
}
