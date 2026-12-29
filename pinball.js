// 랜덤 핀볼 뽑기
// Box2D(box2d-wasm, zlib) 및 Wheel of fortune 맵/물리/카메라 로직은
// lazygyu/roulette (MIT License, Copyright (c) 2022 LazyGyu) 를 기반으로 구성했습니다.

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // ---- constants (lazygyu/roulette 동일) ----
  const INITIAL_ZOOM = 30;
  const ZOOM_THRESHOLD = 5;
  const STUCK_DELAY = 5000;
  const UPDATE_INTERVAL = 10; // ms (100Hz fixed step)
  const RANK_EMA_SEC = 0.4;
  const RANK_MARGIN = 0.25;
  const FRAME_PADDING_RATIO = 0.15;
  const FRAME_MARBLE_MARGIN = 0.5;
  const MIN_FRAME_ZOOM = 0.6;
  const FRAME_RELEASE_ZOOM = 0.35;
  const FOCUS_BLEND_FRAMES = 40;
  const SWITCH_DELAY_FRAMES = 20;
  const SWITCH_BLEND_FRAMES = 36;
  const MINIMAP_SCALE = 4;
  const MINIMAP_MIN_X = 0;
  const MINIMAP_UNITS = 26;
  const MINIMAP_INSET = 10;
  const MINIMAP_WIDTH = MINIMAP_UNITS * MINIMAP_SCALE;
  const MARBLE_COLOR_GROUPS = 36;
  const PARTICLE_LIFETIME = 3000;
  const SKILL_EFFECT_LIFETIME = 500;

  const THEMES = {
    dark: {
      background: "#000000",
      marbleLightness: 75,
      marbleWinningBorder: "#ffffff",
      skillColor: "#ffffff",
      coolTimeIndicator: "#ff0000",
      entity: {
        box: { fill: "cyan", outline: "cyan", bloom: "cyan", bloomRadius: 15 },
        circle: { fill: "yellow", outline: "yellow", bloom: "yellow", bloomRadius: 15 },
        polyline: { fill: "white", outline: "white", bloom: "cyan", bloomRadius: 15 },
      },
      minimapBackground: "#333333",
      minimapViewport: "#ffffff",
    },
    light: {
      background: "#eeeeee",
      marbleLightness: 50,
      marbleWinningBorder: "#000000",
      skillColor: "#6699cc",
      coolTimeIndicator: "#999999",
      entity: {
        box: { fill: "#226f92", outline: "#000000", bloom: "cyan", bloomRadius: 0 },
        circle: { fill: "yellow", outline: "#ed7e11", bloom: "yellow", bloomRadius: 0 },
        polyline: { fill: "#ffffff", outline: "#000000", bloom: "cyan", bloomRadius: 0 },
      },
      minimapBackground: "#fefefe",
      minimapViewport: "#6699cc",
    },
  };

  // ---- Wheel of fortune 맵 정의 (lazygyu/roulette src/data/maps.ts 동일) ----
  const STAGE = {
    title: "Wheel of fortune",
    goalY: 111,
    zoomY: 106.75,
    entities: [
      {
        type: "static",
        position: { x: 0, y: 0 },
        props: { density: 1, angularVelocity: 0, restitution: 0 },
        shape: {
          type: "polyline",
          rotation: 0,
          points: [
            [16.5, -300],
            [9.25, -300],
            [9.25, 8.5],
            [2, 19.25],
            [2, 26],
            [9.75, 30],
            [9.75, 33.5],
            [1.25, 41],
            [1.25, 53.75],
            [8.25, 58.75],
            [8.25, 63],
            [9.25, 64],
            [8.25, 65],
            [8.25, 99.25],
            [15.1, 106.75],
            [15.1, 111.75],
          ],
        },
      },
      {
        type: "static",
        position: { x: 0, y: 0 },
        props: { density: 1, angularVelocity: 0, restitution: 0 },
        shape: {
          type: "polyline",
          rotation: 0,
          points: [
            [16.5, -300],
            [16.5, 9.25],
            [9.5, 20],
            [9.5, 22.5],
            [17.5, 26],
            [17.5, 33.5],
            [24, 38.5],
            [19, 45.5],
            [19, 55.5],
            [24, 59.25],
            [24, 63],
            [23, 64],
            [24, 65],
            [24, 100.5],
            [16, 106.75],
            [16, 111.75],
          ],
        },
      },
      {
        type: "static",
        position: { x: 0, y: 0 },
        props: { density: 1, angularVelocity: 0, restitution: 0 },
        shape: {
          type: "polyline",
          rotation: 0,
          points: [
            [12.75, 37.5],
            [7, 43.5],
            [7, 49.75],
            [12.75, 53.75],
            [12.75, 37.5],
          ],
        },
      },
      {
        type: "static",
        position: { x: 0, y: 0 },
        props: { density: 1, angularVelocity: 0, restitution: 0 },
        shape: {
          type: "polyline",
          rotation: 0,
          points: [
            [14.75, 37.5],
            [14.75, 43],
            [17.5, 40.25],
            [14.75, 37.5],
          ],
        },
      },
      // 상단 다이아몬드 핀
      { position: { x: 15.5, y: 30.0 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 1 } },
      { position: { x: 15.5, y: 32 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 15.5, y: 28 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 12.5, y: 30 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 12.5, y: 32 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 12.5, y: 28 }, type: "static", shape: { type: "box", width: 0.2, height: 0.2, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      // 중단 사선 배플 윗줄
      { position: { x: 9.4, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 11.3, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 13.2, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 15.1, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 17, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 18.9, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 20.699999999999996, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 22.7, y: 66.6 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: 45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      // 중단 사선 배플 아랫줄
      { position: { x: 9.4, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 11.3, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 13.2, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 15.1, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 17, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 18.9, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 20.699999999999996, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 22.7, y: 69.1 }, type: "static", shape: { type: "box", width: 0.6, height: 0.1, rotation: -45 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      // 하단 핀
      { position: { x: 9.5, y: 92 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 12.75, y: 92 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 16, y: 92 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 19.25, y: 92 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 22.5, y: 92 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 11, y: 95 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 14.25, y: 95 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 17.5, y: 95 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 20.75, y: 95 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 9.5, y: 98 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 12.75, y: 98 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 16, y: 98 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 19.25, y: 98 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      { position: { x: 22.5, y: 98 }, type: "static", shape: { type: "box", width: 0.25, height: 0.25, rotation: Math.PI / 4 }, props: { density: 1, angularVelocity: 0, restitution: 0 } },
      // 회전 막대 (wheels)
      { position: { x: 8, y: 75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: 3.5, restitution: 0 } },
      { position: { x: 12, y: 75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: -3.5, restitution: 0 } },
      { position: { x: 16, y: 75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: 3.5, restitution: 0 } },
      { position: { x: 20, y: 75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: -3.5, restitution: 0 } },
      { position: { x: 24, y: 75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: 3.5, restitution: 0 } },
      // 결승선 직전 회전 막대
      { position: { x: 14, y: 106.75 }, type: "kinematic", shape: { type: "box", width: 2, height: 0.1, rotation: 0 }, props: { density: 1, angularVelocity: -1.2, restitution: 0 } },
    ],
  };

  // ---- utils ----
  const rad = (deg) => (Math.PI * deg) / 180;
  const smoothstep = (t) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  };
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---- 저장 상태 ----
  // 자리표(index.html)에서 열면 주소 뒤에 #seats=1,2,3 처럼 학생 번호가 붙어 온다.
  // 이때는 그 번호로 뽑고, 끝나면 순위를 자리표로 돌려보낸다. 번호 변경은 저장하지 않는다.
  const SEAT_NUMBERS = (location.hash.match(/^#seats=([\d,]+)$/)?.[1] ?? "").split(",").filter(Boolean);
  const isSeatMode = SEAT_NUMBERS.length > 0;
  const DEFAULT_NUMBERS = isSeatMode ? SEAT_NUMBERS : Array.from({ length: 28 }, (_, i) => String(i + 1));
  const STORAGE_NUMS = "seat-pinball-numbers-v1";
  const STORAGE_OPTS = "seat-pinball-options-v1";

  function loadNumbers() {
    if (isSeatMode) return SEAT_NUMBERS.slice();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_NUMS) || "null");
      if (Array.isArray(raw)) {
        const cleaned = raw.map((x) => String(x).trim()).filter(Boolean);
        return cleaned.length ? cleaned : DEFAULT_NUMBERS.slice();
      }
    } catch {}
    return DEFAULT_NUMBERS.slice();
  }
  function saveNumbers(list) {
    if (isSeatMode) return;
    try { localStorage.setItem(STORAGE_NUMS, JSON.stringify(list)); } catch {}
  }
  function loadOpts() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_OPTS) || "{}");
      return {
        theme: raw.theme === "light" ? "light" : "dark",
        winnerMode: ["first", "last", "custom"].includes(raw.winnerMode) ? raw.winnerMode : "first",
        customRank: Math.max(1, parseInt(raw.customRank, 10) || 1),
        useSkills: raw.useSkills !== false,
        speed: raw.speed === 2 ? 2 : 1,
      };
    } catch {
      return { theme: "dark", winnerMode: "first", customRank: 1, useSkills: true, speed: 1 };
    }
  }
  function saveOpts() {
    try { localStorage.setItem(STORAGE_OPTS, JSON.stringify(opts)); } catch {}
  }

  let numbers = loadNumbers();
  const opts = loadOpts();

  // ---- Box2D 물리 ----
  class Box2dPhysics {
    constructor() {
      this.Box2D = null;
      this.world = null;
      this.marbleMap = new Map();
      this.entities = [];
    }
    async init() {
      // file:// 로 열면 .wasm 을 따로 불러올 수 없어서, 글자로 넣어 둔 엔진을 풀어서 넘긴다
      const wasmBinary = Uint8Array.from(atob(window.BOX2D_WASM_BASE64), (c) => c.charCodeAt(0));
      this.Box2D = await window.Box2D({ wasmBinary });
      const gravity = new this.Box2D.b2Vec2(0, 10);
      this.world = new this.Box2D.b2World(gravity);
    }
    clearEntities() {
      for (const e of this.entities) this.world.DestroyBody(e.body);
      this.entities = [];
    }
    clearMarbles() {
      for (const body of this.marbleMap.values()) this.world.DestroyBody(body);
      this.marbleMap.clear();
    }
    clear() {
      this.clearEntities();
    }
    createStage(stage) {
      const bodyTypes = {
        static: this.Box2D.b2_staticBody,
        kinematic: this.Box2D.b2_kinematicBody,
      };
      for (const entity of stage.entities) {
        const bodyDef = new this.Box2D.b2BodyDef();
        bodyDef.set_type(bodyTypes[entity.type]);
        const body = this.world.CreateBody(bodyDef);

        const fixtureDef = new this.Box2D.b2FixtureDef();
        fixtureDef.set_density(entity.props.density);
        fixtureDef.set_restitution(entity.props.restitution);

        if (entity.shape.type === "box") {
          const shape = new this.Box2D.b2PolygonShape();
          shape.SetAsBox(entity.shape.width, entity.shape.height, new this.Box2D.b2Vec2(0, 0), entity.shape.rotation);
          fixtureDef.set_shape(shape);
          body.CreateFixture(fixtureDef);
        } else if (entity.shape.type === "polyline") {
          for (let i = 0; i < entity.shape.points.length - 1; i++) {
            const p1 = entity.shape.points[i];
            const p2 = entity.shape.points[i + 1];
            const v1 = new this.Box2D.b2Vec2(p1[0], p1[1]);
            const v2 = new this.Box2D.b2Vec2(p2[0], p2[1]);
            const edge = new this.Box2D.b2EdgeShape();
            edge.SetTwoSided(v1, v2);
            body.CreateFixture(edge, 1);
            this.Box2D.destroy(v1);
            this.Box2D.destroy(v2);
          }
        } else if (entity.shape.type === "circle") {
          const shape = new this.Box2D.b2CircleShape();
          shape.set_m_radius(entity.shape.radius);
          fixtureDef.set_shape(shape);
          body.CreateFixture(fixtureDef);
        }

        body.SetAngularVelocity(entity.props.angularVelocity);
        const pos = new this.Box2D.b2Vec2(entity.position.x, entity.position.y);
        body.SetTransform(pos, 0);
        this.Box2D.destroy(pos);
        this.Box2D.destroy(bodyDef);
        this.Box2D.destroy(fixtureDef);

        this.entities.push({
          body,
          x: entity.position.x,
          y: entity.position.y,
          angle: 0,
          shape: entity.shape,
        });
      }
    }
    createMarble(id, x, y) {
      const circleShape = new this.Box2D.b2CircleShape();
      circleShape.set_m_radius(0.25);

      const bodyDef = new this.Box2D.b2BodyDef();
      bodyDef.set_type(this.Box2D.b2_dynamicBody);
      const pos = new this.Box2D.b2Vec2(x, y);
      bodyDef.set_position(pos);

      const body = this.world.CreateBody(bodyDef);
      body.CreateFixture(circleShape, 1 + Math.random());
      body.SetAwake(false);
      body.SetEnabled(false);

      this.Box2D.destroy(pos);
      this.Box2D.destroy(bodyDef);
      this.Box2D.destroy(circleShape);
      this.marbleMap.set(id, body);
    }
    shakeMarble(id) {
      const body = this.marbleMap.get(id);
      if (!body) return;
      const imp = new this.Box2D.b2Vec2(Math.random() * 10 - 5, Math.random() * 10 - 5);
      body.ApplyLinearImpulseToCenter(imp, true);
      this.Box2D.destroy(imp);
    }
    shakeAll() {
      for (const id of this.marbleMap.keys()) this.shakeMarble(id);
    }
    removeMarble(id) {
      const body = this.marbleMap.get(id);
      if (!body) return;
      this.world.DestroyBody(body);
      this.marbleMap.delete(id);
    }
    getMarblePosition(id) {
      const body = this.marbleMap.get(id);
      if (!body) return { x: 0, y: 0, angle: 0 };
      const pos = body.GetPosition();
      return { x: pos.x, y: pos.y, angle: body.GetAngle() };
    }
    getEntities() {
      return this.entities.map((e) => ({ ...e, angle: e.body.GetAngle() }));
    }
    // lazygyu/roulette 의 impact 스킬 충격파와 동일한 수식
    impact(id) {
      const src = this.marbleMap.get(id);
      if (!src) return;
      const srcPos = src.GetPosition();
      const tmp = new this.Box2D.b2Vec2(0, 0);
      for (const body of this.marbleMap.values()) {
        if (body === src) continue;
        const p = body.GetPosition();
        tmp.Set(p.x - srcPos.x, p.y - srcPos.y);
        if (tmp.LengthSquared() < 100) {
          tmp.Normalize();
          const power = 1 - tmp.Length() / 10;
          tmp.op_mul(power * power * 5);
          body.ApplyLinearImpulseToCenter(tmp, true);
        }
      }
      this.Box2D.destroy(tmp);
    }
    start() {
      for (const body of this.marbleMap.values()) {
        body.SetAwake(true);
        body.SetEnabled(true);
      }
    }
    step(deltaSeconds) {
      this.world.Step(deltaSeconds, 6, 2);
    }
  }

  // ---- 구슬 ----
  class Marble {
    constructor(physics, order, max, name) {
      this.name = name;
      this.size = 0.5;
      this.weight = 0.1;
      this.physics = physics;
      this.id = order;
      this.isActive = false;
      this.impact = 0;
      this.skillTriggered = false;
      this._maxCoolTime = 1000 + (1 - this.weight) * 4000;
      this._coolTime = this._maxCoolTime * Math.random();
      this._skillRate = 0.2 * this.weight;
      this._stuckTime = 0;
      this.lastPos = { x: 0, y: 0 };
      this.pos = { x: 0, y: 0, angle: 0 };

      const maxLine = Math.ceil(max / 10);
      const line = Math.floor(order / 10);
      const lineDelta = -Math.max(0, Math.ceil(maxLine - 5));
      this.hue = (360 / Math.max(1, max)) * order;
      this.color = `hsl(${this.hue} 100% 70%)`;

      const startX = 10.25 + (order % 10) * 0.6;
      const startY = maxLine - line + lineDelta;
      physics.createMarble(order, startX, startY);
      this.syncPosition();
      this.lastPos = { x: this.pos.x, y: this.pos.y };
    }
    syncPosition() {
      this.pos = this.physics.getMarblePosition(this.id);
      return this.pos;
    }
    get x() { return this.pos.x; }
    get y() { return this.pos.y; }
    get angle() { return this.pos.angle; }
    update(deltaTime, timeScale) {
      this.syncPosition();
      const dx = this.pos.x - this.lastPos.x;
      const dy = this.pos.y - this.lastPos.y;
      const stuckThreshold = 0.00001 * timeScale * timeScale;
      if (this.isActive && dx * dx + dy * dy < stuckThreshold) {
        this._stuckTime += deltaTime;
        if (this._stuckTime > STUCK_DELAY) {
          this.physics.shakeMarble(this.id);
          this._stuckTime = 0;
        }
      } else {
        this._stuckTime = 0;
      }
      this.lastPos.x = this.pos.x;
      this.lastPos.y = this.pos.y;

      this.skillTriggered = false;
      if (this.impact > 0) this.impact = Math.max(0, this.impact - deltaTime);
      if (!this.isActive || !opts.useSkills) return;
      if (this._coolTime > 0) this._coolTime -= deltaTime;
      if (this._coolTime <= 0) {
        if (Math.random() < this._skillRate) {
          this.skillTriggered = true;
          this.impact = 500;
        }
        this._coolTime = this._maxCoolTime;
      }
    }
    render(ctx, zoom, outline, viewPort, theme) {
      const hw = viewPort.w / viewPort.zoom / 2;
      const hh = viewPort.h / viewPort.zoom / 2;
      const hs = this.size / 2;
      if (
        this.x + hs < viewPort.x - hw ||
        this.x - hs > viewPort.x + hw ||
        this.y + hs < viewPort.y - hh ||
        this.y - hs > viewPort.y + hh
      ) {
        return;
      }

      ctx.save();
      const light = theme.marbleLightness + 25 * Math.min(1, this.impact / 500);
      ctx.fillStyle = `hsl(${this.hue} 100% ${light}%)`;
      ctx.beginPath();
      ctx.arc(this.x, this.y, hs, 0, Math.PI * 2);
      ctx.fill();

      // 당첨 커트라인 공 강조 테두리
      if (outline) {
        ctx.beginPath();
        ctx.strokeStyle = theme.marbleWinningBorder;
        ctx.lineWidth = 2.4 / zoom;
        ctx.arc(this.x, this.y, hs, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 번호 표시 (멀리서도 또렷하게 보이도록 공 크기에 비례 + 외곽선)
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(1 / zoom, 1 / zoom);
      const px = Math.max(9, Math.min(20, zoom * 0.34));
      ctx.font = `700 ${px}px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.strokeText(this.name, 0, 0.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(this.name, 0, 0.5);
      ctx.restore();

      // 스킬 쿨타임 링
      if (opts.useSkills) {
        ctx.strokeStyle = theme.coolTimeIndicator;
        ctx.lineWidth = 1 / zoom;
        ctx.beginPath();
        ctx.arc(
          this.x,
          this.y,
          hs + 2 / zoom,
          rad(270),
          rad(270 + (360 * Math.max(0, this._coolTime)) / this._maxCoolTime)
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---- 카메라 (lazygyu/roulette Camera 동일) ----
  class Camera {
    constructor() {
      this.position = { x: 12.95, y: 2 };
      this.targetPosition = { x: 12.95, y: 2 };
      this.zoom = 1;
      this.targetZoom = 1;
      this.locked = false;
      this.shouldFollow = false;
      this.shown = null;
      this.pending = null;
      this.pendingFrames = 0;
      this.switchFrom = null;
      this.switchProgress = 1;
      this.focusWeight = 0;
    }
    initialize(center, zoom) {
      const x = center ? center.x : 12.95;
      const y = center ? center.y : 2;
      const z = zoom ?? 1;
      this.position = { x, y };
      this.targetPosition = { x, y };
      this.zoom = z;
      this.targetZoom = z;
      this.shouldFollow = false;
      this.shown = null;
      this.pending = null;
      this.pendingFrames = 0;
      this.switchFrom = null;
      this.switchProgress = 1;
      this.focusWeight = 0;
    }
    update(marbles, intensity, targetIndex, focusOnRival, viewSize) {
      if (!this.locked && this.shouldFollow) {
        if (marbles.length > 0) {
          const idx = marbles[targetIndex] ? targetIndex : 0;
          const current = { target: marbles[idx], rival: marbles[idx + 1] ?? marbles[idx - 1] };
          const { target: targetMarble, rival } = this.pickPair(current, marbles);
          const isCurrent = targetMarble === current.target && rival === current.rival;
          const fitZoom = rival
            ? Math.min(
                (viewSize.x * (0.5 - FRAME_PADDING_RATIO)) / (Math.abs(rival.x - targetMarble.x) / 2 + FRAME_MARBLE_MARGIN),
                (viewSize.y * (0.5 - FRAME_PADDING_RATIO)) / (Math.abs(rival.y - targetMarble.y) / 2 + FRAME_MARBLE_MARGIN)
              )
            : 0;
          const step = 1 / FOCUS_BLEND_FRAMES;
          this.focusWeight =
            focusOnRival && isCurrent && rival
              ? Math.min(1, this.focusWeight + step)
              : Math.max(0, this.focusWeight - step);

          let view = this.frameView(targetMarble, rival, fitZoom, intensity, viewSize);
          if (rival && this.focusWeight > 0) {
            const w = smoothstep(this.focusWeight);
            const rView = this.frameView(rival, targetMarble, fitZoom, intensity, viewSize);
            view = {
              position: {
                x: view.position.x + (rView.position.x - view.position.x) * w,
                y: view.position.y + (rView.position.y - view.position.y) * w,
              },
              zoom: view.zoom + (rView.zoom - view.zoom) * w,
            };
          }
          if (this.switchFrom && this.switchProgress < 1) {
            this.switchProgress = Math.min(1, this.switchProgress + 1 / SWITCH_BLEND_FRAMES);
            const w = smoothstep(this.switchProgress);
            view = {
              position: {
                x: this.switchFrom.position.x + (view.position.x - this.switchFrom.position.x) * w,
                y: this.switchFrom.position.y + (view.position.y - this.switchFrom.position.y) * w,
              },
              zoom: this.switchFrom.zoom + (view.zoom - this.switchFrom.zoom) * w,
            };
          }
          this.targetPosition = view.position;
          this.targetZoom = view.zoom;
        } else {
          this.targetZoom = 1;
        }
      }
      this.position.x = this.lerp(this.position.x, this.targetPosition.x);
      this.position.y = this.lerp(this.position.y, this.targetPosition.y);
      this.zoom = this.lerp(this.zoom, this.targetZoom);
    }
    pickPair(current, marbles) {
      const shown = this.shown;
      if (shown && shown.target === current.target && shown.rival === current.rival) {
        this.pending = null;
        return shown;
      }
      if (this.pending && this.pending.target === current.target && this.pending.rival === current.rival) {
        this.pendingFrames++;
      } else {
        this.pending = current;
        this.pendingFrames = 1;
      }
      const gone =
        !shown || !marbles.includes(shown.target) || (shown.rival !== undefined && !marbles.includes(shown.rival));
      if (gone || this.pendingFrames >= SWITCH_DELAY_FRAMES) {
        if (shown) {
          this.switchFrom = { position: { ...this.targetPosition }, zoom: this.targetZoom };
          this.switchProgress = 0;
        }
        this.shown = current;
        this.pending = null;
        return current;
      }
      return shown;
    }
    frameView(subject, other, fitZoom, intensity, viewSize) {
      let position = { x: subject.x, y: subject.y };
      let zoom = 1;
      if (other) {
        const frame = smoothstep((fitZoom - FRAME_RELEASE_ZOOM) / (MIN_FRAME_ZOOM - FRAME_RELEASE_ZOOM));
        position = {
          x: subject.x + ((other.x - subject.x) / 2) * frame,
          y: subject.y + ((other.y - subject.y) / 2) * frame,
        };
        zoom = 1 + (Math.max(MIN_FRAME_ZOOM, Math.min(1, fitZoom)) - 1) * frame;
      }
      zoom = Math.max(zoom, intensity * 4);
      if (intensity > 0) {
        const hx = Math.max(0, (viewSize.x * (0.5 - FRAME_PADDING_RATIO)) / zoom - FRAME_MARBLE_MARGIN);
        const hy = Math.max(0, (viewSize.y * (0.5 - FRAME_PADDING_RATIO)) / zoom - FRAME_MARBLE_MARGIN);
        const cx = Math.min(subject.x + hx, Math.max(subject.x - hx, position.x));
        const cy = Math.min(subject.y + hy, Math.max(subject.y - hy, position.y));
        const pull = Math.min(1, intensity * 4);
        position = { x: position.x + (cx - position.x) * pull, y: position.y + (cy - position.y) * pull };
      }
      return { position, zoom };
    }
    lerp(cur, target, delta = 10) {
      const d = target - cur;
      return Math.abs(d) < 1 / INITIAL_ZOOM ? target : cur + d / delta;
    }
    renderScene(ctx, viewW, viewH, callback) {
      const zoomFactor = INITIAL_ZOOM * 2 * this.zoom;
      ctx.save();
      ctx.translate(-this.position.x * this.zoom, -this.position.y * this.zoom);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(viewW / zoomFactor, viewH / zoomFactor);
      callback();
      ctx.restore();
    }
  }

  // ---- 파티클 (폭죽) & 스킬 효과 ----
  class ParticleManager {
    constructor() { this.items = []; }
    shot(x, y, count = 200) {
      for (let i = 0; i < count; i++) {
        const force = Math.random() * 250;
        const ang = rad(90 * Math.random() - 180);
        this.items.push({
          x, y,
          fx: Math.cos(ang) * force,
          fy: Math.sin(ang) * force,
          color: `hsl(${Math.random() * 360} 65% 58%)`,
          elapsed: 0,
        });
      }
    }
    update(dt) {
      for (const p of this.items) {
        p.elapsed += dt;
        p.x += (p.fx * dt) / 100;
        p.y += (p.fy * dt) / 100;
        p.fy += (10 * dt) / 100;
      }
      this.items = this.items.filter((p) => p.elapsed <= PARTICLE_LIFETIME);
    }
    render(ctx) {
      for (const p of this.items) {
        ctx.save();
        ctx.globalAlpha = 1 - (p.elapsed / PARTICLE_LIFETIME) ** 2;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 12, 12);
        ctx.restore();
      }
    }
    clear() { this.items = []; }
  }

  // ---- 앱 상태 ----
  const canvas = $("pbCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  let viewW = 960;
  let viewH = 720;
  let pixelScale = 1;
  let sizeFactor = 1;

  const physics = new Box2dPhysics();
  const camera = new Camera();
  const particles = new ParticleManager();
  let marbles = [];
  let winners = [];
  let effects = [];
  let rankKeys = new Map();
  let pendingRemovals = [];
  let minimapBox = { x: MINIMAP_INSET, y: MINIMAP_INSET, w: MINIMAP_WIDTH, h: 0, scale: MINIMAP_SCALE };

  let isReady = false;
  let isRunning = false;
  let hasFinishedAll = false;
  let winnerDeclared = false;
  let winnerIndex = 0;
  let timeScale = 1;
  let goalDist = Infinity;
  let focusOnRival = false;
  let lastTime = 0;
  let elapsed = 0;
  let rankDirty = true;
  let lastRankRender = 0;
  let toastTimer = null;

  function theme() { return THEMES[opts.theme]; }

  function applyTheme() {
    document.body.classList.toggle("theme-light", opts.theme === "light");
    document.body.classList.toggle("theme-dark", opts.theme === "dark");
    $("pbThemeBtn").textContent = opts.theme === "dark" ? "라이트 모드" : "다크 모드";
  }

  function showToast(msg) {
    const t = $("pbToast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function computeWinnerIndex(total) {
    if (total <= 0) return 0;
    if (opts.winnerMode === "last") return total - 1;
    if (opts.winnerMode === "custom") return Math.min(total - 1, Math.max(0, opts.customRank - 1));
    return 0;
  }

  function refreshSize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const width = Math.max(rect.width / 2, 640);
    const height = (width / rect.width) * rect.height;
    viewW = width;
    viewH = height;
    sizeFactor = width / rect.width;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const physW = Math.max(1, Math.round(rect.width * dpr));
    const physH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== physW) canvas.width = physW;
    if (canvas.height !== physH) canvas.height = physH;
    pixelScale = physW / width;
  }

  // ---- 자리표 연결 ----
  // 자리표의 학생 번호와 공 번호가 정확히 같을 때만 순위를 자리에 쓸 수 있다
  function matchesSeatNumbers() {
    return numbers.length === SEAT_NUMBERS.length && SEAT_NUMBERS.every((n) => numbers.includes(n));
  }

  function updateApplyButton() {
    const btn = $("pbApplyBtn");
    btn.hidden = !isSeatMode;
    btn.disabled = !hasFinishedAll || !matchesSeatNumbers();
    btn.textContent = matchesSeatNumbers() ? "이 순위로 자리 배치하기" : "번호가 자리표와 달라요";
  }

  // ---- 게임 제어 ----
  function resetGame() {
    for (const id of pendingRemovals) clearTimeout(id);
    pendingRemovals = [];
    physics.clearMarbles();
    physics.clear();
    physics.createStage(STAGE);
    particles.clear();
    effects = [];
    winners = [];
    marbles = [];
    rankKeys = new Map();
    isRunning = false;
    hasFinishedAll = false;
    winnerDeclared = false;
    timeScale = 1;
    goalDist = Infinity;
    focusOnRival = false;
    $("pbWinnerBanner").hidden = true;
    $("pbExcludeWinnerBtn").hidden = true;

    const total = numbers.length;
    winnerIndex = computeWinnerIndex(total);
    const orders = shuffle(Array.from({ length: total }, (_, i) => i));
    for (let i = 0; i < total; i++) {
      marbles.push(new Marble(physics, orders[i], total, numbers[i]));
    }
    marbles.sort((a, b) => a.id - b.id);

    if (total > 0) {
      const cols = Math.min(total, 10);
      const rows = Math.ceil(total / 10);
      const lineDelta = -Math.max(0, Math.ceil(rows - 5));
      const centerX = 10.25 + (cols - 1) * 0.3;
      const centerY = (1 + rows) / 2 + lineDelta;
      const spawnW = Math.max((cols - 1) * 0.6, 1);
      const spawnH = Math.max(rows - 1, 1);
      const miniReserve = Math.min(MINIMAP_WIDTH + MINIMAP_INSET * 2, viewW * 0.22);
      const actualViewW = Math.max(8, (viewW - miniReserve) / INITIAL_ZOOM);
      const actualViewH = Math.max(8, viewH / INITIAL_ZOOM);
      const zoom = Math.max(1.1, Math.min(Math.min(actualViewW / (spawnW + 3.5), actualViewH / (spawnH + 6)), 3));
      const shiftRight = miniReserve / (2 * INITIAL_ZOOM * zoom);
      camera.initialize({ x: centerX - shiftRight, y: centerY }, zoom);
    } else {
      camera.initialize();
    }

    $("pbStartBtn").textContent = "시작";
    $("pbStartBtn").disabled = !isReady || total === 0;
    $("pbShakeBtn").disabled = true;
    $("pbResetBtn").disabled = !isReady;
    $("pbHudLeft").textContent = total === 0 ? "번호를 추가해 주세요" : `준비 완료 · ${total}개 공`;
    rankDirty = true;
    renderRankList();
    updateApplyButton();
  }

  function startGame() {
    if (!isReady || numbers.length === 0) return;
    if (isRunning || hasFinishedAll || winners.length > 0) {
      resetGame();
    }
    winnerIndex = computeWinnerIndex(marbles.length);
    isRunning = true;
    hasFinishedAll = false;
    winnerDeclared = false;
    camera.shouldFollow = true;
    physics.start();
    for (const m of marbles) m.isActive = true;
    $("pbStartBtn").textContent = "다시 시작";
    $("pbShakeBtn").disabled = false;
    $("pbHudLeft").textContent = `진행 중 · 0 / ${marbles.length}`;
  }

  function declareWinner(marble) {
    winnerDeclared = true;
    particles.shot(viewW, viewH, 200);
    const ball = $("pbWinnerBall");
    const light = theme().marbleLightness;
    ball.style.background = `hsl(${marble.hue} 100% ${light}%)`;
    ball.style.color = light > 60 ? "#0a0e18" : "#ffffff";
    ball.textContent = marble.name;
    $("pbWinnerLabel").textContent = `${winnerIndex + 1}등 당첨!`;
    $("pbWinnerNum").textContent = `${marble.name}번`;
    $("pbWinnerBanner").hidden = false;
    $("pbExcludeWinnerBtn").hidden = false;
  }

  function sortMarbles(dt) {
    const alpha = 1 - Math.exp(-dt / RANK_EMA_SEC);
    let known = 0;
    const keys = new Map();
    for (const m of marbles) {
      const raw = STAGE.goalY - m.y;
      const prev = rankKeys.get(m);
      if (prev !== undefined) known++;
      keys.set(m, prev !== undefined ? prev + (raw - prev) * alpha : raw);
    }
    rankKeys = keys;
    if (known < marbles.length / 2) {
      marbles.sort((a, b) => keys.get(a) - keys.get(b) || b.y - a.y);
      return;
    }
    for (let i = 1; i < marbles.length; i++) {
      const m = marbles[i];
      const k = keys.get(m) + RANK_MARGIN;
      let j = i;
      while (j > 0 && k < keys.get(marbles[j - 1])) {
        marbles[j] = marbles[j - 1];
        j--;
      }
      marbles[j] = m;
    }
  }

  function updateSimulation(deltaTime, currentScale) {
    for (const m of marbles) {
      m.update(deltaTime, currentScale);
      if (m.skillTriggered) {
        effects.push({ x: m.x, y: m.y, size: 0, elapsed: 0 });
        physics.impact(m.id);
      }
      if (m.y > STAGE.goalY) {
        winners.push(m);
        rankDirty = true;
        if (isRunning && !winnerDeclared && winners.length - 1 === winnerIndex) {
          declareWinner(m);
        }
        const removeId = m.id;
        pendingRemovals.push(setTimeout(() => physics.removeMarble(removeId), 500));
      }
    }

    const remaining = marbles.filter((m) => m.y <= STAGE.goalY);
    marbles = remaining;

    // 당첨 순위 공이 확정되기 전에는 커트라인 경쟁 기준으로 슬로모션 & 줌인
    // 확정 후에는 나머지 공들이 모두 결승선을 통과할 때까지 자연스럽게 1x 속도로 추적
    if (!winnerDeclared && marbles.length > 0) {
      const targetIdx = Math.max(0, winnerIndex - winners.length);
      const rivalIdx = marbles[targetIdx + 1] ? targetIdx + 1 : targetIdx - 1;
      const tMarble = marbles[targetIdx];
      const rMarble = marbles[rivalIdx];
      const intOf = (m) => (m ? Math.max(0, 1 - Math.abs(STAGE.zoomY - m.y) / ZOOM_THRESHOLD) : 0);
      focusOnRival = Boolean(tMarble && rMarble && intOf(rMarble) > intOf(tMarble));
      const focus = focusOnRival ? rMarble : tMarble;
      goalDist = focus ? Math.abs(STAGE.zoomY - focus.y) : Infinity;

      if (goalDist < ZOOM_THRESHOLD && focus && focus.y > STAGE.zoomY - ZOOM_THRESHOLD * 1.2 && rMarble) {
        timeScale = Math.max(0.2, goalDist / ZOOM_THRESHOLD);
      } else {
        timeScale = 1;
      }
    } else {
      goalDist = Infinity;
      focusOnRival = false;
      timeScale = 1;
    }

    particles.update(deltaTime);
    for (const ef of effects) {
      ef.elapsed += deltaTime;
      ef.size = (ef.elapsed / SKILL_EFFECT_LIFETIME) * 10;
    }
    effects = effects.filter((ef) => ef.elapsed <= SKILL_EFFECT_LIFETIME);

    if (isRunning) {
      const total = winners.length + marbles.length;
      if (marbles.length === 0 && winners.length > 0) {
        isRunning = false;
        hasFinishedAll = true;
        timeScale = 1;
        $("pbShakeBtn").disabled = true;
        $("pbHudLeft").textContent = `완료 · 전체 ${winners.length}개 통과`;
        showToast("모든 공이 결승선을 통과했어요!");
        updateApplyButton();
        rankDirty = true;
        renderRankList();
      } else {
        const slowTag = timeScale < 0.9 ? " · 슬로우모션" : "";
        $("pbHudLeft").textContent = `진행 중 · ${winners.length} / ${total}${slowTag}`;
      }
    }
  }

  // ---- 렌더링 ----
  function renderEntities(targetCtx, entities, th, forMinimap) {
    targetCtx.save();
    for (const entity of entities) {
      targetCtx.save();
      targetCtx.translate(entity.x, entity.y);
      targetCtx.rotate(entity.angle);
      const style = th.entity[entity.shape.type];
      targetCtx.fillStyle = style.fill;
      targetCtx.strokeStyle = style.outline;
      if (!forMinimap) {
        targetCtx.shadowBlur = style.bloomRadius * pixelScale;
        targetCtx.shadowColor = style.bloom;
      }
      const shape = entity.shape;
      if (shape.type === "polyline") {
        if (shape.points.length > 0) {
          targetCtx.beginPath();
          targetCtx.moveTo(shape.points[0][0], shape.points[0][1]);
          for (let i = 1; i < shape.points.length; i++) {
            targetCtx.lineTo(shape.points[i][0], shape.points[i][1]);
          }
          targetCtx.stroke();
        }
      } else if (shape.type === "box") {
        const w = shape.width * 2;
        const h = shape.height * 2;
        targetCtx.rotate(shape.rotation);
        targetCtx.fillRect(-w / 2, -h / 2, w, h);
        if (!forMinimap) targetCtx.strokeRect(-w / 2, -h / 2, w, h);
      } else if (shape.type === "circle") {
        targetCtx.beginPath();
        targetCtx.arc(0, 0, shape.radius, 0, Math.PI * 2);
        targetCtx.stroke();
      }
      targetCtx.restore();
    }
    targetCtx.restore();
  }

  function renderFinishLine(targetCtx, zoom) {
    targetCtx.save();
    targetCtx.strokeStyle = opts.theme === "dark" ? "rgba(250, 204, 21, 0.85)" : "rgba(180, 83, 9, 0.85)";
    targetCtx.lineWidth = 2.5 / zoom;
    targetCtx.setLineDash([0.35, 0.25]);
    targetCtx.beginPath();
    targetCtx.moveTo(14.5, STAGE.goalY);
    targetCtx.lineTo(16.6, STAGE.goalY);
    targetCtx.stroke();
    targetCtx.restore();
  }

  function renderMinimap(entities, th) {
    const maxH = Math.max(0, viewH - MINIMAP_INSET * 2);
    const scale = Math.min(MINIMAP_SCALE, maxH / STAGE.goalY, MINIMAP_WIDTH / MINIMAP_UNITS);
    minimapBox = { x: MINIMAP_INSET, y: MINIMAP_INSET, w: MINIMAP_UNITS * scale, h: STAGE.goalY * scale, scale };

    ctx.save();
    ctx.fillStyle = th.minimapBackground;
    ctx.translate(MINIMAP_INSET, MINIMAP_INSET);
    ctx.scale(scale, scale);
    ctx.translate(-MINIMAP_MIN_X, 0);
    ctx.fillRect(MINIMAP_MIN_X, 0, MINIMAP_UNITS, STAGE.goalY);

    ctx.lineWidth = 3 / (camera.zoom + INITIAL_ZOOM);
    renderEntities(ctx, entities, th, true);

    // 구슬 그룹 색칠
    const groups = Array.from({ length: MARBLE_COLOR_GROUPS }, () => []);
    const hueStep = 360 / MARBLE_COLOR_GROUPS;
    for (const m of marbles) groups[Math.floor(m.hue / hueStep) % MARBLE_COLOR_GROUPS].push(m);
    groups.forEach((group, i) => {
      if (!group.length) return;
      ctx.fillStyle = `hsl(${(i + 0.5) * hueStep} 100% 70%)`;
      ctx.beginPath();
      for (const m of group) {
        ctx.moveTo(m.x + m.size, m.y);
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      }
      ctx.fill();
    });

    // 결승선 표시
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(14.5, STAGE.goalY);
    ctx.lineTo(16.6, STAGE.goalY);
    ctx.stroke();

    // 현재 카메라 영역 박스
    const z = camera.zoom * INITIAL_ZOOM;
    const vw = viewW / z;
    const vh = viewH / z;
    ctx.strokeStyle = th.minimapViewport;
    ctx.lineWidth = 1 / z;
    ctx.strokeRect(camera.position.x - vw / 2, camera.position.y - vh / 2, vw, vh);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 1;
    ctx.strokeRect(minimapBox.x, minimapBox.y, minimapBox.w, minimapBox.h);
    ctx.restore();
  }

  function renderFrame() {
    const th = theme();
    const entities = physics.getEntities();
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    ctx.fillStyle = th.background;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.scale(INITIAL_ZOOM, INITIAL_ZOOM);
    ctx.lineWidth = 3 / (camera.zoom + INITIAL_ZOOM);
    camera.renderScene(ctx, viewW, viewH, () => {
      renderEntities(ctx, entities, th, false);
      renderFinishLine(ctx, camera.zoom * INITIAL_ZOOM);

      const zoom = camera.zoom * INITIAL_ZOOM;
      for (const ef of effects) {
        const rate = ef.elapsed / SKILL_EFFECT_LIFETIME;
        ctx.save();
        ctx.globalAlpha = 1 - rate * rate;
        ctx.strokeStyle = th.skillColor;
        ctx.lineWidth = 1.2 / zoom;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const viewPort = { x: camera.position.x, y: camera.position.y, w: viewW, h: viewH, zoom };
      const highlightIdx = winnerDeclared ? -1 : winnerIndex - winners.length;
      for (let i = 0; i < marbles.length; i++) {
        marbles[i].render(ctx, zoom, i === highlightIdx, viewPort, th);
      }
    });
    ctx.restore();

    renderMinimap(entities, th);
    particles.render(ctx);
  }

  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(100, now - lastTime);
    lastTime = now;
    elapsed += dt * opts.speed;
    if (elapsed > 100) elapsed %= 100;

    const currentScale = timeScale;
    const stepSeconds = (UPDATE_INTERVAL / 1000) * currentScale;
    let simSeconds = 0;

    while (elapsed >= UPDATE_INTERVAL) {
      simSeconds += stepSeconds;
      physics.step(stepSeconds);
      updateSimulation(UPDATE_INTERVAL, currentScale);
      elapsed -= UPDATE_INTERVAL;
    }

    if (marbles.length > 1) sortMarbles(simSeconds);

    const camIdx = !winnerDeclared && winners.length > 0 ? Math.max(0, winnerIndex - winners.length) : 0;
    const intensity = !winnerDeclared ? Math.max(0, 1 - goalDist / ZOOM_THRESHOLD) : 0;
    camera.update(
      marbles,
      intensity,
      camIdx,
      !winnerDeclared && camIdx === Math.max(0, winnerIndex - winners.length) && focusOnRival,
      { x: viewW / INITIAL_ZOOM, y: viewH / INITIAL_ZOOM }
    );

    renderFrame();
    if (isRunning && (rankDirty || now - lastRankRender > 160)) {
      renderRankList();
      lastRankRender = now;
    }
    requestAnimationFrame(loop);
  }

  // ---- 순위판 & 번호 관리 UI ----
  function renderRankList() {
    rankDirty = false;
    const total = winners.length + marbles.length;
    $("pbCountBadge").textContent = `${winners.length} / ${total}`;
    const list = $("pbRankList");
    const frag = document.createDocumentFragment();
    const light = theme().marbleLightness;

    const appendRow = (m, rankIdx, finished) => {
      const isWin = rankIdx === winnerIndex && (finished || hasFinishedAll);
      const li = document.createElement("li");
      li.className = `pb-rank-item ${finished ? "finished" : "running"}${isWin ? " winner" : ""}`;

      const pos = document.createElement("span");
      pos.className = "pb-rank-pos";
      pos.textContent = `${rankIdx + 1}등`;

      const dot = document.createElement("span");
      dot.className = "pb-dot";
      dot.style.background = `hsl(${m.hue} 100% ${light}%)`;
      dot.style.color = `hsl(${m.hue} 100% ${light}%)`;

      const name = document.createElement("span");
      name.className = "pb-rank-name";
      name.textContent = `${m.name}번`;

      const tag = document.createElement("span");
      tag.className = "pb-rank-tag";
      tag.textContent = isWin ? "★ 당첨" : finished ? "통과" : "진행중";

      li.append(pos, dot, name, tag);
      frag.appendChild(li);
    };

    winners.forEach((m, i) => appendRow(m, i, true));
    marbles.forEach((m, i) => appendRow(m, winners.length + i, false));
    if (total === 0) {
      const li = document.createElement("li");
      li.className = "pb-rank-item running";
      li.textContent = "참가 번호가 없습니다.";
      frag.appendChild(li);
    }
    list.replaceChildren(frag);
  }

  function renderChips() {
    $("pbNumCount").textContent = `${numbers.length}개`;
    const box = $("pbChips");
    const frag = document.createDocumentFragment();
    const light = theme().marbleLightness;
    numbers.forEach((num, idx) => {
      const hue = (360 / Math.max(1, numbers.length)) * idx;
      const chip = document.createElement("span");
      chip.className = "pb-chip";

      const dot = document.createElement("span");
      dot.className = "pb-chip-dot";
      dot.style.background = `hsl(${hue} 100% ${light}%)`;

      const label = document.createElement("span");
      label.textContent = num;

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "×";
      del.setAttribute("aria-label", `${num}번 삭제`);
      del.onclick = () => {
        numbers.splice(idx, 1);
        saveNumbers(numbers);
        syncRankInputBounds();
        renderChips();
        resetGame();
      };

      chip.append(dot, label, del);
      frag.appendChild(chip);
    });
    box.replaceChildren(frag);
  }

  function parseAddedNumbers(raw) {
    const tokens = raw.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
    const out = [];
    for (const tok of tokens) {
      const range = tok.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (range) {
        let a = parseInt(range[1], 10);
        let b = parseInt(range[2], 10);
        if (Math.abs(b - a) > 200) throw new Error("한 번에 200개까지만 범위 추가할 수 있어요.");
        const step = a <= b ? 1 : -1;
        for (let n = a; step > 0 ? n <= b : n >= b; n += step) out.push(String(n));
      } else {
        out.push(tok.slice(0, 6));
      }
    }
    return out;
  }

  function syncRankInputBounds() {
    const inp = $("pbRankInput");
    const max = Math.max(1, numbers.length);
    inp.max = String(max);
    if (opts.customRank > max) {
      opts.customRank = max;
      saveOpts();
    }
    inp.value = String(opts.customRank);
    inp.hidden = opts.winnerMode !== "custom";
    winnerIndex = computeWinnerIndex(numbers.length);
  }

  // ---- 이벤트 연결 ----
  function bindEvents() {
    $("pbStartBtn").onclick = startGame;
    $("pbShakeBtn").onclick = () => {
      if (!isRunning) return;
      physics.shakeAll();
      showToast("공들을 흔들었어요!");
    };
    $("pbResetBtn").onclick = () => {
      resetGame();
      showToast("처음 위치로 되돌렸어요.");
    };
    $("pbApplyBtn").onclick = () => {
      location.href = `index.html#pinball=${winners.map((m) => m.name).join(",")}`;
    };
    $("pbWinnerClose").onclick = () => { $("pbWinnerBanner").hidden = true; };

    $("pbThemeBtn").onclick = () => {
      opts.theme = opts.theme === "dark" ? "light" : "dark";
      saveOpts();
      applyTheme();
      renderChips();
      renderRankList();
    };

    $("pbSpeedBtn").textContent = `${opts.speed}x`;
    $("pbSpeedBtn").onclick = () => {
      opts.speed = opts.speed === 1 ? 2 : 1;
      saveOpts();
      $("pbSpeedBtn").textContent = `${opts.speed}x`;
    };

    $("pbSkillToggle").checked = opts.useSkills;
    $("pbSkillToggle").onchange = (e) => {
      opts.useSkills = e.target.checked;
      saveOpts();
    };

    document.querySelectorAll('input[name="winnerMode"]').forEach((r) => {
      r.checked = r.value === opts.winnerMode;
      r.onchange = () => {
        if (!r.checked) return;
        opts.winnerMode = r.value;
        saveOpts();
        syncRankInputBounds();
        rankDirty = true;
        renderRankList();
      };
    });

    $("pbRankInput").onchange = (e) => {
      const n = Math.max(1, Math.min(Math.max(1, numbers.length), parseInt(e.target.value, 10) || 1));
      opts.customRank = n;
      e.target.value = String(n);
      saveOpts();
      winnerIndex = computeWinnerIndex(numbers.length);
      rankDirty = true;
      renderRankList();
    };

    $("pbExcludeWinnerBtn").onclick = () => {
      const winner = winners[winnerIndex];
      if (!winner) return;
      const idx = numbers.indexOf(winner.name);
      if (idx === -1) return;
      numbers.splice(idx, 1);
      saveNumbers(numbers);
      syncRankInputBounds();
      renderChips();
      resetGame();
      showToast(`${winner.name}번을 목록에서 제외했어요.`);
    };

    $("pbCopyBtn").onclick = async () => {
      const all = [...winners, ...marbles];
      if (!all.length) return showToast("복사할 순위가 없어요.");
      const lines = ["순위\t번호\t비고"];
      all.forEach((m, i) => {
        const finished = i < winners.length;
        const note = i === winnerIndex && finished ? "당첨" : finished ? "통과" : "진행중";
        lines.push(`${i + 1}등\t${m.name}\t${note}`);
      });
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        showToast("순위표를 복사했어요!");
      } catch {
        showToast("복사하지 못했어요.");
      }
    };

    $("pbAddForm").onsubmit = (e) => {
      e.preventDefault();
      const err = $("pbNumError");
      err.hidden = true;
      const raw = $("pbAddInput").value.trim();
      if (!raw) return;
      try {
        const items = parseAddedNumbers(raw);
        let added = 0;
        let dup = 0;
        for (const item of items) {
          if (numbers.includes(item)) { dup++; continue; }
          if (numbers.length >= 200) throw new Error("최대 200개까지만 넣을 수 있어요.");
          numbers.push(item);
          added++;
        }
        $("pbAddInput").value = "";
        saveNumbers(numbers);
        syncRankInputBounds();
        renderChips();
        resetGame();
        if (added > 0) showToast(`${added}개 추가했어요${dup ? ` (중복 ${dup}개 건너뜀)` : ""}.`);
        else if (dup > 0) { err.textContent = "이미 들어 있는 번호예요."; err.hidden = false; }
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      }
    };

    if (isSeatMode) {
      $("pbDefaultNumsBtn").textContent = "자리표 번호로";
      // 번호는 자리표에서 정해 오므로 접어 두고 순위표를 넓게 쓴다
      document.querySelector(".pb-num-panel").open = false;
    }
    $("pbDefaultNumsBtn").onclick = () => {
      numbers = DEFAULT_NUMBERS.slice();
      saveNumbers(numbers);
      $("pbNumError").hidden = true;
      syncRankInputBounds();
      renderChips();
      resetGame();
      showToast(isSeatMode ? "자리표의 번호로 되돌렸어요." : "1~28번으로 초기화했어요.");
    };

    $("pbClearNumsBtn").onclick = () => {
      if (!numbers.length) return;
      if (!confirm("모든 번호를 삭제할까요?")) return;
      numbers = [];
      saveNumbers(numbers);
      syncRankInputBounds();
      renderChips();
      resetGame();
    };

    // 미니맵 마우스 탐색 (hover 시 카메라 이동, 벗어나면 복귀)
    canvas.addEventListener("pointermove", (e) => {
      const x = e.offsetX * sizeFactor;
      const y = e.offsetY * sizeFactor;
      if (
        x >= minimapBox.x && x <= minimapBox.x + minimapBox.w &&
        y >= minimapBox.y && y <= minimapBox.y + minimapBox.h
      ) {
        camera.locked = true;
        camera.targetPosition = {
          x: (x - minimapBox.x) / minimapBox.scale + MINIMAP_MIN_X,
          y: (y - minimapBox.y) / minimapBox.scale,
        };
      } else {
        camera.locked = false;
      }
    });
    canvas.addEventListener("pointerleave", () => { camera.locked = false; });

    window.addEventListener("resize", refreshSize);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(refreshSize).observe(canvas);
    }
  }

  // ---- 시작 ----
  async function init() {
    applyTheme();
    syncRankInputBounds();
    renderChips();
    bindEvents();
    refreshSize();

    try {
      await physics.init();
      isReady = true;
      $("pbLoading").hidden = true;
      resetGame();
      requestAnimationFrame(loop);
    } catch (e) {
      console.error(e);
      $("pbLoading").innerHTML = "<p>물리 엔진을 불러오지 못했어요. 새로고침해 주세요.</p>";
      $("pbHudLeft").textContent = "초기화 오류";
    }
  }

  init();
})();
