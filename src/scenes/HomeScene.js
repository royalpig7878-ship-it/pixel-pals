import Phaser from 'phaser';
import { SCENES, EVENTS, NEEDS_TICK_MS, AUTOSAVE_INTERVAL_MS, DEPTH, COLORS } from '../config/constants.js';
import { DEBUG } from '../config/debug.js';
import { Data, frameIndex } from '../data/index.js';
import { gameState } from '../core/GameState.js';
import { RoomSystem } from '../systems/RoomSystem.js';
import { WeatherView } from '../entities/WeatherView.js';
import { BehaviorSystem } from '../systems/BehaviorSystem.js';
import { dayPhaseFor, DAY_PHASES, formatDuration } from '../systems/TimeSystem.js';
import { Pet } from '../entities/Pet.js';
import { EggView } from '../entities/EggView.js';
import { Companion, openSpot } from '../entities/Companion.js';
import { roomList, roomWithAction, findRoute } from '../systems/HomeNavigation.js';
import { pick, CancelToken } from '../core/Cancel.js';
import { dirtLevel, isTired } from '../systems/CareSystem.js';
import { sfx, music, ambience } from '../systems/sfx.js';
import { ensureSheets, hasSheet, orBaby } from '../systems/CreatureSheets.js';
import { registerSheetAnimations } from '../systems/AnimationSystem.js';
import { composePhoto, memoryStyle } from '../systems/PhotoSystem.js';
import { soundscapeFor, stepSound } from '../systems/soundscape.js';
import { findAction } from '../systems/LayoutSystem.js';
import { DecorMode } from '../systems/DecorMode.js';
import { RoomCamera } from '../systems/RoomCamera.js';
import { view } from '../config/view.js';
import { PixelText } from '../ui/PixelText.js';
import { NineSlice } from '../ui/NineSlice.js';
import { HomeActivityViews } from './HomeActivityViews.js';
import { HomeCollectionViews } from './HomeCollectionViews.js';
import { HomeEventViews } from './HomeEventViews.js';
import { HomeHandViews } from './HomeHandViews.js';

const WAND_LIFT = 44; // game pixels between a finger and the feather it holds

/**
 * The player's home. Owns the ONE Pet instance the player is with and swaps rooms around it
 * (RoomSystem), so the pet's identity and state never get duplicated per room. The other pets
 * that are in the room on screen are Companions: they come and go with the room (ADR-40). Gameplay state is read
 * from / written to GameState; this scene only presents it and routes input.
 */
export class HomeScene extends Phaser.Scene {
  constructor() {
    super(SCENES.HOME);
  }

  /** The pet's own sprite sheet (only the babies are loaded with the game). */
  preload() {
    const def = gameState.isLoaded && gameState.pet ? gameState.spriteDef : null;
    if (def && !hasSheet(this, def)) this.load.spritesheet(def.key, def.url, { frameWidth: def.frameWidth, frameHeight: def.frameHeight });
  }

  create() {
    if (!gameState.isLoaded) {
      this.scene.start(SCENES.MENU);
      return;
    }
    this.positionSet = false;
    if (gameState.pet && hasSheet(this, gameState.spriteDef)) registerSheetAnimations(this.anims, gameState.spriteDef, gameState.creature.animations);
    this.cameras.main.fadeIn(400, 26, 20, 35);
    this.roomView = new RoomCamera(this); // what part of the room is on the screen
    this.phaseOverride = null;
    this.lastPetTap = 0;
    this.transitioning = false;
    this.modal = false;
    this.wand = null;
    this.resetHands();
    this.bowlFood = null;
    this.decor = null; // DecorMode while the player rearranges the room
    this.decorOpening = false;
    this.posing = false;
    this.companions = [];
    this.switching = false;
    this.dying = false;
    this.gain = this.gainTimer = this.useLabel = null; // (what furniture does: see showUse / noteGain)
    this.petUid = null; // whose position this.pet shows
    this.eggTold = false;

    // --- room: the view always shows the room the pet is in (ADR-14)
    this.rooms = new RoomSystem(this, Data.furniture, () => gameState.rooms);
    const roomId = this.startingRoom();
    gameState.setCurrentRoom(roomId);
    this.rooms.build(roomId, gameState.roomState(roomId));

    this.setupInput();
    this.createTapMarker();
    this.weatherView = new WeatherView(this);
    this.applyTimeOfDay();
    this.time.addEvent({ delay: 30_000, loop: true, callback: () => this.applyTimeOfDay() });

    // --- simulation & persistence
    this.time.addEvent({ delay: NEEDS_TICK_MS, loop: true, callback: () => gameState.update(Date.now()) });
    this.time.addEvent({ delay: AUTOSAVE_INTERVAL_MS, loop: true, callback: () => this.saveNow() });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shutdown());

    // Before the first egg hatches there is no pet yet: the home shows the egg instead (ADR-12).
    if (gameState.eggOnly) this.createEggMode();
    else this.createPetMode();
    this.scene.launch(SCENES.UI);
  }

  /** Which room to open on: where the pet was (a sleeping pet always wakes up in a room with a bed). */
  startingRoom() {
    const home = gameState.data.home;
    const valid = (id) => (Data.rooms[id] ? id : null);
    if (!gameState.pet) return valid(home.currentRoom) ?? roomList(Data.rooms)[0].id;
    const room = valid(gameState.pet.position.room) ?? valid(home.currentRoom) ?? roomList(Data.rooms)[0].id;
    if (gameState.pet.sleeping) return roomWithAction(gameState.rooms, Data.furniture, 'nap', room) ?? room;
    return room;
  }

  createPetMode() {
    const roomId = this.rooms.current.id;
    // --- the pet (single persistent instance)
    const petState = gameState.pet;
    this.petUid = petState.uid;
    const start = petState.position.room === roomId && petState.position.x != null
      ? this.rooms.clampToWalkable(petState.position.x, petState.position.y)
      : this.rooms.clampToWalkable(...this.rooms.current.def.spawn);
    this.pet = new Pet(this, {
      creature: gameState.creature,
      spriteDef: orBaby(this, gameState.spriteDef, gameState.creature),
      speed: this.petSpeed(),
      x: start.x,
      y: start.y,
      facing: petState.position.facing,
    });

    this.roomView.snap(start.x);
    this.pet.setOutfit(gameState.outfit);
    this.pet.setPetLook(gameState.pet.look);
    this.pet.onStep = () => this.footstep();

    this.behavior = new BehaviorSystem(this, {
      pet: this.pet,
      rooms: this.rooms,
      getPhase: () => this.phase,
      hooks: {
        toggleLight: (f) => this.toggleLamp(f),
        passThroughDoor: (door, hop) => this.passThroughDoor(door, hop),
        toast: (text) => gameState.events.emit(EVENTS.TOAST, text, 2600),
        setLights: (on) => this.setLights(on),
        chooseFood: (t) => this.ask(EVENTS.FOOD_MENU, t),
        chooseGame: (t) => this.ask(EVENTS.GAMES_MENU, t),
        ask: (event, t, info) => this.ask(event, t, info),
        newEgg: () => this.showNewEgg(),
        find: (action) => findAction(gameState.rooms, Data.furniture, action, this.rooms.current.id),
        standUp: (f) => this.standUp(f),
        playMiniGame: (gameId, contest) => this.playMiniGame(gameId, contest),
        bowlRoom: () => this.bowlRoom(),
        showBowlFood: (bowl, foodId) => this.showBowlFood(bowl, foodId),
        startWand: () => this.startWand(),
        stopWand: () => this.stopWand(),
        wandPoint: () => (this.wand ? { x: this.wand.x, y: this.wand.y } : null),
        wandDone: () => !this.wand || this.wand.getData('done'),
        ...this.activityHooks(),
        ...this.eventHooks(),
        ...this.handHooks(),
      },
    });

    const ev = gameState.events;
    // the pet's look follows its care state (dirt, sickness, tiredness)
    const refreshCare = () => this.refreshCareVisuals();
    ev.on(EVENTS.NEEDS_CHANGED, refreshCare, this);
    ev.on(EVENTS.NEEDS_CHANGED, (needs, before, reason) => this.noteGain(needs, before, reason), this);
    ev.on(EVENTS.PET_CONDITION_CHANGED, refreshCare, this);
    refreshCare();
    ev.on(EVENTS.PET_STAGE_CHANGED, (change) => this.onStageChanged(change), this);
    ev.on(EVENTS.FAMILY_MOVED, (move) => this.onFamilyMoved(move), this);
    ev.on(EVENTS.SWITCH_PET, (uid) => this.switchTo(uid), this);
    ev.on(EVENTS.PET_DIED, (grave) => this.onPetDied(grave), this);
    ev.on(EVENTS.DEATH_SEEN, () => this.afterDeath(), this);
    // Phase 6: items used from the bag, trophies on the playroom shelf
    ev.on(EVENTS.USE_ITEM, (id) => this.useItem(id), this);
    ev.on(EVENTS.ACHIEVEMENT_UNLOCKED, () => this.refreshTrophies(), this);
    ev.on(EVENTS.ROOM_CHANGED, () => this.refreshTrophies(), this);
    this.refreshTrophies();
    ev.on(EVENTS.MEMORY_ADDED, (mem) => this.onMemory(mem), this);
    ev.on(EVENTS.BOND_LEVEL, (e) => this.onBondLevel(e), this);
    ev.on(EVENTS.TAKE_PHOTO, () => this.takePhoto(), this);
    ev.on(EVENTS.OUTFIT_CHANGED, (outfit) => {
      this.pet.setOutfit(outfit);
      for (const c of this.companions) c.view.setOutfit(c.record.outfit); // (it may have been on another head)
    }, this);
    ev.on(EVENTS.GARDEN_CHANGED, () => this.rooms.garden?.refresh(), this);
    ev.on(EVENTS.PRINTS_CHANGED, (id) => id === this.rooms.current.id && this.rooms.refreshPrints(), this);
    ev.on(EVENTS.GO_TO_ROOM, (id) => this.requestRoom(id), this);
    ev.on(EVENTS.DECOR_OPEN, () => (this.decor ? this.closeDecor() : this.openDecor()), this);
    ev.on(EVENTS.DO_ACTIVITY, (activity) => this.requestActivity(activity), this);
    this.wireActivities();
    this.wireCollections();
    this.wireEvents();

    // big days that happened on the way here (hatching, a birthday while away)
    const fresh = gameState.data.memories.filter((m) => !m.photo && m.pet === petState.uid && Date.now() - m.at < 120_000 && memoryStyle(Data.memories, m.type).photo);
    this.time.delayedCall(1200, () => fresh.forEach((m) => this.photograph(m.type, m)));

    this.buildCompany();
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshEgg() });

    if (petState.sleeping) this.behavior.resumeSleep();
    this.behavior.start();
    this.time.delayedCall(700, () => this.greet());
  }

  // ------------------------------------------------------------------ the other pets & the nest (ADR-40)
  /** The room was (re)built: the nest if it stands here, and the pets that are here. */
  buildCompany() {
    this.clearCompany();
    const { id } = this.rooms.current;
    if (gameState.egg && gameState.eggRoom === id) this.createEgg({ showTime: true });
    for (const record of gameState.companions(id)) this.addCompanion(record);
  }

  clearCompany() {
    for (const c of this.companions) c.destroy();
    this.companions = [];
    this.egg?.destroy();
    this.egg = null;
  }

  async addCompanion(record, door = null) {
    const room = this.rooms.current;
    await ensureSheets(this, [gameState.spriteOf(record)], gameState.creatureOf(record));
    // the room may have changed while the picture was loading
    if (!this.pet || this.rooms?.current !== room || this.decor || this.switching) return;
    if (record.position.room !== room.id || record === gameState.pet || this.companions.some((c) => c.uid === record.uid)) return;
    const { x, y } = record.position;
    let at = x == null ? null : this.rooms.clampToWalkable(x, y);
    if (!at || this.crowded(at)) at = openSpot(this.rooms, at ? { near: at, radius: 90 } : {}, (p) => this.crowded(p));
    const c = new Companion(this, { record, rooms: this.rooms, ...at, getPhase: () => this.phase, others: (me) => this.friendsOf(me) });
    this.companions.push(c);
    if (door) c.enter(door);
  }

  crowded({ x, y }) {
    return [this.pet, ...this.companions.map((c) => c.view)].some((v) => Math.abs(v.x - x) < 34 && Math.abs(v.y - y) < 16);
  }

  /** Who a companion can go and see: the player's pet unless it is busy, and the others. */
  friendsOf(me) {
    const b = this.behavior;
    const free = !!this.pet && !b.onBed && !b.onFurniture && !this.wand && !this.toss && !this.transitioning && this.pet.depthOverride === null && !gameState.pet.sleeping;
    return [{ view: this.pet, uid: null, free }, ...this.companions.filter((c) => c !== me).map((c) => ({ view: c.view, uid: c.uid, free: !c.napping && c.view.alpha === 1 }))];
  }

  /** One of the others walked into this room, or out of it. */
  onFamilyMoved({ pet, from, to }) {
    if (!this.pet || this.decor || this.transitioning) return;
    const here = this.rooms.current.id;
    const doorFor = (other) => {
      const hop = other && findRoute(gameState.rooms, here, other)?.[0];
      return (hop && this.rooms.byUid(hop.exit)) ?? pick(this.rooms.doors);
    };
    if (from === here) {
      const c = this.companions.find((o) => o.uid === pet.uid);
      c?.leave(doorFor(to)).then(() => { this.companions = this.companions.filter((o) => o !== c); });
    } else if (to === here) {
      this.addCompanion(pet, doorFor(from));
    }
  }

  onFriendTapped(uid) {
    const c = this.companions.find((o) => o.uid === uid);
    if (!c || c.view.alpha < 1) return;
    c.hello();
    gameState.events.emit(EVENTS.HELLO, { pet: c.record, ...this.roomView.toScreen({ x: c.view.x, y: c.view.y - c.view.height }) });
  }

  /** The player wants to be with another pet: a short fade, and the home opens where that pet is. */
  switchTo(uid) {
    if (!this.pet || this.switching || this.decorOpening || uid === gameState.pet.uid || !gameState.petByUid(uid)) return;
    if (this.transitioning) return this.time.delayedCall(200, () => this.switchTo(uid)); // (half-way through a door)
    if (this.decor) this.closeDecor();
    this.switching = true;
    this.cameras.main.fadeOut(220, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.savePosition();
      gameState.data.flags.justSwitched = true;
      for (const c of this.companions) c.destroy(); // (writes down where they were)
      this.companions = [];
      gameState.switchPet(uid);
      this.scene.stop(SCENES.UI);
      this.scene.restart();
    });
  }

  /** An egg went into the nest from the bag (the mystery egg, ADR-51): go and see it. */
  showNewEgg() {
    if (!this.pet || this.switching) return;
    if (this.decor) this.closeDecor();
    this.switching = true;
    this.cameras.main.fadeOut(300, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      gameState.data.flags.justGotEgg = true;
      for (const c of this.companions) c.destroy(); // (writes down where they were)
      this.companions = [];
      // the pet waits beside the nest
      const room = gameState.eggRoom, spot = Data.rooms[room]?.eggSpot;
      if (spot) {
        gameState.setPetPosition(room, spot[0] - 34, spot[1] + 4, 1);
        this.positionSet = true; // (shutting down must not write the old spot back)
      }
      gameState.save();
      this.scene.stop(SCENES.UI);
      this.scene.restart();
    });
  }

  // ------------------------------------------------------------------ a pet dies (ADR-43)
  /** Ill too long: the pet lies down and fades away; the UI says what happened. */
  onPetDied(grave) {
    if (!this.pet || this.dying || grave.uid !== this.petUid) return;
    this.dying = true;
    this.switching = true; // (no input, no more commands)
    if (this.decor) this.closeDecor();
    this.stopWand();
    this.behavior.stop();
    this.pet.stopMotion(false);
    this.pet.play('sleep');
    this.pet.sprite.setTint(0xb8b0c4);
    this.tweens.add({ targets: this.pet, alpha: 0, delay: 1200, duration: 2400, onUpdate: () => this.pet?.setAlpha(this.pet.alpha) });
  }

  /** The player read the message: be with the next pet, the egg in its nest, or choose a new egg. */
  afterDeath() {
    if (!this.dying) return;
    this.cameras.main.fadeOut(400, 26, 20, 35);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      for (const c of this.companions) c.destroy(); // (writes down where they were)
      this.companions = [];
      this.scene.stop(SCENES.UI);
      if (gameState.pet || gameState.egg) {
        gameState.data.flags.afterLoss = !!gameState.pet;
        this.scene.restart();
      } else this.scene.start(SCENES.EGG_SELECT, { family: true, from: SCENES.MENU });
    });
  }

  onGraveTapped(grave) {
    const days = Math.max(1, Math.round((grave.diedAt - grave.bornAt) / 86_400_000));
    gameState.events.emit(EVENTS.TOAST, `${grave.name} the ${grave.form}. ${days === 1 ? 'One day' : `${days} days`} with you. Rest well, ${grave.name}.`, 4200);
    if (this.pet && !this.blocked) this.pet.showEmote('dots', 1600);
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

      this.clearCompany();
      this.rooms.build(hop.to, gameState.roomState(hop.to));
      gameState.setCurrentRoom(hop.to);
      this.buildCompany();
      this.time.delayedCall(Phaser.Math.Between(1800, 4200), () => {
        if (this.pet && this.rooms.current.id === hop.to) gameState.followPet(hop.from, hop.to);
      });
      this.applyTimeOfDay();
      const arrive = this.rooms.byUid(hop.arrive) ?? this.rooms.doorTo(hop.from);
      const out = arrive ? arrive.approachPoint() : this.rooms.clampToWalkable(...this.rooms.current.def.spawn);
      if (arrive) {
        arrive.setState('open');
        pet.setPosition(arrive.x, arrive.y + 6);
      } else {
        pet.setPosition(out.x, out.y);
      }
      this.roomView.snap(out.x);
      gameState.setPetPosition(hop.to, out.x, out.y, pet.facing);
      this.cameras.main.fadeIn(220, 26, 20, 35);
      pet.play('walk');
      pet.alpha = 0;
      await this.tween({ targets: pet, alpha: 1, duration: 160, onUpdate: () => pet.setAlpha(pet.alpha) });
      const p = this.rooms.clampToWalkable(out.x, out.y + 4);
      this.arrived(p);
      await this.tween({ targets: pet, x: p.x, y: p.y, duration: 340, ease: 'Sine.Out' });
      pet.play('idle');
      arrive?.setState('closed');
    } finally {
      pet.setAlpha(1);
      this.transitioning = false;
    }
  }

  /** The pet stepped into another room: first time outside, or muddy paws on a clean floor. */
  arrived(p) {
    const name = gameState.pet.name;
    if (this.rooms.current.def.outdoor) {
      if (!gameState.hasMemory('first_garden')) gameState.addMemory('first_garden', `${name} went out into the garden for the first time.`);
      return;
    }
    const steps = [[-3, 2], [5, 9], [-2, 17], [6, 25], [-1, 33], [7, 41]]
      .map(([dx, dy]) => ({ ...this.rooms.clampToWalkable(p.x + dx, p.y + dy), flip: dx > 0 }));
    if (gameState.leavePrints(this.rooms.current.id, steps) && !gameState.data.flags.mudTip) {
      gameState.data.flags.mudTip = true;
      gameState.events.emit(EVENTS.TOAST, 'Muddy paws! Tap a print to fetch the mop, then rub it away. A shower keeps the paws clean.', 5200);
    }
  }

  // ------------------------------------------------------------------ decorating (Phase 7)
  /** Start rearranging this room. The pet stops what it is doing and waits (or sleeps on). */
  async openDecor() {
    if (!this.pet || this.decor || this.decorOpening) return;
    if (this.transitioning) return void this.time.delayedCall(200, () => this.openDecor()); // (half-way through a door)
    this.decorOpening = true;
    this.setHover(null);
    this.weatherView?.hide(); // (windows may move)
    await this.behavior.hold();
    this.decorOpening = false;
    if (!this.rooms || !this.pet) return; // left the game meanwhile
    sfx('open');
    for (const c of this.companions) c.destroy(); // the others wait outside
    this.companions = [];
    this.decor = new DecorMode(this, this.rooms, { behavior: this.behavior, pet: this.pet });
    gameState.events.emit(EVENTS.DECOR_MODE, this.decor);
  }

  closeDecor() {
    const decor = this.decor;
    if (!decor) return;
    decor.destroy();
    this.decor = null;
    sfx('close');
    gameState.events.emit(EVENTS.DECOR_MODE, null);
    this.buildCompany(); // (the nest makes room for new furniture)
    if (!this.behavior.onBed) {
      // furniture may stand where the pet was waiting
      const p = this.rooms.clampToWalkable(this.pet.x, this.pet.y);
      this.pet.setPosition(p.x, p.y);
    }
    this.behavior.release();
    const missing = gameState.missingEssentials;
    if (missing.length) {
      gameState.events.emit(EVENTS.TOAST, `The house has no ${missing.join(' and no ')}! ${gameState.pet.name} will miss ${missing.length > 1 ? 'them' : 'it'}.`, 4200);
    }
    this.applyTimeOfDay(); // (the weather in the windows, wherever they are now)
    this.behavior.noteMoved(decor.placed.map((p) => p.uid)); // (curious pets go and check them)
    const last = decor.placed.findLast?.((p) => p.isNew) ?? decor.placed[decor.placed.length - 1];
    if (last && !gameState.pet.sleeping) this.behavior.admireCommand(last.uid, last.isNew);
    this.saveNow();
  }

  // ------------------------------------------------------------------ egg phase
  createEgg(options) {
    const p = this.rooms.clampToWalkable(...(this.rooms.current.def.eggSpot ?? this.rooms.current.def.spawn));
    this.egg = new EggView(this, { eggDef: gameState.eggDef, ...p, ...options });
    this.hatching = false;
    if (this.pet) {
      this.rooms.setObstacles([this.egg.footprint]);
      if (!this.behavior?.onBed && !this.behavior?.onFurniture && !this.transitioning && !gameState.pet.sleeping) {
        const at = this.rooms.clampToWalkable(this.pet.x, this.pet.y);
        this.pet.setPosition(at.x, at.y);
      }
    }
    this.refreshEgg();
  }

  createEggMode() {
    this.createEgg();
    this.roomView.snap(this.egg.x);
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshEgg() });
    this.time.delayedCall(700, () => this.greetEgg());
  }

  refreshEgg() {
    const status = gameState.eggStatus(Date.now());
    if (!status) return;
    if (this.pet) {
      // the player may be in another room when it is ready
      if (status.ready && !this.eggTold) {
        this.eggTold = true;
        gameState.events.emit(EVENTS.TOAST, this.egg ? 'The egg is ready to hatch! Tap it.' : `The egg in the ${Data.rooms[gameState.eggRoom].name.toLowerCase()} is ready to hatch!`, 4500);
      }
      this.egg?.setProgress(status);
      return;
    }
    if (!this.egg) return;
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
    this.saveNow();
    this.scene.pause(SCENES.UI);
    this.scene.setVisible(false, SCENES.UI);
    this.scene.pause();
    this.scene.launch(SCENES.HATCH, {
      eggType: gameState.egg.type,
      creatureId: gameState.egg.creatureId,
      look: gameState.eggLook(),
      from: this.roomView.toScreen({ x: this.egg.x, y: this.egg.y - 3 }),
    });
    this.egg.sprite.setVisible(false);
    this.egg.emote.setVisible(false);
  }

  get phase() {
    return this.phaseOverride ?? dayPhaseFor(new Date());
  }

  applyTimeOfDay() {
    const lampOn = gameState.roomState(this.rooms.current.id).lampOn !== false;
    const weather = gameState.weather;
    this.noticeWeather(weather);
    this.rooms.applyLighting(this.phase, { lampOn, weather });
    if (!this.decor) this.weatherView?.apply(weather, this.phase, this.rooms);
    this.applySoundscape();
  }

  /** The weather changed while the player is here: say so (weather.json "announce"). */
  noticeWeather(weather) {
    const kind = weather?.kind ?? null;
    if (this.weatherKind !== undefined && kind !== this.weatherKind && kind) {
      const text = gameState.content.weather.announce?.[kind];
      if (text) gameState.events.emit(EVENTS.TOAST, text, 2600);
    }
    this.weatherKind = kind;
  }

  /** Music and background sound for this room and time of day (rooms.json "soundscape"), and the rain. */
  applySoundscape() {
    const s = soundscapeFor(this.rooms.current.def, this.phase, { music: 'home' });
    const wet = gameState.weather?.ambience;
    music(this.songOr(s.music));
    ambience((wet && (this.rooms.garden ? wet.garden : wet.indoors)) ?? s.ambience);
  }

  /** The pet put a foot down: what does this spot sound like? */
  footstep() {
    const { x, y } = this.pet;
    const onRug = this.rooms.furniture.some((f) => f.def.category === 'rug' && f.covers(x, y));
    const floor = Data.surfaces.floor[this.rooms.current.def.surfaces.floor.texture];
    sfx(stepSound({ creature: gameState.creature, onRug: onRug && !this.rooms.current.def.outdoor, floor }));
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
  onStageChanged({ to, form, pet: uid, rare = false }) {
    if (!this.pet || !this.behavior) return;
    if (uid && uid !== gameState.pet.uid) return this.onFriendGrew(uid, form);
    const shot = rare ? 'rare_form' : form ? 'evolution' : 'grew';
    const run = async (t) => {
      const pet = this.pet;
      await ensureSheets(this, [gameState.spriteDef], gameState.creature);
      if (!this.pet || pet.destroyed) return; // left the game meanwhile
      const look = hasSheet(this, gameState.spriteDef) ? gameState.spriteDef : pet.spriteDef;
      if (gameState.pet.sleeping) {
        // asleep: just swap quietly, it will wake up bigger
        pet.setLook(look, this.petSpeed());
        this.photograph(shot);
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
      pet.setLook(look, this.petSpeed());
      this.refreshCareVisuals();
      this.cameras.main.flash(240, 255, 250, 230);
      await new Promise((r) => this.time.delayedCall(250, r));
      await pet.playOnce('happy');
      pet.play('idle');
      const name = gameState.pet.name;
      const label = gameState.evo.stages[to]?.label ?? to;
      gameState.events.emit(EVENTS.TOAST, form ? `${name} evolved into a ${gameState.formName}!` : `${name} is now ${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.toLowerCase()}!`, 4200);
      this.photograph(shot);
      await new Promise((r) => this.time.delayedCall(1200, r));
      this.time.delayedCall(600, () => this.offerRare()); // grown up: maybe a rare form too (ADR-51)
    };
    this.behavior.command(run, { uninterruptible: true });
  }

  /** One of the others grew up: the same glow if it is in this room. */
  async onFriendGrew(uid, form) {
    const c = this.companions.find((o) => o.uid === uid);
    if (!c) return;
    await ensureSheets(this, [gameState.spriteOf(c.record)], c.view.creature);
    if (!c.running || c.view.destroyed) return;
    c.view.burst('sparkle', 8, { spread: 14, rise: 18, delayStep: 40 });
    c.view.burst('star', 4, { spread: 12, rise: 22, delayStep: 70 });
    c.refreshLook();
    if (!c.napping) c.hello(1500);
    this.time.delayedCall(700, () => c.running && this.photograph(form ? 'evolution' : 'grew', undefined, { who: c }));
  }

  // ------------------------------------------------------------------ bond (ADR-47)
  /** A pet and the player grew closer: say what it unlocked, and the pet celebrates its own way. */
  onBondLevel({ pet, level, name, unlock, gift }) {
    const who = pet === gameState.pet?.uid ? gameState.pet : gameState.family.find((p) => p.uid === pet);
    if (!who) return;
    const giftName = gift ? Data.items.items[gift]?.name : null;
    gameState.events.emit(EVENTS.TOAST, `Bond: ${who.name} is your ${name.toLowerCase()} now! ${unlock}.${giftName ? ` The ${giftName} is in your bag.` : ''}`, 5200);
    sfx('achievement');
    if (pet === gameState.pet?.uid && this.pet && !gameState.pet.sleeping && !this.blocked) {
      this.behavior.greetCommand(gameState.personality?.greeting?.style, { celebrate: true });
    } else {
      this.companions.find((c) => c.uid === pet)?.view.burst('heart', 3);
    }
  }

  // ------------------------------------------------------------------ photos (ADR-36)
  /** A special moment goes into the album (growing up waits for the new look, see onStageChanged). */
  onMemory(mem) {
    if (!memoryStyle(Data.memories, mem.type).photo || ['grew', 'evolution', 'rare_form', 'photo'].includes(mem.type)) return;
    if (mem.pet && mem.pet !== gameState.pet?.uid) {
      const who = this.companions.find((c) => c.uid === mem.pet);
      if (who) this.time.delayedCall(300, () => who.running && this.photograph(mem.type, mem, { who }));
      return;
    }
    if (this.scene.isPaused()) this.photograph(mem.type, mem); // (a mini-game is on top)
    else this.time.delayedCall(300, () => this.photograph(mem.type, mem));
  }

  /**
   * Photograph the pet as it stands there now, for `mem` or its latest memory of that type.
   * who = a Companion when the moment belongs to one of the others.
   */
  photograph(type, mem, { sound = 0.4, who = null } = {}) {
    const pet = who ? who.view : this.pet;
    if (!pet || !this.rooms?.current || pet.destroyed || pet.alpha < 1) return null;
    const record = who ? who.record : gameState.pet;
    mem ??= gameState.data.memories.findLast((m) => m.type === type && m.pet === record.uid);
    if (!mem) return null;
    const style = memoryStyle(Data.memories, type);
    const inView = (v, outfit) => ({ x: v.x, y: v.y, sprite: v.spriteDef.key, flip: v.sprite.flipX, outfit, depth: v.sprite.depth, frame: Number(v.sprite.frame.name) || 0, look: v.cover.look });
    const company = [...(who ? [inView(this.pet, gameState.outfit)] : []), ...this.companions.filter((c) => c !== who && c.view.alpha === 1).map((c) => inView(c.view, c.record.outfit))];
    const { id, def } = this.rooms.current;
    // keep what the pet is doing if it is settled, otherwise strike a pose
    const settled = ['sleep', 'sit', 'groom', 'dance', 'eat', 'wave'].includes(pet.currentAnim);
    const [anim, column] = Data.memories.poses[style.photo] ?? Data.memories.poses.idle;
    const clip = pet.creature.animations[anim];
    const photo = composePhoto({
      room: { id, surfaces: def.surfaces },
      phase: this.phase,
      lampOn: this.rooms.lightState(gameState.roomState(id).lampOn !== false) !== 'off',
      party: !!style.party,
      friends: company,
      pet: {
        ...inView(pet, record.outfit),
        frame: settled || !clip ? Number(pet.sprite.frame.name) || 0 : clip.row * pet.spriteDef.columns + column,
      },
      furniture: this.rooms.furniture.map((f) => ({
        id: f.id, x: f.x, y: f.y, width: f.sprite.width, height: f.sprite.height, depth: f.sprite.depth, angle: f.sprite.angle, frame: Number(f.sprite.frame.name) || 0,
      })),
    });
    if (sound) sfx('shutter', { volume: sound });
    return gameState.attachPhoto(mem.id, photo);
  }

  /** The player's own photo (journal > Album, or F): the pet looks up and poses. */
  async takePhoto() {
    if (!this.pet || this.transitioning || this.decor || this.posing) return;
    this.posing = true;
    const token = { asleep: gameState.pet.sleeping };
    const snap = () => {
      this.posing = false;
      if (!this.pet) return;
      const name = gameState.pet.name;
      const where = this.rooms.current.def.name.toLowerCase();
      this.cameras.main.flash(160, 255, 255, 255);
      const mem = gameState.addMemory('photo', token.asleep ? `${name}, fast asleep in the ${where}.` : `${name} in the ${where}.`);
      this.photograph('photo', mem, { sound: 1 });
    };
    if (token.asleep || this.behavior.onFurniture) return this.time.delayedCall(300, snap); // don't disturb
    this.behavior.command(async (t) => {
      this.pet.play('idle');
      await this.gatherForPhoto();
      if (!this.pet) return (this.posing = false);
      const pose = pick(['wave', 'sit', 'happy']);
      if (pose === 'sit') this.pet.play('sit');
      else this.pet.playOnce(pose);
      await new Promise((r) => this.time.delayedCall(pose === 'sit' ? 700 : 350, r));
      snap();
      if (!this.pet) return;
      this.pet.play('idle');
      if (!t.cancelled) await new Promise((r) => this.time.delayedCall(600, r));
    }, { uninterruptible: true });
  }

  /** Everybody who is in the room joins the picture, left and right of the pet. */
  gatherForPhoto() {
    const { x, y } = this.pet;
    const awake = this.companions.filter((c) => !c.napping && c.view.alpha === 1);
    const spots = [[-27, -2], [27, -2], [-14, -11]].map(([dx, dy]) => this.rooms.clampToWalkable(x + dx, y + dy));
    if (!awake.length) return null;
    const there = Promise.all(awake.map((c, i) => c.pose(spots[i] ?? spots[0])));
    return Promise.race([there, new Promise((r) => this.time.delayedCall(2600, r))]);
  }

  // ------------------------------------------------------------------ care (Phase 4)
  refreshCareVisuals() {
    if (!this.pet || gameState.pet?.uid !== this.petUid) return;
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

  /**
   * Ask the player something: emits a menu event (EVENTS.FOOD_MENU, GARDEN_MENU...) with a resolve
   * function. Resolves with the choice, or null when cancelled or when the pet is interrupted.
   */
  ask(event, token, info = {}) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (choice) => {
        if (done) return;
        done = true;
        off();
        resolve(choice);
      };
      const off = token.onCancel(() => {
        gameState.events.emit(event, null);
        finish(null);
      });
      gameState.events.emit(event, { ...info, resolve: finish });
    });
  }

  /** Run a mini-game (or a contest: { contest, cup }) over the paused home. Resolves with the results (null if quit). */
  playMiniGame(gameId, contest = null) {
    return new Promise((resolve) => {
      this.saveNow();
      this.scene.pause(SCENES.UI);
      this.scene.setVisible(false, SCENES.UI);
      this.scene.pause();
      this.scene.setVisible(false); // (the game covers it, but not always the whole screen: the phone may be turned)
      gameState.events.once(EVENTS.MINIGAME_DONE, (result) => {
        this.applySoundscape();
        this.scene.setVisible(true);
        this.scene.resume();
        this.scene.resume(SCENES.UI);
        this.scene.setVisible(true, SCENES.UI);
        this.cameras.main.fadeIn(250, 26, 20, 35);
        resolve(result);
      });
      this.scene.launch(SCENES.MINIGAME, { gameId, ...contest });
    });
  }

  /** The room with the food bowl (where meals from the bag are served). */
  bowlRoom() {
    return findAction(gameState.rooms, Data.furniture, 'eat', this.rooms.current.id)?.room ?? null;
  }

  /** An item chosen in the bag: food goes in the bowl, the rest is used on the spot. */
  useItem(id) {
    if (!this.pet || !this.behavior) return;
    const def = gameState.itemDef(id);
    if (def?.kind === 'food') this.behavior.feedCommand(id);
    else if (def?.category === 'seed') this.behavior.plantCommand(id);
    else if (def?.category === 'accessory') this.behavior.wearCommand(id);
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
    const [dx, dy] = (bowl.def.actions?.eat ?? bowl.action(bowl.primaryAction)).foodSpot ?? [0, -7];
    this.bowlFood = this.add.image(Math.round(bowl.x + dx), Math.round(bowl.y + dy), 'food', def.icon)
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
    gameState.events.emit(EVENTS.WAND_MODE, 'wand');
  }

  stopWand() {
    if (!this.wand) return;
    this.wandWiggle?.stop();
    this.wand.destroy();
    this.wand = null;
    gameState.events.emit(EVENTS.WAND_MODE, false);
  }

  /** The player has had enough: the pet finishes its pounce, then playTogether() ends as usual. */
  endWand() {
    if (!this.wand) return false;
    this.wand.setData('done', true).setVisible(false);
    return true;
  }

  /** Under a finger the feather (and the pet chasing it) would be hidden: hold it above the finger. */
  pointWand(pointer) {
    const { x, y } = this.roomView.toRoom(pointer);
    this.moveWand(x, y - (pointer.wasTouch ? WAND_LIFT : 0));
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
    if (flags.afterLoss) {
      flags.afterLoss = false;
      this.pet.showEmote('dots', 2000);
      toast(`${name} is still here, and needs you now.`, 3600);
      return;
    }
    if (flags.justSwitched) {
      flags.justSwitched = false;
      if (!gameState.pet.sleeping) {
        this.pet.play('wave');
        this.pet.speak('happy');
        this.pet.burst('heart', 2);
      }
      toast(`${name} is happy to see you!`, 2400);
      return;
    }
    if (flags.justGotEgg) {
      flags.justGotEgg = false;
      this.pet.showEmote('exclaim', 1600);
      this.pet.faceTowards(this.egg?.x ?? this.pet.x);
      toast(`The ${gameState.eggDef.name} is snug in its nest. Tap it to keep it warm!`, 5000);
      return;
    }
    if (flags.justHatched || flags.justAdopted) {
      flags.justHatched = false;
      flags.justAdopted = false;
      this.pet.play('wave');
      this.pet.speak('happy');
      this.pet.burst('heart', 3);
      toast(gameState.family.length
        ? `Welcome home, ${name}! Tap another pet to say hello, or to play with it.`
        : `Welcome home, ${name}! Tap the floor to walk, tap ${name} to pet.`, 5200);
      return;
    }
    // each personality says hello its own way (ADR-46)
    const greeting = gameState.personality?.greeting;
    const hello = greeting?.text?.replace('{name}', name) ?? `${name} is happy to see you.`;
    const report = gameState.lastOfflineReport;
    if (!this.showAway(report)) this.announceFestival();
    else return void (gameState.pet.sleeping || this.behavior.greetCommand(greeting?.style));
    if (report && report.awaySeconds > 120) {
      const away = formatDuration(report.awaySeconds * 1000);
      toast(report.sleeping ? `You were away ${away}. ${name} is fast asleep.` : `You were away ${away}. ${hello}`, 4500);
    } else {
      toast(gameState.pet.sleeping ? `Welcome back! ${name} is fast asleep.` : `Welcome back! ${hello}`, 3200);
    }
    if (!gameState.pet.sleeping) this.behavior.greetCommand(greeting?.style);
    const ripe = [...new Set(gameState.plots().filter((v) => v?.ripe).map((v) => v.def.name.toLowerCase()))];
    if (ripe.length) toast(`Ripe in the garden: ${ripe.join(', ')}!`, 3600);
    if (!flags.familyTip && !gameState.family.length && !gameState.egg && gameState.pet.stage !== 'baby') {
      flags.familyTip = true;
      toast('There is room for more pets! Journal > Family: the next egg is a present.', 5200);
    }
  }

  // ------------------------------------------------------------------ input
  setupInput() {
    const floorTop = this.rooms.current.def.surfaces.floor.top;
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer) => {
      if (this.holding && !this.blocked) this.handMove(pointer);
      else if (!this.decor) this.roomView.pull(pointer);
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer) => {
      if (this.decor) return;
      const tap = this.roomView.letGo(pointer);
      if (tap && !this.scene.isPaused() && !this.blocked && !this.holding) this.onTap(tap.target, tap.x, tap.y);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer, over) => {
      if (this.scene.isPaused() || this.blocked) return;
      if (this.holding) return this.handDown(pointer);
      // a loose toy is in the hand at once: the same press can throw it
      const toy = over[0]?.getData?.('furniture');
      if (this.pet && toy?.def.movable && this.grabToy(toy, pointer)) return;
      // a little bug wins over the furniture it crawls across (it is the harder thing to hit)
      const tap = { target: over.find((o) => o.getData?.('kind') === 'bug') ?? over[0], ...this.roomView.toRoom(pointer) };
      // upright a finger on the room may be the start of a swipe: the tap counts when it lets go
      if (view.tall) this.roomView.grab(pointer, tap);
      else this.onTap(tap.target, tap.x, tap.y);
    });
    this.onTap = (target, x, y) => {
      if (target && !target.scene) return; // gone meanwhile
      if (target?.getData('kind') === 'egg') return this.onEggTapped();
      if (target?.getData('kind') === 'pet') return this.onPetTapped();
      if (target?.getData('kind') === 'friend') return this.onFriendTapped(target.getData('uid'));
      if (target?.getData('kind') === 'print') return this.onPrintTapped(target);
      if (target?.getData('kind') === 'spot') return this.behavior?.digCommand(target.getData('spot'));
      if (target?.getData('kind') === 'bug') return this.behavior?.bugCommand(target.getData('bug'));
      if (target?.getData('kind') === 'stall') return this.behavior?.stallCommand();
      if (target?.getData('kind') === 'festfind') return this.behavior?.findCommand(target.getData('find'));
      if (target?.getData('kind') === 'grave') return this.onGraveTapped(target.getData('grave'));
      const furniture = target?.getData('furniture');
      if (furniture) return this.onFurnitureTapped(furniture);
      if (y >= floorTop) this.onFloorTapped(x, y);
    };
    this.input.on(Phaser.Input.Events.GAMEOBJECT_OVER, (_, obj) => this.setHover(obj.getData('furniture') ?? null));
    this.input.on(Phaser.Input.Events.GAMEOBJECT_OUT, (_, obj) => {
      if (this.hovered && obj.getData('furniture') === this.hovered) this.setHover(null);
    });

    // (Esc / P pause keys are owned by the UIScene, which keeps running while this scene is paused.)
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E');
    gameState.events.on(EVENTS.WAND_STOP, () => this.putAway(), this);
    gameState.events.on(EVENTS.EGG_TAP, () => !this.blocked && !this.pet && this.onEggTapped(), this);
    this.keys.SPACE.on('down', () => !this.blocked && !this.handAction() && (!this.pet ? this.onEggTapped() : this.onPetTapped()));
    this.keys.E.on('down', () => !this.blocked && !this.handAction() && (!this.pet ? this.onEggTapped() : this.interactNearest()));
    // 1-6: go to a room (in menu order)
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
    return this.modal || this.transitioning || this.switching || this.decorOpening || !!this.decor;
  }

  setHover(furniture) {
    if ((this.blocked || this.holding) && furniture) return;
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
    if (this.behavior.seekAt(f)) return; // hide and seek: is the pet behind this one?
    if (f.door) return this.requestRoom(f.door.to);
    if (f.knocked) return this.tidyUp(f);
    this.showUse(f);
    // lamp switch: instant, and quiet enough to let the pet sleep on
    if (f.def.category === 'light') return gameState.pet.sleeping ? this.toggleLamp(f) : this.behavior.furnitureCommand(f);
    if (gameState.pet.sleeping && this.behavior.onBed === f) return this.behavior.wakeCommand();
    // the nightlight, like the lamp, can be changed without waking a sleeping pet
    if (f.def.category === 'nightlight' && gameState.pet.sleeping) return this.behavior.chooseNightlight(new CancelToken());
    this.behavior.furnitureCommand(f);
  }

  // ------------------------------------------------------------------ what furniture does
  /** A tapped piece says what it is for ("Sink & Mirror: Brush teeth"), just above it. */
  showUse(f) {
    if (!f.def.use) return;
    this.useLabel?.destroy();
    const text = new PixelText(this, 0, 0, `${f.def.name}: ${f.def.use}`, { color: COLORS.cream, origin: [0.5, 0] });
    const w = text.textWidth + 10, h = text.textHeight + 6;
    const bg = new NineSlice(this, -Math.round(w / 2), -3, w, h, 'panels', 1);
    const cam = this.cameras.main.worldView;
    const x = Phaser.Math.Clamp(Math.round(f.x), Math.round(cam.x + w / 2 + 2), Math.round(cam.right - w / 2 - 2));
    const y = Math.max(Math.round(cam.y) + 4, Math.round(f.sprite.y - f.sprite.displayHeight) - h - 2);
    const label = (this.useLabel = this.add.container(x, y, [bg, text]).setDepth(DEPTH.FX + 5).setAlpha(0));
    this.tweens.add({ targets: label, alpha: 1, y: y - 3, duration: 160 });
    this.tweens.add({ targets: label, alpha: 0, delay: 1900, duration: 300, onComplete: () => label.destroy() });
  }

  /** Needs that went up or down because of something the pet did: they float up from it (+12 hygiene). */
  noteGain(needs, before, reason) {
    if (!reason || reason === 'offline' || !this.pet || this.dying || gameState.pet?.uid !== this.petUid) return;
    this.gain ??= {};
    for (const k of Object.keys(needs)) this.gain[k] = (this.gain[k] ?? 0) + (needs[k] - (before[k] ?? needs[k]));
    // (several changes at once, like a meal and its treat bonus, show together)
    this.gainTimer ??= this.time.delayedCall(150, () => this.showGain());
  }

  showGain() {
    const gain = this.gain ?? {};
    this.gain = null;
    this.gainTimer = null;
    if (!this.pet || this.pet.destroyed) return;
    const cfg = gameState.content.needs;
    const rows = Object.entries(gain).map(([k, d]) => [k, Math.round(d)]).filter(([k, d]) => d && cfg.needs[k])
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
    if (!rows.length) return;
    // beside the pet (right of its body), clear of the emote bubble over its head
    const parts = rows.flatMap(([k, d], i) => {
      const y = -i * 10;
      return [
        this.add.image(0, y, 'icons', cfg.needs[k].icon).setOrigin(0, 0.5),
        new PixelText(this, 10, y - 4, `${d > 0 ? '+' : ''}${d}`, { color: d > 0 ? COLORS.cream : COLORS.rose }),
      ];
    });
    const x = Math.round(this.pet.x) + 10, y = Math.round(this.pet.y - this.pet.height * 0.55);
    const c = this.add.container(x, y, parts).setDepth(DEPTH.FX + 4);
    this.tweens.add({ targets: c, y: y - 16, duration: 1500, ease: 'Quad.Out' });
    this.tweens.add({ targets: c, alpha: 0, delay: 1100, duration: 400, onComplete: () => c.destroy() });
  }

  standUp(f) {
    f.setKnocked(false);
    sfx('tidy');
    const state = gameState.roomState(this.rooms.current.id);
    if (state.objects[f.uid]) delete state.objects[f.uid].knocked;
  }

  /** The player stands a knocked-over plant back up. */
  tidyUp(f) {
    this.standUp(f);
    this.behavior.noticePlayer(f.x, f.y);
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
    const k = this.input.keyboard.addKeys('T,L,R,F,H,G,Y');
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
      if (!gameState.egg) return;
      gameState.debugFinishEgg(Date.now());
      this.refreshEgg();
    });
    k.T.on('down', () => {
      const i = this.phaseOverride ? DAY_PHASES.indexOf(this.phaseOverride) : -1;
      this.phaseOverride = i + 1 < DAY_PHASES.length ? DAY_PHASES[i + 1] : null;
      this.applyTimeOfDay();
      gameState.events.emit(EVENTS.DEBUG_TIME_PHASE, this.phase, !!this.phaseOverride);
    });
    // Y: cycle the weather (clear, cloudy, rain, snow, then the real one again)
    k.Y.on('down', () => {
      const kinds = Object.keys(gameState.content.weather.kinds);
      const i = gameState.weatherOverride ? kinds.indexOf(gameState.weatherOverride) : -1;
      gameState.weatherOverride = i + 1 < kinds.length ? kinds[i + 1] : null;
      this.applyTimeOfDay();
      gameState.events.emit(EVENTS.TOAST, `Debug: weather ${gameState.weatherOverride ?? 'real'} (${gameState.weather.kind})`, 1500);
    });
    k.L.on('down', () => gameState.pet && gameState.adjustNeeds({ hunger: -20, happiness: -20, energy: -20, hygiene: -20, affection: -10 }, 'debug'));
    k.R.on('down', () => gameState.pet && gameState.adjustNeeds({ hunger: 100, happiness: 100, energy: 100, hygiene: 100, health: 100, affection: 100 }, 'debug'));
    k.F.on('down', () => {
      gameState.timeScale = gameState.timeScale === 1 ? 60 : gameState.timeScale === 60 ? 600 : 1;
      gameState.events.emit(EVENTS.TOAST, `Debug: needs time x${gameState.timeScale}`, 1500);
    });
  }

  update(time, delta) {
    this.rooms?.garden?.update(delta);
    this.egg?.update(delta);
    this.look(delta);
    if (!this.pet) return;
    for (const c of this.companions) c.update(delta);
    if (this.blocked) {
      this.pet.update(delta);
      return;
    }
    const k = this.keys;
    const vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (this.holding) {
      this.handKeys(vx, vy, delta);
      this.updateHands(delta);
    } else if (gameState.pet.sleeping && (vx || vy)) {
      if (time - this.lastPetTap > 1500) { this.lastPetTap = time; this.behavior.wakeCommand(); }
    } else {
      this.behavior.setManualInput(vx, vy, time);
    }
    this.pet.update(delta);
  }

  /** Upright only part of the room is on the screen: follow the pet (and the feather it chases). */
  look(delta) {
    if (!this.rooms?.current) return;
    if (this.decor) {
      const p = this.input.activePointer;
      if (this.decor.drag && !p.isDown) this.decor.pointerUp(); // let go over the panel below
      if (this.decor.dragging && p.isDown && this.roomView.edge(p, delta)) this.decor.pointerMove(...Object.values(this.roomView.toRoom(p)));
      return this.roomView.update(delta, null);
    }
    const hand = this.holding ? this.handLook() : undefined;
    this.roomView.update(delta, hand !== undefined ? hand : this.pet?.x ?? this.egg?.x ?? null);
  }

  saveNow() {
    if (!gameState.isLoaded) return;
    this.savePosition();
    gameState.save();
  }

  savePosition() {
    // (egg phase: nothing positional to record. After a switch or a hatching gameState.pet is
    // already another pet than the one on screen.)
    if (this.positionSet) return;
    if (this.pet && gameState.pet?.uid === this.petUid && !this.behavior.onBed && !this.behavior.onFurniture && !this.transitioning) gameState.setPetPosition(this.rooms.current.id, this.pet.x, this.pet.y, this.pet.facing);
  }

  shutdown() {
    this.saveNow();
    if (this.pet) this.pet.destroyed = true; // sprites are already gone at this point
    for (const c of this.companions) c.view.destroyed = true;
    this.behavior?.stop();
    this.stopWand();
    this.decor?.destroy();
    this.decor = null;
    this.bowlFood?.destroy();
    this.bowlFood = null;
    for (const c of this.companions) c.destroy();
    this.companions = [];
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

Object.assign(HomeScene.prototype, HomeActivityViews);
Object.assign(HomeScene.prototype, HomeCollectionViews);
Object.assign(HomeScene.prototype, HomeEventViews);
Object.defineProperties(HomeScene.prototype, Object.getOwnPropertyDescriptors(HomeHandViews)); // (it has a getter)
