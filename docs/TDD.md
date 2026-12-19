# Jolly Blocks 1.0 GA · 技术设计文档

| 项目 | 约定 |
|---|---|
| 设计依据 | [PRD.md](./PRD.md) · 1.0 GA，2026-12-18 修订，F01–F12 与 AC01–AC40 |
| 文档 | Technical Design Document · 1.0 · 2026-12-18 · 中文 |
| 目标仓库 | [victorunique/jolly-blocks](https://github.com/victorunique/jolly-blocks) · 文档路径 `docs/TDD.md` |
| 发布标识 | About 显示 `Jolly Blocks 1.0`，包版本 `1.0.0`，标签 `v1.0.0` |
| 运行平台 | 浏览器和已安装的 PWA，手机优先，英文界面 `en-GB` |
| 交付边界 | 纯静态前端，单机无尽模式，Cloudflare Pages 原生 Git 集成。无业务后端、账号、外部 API、遥测或 GitHub Actions |
| 文档性质 | 供实现、代码审查和测试使用。文中类型为边界契约，示例为设计用例，发布结果须另行记录 |

**架构结论**　一个浏览器标签页内只运行一个对局控制器。纯 TypeScript 引擎按逻辑时间处理命令。Canvas 读取棋盘快照，React 只订阅用户看得见的状态变化。IndexedDB 负责成绩、存档和写入权。Service Worker 只处理版本化静态资源。游戏运行不依赖网络应答。

**阅读路径**　[系统边界](#system) · [代码组织](#modules) · [状态契约](#state) · [游戏算法](#engine) · [时钟](#clock) · [交互](#input) · [渲染](#view) · [本地事务](#data) · [音频](#sound) · [离线升级](#pwa) · [发布](#ship) · [质量](#quality) · [验收追踪](#trace) · [实现顺序](#plan) · [技术依据](#refs)

<a id="system"></a>

## 1. 系统边界与技术决策

### 1.1 运行视图

```mermaid
flowchart TB
  subgraph Device["浏览器 · 同一站点存储空间"]
    subgraph Tab["前台标签页"]
      ReactUI["React 页面与 DOM 控件"] --> Inputs["键盘与指针适配器"]
      Inputs --> Controller["GameController"]
      Clock["逻辑时钟"] --> Controller
      Controller --> Core["纯 TypeScript 引擎"]
      Core --> Result["新状态与领域事件"]
      Result --> Controller
      Controller --> HUD["不可变 UI 快照"]
      HUD --> ReactUI
      Controller --> Draw["Canvas 2D"]
      Controller --> Audio["Web Audio"]
      Controller --> Repo["存储适配器"]
    end
    Repo --> DB[("IndexedDB")]
    Other["其他标签页"] --> DB
    Other -.-> Controller
    UIUpdate["安装与更新协调器"] --> SW["Service Worker"]
    SW --> Assets[("Cache Storage")]
  end
  SW -->|首次安装与检查更新| Pages["Cloudflare Pages 静态源"]
  Git["GitHub 生产分支"] -->|原生 Git 集成| Pages
```

首次 HTML 请求直接到 Pages。受控后，页面导航和游戏资产由 Service Worker 按版本提供。用户输入、昵称、分数、对局快照都留在浏览器内。跨标签通知只传递代次、状态和修订号。

### 1.2 决策记录

| 编号 | 采用方案 | 理由与代价 |
|---|---|---|
| D01 | 一个 Vite SPA，根路径 `/`，内部页面状态机 | 首页、游戏、榜单可共享控制器。刷新统一回首页，放弃深链接到对局内部 |
| D02 | 主线程纯引擎，Canvas 2D 棋盘，DOM 交互 | 只有 180 个棋盘格。避免跨线程同步，需严格限制绘制和主线程阻塞 |
| D03 | React `useSyncExternalStore` 订阅缓存快照 | React 与游戏时钟解耦。通过窄接口发布 HUD，避免每帧整页重渲染 [1] |
| D04 | 逻辑时间按 1 ms 整数步推进，单帧最多 100 步 | 45、55、160、748 ms 等阈值无需四舍五入到显示帧。仅计时器变化时不分配棋盘或发 UI 事件 |
| D05 | IndexedDB 原生事务，单一活动存档 | 允许多标签读取和主动接管。用户清理站点或换设备后无法依赖云端找回 |
| D06 | Vite PWA 的 injectManifest 构建自定义 SW | 可控制预缓存完整性、等待更新、多标签和回滚。需自行测试缓存清理及异常路径 [7][8] |
| D07 | 依赖最小化，CSS Modules 和 CSS 自定义属性 | React、React DOM 为运行主体。无需全局状态框架、路由库、UI 套件或远程字体 |

**设计优先级**　玩法、英文文案、平台范围和验收结果遵循 PRD。本文选定的随机序列、同刻事件顺序、存储代次机制和更新协议属于实现约定。改变可能影响成绩的规则必须同步规则版本、测试样例及 PRD。代码目录为目标结构，不推断远端仓库现状。

<a id="modules"></a>

## 2. 仓库结构与模块职责

```text
jolly-blocks/
├── docs/
│   ├── PRD.md
│   ├── TDD.md
│   └── UI-UX.md          # 下一阶段的界面与交互设计文档
├── README.md  CHANGELOG.md
├── package.json  package-lock.json  .node-version  .gitignore
├── index.html  vite.config.ts  tsconfig.json  eslint.config.js
├── vitest.config.ts  playwright.config.ts
├── public/
│   ├── icons/  audio/  404.html
│   └── _headers
├── src/
│   ├── main.tsx
│   ├── app/          App.tsx, navigation.ts, screens/, dialogs/
│   ├── components/   Hud, Board, Controls, PiecePreview, ScoreTable
│   ├── runtime/      controller.ts, clock.ts, uiStore.ts, lifecycle.ts
│   ├── game/         model.ts, rules.ts, pieces.ts, bag.ts, collision.ts
│   │                 rotation.ts, scoring.ts, engine.ts, invariants.ts
│   ├── input/        keyboard.ts, pointers.ts, gestures.ts, repeat.ts
│   ├── rendering/    canvas.ts, geometry.ts, tiles.ts, effects.ts
│   ├── storage/      database.ts, repository.ts, codec.ts, migrations.ts
│   │                 ownership.ts, ranking.ts, memory.ts
│   ├── audio/        mixer.ts, assets.ts
│   ├── pwa/          sw.ts, register.ts, updates.ts
│   ├── styles/       tokens.css, layout.css, components/
│   └── content/      en-GB.ts, credits.ts
├── scripts/          check-assets.mjs, check-budgets.mjs
└── tests/            fixtures/, unit/, integration/, e2e/, release/
```

同一行的多项表示同级文件或目录。`dist/` 为生成物，`public/` 文件按原路径发布。音频文件名带内容版本，资源清单由构建生成。源文件、测试夹具和产品文档不进入静态站点。

| 边界 | 对外操作 | 禁止的依赖或副作用 |
|---|---|---|
| game | `createRun`、`step`、`canPlace`、`landingDistance`、`scoreLock` | React、DOM、Date.now、网络、直接读写存储 |
| runtime | `start`、`dispatch`、`pause`、`resume`、`saveAndExit`、`dispose` | 不复制碰撞、排序和计分规则 |
| input | 将原始事件转换为指令与按住状态 | 不读取棋盘内部矩阵，不直接改坐标 |
| rendering | `resize`、`render`、`dispose` | 不推进重力、随机序列、动画结束或得分 |
| storage | `open`、`acquire`、`checkpoint`、`finalise`、`listBest`、`reset` | 不导入页面、引擎循环或音频对象 |
| pwa | `register`、`probe`、`requestUpdate` | 不访问玩家记录，不替页面决定保存或重开 |
| app | 路由状态、确认、焦点、用户可读错误与设置 | 不以组件挂载次数驱动开局或结算 |

采用 TypeScript strict、`noUncheckedIndexedAccess` 和 `exactOptionalPropertyTypes`。核心规则模块单独限定 ES 类型库。ESLint 约束 game 的导入方向。SW 单独使用 WebWorker 类型环境，避免 DOM 和 Worker 全局声明相互污染。

<a id="state"></a>

## 3. 数据结构、命令与生命周期

### 3.1 权威状态

```ts
type Difficulty = 'Easy' | 'Normal' | 'Hard' | 'Expert'
type PieceId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type Rotation = 0 | 1 | 2 | 3
type Board = Readonly<Uint8Array>
type Piece = Readonly<{
  id: PieceId
  token: number
  rotation: Rotation
  x: number
  y: number
}>
type Phase =
  | { kind: 'FALLING' }
  | { kind: 'LOCK_DELAY' }
  | { kind: 'CLEAR_ANIMATION', remainingMs: number,
      beforeClear: Board, fullRows: readonly number[] }

interface Run {
  readonly runId: string
  readonly rulesVersion: 1
  readonly nickname: string
  readonly difficulty: Difficulty
  readonly board: Board
  readonly active: Piece
  readonly next: readonly [PieceId, PieceId]
  readonly bag: readonly PieceId[]
  readonly rngState: number
  readonly hold: PieceId | null
  readonly holdUsed: boolean
  readonly score: number
  readonly lines: number
  readonly combo: number
  readonly phase: Phase
  readonly gravityMsUsed: number
  readonly lockMsUsed: number
  readonly lockResets: number
  readonly activeElapsedMs: number
}
type Action = 'LEFT' | 'RIGHT' | 'SOFT_STEP' | 'HARD_DROP' |
              'ROTATE_CW' | 'ROTATE_CCW' | 'HOLD'
type GameCommand = {
  runId: string
  pieceToken: number
  atMs: number
  seq: number
  action: Action
}
type EndReason = 'HIDDEN_OCCUPIED' | 'SPAWN_BLOCKED'
type DomainEvent =
  | { type: 'MOVED' | 'ROTATED' | 'HELD' | 'LOCKED' | 'LEVEL_UP' }
  | { type: 'DROPPED', cells: number, hard: boolean }
  | { type: 'CLEARED', count: number, bonus: number }
  | { type: 'ENDED', reason: EndReason }
type Final = Pick<Run, 'runId' | 'rulesVersion' | 'nickname' |
  'difficulty' | 'score' | 'lines' | 'activeElapsedMs'> & { reason: EndReason }
type Transition = (
  | { kind: 'live', run: Run }
  | { kind: 'ended', result: Final, finalBoard: Board }
) & { events: readonly DomainEvent[] }
```

- 活动块与落点绝不写进锁定棋盘。`board[y * 9 + x]` 值 0 表示空格，1–8 为形状编号。对局内只在合并、压实、复制持久快照时分配新棋盘数组。只读类型不能防住底层缓冲区被修改，模块外不得获得可写别名。
- `level`、Ghost、Best、速度是派生值。活动块 token 从 1 开始，每次成功生成或暂存交换加一。token 持久化，输入队列和按键状态不会恢复。
- 随机源、runId、UTC 完局时间由控制器注入。时钟余量、持久化修订号与浏览器焦点各有独立职责，不参与积分。终局没有可操作的 active，最终画面和结果页在内存保留至用户离开。
- `step` 对同一状态和同一有序输入给出完全相同的结果。实现可在一次时间推进中使用局部可变计数器，只在返回时生成新快照。发往音频、渲染和存储的事件按运行时序号消费一次，恢复存档不重播。

### 3.2 页面与对局分层

```mermaid
stateDiagram-v2
    [*] --> Boot
    Boot --> Home: load preferences and saved summary
    Home --> Playing: Play or Resume
    Playing --> Paused: pause or interruption
    Paused --> Playing: Resume or confirmed restart
    Paused --> Home: saved or confirmed discard
    Playing --> GameOver: end condition
    GameOver --> Home: Home
    GameOver --> Playing: Play again
    state Playing {
        [*] --> Spawn
        Spawn --> Falling: free below
        Spawn --> Grounded: supported
        Falling --> Grounded: touches support
        Grounded --> Falling: leaves support
        Grounded --> Lock: delay expires
        Falling --> Lock: hard drop
        Grounded --> Lock: hard drop
        Lock --> Spawn: no rows and legal
        Lock --> Clear: rows and legal next piece
        Clear --> Spawn: presentation ends
    }
```

图中 Spawn 表示检查已选定积木的接地状态，Lock 表示同步提交，均非可持久阶段。Hold 成功后也进入相同接地检查。清行动画结束不会再次抽块。判负可在锁定或交换出生时发生。暂停冻结整个 Run，包括展示剩余时间。

| 入口 | 状态约束与转换 |
|---|---|
| 首次加载、刷新、PWA 冷启动 | Boot 读取本地设置与存档摘要，始终进入 Home。SW、字体及音频下载不阻塞已可用的游戏 |
| Home → Play | 校验昵称与难度，取得写入资格，创建 runId 和种子，提交初始快照后开始计时。数据库不可用时使用内存仓库并显示警告 |
| 已有存档 | 显示原昵称、分数和难度。Resume 使用原局。New game 在确认后事务替换预期 runId，冲突时重读，取消不修改 |
| 暂停或覆盖层 | 先冻结计时、释放指针和按键、暂停音频，再保存。设置与帮助返回原页面。排行榜记录来源页面，Back 恢复原页面 |
| 退出、放弃、重开 | Save and exit 等待提交。失败仍暂停。Discard game 删除匹配局。Restart 确认后事务替换原局，保留昵称难度，换新种子，均不入榜 |
| 结算 | 立即显示最终数据，保存状态独立为 pending、saved、failed 或 memory。提交后更新 Best 和榜单。失败可 Retry，离开前明确说明未保存的结果及仍可能存在的旧局 |


<a id="engine"></a>

## 4. 游戏引擎与确定性规则

### 4.1 积木与随机序列

规则常量以 `src/game/rules.ts` 和 `pieces.ts` 为唯一来源。`#` 是占用，`.` 是空白，`/` 换行。构建时生成四种旋转的局部坐标、宽高及排序后的坐标签名。每袋共 31 格。

| ID | 名称 | 矩阵 | 颜色 |
|---|---|---|---|
| 1 | Pair | `##` | #42B8D5 |
| 2 | Dash | `###` | #FF9B55 |
| 3 | Bend | `#./##` | #8876DB |
| 4 | Tile | `##/##` | #FFD05A |
| 5 | Step | `.##/##.` | #EC80AA |
| 6 | Hook | `#.../####` | #F57668 |
| 7 | Pocket | `##/##/#.` | #7ABC69 |
| 8 | Bridge | `#.#/###` | #799EE5 |

随机数只用于游戏洗牌。外部提供非零 uint32 种子，零替换为 1。使用以下 JavaScript 参考函数作为跨平台测试基准。出袋方向为数组从左到右。

```js
function shuffleBag(seed) {
  let s = (seed >>> 0) || 1
  const bag = [1, 2, 3, 4, 5, 6, 7, 8]
  for (let i = 7; i > 0; i--) {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    const j = Math.floor((s / 4294967296) * (i + 1))
    const old = bag[i]
    bag[i] = bag[j]
    bag[j] = old
  }
  return { bag, rngState: s }
}
```

| 输入 | 完整出袋序列 | 洗牌后 rngState |
|---|---|---|
| 1 | 2, 6, 5, 3, 7, 4, 8, 1 | 632435482 |
| 632435482 | 6, 8, 3, 2, 7, 5, 4, 1 | 82049198 |

只在取块且余袋为空时生成下一袋。初始取三块，第一块活动，后两块预览。种子 1 的初始状态应为 `active=2, next=[6,5], bag=[3,7,4,8,1]`。首次 Hold 后 `active=6, hold=2, next=[5,3]`，再次 Hold 无效。6 锁定后 5 出场，交换得到 `active=2, hold=5, next=[3,7]`。非空交换不碰随机数和队列。

### 4.2 几何运算

1. **生成**　坐标原点在模型左上，x=0…8，y=0…19。出生位置 `(floor((9-w)/2), 2)`，朝向 0。仅 y=2…19 可见。若出生位置冲突，直接判负，禁止自动偏移。每次成功生成重置接地、重力和输入状态。
2. **碰撞**　对形状的每个实格求世界坐标，先判上下左右边界，再读棋盘。只要一个位置非法即失败。Ghost、软降、硬降、移动和旋转均调用同一函数。沿 y+1 逐格搜索最大可降距离 d，最多检查 20 行。d=0 时不画落点。
3. **旋转**　局部坐标 (u,v) 顺时针变为 (h−1−v,u)，逆时针变为 (v,w−1−u)。比较签名，完全相同立即返回原状态。否则以原左上角为基准，依次试 `(0,0),(-1,0),(1,0),(-2,0),(2,0),(0,-1),(-1,-1),(1,-1),(0,-2),(0,-3)`。首个合法候选生效，失败不改变计时或分数。
4. **接地**　动作前已接地且左右或旋转成功，重置次数小于 8 时归零已用锁定时间并加一次。再检测新位置。悬空时暂停锁定累计，重新接地继续。重置耗尽后保留原累计值。对称旋转和无效动作无重置。软降撞底不锁定，硬降即使 d=0 也锁定。
5. **暂存**　两次锁定间仅可一次。空槽消费预览头并补一块，有槽仅交换。只存 ID，取出恢复初态。交换成功保持 holdUsed=true，锁定后才解除。失败走出生冲突结算，先前距离分仍有效。

### 4.3 锁定、消除和判负

```text
lock(run)
  merged ← copy(board) + active cells
  fullRows ← all complete rows in 0..19
  compacted ← stable bottom-up compaction of non-full rows
  fill remaining top rows with zero
  score ← scoreLock(oldLevel, oldCombo, fullRows.length, compacted)
  update lines, combo and derived level
  if compacted contains a cell in rows 0 or 1
      return ended(HIDDEN_OCCUPIED)
  draw exactly one replacement for the preview queue
  spawn previous next[0], reset holdUsed and timers
  if spawn collides
      return ended(SPAWN_BLOCKED)
  if fullRows is not empty
      return live(CLEAR_ANIMATION, merged, fullRows, 160 ms)
  return live(grounded ? LOCK_DELAY : FALLING)
```

压实从 y=19 逆序，读写游标分别向上移动。写游标只在复制非满行后递减。每次锁定扫描 180 格，时间与空间均为 O(宽×高)。活动块最大 5 格。消除特效使用独立的 merged 快照，完成后的压实棋盘、分数和下一块已经确定。动画结束只切换阶段，不再次调用 lock。控制器只将一次完整转换交给存储层。

### 4.4 计分与难度

| 难度 | 初始间隔 ms | 最小间隔 ms | 锁定时限 ms | 第 2 级间隔 ms |
|---|---:|---:|---:|---:|
| Easy | 1200 | 320 | 800 | 1056 |
| Normal | 850 | 170 | 650 | 748 |
| Hard | 570 | 100 | 500 | 502 |
| Expert | 360 | 65 | 350 | 317 |

- `L = 1 + floor(lines / 8)`，重力间隔为 `max(minMs, round(initialMs × 0.88^(L−1)))`。表中幂运算在 TypeScript 用 `**`。等级增长不改变正在结算的奖励。
- 移动时成功软降一格立即 +1，硬降立即 +2d，自然重力 +0。消行数 n，连消次数 `c = n > 0 ? oldCombo + 1 : 0`。无消行锁定奖励为 0。n>0 时奖励为 `L × (50n(n+1) + 30(c−1) + (全清 ? 250 : 0))`。全清只看压实后的锁定格。
- 累加至 `Number.MAX_SAFE_INTEGER` 饱和。实现用非负整数和受检乘加，分数不能回绕。仅在锁定时计算行数与新等级。禁止对保存或恢复事件重复计分。

| 测试夹具 | 必须断言 |
|---|---|
| 空盘 Dash，出生 x=3、y=2 | 立即硬降 d=17 得 34 分。先软降 2 格再硬降 15 格共 32 分 |
| 已有 7 行，新增 2 行，未连消且非全清 | 锁定 +300，累计 9 行，Normal 下块间隔 748 ms |
| L=2，原 combo=1，硬降 5 格消 2 行，非全清 | 即时 +10，锁定 +600+60，总增 670 |
| L=2，原 combo=1，本次清 1 行且全清，无位移分 | +200+60+500=760 |
| 局部旋转修正 | 空盘横向 Dash 在 (3,19) 顺时针旋转，首个可行偏移 (0,−2)，落在 (3,17) |
| 四行夹具 | 竖向 Hook 顺时针形态局部点 (0,0)…(0,3) 和 (1,0)。底部四行只留该轮廓，其上为空。锁定后四行全清，L=1 且首消时 +1250 |

<a id="clock"></a>

## 5. 时钟、输入顺序和中断

### 5.1 时间模型

`requestAnimationFrame` 仅作为前台调度和提交绘制的入口 [2]。调度器从同一单调时间源采样，保留不足 1 ms 的余量。每帧将非负经过时间限幅至 100 ms，再累加余量，最多消费 100 个整数毫秒。超过限幅的前台卡顿不跨帧追赶。用可注入 FakeClock 回放测试。

- 每帧开始将排队输入映射到本帧可消费的逻辑区间，按 `(atMs, seq)` 升序。已经晚到的事件放到当前逻辑时刻，禁止回退。时间戳使用事件进入适配器时的同一单调时钟。余量保留在调度器，保存精度为整数毫秒。
- 对每个区间先消费截至事件时刻的逻辑时间，再处理该时刻命令。同一毫秒先结束到期展示或锁定，再处理垂直下降、水平重复和其余外部指令。提前检查该时刻是否存在匹配当前 token 的软降，合并同刻的重力与首次软降。展示期间收到的动作按接收时阶段丢弃。一次锁定或交换后废弃旧 token。同刻收到 Pause、隐藏、失焦或方向切换时优先冻结最近一次已提交的状态，取消未处理对局输入。
- FALLING 才累加重力。按 Down 立即软降一步，成功后将重力余数归零，按住期间每 45 ms 一步并暂停普通重力。松开后以新间隔重新计时。手势软降仅逐格请求，不锁存按住状态。重力和软降同刻发生只移动一次，主动软降优先。碰撞失败没有位移分。
- LOCK_DELAY 只累计有效接地毫秒，水平重复仍生效。落地当刻消耗 0 ms，下一毫秒才累计。生成或离开地面后重新计算重力间隔。CLEAR_ANIMATION 精确消耗 160 ms，屏蔽棋盘输入，允许暂停。剩余帧时间继续交给新阶段。
- `activeElapsedMs` 包含前台有效对局时间和消行展示，不计暂停、首页、切后台或等待存档。动画计时不依赖 CSS animationend。恢复时清零上一帧时钟基准，不追加墙钟差。

### 5.2 场景验证与资源释放

| 操作时间线 | 期望 |
|---|---|
| Normal，稳定帧间隔，空盘 Dash | 逻辑 t=849 ms 仍在 y=2，850 ms 到 y=3。屏幕在下一个绘制帧反映变化 |
| Easy 已接地 799 ms，碰壁，推进 1 ms | 直接锁定，不获得额外时间 |
| 已使用 8 次重置，Normal 已接地 600 ms，移离平台 | 空中不累计，重新接地再过 50 ms 锁定 |
| 展示阶段已过 70 ms，切后台 30 秒后恢复 | 余 90 ms，分数和预览均不变，恢复后不重播原音效 |
| 失焦前按住 Left，回来未放键 | 恢复不自动移动，等待释放后再次按下 |

每个控制器只持有一个 rAF 句柄、一个输入订阅组和一个音频混音器。用 `AbortController` 统一清理事件。控制器未挂载或页面隐藏时取消调度。`dispose()` 可重复调用，清理捕获、观察器、频道和音频。React 开发模式重复挂载不能重复创建对局、扣分或写入存档。异步回调须校验当前控制器代次。

<a id="input"></a>

## 6. 输入适配与防误触

| 动作 | 键盘 | 按钮 | 棋盘触屏 |
|---|---|---|---|
| LEFT / RIGHT | ← / A，→ / D | Left / Right | 左右拖动 |
| SOFT_STEP | ↓ / S | Down | 逐格下滑 |
| ROTATE_CW / ROTATE_CCW | ↑ / X，Z | Rotate clockwise / Rotate anticlockwise | 轻触只顺时针 |
| HARD_DROP / HOLD | Space，C / Shift | Drop / Hold | 不映射 |
| 暂停或继续 | Escape / P | Pause / Resume | 不映射 |
| 帮助 | H | How to play | 先暂停 |

- 键盘由游戏区处理。文本框、输入法组合、快捷键组合、对话框和按钮自然激活优先。Shift 单键暂存在独立按下又释放且未形成组合时触发。忽略操作系统自动重复。焦点在按钮时 Space/Enter 只产生原生按钮动作。
- 左右首次动作立即执行，150 ms 后首次重复，之后每 55 ms。相反方向最后按下优先，释放后另一键若仍按住则重新开始延迟。持有状态绑定 runId 与 token。新块出现后旧物理键须先释放。
- Pointer Events [3] 按 pointerId 追踪。移动/Down 在 pointerdown 执行，按住才重复，抑制同次物理操作的合成 click。旋转、暂停、Hold 和 Drop 在有效 click 执行，记录起始 token 和结束位置。移出后释放、pointercancel、旧块或已取消手势不得触发。保留无指针起点的键盘与辅助技术 click。
- 棋盘开启手势时局部应用 `touch-action: none`，关闭时恢复默认。按下记录起点、时间、最大偏移、格宽和 token。≤220 ms 且最大欧氏位移 ≤8 CSS px 判为轻触。主轴 ≥12 px 且至少为次轴的 1.25 倍时锁轴。水平首次跨阈值即一步，余量按格宽累积，反向以净位移计算。下滑从起点累计每格一次软降，向上不执行。拖动后永不触发点击旋转。
- 同一棋盘第二触点出现即取消至全部释放。两个独立按钮可同时按，按住 Left 再点 Rotate 有效。失去捕获、暂停、新块、页面关闭须清空相关状态。对移动按键的 capture 与单次 click 按钮分别处理，防止普通释放产生的 lostpointercapture 吞掉 click。

<a id="view"></a>

## 7. React、Canvas 与响应式布局

### 7.1 组件边界

`AppShell` 持有导航与对话框栈。`HomeScreen` 展示昵称、难度、Play 或 Resume 和 New game。`GameScreen` 组合 `Hud`、`BoardCanvas`、`PiecePreview`、`Controls` 和暂停覆盖层。`ResultScreen`、`LocalLeaderboard`、`Settings`、`HowToPlay`、`About` 复用 DOM 组件。英文文案集中在 `content/en-GB.ts`。

控制器提供 `subscribe(listener) → unsubscribe` 和 `getSnapshot() → HudSnapshot`。仅当分数、最佳、等级、行数、难度、Hold、Next、暂停、错误或保存状态改变时创建新对象。Best 只读当前已完成最佳，无记录显示 “—”。游戏区显示等级、连消或全清提示，过期后移除。榜单查询附带请求序号，迟到结果不得覆盖刚切换的难度。

### 7.2 布局与绘制

| 条件 | 布局决策 |
|---|---|
| 320–479 px 竖屏 | 顶部统计及两块 Next，中央 1∶2 棋盘，底部五枚移动/旋转按钮和独立 Hold、Drop |
| 480–767 px | 根据扣除安全区后的高度选择竖向紧凑布局或横向三栏 |
| 768–1023 px | 平板优先让棋盘高度最大化，预览和控制移向两侧 |
| ≥1024 px | 中央棋盘、双侧信息栏、鼠标可点击控制及键盘说明 |
| 低高度横屏 | 优先于宽度断点。左侧统计与移动，中央棋盘，右侧预览、旋转、暂存与硬降 |

以 `100dvh`、`100vh` 回退值、四边安全区和 ResizeObserver 得到可用区域。格宽 `s=floor(min(W/9,H/18))`，CSS 画布宽高 `9s × 18s`。320×568 的 PRD 样例扣除 120+104+38 后剩 306 px，s=17。触控目标至少 44×44，首选 48×48，间距 ≥8 px。高放大下允许纵向滚动，不能裁切控件或横向溢出。输入框软键盘使用页面滚动，不重置棋盘。

- `dpr=min(devicePixelRatio || 1,2)`，缓冲区尺寸四舍五入。重设宽高后用实际缓冲区与 CSS 尺寸的比值调用 setTransform，避免重复 scale。模型位置映射为 `(x*s,(y-2)*s)`，裁掉隐藏行。
- 正常帧依次绘制背景网格、锁定格、紫色虚线落点、活动块。展示阶段绘制 beforeClear 和满行高亮，暂不绘制新块。减少动态效果时使用静态高亮。仅在脏帧重画棋盘，几何或 DPR 变化时重建格子图块缓存。性能测试时以连续变化的实际对局场景产生脏帧，单独记录静止时段被跳过的帧。
- 单一主题。奶油底 #FFF5E7，面板 #FFFCF6，棋盘 #F3E9F8，网格 #DED1E6，文字 #382C50，紫色焦点 #6950BC，主按钮 #F57668。圆角、描边和 1–2 px 缝隙区分单元。控制态同时使用轮廓与文字，不依赖颜色。系统深浅变化不切换主题。
- HTML 原生按钮、表单、表格和模态框提供语义。模态打开后限定焦点，关闭归还焦点，危险确认默认选 Cancel。aria-live 仅在消行、升级、暂停及结束时播报。普通文字对比 ≥4.5∶1，大字与必要图形 ≥3∶1。减少动态效果跟随系统或手动开启，每秒明显闪烁不超过三次。实时棋盘仍需视觉判断。

<a id="data"></a>

## 8. IndexedDB、存档与本地排行榜

### 8.1 数据库契约

数据库名 `jolly-blocks`，初始版本 1。同一来源及同一浏览器存储分区下共享。用原生 IndexedDB 读写事务封装仓库。设置、活动局、成绩、元数据分开存储。数据库升级在 versionchange 事务内进行 [4]。

| 对象仓库 | 主键与索引 | 数据 |
|---|---|---|
| settings | 外部键 `preferences` | 默认昵称 Player、Normal、音乐与音效开启、音量 35/45、落点与手势开启、减弱动画偏好、教程标记 |
| sessions | 外部键 `active` | 一份 SessionRecord。包括 Run 的完整值、版本、代次、修订号及保存时间 |
| scores | 内联复合主键 `[rulesVersion,difficulty,nicknameKey]`，非唯一索引 `byPartition=[rulesVersion,difficulty]` | 每档每人一条最佳，分区内最多 100 条 |
| meta | 外部键 `writer` | 写入页面标识、单调代次、最后提交修订号、活动 runId 或 null。可另存无用户信息的格式兼容标记 |

```ts
type Writer = Readonly<{
  ownerId: string | null
  epoch: number
  revision: number
  activeRunId: string | null
}>
type SessionRecord = Readonly<{
  schemaVersion: 1
  rulesVersion: 1
  revision: number
  epoch: number
  savedAt: string
  run: Run
}>
type ScoreRecord = Readonly<{
  rulesVersion: number
  difficulty: Difficulty
  nicknameKey: string
  nickname: string
  runId: string
  score: number
  lines: number
  level: number
  durationMs: number
  completedAt: string
}>
type Failure = 'UNAVAILABLE' | 'QUOTA' | 'STALE_WRITER' | 'STALE_RUN' |
  'CONFLICT' | 'CORRUPT' | 'INCOMPATIBLE' | 'ABORTED'
type Outcome<T> = { ok: true, value: T } | { ok: false, code: Failure }
type Guard = Readonly<{ ownerId: string, epoch: number, revision: number }>
interface RunRepository {
  acquire(expected: Writer, takeover: boolean):
    Promise<Outcome<{ guard: Guard, saved: SessionRecord | null }>>
  begin(guard: Guard, replaceRunId: string | null, run: Run): Promise<Outcome<Guard>>
  checkpoint(guard: Guard, run: Run): Promise<Outcome<Guard>>
  finalise(guard: Guard, result: Final, completedAt: string):
    Promise<Outcome<{ guard: Guard, retained: boolean, newBest: boolean }>>
  discard(guard: Guard, runId: string): Promise<Outcome<Guard>>
  listBest(version: number, difficulty: Difficulty):
    Promise<Outcome<readonly ScoreRecord[]>>
  reset(guard: Guard): Promise<Outcome<Writer>>
}
```

时间字段使用 UTC ISO 字符串，持续时间用单调有效毫秒。用结构化克隆保存 Uint8Array。持久层不存 DOM、AudioContext、rAF、指针、输入队列、焦点和未提交 Promise。会话摘要从 active 派生，避免额外副本。没有缓存对象的 JSON 往返转换。

仓库实例在构造时绑定本页随机 ownerId。上表列出对局写入契约，偏好适配器另提供 `readPreferences()` 和 `savePreferences(guard, preferences)`，后者成功返回更新后的 Guard。读取时对数值限幅并对缺省项补默认值。滑杆交互先即时生效，合并高频写入，关闭设置时提交最终值。

### 8.2 单写入者与接管

- 每个新页面实例分配独立 ownerId，不能从可被复制的页面存档复用。启动先读 meta。若没有所有者，在读写事务内重新比较并取得写入权。另一页面仍拥有写入权时可只读查看，并提供 “Continue here”。关闭时尽力释放，异常退出残留的所有者可显式接管。刷新后若旧 ownerId 尚在，Resume 必须先完成写入权校验。仅在确认没有活跃原页时安全续接，否则先显示接管提示。
- 接管以 meta 和 sessions 的一次读写事务执行。校验看到的旧 ownerId 与 epoch，若其他页面已先接管则返回冲突并刷新。读取最新存档，递增 epoch，更新 ownerId 和存档外层代次。成功后再允许 Resume。无法确认旧页存活时保守显示接管入口，不基于超时静默覆盖。
- 写操作包括设置、存档、开局、放弃、重置和结算。统一经过同页串行队列，在事务内核对 ownerId、epoch、revision 及相关 runId。每次提交更新 meta.revision。待执行写入在队首使用本页最新已提交修订号，但保留入队时的 ownerId、epoch、runId 与快照序号。过期请求直接丢弃。只有 begin 能新建 active。
- BroadcastChannel 只负责加快通知。原页收到接管、恢复前台或写入被拒绝时立即暂停、清队列并退回只读。无频道时以事务检查和前台重读兜底。通知丢失也不能绕过代次校验。
- 同一局每秒合并尚未执行的定期存档。开局、Hold、锁定、暂停和退出立即排队，后台与 pagehide 尽力提交。终局先冻结该 runId 的写队列，丢弃未执行的普通快照，等在途事务结束后结算。强制杀进程仅保证恢复最近提交的状态，不能保证最后一帧。

### 8.3 结算的事务边界

```mermaid
sequenceDiagram
    participant G as GameController
    participant R as Repository
    participant D as IndexedDB
    participant V as ResultScreen
    G->>V: Final score and pending
    G->>R: finalise with guard and runId
    R->>D: readwrite meta, sessions, scores
    D-->>R: writer and active session
    alt Stale owner or run
        R-->>G: Ignore stale write and reload summary
    else Valid session
        R->>D: Read partition and update best
        R->>D: Trim to 100 and delete active
        R->>D: Advance revision and clear activeRunId
        alt Transaction complete
            D-->>R: complete
            R-->>V: Saved rank and best
        else Transaction aborted
            D-->>R: abort
            R-->>V: Keep result and offer Retry
        end
    end
```

完成时间在判负时生成一次，重试复用。事务期间仅链式调度同一事务的数据库请求及同步计算，禁止等待动画、网络、定时器或用户操作。以事务 complete 为成功信号，单个 put 成功不足以公布新纪录。任何必要请求失败均 abort。重试找不到匹配 active 时不二次入榜，重新读取结果，无法确认者不声称成功。

**排行榜算法**

1. 昵称去首尾空白后 NFC 规范化。空值用 Player，拒绝控制字符或超过 20 个 Unicode 码点。`nicknameKey = displayName.toLowerCase()`。UI 以文本节点展示，禁止将昵称拼入 HTML、URL、日志或缓存名。
2. 通过 byPartition 索引取规则版本和难度匹配的最多 100 条正常记录。只在首次完局、分数提高或同分且行数提高时替换本人的条目。完全相同保留旧记录。
3. 按 score 降序、lines 降序、completedAt 升序、runId 按 ASCII 字典序升序稳定排序。最多对 101 条记录排序。保存前 100，删除被挤出的条目，等级从行数推导。没有入围也必须完成终局清理。
4. 展示前 20 名。本人处于 21–100 时单列本人名次。未进入前 100 时仅显示本次分数及 “Outside the top 100”。首次成功保留或分数严格提高才显示 New best!。同分行数提高可以改名次，不显示破分纪录提示。账户、联网防作弊和跨站同步均不在范围内。

### 8.4 恢复、迁移与错误反馈

| 条件 | 行为 |
|---|---|
| 正常恢复 | 校验载荷后还原 active、bag、next、rngState、Hold、分数、接地状态及剩余展示时间。首页点击 Resume 后开始，不调用重新生成或上次事件 |
| 格式校验 | 验证 board 长 180 且值在 0…8，active 不重叠，位置与朝向合法，next 恰好两块，余袋 ID 唯一，种子非零。校验非负整数、重置次数 ≤8、阶段与接地一致。展示快照须有合法满行和 1…160 ms 余量 |
| 损坏 | 隔离异常行并提供提示，其余数据可读。错误存档不自动执行。经确认可开始新局，不因单条损坏清空数据库 |
| 打开失败 | 一般存储不可用时切换内存仓库并常驻提示 “Scores and games won’t be saved after you close this tab.”。仅保留本标签数据，按钮为 “Keep in this tab” |
| 写入失败 | 保留内存状态和旧存档。Save and exit 失败仍停留在暂停页。完局事务失败显示 Retry。禁止后台静默将坏数据上传或覆盖 |
| 新格式或迁移失败 | 升级按旧版本逐级迁移，失败回滚。onversionchange 关闭旧连接并提示重载。blocked 提示关闭其他标签。旧版遇到 VersionError 或未知规则时不降级写入，不删库 |
| 主动重置 | 只允许首页 Settings 二次确认。一个事务清 settings、sessions、scores 并更新 meta，递增代次且清旧身份。旧标签写入失效。缓存与离线资源保留 |

控制器区分数据错误、写入归属冲突和普通不可用。接管冲突时不可改用内存假装取得写入权。数据模型变更递增 schemaVersion，玩法和计分变更递增 rulesVersion，样式修改沿用原排名分区。

<a id="sound"></a>

## 9. Web Audio 与资源生命周期

```text
Original music loop → musicGain → masterGain → destination
Original SFX voices → sfxGain   → masterGain → destination
```

- Play、Resume 或主动开启声音的用户事件内同步创建或恢复唯一 AudioContext [5]，随后异步读取与解码。不要等到数据库 Promise 完成后再请求解锁。若被拒绝，界面显示可再次启用声音的入口且游戏正常运行。
- 30–60 秒原创循环音乐与短音效均为版本化本地文件，记录作者、制作方式、时长、格式、授权和文件大小。用同源完整文件加载再 decodeAudioData。构建清单覆盖每个事件所需资源，验证目标浏览器解码及无缝循环。
- 两条总线分别持有 enabled 与 0–100 音量，初值开启、35 和 45。有效增益为 enabled 时 volume/100，否则为 0。静音不改滑杆值。恢复时使用短渐变避免爆音。
- 成功 Move、Rotate、Lock、软硬降、消行、升级、新纪录、结束触发一次事件。连续移动声合并，间隔至少 70 ms，同时短音效最多 6 路，优先保留消行和结束提示。结算成功才触发 New best。静音时保留同等画面提示。
- 暂停或后台时暂停循环并停止短音效。恢复前检查本局标识和当前偏好。异步解码完成不能在暂停、换局或已卸载时自动启动旧音轨。重开复用已解码 buffer，不叠加 source。结束短暂淡出。错误仅在本地显示，不上传任何信息。

<a id="pwa"></a>

## 10. PWA、资源一致性与版本回退

### 10.1 安装、构建与就绪条件

使用 vite-plugin-pwa 的 injectManifest 模式，单一显式注册入口。SW 源为 `src/pwa/sw.ts`，产物约定 `/sw.js`。注入 `self.__WB_MANIFEST` 一次，使用自定义分版本缓存逻辑，不同时启用自动激活、自动全页刷新或未经检查的旧缓存清理。

```json
{
  "id": "/",
  "name": "Jolly Blocks",
  "short_name": "Jolly Blocks",
  "lang": "en-GB",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#FFF5E7",
  "theme_color": "#FFF5E7",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

HTML 引用 manifest 和 Apple touch icon。仅在可消费的 beforeinstallprompt 事件存在时显示 Install，消费一次后清理。独立窗口不显示安装入口。iOS Safari 在帮助页说明 Share → Add to Home Screen。拒绝安装不影响游戏 [6]。

1. 生成页面和 SW 共用的 buildId，包含提交标识及构建唯一值。同一应用版本可能有多个构建。缓存名 `jolly-blocks-shell-<buildId>`。构建脚本比对 HTML、入口与异步 chunk、CSS、图标、字体、manifest 及音频注册表。缺文件、清单漏项或超过预算即失败。SW 自身由浏览器更新机制管理，不将其作为导航回退内容。
2. install 在新缓存内获取完整资源，检查同源、成功响应、预期 MIME 和 HTML 构建标识，拒绝以 HTML 替代音频或脚本。所有必需资源可读取才写完整标记并结束 install。失败清理本次未完成缓存，保留原活动版本。
3. 首次安装激活后可接管首个同版本页面。页面向 controller 发送 `PROBE(buildId)`，SW 校验版本、完整标记和必需缓存键后回包。只有版本一致且完整时显示 “Ready to play offline”。在 pageshow、更新完成与回到前台时重检。首次未联网或配额不足时不承诺离线可用。
4. 只处理同源 GET。根页面导航从对应版本的 index.html 提供，脚本、图片和音频按精确资源 URL 查找。非清单请求正常转发。资源缺失时请求正确类型，失败时降级或提示重新联网，禁止给静态资源返回首页。SW 不保存玩家信息。

### 10.2 更新协议

```mermaid
sequenceDiagram
    participant U as Home or results
    participant A as Active worker
    participant W as Waiting worker
    participant O as Other pages
    W->>W: Install complete version B
    U->>A: Check current build and clients
    A->>O: Ask whether active or unsaved
    alt Busy, incompatible or missing acknowledgement
        A-->>U: Defer and keep A
    else Safe and player confirms
        U->>W: ACTIVATE with buildId
        W->>W: Recheck clients and skipWaiting
        W-->>U: controllerchange
        U->>U: Reload once and verify B
    end
```

- 进行中、暂停中、未提交结算或保存失败时禁止主动激活。提示只放在首页或结算成功页。其他页面仍打开时先提示保存并关闭。即将激活时再次用 clients.matchAll 核查作用域内窗口。不依赖 BroadcastChannel 作唯一判断。
- 用户选 Later 后继续使用当前版本。浏览器可能在全部旧页面关闭后自动激活等待版本 [8]。所有版本首次加载都要走存档兼容检查，不能将迁移安全性寄托在确认弹窗上。
- 仅由发起更新并持有对应 buildId 的窗口在 controllerchange 后刷新一次。首次注册不刷新。用会话标志防循环，失败显示 Retry。激活竞态下新发现的旧页面仍可读旧版本带哈希的资源，不强制重载正在玩的页面。
- 记录最近一次成功启动并通过探测的版本。保留上一完整缓存以及仍被页面引用的缓存。新页面通过消息报告版本，未知页面存在时延后清理。启动失败时通过独立于 React 的同源引导脚本提供重试或请求上一完整站点资源的恢复入口。恢复整套资源并验证数据兼容性，不能零散混用新旧 JS。
- 生产回滚后，已离线设备需重连才能获知部署变化。通过 SW 的更新检查重新安装回退构建。若目标缓存已存在且完整则复用，禁止失败清理时删除正在使用的缓存。旧版本无法读取更新的数据库时进入只读保护。仅清理本应用明确命名的缓存。

<a id="ship"></a>

## 11. 构建、安全和 Cloudflare Pages

### 11.1 工具链与发布源

| 配置 | 目标值 |
|---|---|
| Git remote | `https://github.com/victorunique/jolly-blocks.git` |
| 发布触发器 | Cloudflare Pages 原生 Git 集成。生产分支约定 `main`，首次连接核对远端与 Pages 配置 [9] |
| 框架及根目录 | React (Vite)，仓库根目录，Vite base 为 `/` |
| 命令与输出 | `npm run build` → `dist`。非零退出阻止该构建发布 [10] |
| 环境 | 实现时选择受支持且满足全部依赖的 Node LTS，记录在 .node-version，提交 package-lock.json。无运行时密钥 |
| 预览与域名 | 为候选分支启用固定预览来源。正式域名上线前确认，项目名不等于已分配 URL |
| 发布限制 | 不创建 `.github/workflows/`、GitHub Actions、Pages Functions 或 Workers。静态部署不依赖 Wrangler 或手工上传 |

| 脚本 | 可重复执行的职责 |
|---|---|
| `npm run dev` | Vite 开发环境，默认不注册生产 SW，避免旧缓存掩盖源代码变化 |
| `npm run lint` | 检查 React hooks、导入边界、未处理异步错误 |
| `npm run typecheck` | 分别校验应用、Worker、测试和构建脚本类型 |
| `npm run test` | Vitest 非监听模式，规则覆盖率、固定种子和边界断言 |
| `npm run build` | 类型检查 → Vite 生产打包及 SW 注入 → 资源完整性检查 → 预算检查。任一失败退出非零 |
| `npm run preview` | 提供生产产物，供本机游戏及离线测试。Pages 响应头需单独在预览站点核验 |
| `npm run test:e2e` | Playwright 连接受控的预览地址，使用隔离浏览器数据，不能重置真实用户资料 |

### 11.2 静态响应和隐私

首页使用根路径，不需要子路由回退。输出顶层 404.html，避免静态文件缺失时被隐式 SPA 回退。SW 仅对页面导航返回入口。示例 `public/_headers` 由 Pages 读取 [11]，构建后验证文件存在，并在实际预览响应检查结果。

```text
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; worker-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'none'
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

`/assets/*` 只放内容哈希文件。未带哈希的音频或图标不使用该规则。禁用内联 SW 注册和内联脚本，页面入口、样式与恢复引导使用同源文件。CSP 需在预览验证实际产物及控制台。禁止将用户数据写入分析接口、第三方字体、错误上报、查询字符串或构建配置。仅在本地记录非个人诊断码，生产不开放调试命令。About 说明浏览器本地记录和静态托管访问日志的边界。

### 11.3 发布与恢复操作顺序

1. 在干净工作区执行 `npm ci`、lint、typecheck、test、build。启动 preview，另一个终端执行端到端测试。保存提交 SHA、依赖锁文件版本、产物清单和预算报告。
2. 候选分支推送后，使用 Pages **同一预览来源** 先后加载 A、B。保持 A 对局，确认 B 等待，在安全页面激活。验证有缓存、无缓存、禁用存储及断网四种状态。两个不同域名不能用来验证升级。
3. 产品和质量检查通过后合并到生产分支。核对生产 SHA、Pages 部署 ID、About 版本、响应头、资源状态和生产冒烟结果。`v1.0.0` 只用于追溯，发布由生产分支提交触发。
4. 发生无法开局、严重计分错误、数据损坏或更新循环时暂停合并。存在有效历史生产部署时在 Pages 回滚，预览部署不可作为回滚目标 [12]。首次上线无可用历史记录时以修复提交重新构建，验证前暂停发布公告。
5. 用全新环境和缓存旧版本的环境分别重测，验证旧代码不会覆盖新数据。修复或还原生产分支以防下次部署重引入故障。记录原因、两个 SHA、缓存兼容与回归结果。严禁将清空玩家站点数据作为常规修复步骤。

<a id="quality"></a>

## 12. 测试体系与性能预算

### 12.1 自动化分层

| 层 | 入口与方法 | 通过条件 |
|---|---|---|
| U 单元 | Vitest 纯函数和伪时钟。按 seed、初始棋盘、毫秒及 seq 重放 | game 核心分支覆盖率 ≥90%，关键状态逐字段断言 |
| I 集成 | 控制器加真实浏览器 IndexedDB，注入 abort、迟到请求、标签页接管和解码失败 | 不重复结算、存档不复活，无未处理拒绝 |
| E 浏览器 | Playwright Chromium、Firefox、WebKit，在生产构建测试页面、键鼠、触摸、刷新与暂停 | 三种引擎都执行通用流程。涉及 SW 专用 API 的白盒断言放在 Chromium [13] |
| D 设备 | 真实浏览器及硬件，系统音频、焦点、方向、离线冷启动和安装 | 留存平台、操作步骤与结果，模拟器不能代替全部真机 |
| R 发布 | 预览、构建、回退演练、生产冒烟 | 每项证据与同一候选版本、实际部署关联 |

**对局夹具**　每个夹具包含 rulesVersion、seed、初始棋盘、活动块、指令列表和预期状态。首尾序列化对照测试在任意合法时刻切断、保存、重读、继续。对比最终棋盘、分数、累计行数、余袋、剩余计时及终局原因。对比修改之前的输入缓冲区，防止别名写入。

**时钟回归**　对同一组逻辑时间输入分别模拟 30、60、120 Hz 显示帧，保证单帧不超过 100 ms，比较相同逻辑时刻的结果。另测一次 500 ms 长帧只推进 100 ms，后台恢复时不推进。测试脚本和浏览器均遵循同刻命令优先级。

**持续成立的约束**　每袋恰含八种 ID。合法移动不能产生重叠。失败旋转保持整个状态。四次不触发偏移的同向旋转恢复占用格。锁定后格数等于原格数加当前块格数减去 9×消行数。Ghost 和同一时刻硬降的落点相等。对局未结束且处于稳定阶段时没有满行残留。

**故障注入**　测试专用适配器分别在写成绩后、删除 active 前、删除后但 complete 前中止事务。等待 abort 后核对旧榜和旧存档，再重试两次。补测旋转至背景、切换主标签、接管后取消重置、SW 漏音频、更新时打开第二个窗口、回滚遇到新 schema。测试接口与强制棋盘设置不得打入生产包。

### 12.2 设备与预算

桌面覆盖 Windows Chrome、Edge、Firefox 和 macOS Safari、Chrome。移动覆盖 iPhone 与 iPad Safari、Android 手机与平板 Chrome。目标是发行时稳定版和上一主要版本，每类移动设备至少一台当前版真机。视口包含 320×568、375×667、390×844、568×320、768×1024、1024×768、1366×768、1920×1080，额外验证分屏、动态地址栏、安全区和字体放大。

| 指标 | 阈值 | 测量方法 |
|---|---|---|
| 初始 JS 与 CSS | ≤250 KiB | 从入口递归收集静态依赖和 CSS，按输出路径去重后分别 gzip 求和。动态资源仍计入总预算 |
| 完整预缓存 | ≤3 MiB | 按清单 URL 去重，文本使用压缩后字节，已压缩媒体按实际传输大小，预览站点复核。漏资源直接失败 |
| 绘制 | 目标 60 fps，三轮中位数 ≥50 fps | Android 和 iPhone 各一台，正常电源模式、60 Hz。预热 30 秒，连续操作三轮各 60 秒，使用持续变化的固定回放，每个显示帧都请求绘制真实棋盘。记录画面提交帧，包含消行，不以空转 rAF 代替 |
| 反馈 | 每台至少 100 条有效移动/旋转，P95 ≤100 ms | 命令接受和首次绘制变化分别打本地时间戳，按 seq 对应。排序后取第 ceil(0.95N) 项。该值不含显示硬件扫描时间 |
| 稳定性 | 连玩 15 分钟，重开 20 次 | 检查监听器、活动时钟、音轨和残留控制器。每个活动局各一套，无持续增长的遗留引用 |

自愿试玩覆盖儿童及其监护人、青少年与成人。记录能否首次开局、旋转、消行、暂停、恢复和换人，以及误触发生的位置。只保留操作问题与复测结论，不采集真实身份。

<a id="trace"></a>

## 13. PRD 到实现和验收的追踪表

每行是测试设计，结果初始为“未执行”。层级见第 12 节。测试文件名为建议主题，可组合成同一测试套件。用例 ID 保持稳定。

| 验收 | 功能 | 层级 | 负责模块 / 测试主题 | 关键断言 |
|---|---|---|---|---|
| AC01 | F01 | E | Home / defaults | Player、Normal 直接开局，四档可选，无账号 |
| AC02 | F02 | U | rotation / identity | 八种积木正逆旋转、对称及失败保持状态 |
| AC03 | F02 | U | collision / kicks | 墙边地面按既定顺序修正，障碍前停止 |
| AC04 | F02 | U | board / compact | 双、三、四行稳定压实，一次记分 |
| AC05 | F03 | U | projection / drop | Ghost 等于实际硬降落点，距离分准确 |
| AC06 | F03 | U | hold / queue | 空槽消费、非空交换、重复禁用、锁定解禁 |
| AC07 | F03 | U I | bag / replay | 两袋固定向量和恢复后的随机序列完全一致 |
| AC08 | F04 | U E | scoring / combo | 二级硬降 5 格消两行连消 2，增 670 分，HUD 同步 |
| AC09 | F04 | U | rules / levels | 旧等级结算，7→8 升级，最快间隔有下限 |
| AC10 | F02 | U | clock / lock | 第八次后不可重置，失败及对称动作不重置 |
| AC11 | F05 | I D | lifecycle / pause | 后台 30 秒不推进，手动恢复时无旧键或重音 |
| AC12 | F05 | U I | engine / top-out | 隐藏格和出生冲突各产生唯一终局 |
| AC13 | F06 | E D | input / parity | 键盘、鼠标、触摸产生等价动作，手势只覆盖约定子集 |
| AC14 | F06 | E D | gestures / cancel | 阈值、多指和取消后没有残留命令 |
| AC15 | F06 | E D | layout / resize | 小屏不溢出，方向切换暂停，棋盘与状态保持 |
| AC16 | F07 | I E | ranking / partition | 两人四档互相隔离，较差成绩不覆盖 |
| AC17 | F07 | I E | codec / fallback | 重启保留，存储禁用有提示，损坏条目隔离 |
| AC18 | F11 | I E | sessions / restore | 刷新回首页，恢复后块、位置、Hold、队列及计时一致 |
| AC19 | F08 | E D | mixer / unlock | 手势前无声，两条音量独立且可恢复 |
| AC20 | F09 | E D | theme / motion | 系统换色不换主题，减少动态效果，英文及对比达标 |
| AC21 | F09 | E D | dialogs / focus | Tab、Enter、Escape、读屏名称和焦点返回正确 |
| AC22 | F10 | E D | offline / cold-start | 所有页面关闭再断网启动，可完局、听音效和查榜 |
| AC23 | F10 | E D | updates / waiting | 对局不刷新，安全更新一次，无失效资源 |
| AC24 | F10 | D | install / capability | 支持时提示，独立窗口与不支持环境无虚假安装 |
| AC25 | F11 | I E | reset / scope | 取消无影响，确认仅清本应用数据，离线缓存保留 |
| AC26 | F12 | R | build / Pages | 干净构建、预览与生产原生部署，无 workflow |
| AC27 | F12 | E R | privacy / assets | 无第三方业务请求、账号或遥测，音频原创记录完整 |
| AC28 | F02 | U E | spawn / visible | 八种初始可见，Dash 硬降 34 分，碰撞判负 |
| AC29 | F04 | U I | clear / resume | 分数向量正确，160 ms 中断不重复抽取或得分 |
| AC30 | F07 | U I | ranking / limits | Unicode、同分和 101 人，前 20 展示与前 100 保留 |
| AC31 | F11 | I E | writer / takeover | 换人取消不丢局，接管后旧页无写入权 |
| AC32 | F06 | D | pointers / two-hand | 双按钮有效，滑出不硬降，关闭手势仍可用按钮 |
| AC33 | F11 | I | finalise / abort | 事务回滚、重试、旧快照都无法重复入榜或复活 |
| AC34 | F10 | E D | precache / failed-install | 漏音频不报就绪，失败更新保留旧版 |
| AC35 | F09 | E D | layout / landscape | 横屏、分屏、放大文字和静音均可完成操作 |
| AC36 | F12 | D R | performance / budgets | 资源、帧率、延迟、长局和重开达到第 12 节阈值 |
| AC37 | F12 | R | release / rollback | 演练回滚或首次修复，旧数据受保护，无刷新循环 |
| AC38 | F05 | E I | lifecycle / confirmation | 重开和放弃不计榜，取消不丢局，写失败仍暂停 |
| AC39 | F08 | D | mixer / offline | 未播放过的音效离线可用，静音保留音量，恢复单音轨 |
| AC40 | F12 | R | production / smoke | 版本、SHA、生产 URL 一致，开局、消行、恢复和离线重启通过 |

<a id="plan"></a>

## 14. 实现顺序与正式版交付

| 顺序 | 交付边界 | 合并前证据 |
|---|---|---|
| 1 | 工程初始化、严格类型、引擎、种子、计分和时钟 | 固定向量、边界及状态不变量测试 |
| 2 | 控制器、首页、游戏区、输入和渲染 | 手机横竖屏和桌面完整开局、消行、暂停、结束 |
| 3 | IndexedDB、换人、排行榜、恢复及故障处理 | 事务中止、双标签接管、版本不兼容、断电恢复到最近提交 |
| 4 | 原创音频、无障碍、离线和安全更新 | 音频授权记录、真机冷启动、跨构建更新、可用性检查 |
| 5 | 生产构建、预算、候选分支和生产放行 | 逐项测试证据、回退演练、生产冒烟记录 |

**发布前**　执行 AC01–25、AC27–36、AC38–39，完成 AC26 的本地与预览部分、AC37 演练。阻断和严重问题全部关闭并复测。轻微问题记入已知限制。未执行不可视为通过。

**部署后**　完成 AC26 的生产部分和 AC40。记录时间、版本、候选与生产 SHA、Pages 部署 ID、正式 URL、数据库及规则版本、恢复目标和负责人。只有完成规定验收并取得生产证据后，才可宣布上线。

建议将每次验收记录保存在 `tests/release/1.0.0.md`，每条写入 AC 编号、候选 SHA、环境、步骤与预期、实际结果、通过/失败/未执行、证据相对路径、执行人和 UTC 时间。对同一用例的多设备结果分别记录。不得提交个人昵称、浏览器存储导出、凭据或未脱敏截图。

<a id="refs"></a>

## 15. 依据与维护

产品依据为 [docs/PRD.md](./PRD.md)。规则、文案和验收标准优先按 PRD 执行。以下官方资料用于核对平台行为。时钟、缓存名称、代码结构、混音限制和恢复策略由本项目选定。

1. React · [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
2. MDN · [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
3. MDN · [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
4. MDN · [IDBTransaction](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction)
5. MDN · [Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)
6. MDN · [Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
7. Vite PWA · [Advanced injectManifest](https://vite-pwa-org.netlify.app/guide/inject-manifest)
8. web.dev · [The service worker lifecycle](https://web.dev/articles/service-worker-lifecycle)
9. Cloudflare Pages · [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/)
10. Cloudflare Pages · [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
11. Cloudflare Pages · [Headers](https://developers.cloudflare.com/pages/configuration/headers/)
12. Cloudflare Pages · [Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)
13. Playwright · [Service Workers](https://playwright.dev/docs/service-workers)

