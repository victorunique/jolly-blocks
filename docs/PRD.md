# Jolly Blocks 1.0 GA · 产品需求文档

> **Stack. Clear. Smile.**  
> 打开浏览器即可开局。用键盘、鼠标或触屏摆放彩色积木，填满横行得分。家人可在同一浏览器用不同昵称轮流挑战。

| 产品决策 | 1.0 正式版 |
|---|---|
| 产品版本与设计范围 | **1.0 GA（General Availability，正式发布版）** |
| 交付标识 | 应用显示 `1.0`，包版本 `1.0.0`，发布标签约定 `v1.0.0` |
| 需求状态 | 正式版设计与验收基线，2026-12-18 修订 |
| 发布状态 | 本文定义交付要求。测试结果及生产状态以第 15 节发布记录为准 |
| 代码仓库 | [victorunique/jolly-blocks](https://github.com/victorunique/jolly-blocks) · 文档路径 `docs/PRD.md` |
| 技术与部署 | React、TypeScript、Vite、HTML5 Canvas，纯静态 PWA。GitHub → Cloudflare Pages 原生 Git 集成 |
| 语言 | 游戏界面用英式英语（en-GB），本文用简体中文 |
| 设备 | 手机优先，兼顾平板、笔记本和台式机 |
| 产品边界 | 单人二维无尽模式、四档难度、本地成绩。无账号、后端、广告、遥测或 GitHub Actions |

**首次游玩**　首页直接点 Play，默认使用 Player 和 Normal。选 Easy 后再点 Play 即可慢速开始。玩家无须先填写昵称、安装应用或看完教程。

**家庭轮玩**　首页更换昵称后，个人最佳跟随昵称和难度更新。每个浏览器存储空间保留一份未完成对局，换人时清楚显示原玩家、难度及分数，避免误覆盖。

**发行判定**　F01–F12 均属于 1.0 GA 交付范围。第 14 节列出可执行的验收用例，第 15 节规定放行、回滚与发布证据。文档修订不自动改变游戏版本。

## 阅读导航

配套文档包括 [技术设计文档](./TDD.md) 和下一阶段的界面与交互设计文档 `docs/UI-UX.md`。

- **产品与设计**　[市场依据](#market) · [品牌](#brand) · [范围](#scope) · [玩法](#rules) · [计分](#score)
- **体验与数据**　[流程](#flows) · [界面](#design) · [输入](#controls) · [本地记录](#save) · [声音与无障碍](#access)
- **工程与发布**　[离线](#offline) · [架构](#architecture) · [部署](#deploy) · [验收](#qa) · [放行](#release) · [资料](#sources)

<a id="market"></a>

## 1. 市场调研与产品策略

### 1.1 调研方法

通过官方游戏站点、应用商店公开数据及官方技术文档，对二维下落方块游戏和相邻的移动端休闲方块解谜产品进行案头调研。以下下载、评分为 2026-12-18 检索时页面公开显示的 Google Play 数据，不代表活跃用户数、收入或全平台销量，不将不同平台的指标直接等同。本次未开展逐款实机可用性测试。

### 1.2 竞品比较

| 产品 | 类型 / 市场信号 | 有价值的设计 | Jolly Blocks 的取舍 |
|---|---|---|---|
| Tetris（PLAYSTUDIOS）[1] | 官方移动端下落方块。50M+ 下载，约 4.0 分、46.8 万评价 | 无尽/快速玩法、触屏、分数目标 | 保留快速进入、无限模式。不引入广告、关卡货币或账号 |
| Block Blast! [2] | 拖放式而非下落式方块拼图。1B+ 下载，约 4.8 分、592 万评价 | 彩色积木、短反馈周期、离线、简单布局 | 借鉴移动可用性和亲和力，不采用拖放填盘规则或复制界面 |
| Tetris Effect: Connected [3] | 视听沉浸式下落方块。多难度及休闲玩法 | 动画、音乐、暂存、清楚的目标反馈 | 保留有节制的音效/消除动画。不做复杂场景、特殊时间技能、VR |
| Puyo Puyo Tetris [4] | 单人和多人益智派对游戏 | 活泼美术、变化丰富的挑战、教学提示 | 学习儿童友好体验。不引入第二套玩法及多人竞技 |
| Tetris 99 [5] | 99 人在线竞争 | 直观的成绩反馈和竞争目标 | 改为本地按难度排名。不做在线服务 |

### 1.3 从调研到产品决策

| 玩家面临的问题 | 1.0 的设计取舍 | 如何验证 |
|---|---|---|
| 只想马上玩一局 | 首页直接开始，难度只改变节奏，玩法保持一致 | AC01、AC09 |
| 手机滑动时容易误落 | 触屏按键和手势同时可用。硬降只通过明确按钮或键盘触发 | AC13–15、AC32 |
| 家人共用设备，成绩容易混在一起 | 昵称与难度决定榜单归属，换人不改动已开始的对局 | AC16、AC30–31 |
| 来电或切换应用后错过时机 | 自动暂停，手动恢复，缓存完成后支持离线冷启动 | AC11、AC18、AC22 |
| 视觉反馈遮住下一步落点 | 固定浅色主题，突出边界，消除反馈保留在已消行内 | AC20、AC29、AC35 |

下载量仅说明同类产品有受众。儿童是否会使用暂存、手势是否顺手、四档速度是否合适，都要通过第 14 节的试玩和设备测试验证。

<a id="brand"></a>

## 2. 产品命名与品牌定位

产品名称为 **Jolly Blocks**。Jolly 表示欢乐，Blocks 表示积木，读起来简洁而适合全年龄。建议英文标语 **Stack. Clear. Smile.**。不采用 Tetris、其标志、标准主题音乐或现有产品素材。

| 项目 | 建议 |
|---|---|
| Git 远程地址 | `https://github.com/victorunique/jolly-blocks.git` |
| PWA name | Jolly Blocks |
| PWA short_name | Jolly Blocks |
| HTML title | Jolly Blocks – Stack. Clear. Smile. |
| 图标 | 原创错落排列的三颗圆角积木，带一处浅色高光。不采用现有游戏商标造型 |
| 品牌语气 | 轻快、直接、包容。不幼稚、不羞辱失败 |

**名称风险**　第三方应用目录已有相近名称 Jolly Blocks Puzzle Fun Game [6]。产品名称已确定，商标与域名可用性尚未核实。公开发行前应查询相关地区的商标、应用商店及域名，必要时寻求专业意见。美国曾有关于高度相似的方块游戏表达的版权案件 [7]，因此采用独立的美术、形状集合、行列尺寸、计分和界面。这不构成法律意见。

<a id="scope"></a>

## 3. 用户、目标与范围

### 3.1 用户

| 用户 | 需求 | 设计响应 |
|---|---|---|
| 儿童（约 6–9 岁） | 上手直观、反馈清楚 | Easy、可见落点、大按钮、简短教程 |
| 青少年 | 挑战和自我突破 | Normal/Hard/Expert、等级和成绩 |
| 成人 | 碎片时间放松 | 快速开始、暂停恢复、无广告 |
| 家庭共享设备 | 不同玩家可辨识 | 本地昵称与分难度记录 |

年龄仅是设计参考，不做年龄检测、年龄锁、真实身份或家庭关系采集。

### 3.2 产品目标

- 首次使用者无需注册，在首页至多 2 次主要操作进入游戏（可跳过昵称，使用默认 Player）。
- 鼠标、触摸、键盘均可完成全部核心动作。任何设备无需另一类输入设备。
- Easy 对新手容错。Expert 提供明显更快节奏，但保留相同辅助功能。
- 已成功缓存的生产站点在断网后可以启动、重新开局、播放本地音效及保存成绩。
- 支持 320 CSS px 宽度及以上页面，无横向页面溢出，常用小屏能在一屏内玩。
- 无必须依赖的外部 CDN、账号服务、API 或远程字体。

### 3.3 正式版功能清单

| 编号 | 需求 |
|---|---|
| F01 | 经典无尽模式、Easy / Normal / Hard / Expert 四级 |
| F02 | 原创二维积木集合、自动下落、水平移动、双向旋转、碰撞、行消除 |
| F03 | Soft Drop、Hard Drop、Ghost、Hold、Next 预览 |
| F04 | 计分、行数、等级、连消奖励、本地个人最佳 |
| F05 | 开始、暂停、恢复、重开、返回主页、结束 |
| F06 | 桌面、平板、手机响应式与键盘/鼠标/手势/按钮操作 |
| F07 | 昵称、本地多人排行榜、按难度查看 |
| F08 | 原创音乐/音效、分别静音、音量设置与保留 |
| F09 | 固定 Playful Modern 主题、英文 UI、帮助 |
| F10 | PWA 安装能力（取决于浏览器）、离线游戏、版本更新 |
| F11 | 本地存储、恢复暂停中的游戏、清除数据 |
| F12 | 自动化测试、跨浏览器验证、Cloudflare Pages 原生 Git 发布 |

1.0 不包含以下功能。3D/2.5D、挑战关卡、限时模式、多人同屏和在线竞技、全球排行榜、登录、付费、云同步、AI、聊天、分析 SDK、推送通知、暗色模式、多语言切换、原生应用商店版本。不得创建 GitHub Actions 或 workflow。

<a id="rules"></a>

## 4. 核心游戏规则

玩家移动、旋转或暂存下落的积木。任意一行填满后整行消失，上方积木下移。一次消多行或连续消行可得额外分数。目标是在棋盘顶部无法放入下一块之前获得尽可能高的分数。

### 4.1 游戏板与坐标

- 固定 9 列 × 18 可见行。另在顶部使用 2 个隐藏缓冲行，总模型 9×20。
- 坐标从左上角开始，x 为列（0–8），y 为行（0–19），可见行 y=2–19，向下为 y+1。
- 同一时刻 1 个活动积木。已锁定的格子与活动积木分别存储。背景格子使用极浅填色或细线，突出实际积木。
- 所有难度使用同一尺寸和形状池，保证学习迁移。不复制经典游戏的完整标准规范。
- 初始棋盘为空，不预填障碍，不生成垃圾行，无时间上限。

### 4.2 原创基础积木池

每袋有八种积木，共 31 个单元格。`#` 表示占用，`.` 表示空白，`/` 表示换行。生成与暂存交换均使用表中的初始朝向。

| ID / UI 名 | 初始形状（斜线换行） | 格数 | 颜色 |
|---|---|---:|---|
| Pair | `##` | 2 | Aqua #42B8D5 |
| Dash | `###` | 3 | Tangerine #FF9B55 |
| Bend | `#./##` | 3 | Grape #8876DB |
| Tile | `##/##` | 4 | Marigold #FFD05A |
| Step | `.##/##.` | 4 | Rose #EC80AA |
| Hook | `#.../####` | 5 | Coral #F57668 |
| Pocket | `##/##/#.` | 5 | Leaf #7ABC69 |
| Bridge | `#.#/###` | 5 | Periwinkle #799EE5 |

- 形状颜色固定。轮廓、格点边界辨识不只依赖颜色。形状像素不得变形、镜像或跨过边界。
- 随机采用 8 项洗牌袋（Fisher–Yates），每袋各出现一次，袋耗尽重洗。注入可设种子的伪随机数生成器用于测试与恢复，默认每局用随机种子。
- Next 显示未来 2 块。初始预生成至少 3 块。Hold 空时消耗队列头部，替换非空时不消耗。对难度不作形状概率区分。
- **首帧可见。** 初始左上角为 `x = floor((9 − w) / 2), y = 2`。w 为矩阵宽度。首块、后续积木和从 Hold 取出的积木立即全部可见。生成区发生碰撞直接结束，不随机平移。隐藏行只提供旋转缓冲。
- 例如空盘生成 Dash，覆盖 (3,2)、(4,2)、(5,2)。不操作时，Normal 的第一步发生在 850 ms。立即硬降则落在 y=19，距离 17 格，获得 34 分。

### 4.3 移动、碰撞和旋转

所有操作共享一个合法性判定。每个占用格必须满足 `0 ≤ x < 9`、`0 ≤ y < 20`，且不得覆盖已锁定格。左右和软降每步只移动一格。向下搜索落点时必须逐格检查，遇到首个障碍停止，不能穿过悬空积木。

- **旋转**　以当前紧凑矩阵左上角为锚。原尺寸为 w×h，局部点 (u,v) 顺时针映射为 (h−1−v,u)，逆时针映射为 (v,w−1−u)。旋转后宽高互换，不镜像。
- **墙边和地面修正**　依次尝试偏移 `(0,0), (−1,0), (1,0), (−2,0), (2,0), (0,−1), (−1,−1), (1,−1), (0,−2), (0,−3)`。取首个合法候选位置。最后两项允许三、四格长边在地面竖起。全部失败或形状完全不变时不改变状态。
- **接地**　每次位置改变后立即检查能否再降一格。不能下降即进入锁定倒计时，玩家仍能左右移动、旋转、暂存、硬降或暂停。软降撞底不得提前锁定。
- **锁定时限**　接地期间每次成功左右移动或旋转可将已耗锁定时间归零，每块最多 8 次。离开支撑时暂停累计，回到支撑继续。达到上限后，已耗时间不再归零。碰壁、对称旋转、暂停和恢复不消耗额度。接地累计时间达到表定延迟即锁定。
- **落点与硬降**　以虚线勾出当前姿态的最远合法落点，距离为零时隐藏轮廓。可关闭提示，仍用相同落点计算。硬降在当前指令中立即锁定，距离为零时位移得分为零。

### 4.4 暂存与队列

每次锁定之间最多执行一次 Hold。暂存成功后立即禁用按钮并显示 “Available after landing”。新块沿用本回合已使用标记，直至锁定。取出后重置朝向、重力和接地计时。交换本身无分数，之前的实际下落得分保留。

| 操作 | 当前块 | 暂存 | Next 两格 | 再次暂存 |
|---|---|---|---|---|
| 示例开局，出块顺序 A B C D | A | 空 | B、C | 可用 |
| 首次 Hold | B | A | C、D | 禁用 |
| B 锁定，生成 C | C | A | D、E | 可用 |
| 再次 Hold | A | C | D、E | 禁用 |

### 4.5 锁定与结束的唯一执行顺序

1. 合并活动块与棋盘，同时标出所有九格占满的行，包含隐藏区。按原顺序压实剩余行，顶部补空行。
2. 按第 5 节结算一次，更新分数、累计行数、等级和连消。此时判定全清。
3. 若隐藏区仍有锁定格，结束本局。否则取下一块并检查出生碰撞。失败则结束，成功则恢复 Hold 可用并补齐两块预览。无消行时立即接受新块输入。
4. 有消行且未结束时保留 **160 ms** 展示时间。渲染层用旧画面显示消除效果，新块已生成，计时结束才允许其移动。减少动态效果时使用静态高亮，时长一致。期间只允许暂停，丢弃积木指令，不跨块重放。
5. Game over 停止重力与对局输入，按 runId 结算一次，显示结果。重开与放弃不计榜。

<a id="score"></a>

## 5. 难度与计分

### 5.1 难度参数

| 难度 | 起始重力间隔 | 最低间隔（最快） | Lock Delay | 适合 |
|---|---:|---:|---:|---|
| Easy | 1200 ms | 320 ms | 800 ms | 初学者、儿童、放松 |
| Normal（默认） | 850 ms | 170 ms | 650 ms | 普通玩家 |
| Hard | 570 ms | 100 ms | 500 ms | 熟练玩家 |
| Expert | 360 ms | 65 ms | 350 ms | 高强度挑战 |

- 每局 Level 从 1 起，`level = 1 + floor(totalLines / 8)`。
- `gravityMs = max(minMs, round(initialMs × 0.88^(level−1)))`。
- Soft Drop 间隔为 45 ms 与当前重力间隔中的较小值。按住 Soft Drop 时重力与 Soft Drop 不叠加。
- 所有难度保留 Hold / Next / Ghost / Pause，避免人为剥夺辅助功能。难度仅通过节奏与锁定时间产生差异。
- 难度只能在新局之前变更，不允许在排行榜有效的一局中切换。
- 四档共用配置表。等级无上限，达到最快速度后保持该速度。难度与规则版本在开局时固定。改变计分、时序或积木池时按第 9 节隔离历史成绩。

### 5.2 计分公式

| 事件 | 得分 |
|---|---:|
| 消除 1 行 | 100 × 当前消除前 Level |
| 消除 2 行 | 300 × 当前消除前 Level |
| 消除 3 行（规则支持） | 600 × 当前消除前 Level |
| 消除 4 行（规则支持） | 1000 × 当前消除前 Level |
| n 行的统一公式 | 50 × n × (n+1) × 当前消除前 Level |
| Soft Drop | 每个由玩家软降实际移动的格子 +1 |
| Hard Drop | 实际下降距离 ×2 |
| 连续消除奖励 | 30 × (combo−1) × 消除前 Level，combo≥2 |
| 清空整个棋盘奖励 | 250 × 消除前 Level |

- 重力、水平移动、旋转、暂存、非法落点、暂停期间均不得得分。
- Combo 表示连续有消除的锁定次数，首次为 1，中间一次锁定未消除归零。
- 同次消除先基于旧 Level 结算全部分数与奖励，再累加 Lines，最后更新 Level。
- 例：Level 2，Hard Drop 5 格、一次消除 2 行且为连续第二次消除（未清空棋盘），获得 10+600+60=670 分。
- 分数为非负安全整数。极端溢出保护以 Number.MAX_SAFE_INTEGER 为上限。各难度排名互相隔离，不引入难度倍率。

### 5.3 计分与速度测试样例

软降和硬降的距离分在实际移动时立即加入 Score。锁定只结算消行、连消和全清，禁止再次叠加距离分。只有本次消行数大于零且压实后的锁定棋盘为空，才有全清奖励。下一块尚未计入棋盘。

| 起始条件 | 动作 | 预期变化 |
|---|---|---|
| 0 行、1 级、空盘 | Dash 先软降 2 格，随即硬降 15 格 | +32 分，无消行，无全清 |
| 7 行、1 级、此前未连消 | 同时消两行，仍有积木，无位移分 | +300 分，累计 9 行，升至 2 级。Normal 下一步 748 ms |
| 8 行、2 级、combo 为 1 | 再消一行且全清，无位移分 | +200 + 60 + 500 = 760 分，combo 为 2 |
| 上一块有消行 | 下一块仅自然落地且无消行 | +0 分，combo 为 0 |
| 四档均升到 2 级 | 按 Easy 至 Expert 顺序读取间隔 | 1056、748、502、317 ms |

<a id="flows"></a>

## 6. 游戏流程和页面

### 6.1 页面与状态转换

```mermaid
flowchart LR
    H[Home] -->|Play| G[Playing]
    H -->|Resume| G
    G -->|Pause or focus lost| P[Paused]
    P -->|Resume| G
    P -->|Save and exit| H
    P -->|Confirm restart| G
    P -->|Confirm discard| H
    G -->|Top out| E[Game over]
    E -->|Play again| G
    E -->|Home| H
    E -->|Scores| L[Local leaderboard]
    H -->|Scores| L
    L -->|Back| O[Return to previous screen]
```

首页、暂停和结算为互斥状态。设置和帮助为覆盖层，返回原页面。浏览器后退优先关闭当前覆盖层，离开页面前尽力保存，允许正常退出。

### 6.2 英文界面与操作结果

| 页面 | 玩家看到的内容 | 行为 |
|---|---|---|
| Home | Jolly Blocks、Nickname、四档难度、Play、Leaderboard、How to play、Settings | 默认 Player / Normal，以后记住上次选择。首次提示可关闭 |
| Home 有存档 | Resume、昵称、难度、分数、New game | Resume 直接恢复原局。New game 须确认替换旧局，取消则保留原局 |
| Playing | Score、Best、Level、Lines、Hold、Next、Pause | 显示两个预览，控制区一直可操作。Best 仅显示已完成局的个人最佳，无纪录显示横线 |
| Paused | Resume、Save and exit、Restart、Discard game、Settings、How to play | 保存成功后回首页。Restart 确认后同人同难度重新开始，Discard game 确认后放弃回首页 |
| Game over | Final score、Lines、Level、Play again、Leaderboard、Home | 仅个人分数刷新时显示 New best!。Play again 沿用昵称与难度，换新随机种子 |
| Local leaderboard | 难度选项、Rank、Player、Best score、Lines、Level | 默认选中当前难度，空榜显示 “No scores yet. Play a game to get started.” |
| Settings | Music、Sound effects、独立音量、Show landing guide、Touch gestures、Reduce motion、About | 立即预览并保存。仅从首页进入时可选 Reset local data |
| How to play | Move、Rotate、Clear rows、Hold and drop、Got it | 四幅原创静态图解配英文短句，键盘映射及触控手势均可查 |
| About | Jolly Blocks 1.0、Privacy、Credits、离线状态、可用时的安装或更新入口 | 说明昵称、成绩、存档存放位置及清除方式 |

### 6.3 中断保护

- `PLAYING` 内有 FALLING、LOCK_DELAY、CLEAR_ANIMATION 三种持久子状态。生成、锁定和判负均为单次状态转换。只有 PLAYING 会因棋盘规则进入 GAME_OVER。
- 页面隐藏、窗口失焦、屏幕方向变化时自动暂停，冻结全部逻辑计时并清空键盘、指针和重复事件。尺寸微调只重绘。返回时仍暂停，玩家点 Resume 后才继续。
- 所有冷启动与刷新都进入 Home。有效存档只提供 Resume，不自动计时。Resume 使用存档中的昵称、难度和随机序列，忽略首页临时改动。换人开局明确询问 “Replace Alex’s saved game?”，默认焦点为 Cancel。
- 保存失败时留在暂停页，提供 Retry、Resume 和经确认的 Discard game。不得显示保存成功。游戏结束时只禁用对局输入，结果页按钮继续可用。

<a id="design"></a>

## 7. UI、视觉及响应式设计

### 7.1 Playful Modern 视觉方向

**主题仅一种，颜色固定，不根据系统深浅色改变。不提供 Dark/Light Toggle。** 温暖奶油底、饱满但不刺眼的彩色积木、紫色标题、珊瑚橙主要按钮及清楚的深墨色文字。用积木的轮廓、配色和触感建立品牌识别。

- 游戏板是主视觉。避免无用徽章、营销标语堆叠、巨大 hero、玻璃拟态、泛滥渐变、背景粒子网络及深绿/黑色科技布局。
- 圆角积木采用纯色、轻微高光与深色细边。同一个主题在全页面一致。
- 标题活泼圆润但内容数字和小字清晰。优先本地系统圆润字体及 system-ui，或随项目合法授权自托管字体（含许可证）。禁止热链远程字体。
- 原创图标为简单线条或圆形按钮。不得使用其他游戏截图、Logo、音频作为产品素材。

| Token | Hex | 用途 |
|---|---|---|
| background | #FFF5E7 | 全局奶油底 |
| surface | #FFFCF6 | 面板、弹层 |
| board | #F3E9F8 | 浅薰衣草游戏板 |
| grid | #DED1E6 | 低干扰格线 |
| ink | #382C50 | 主文字、焦点、边界 |
| muted text | #655772 | 辅助文字 |
| brand purple | #6950BC | 标题、选中态 |
| primary | #F57668 | Play 与主要操作，文字用 ink |
| highlight | #FFD05A | 最佳纪录强调，以深字显示 |
| secondary | #42B8D5 | 辅助色，以深字显示 |
| error | #A22B49 | 错误文字 |
| success | #246954 | 正向反馈文字 |

颜色值是待设计验收的基线，应检查实际前景/背景对比度。不得把浅彩色当小字号文字使用。标题约 28–36px，正文 15–16px，HUD 14–18px，分数可使用 tabular numbers。圆角 12–20px。间距以 4/8px 递增。块间留约 1–2px 缝隙，边缘不能模糊。

### 7.2 原创线框图（非最终截图）

桌面 / 大平板横屏：

```text
┌──────────────── JOLLY BLOCKS ─────────────── [Pause] ─┐
│  NORMAL             Score  2,460         Best  3,700  │
│ ┌─────────┐        ┌──────────────────┐  ┌──────────┐ │
│ │ Hold    │        │                  │  │ Next     │ │
│ │  ■■     │        │    ■■            │  │  ■■■     │ │
│ │         │        │    ■             │  │    ■■    │ │
│ │ LEVEL 3 │        │                  │  │    ■     │ │
│ │ LINES16 │        │    ▫▫            │  │          │ │
│ └─────────┘        │ ■■■▫■■■■■        │  └──────────┘ │
│                    │ ■■■■■■ ■■       │               │
│                    └──────────────────┘               │
│ [←] [↓] [→] [↶] [↷] [Hold]         [Drop]              │
│ Keyboard: ← → move · Z/X rotate · Space drop          │
└────────────────────────────────────────────────────────┘
```

手机竖屏（布局示意）：

```text
┌──────────────────────────┐
│ Jolly Blocks      [Ⅱ]    │
│ Score    Best    Lv Lines│
│  2,460   3,700    3   16 │
│ Hold [■■]  Next [■■■][■■] │
│    ┌────────────────┐    │
│    │       ■■       │    │
│    │       ■        │    │
│    │                │    │
│    │       ▫▫       │    │
│    │ ■■■■■ ▫■■■     │    │
│    └────────────────┘    │
│ [←] [↓] [→]   [↶] [↷]    │
│ [ Hold ]     [  Drop  ]  │
└──────────────────────────┘
```

Home：品牌字标（不占太多高度）、昵称、4 个带文字的难度选项、醒目 Play、次级 Leaderboard/Settings/How to play。避免把游戏核心区域淹没在导航、说明或装饰中。

小屏横屏采用三栏。左侧放 Score、Best、Level、Lines 和移动键，中间保留完整棋盘，右侧放预览、旋转、暂存和硬降。Pause 固定在外侧上角。两幅线框仅表示信息位置，实际棋盘均按 9×18 绘制。

### 7.3 响应式约束

| 视图 | 宽度参考 | 布局 |
|---|---|---|
| 小手机 | 320–479 CSS px | 纵向 HUD + Hold/Next + 棋盘 + 两排控制。安全区留白 |
| 手机 / 大手机 | 480–767 px | 纵向紧凑或横屏双区。大触控按钮 |
| Tablet / 窄桌面 | 768–1023 px | 依据可用高度，棋盘居中、外围面板。触控仍可见 |
| Desktop / Laptop | ≥1024 px | 中央棋盘、侧边 Hold/Next/统计。键盘说明和可点击操作 |

- 不能只根据宽度隐藏控制。混合输入设备可用，所有视图都有鼠标可点击核心控制。低高度横屏时使用侧边控制和紧凑 HUD，而不是把操作藏到页面底部。
- 使用 CSS Grid/Flex、`dvh`（有 vh 回退）和 `env(safe-area-inset-*)`。根据棋盘容器面积计算 cell size = floor(min(availableWidth/9, availableHeight/18))。保持比例，不拉伸。
- 常见 320×568 竖屏、375×667、390×844、768×1024、1366×768 均应无需横向滚动，常规 100% 缩放时棋盘和主要控制同时可见。极低高度/高放大下允许纵向滚动而不是截断控制。
- Canvas 的 CSS 尺寸与像素缓冲区独立：根据 devicePixelRatio 调整 backing store，最高 DPR 2（性能可调）。ResizeObserver 重新绘制，不能重置、生成或移动积木。
- 手机控制目标至少 44×44 CSS px，推荐 48px。重要按钮间距≥8px，Drop 与旋转区有清晰间隔。触摸区大小不能被装饰影响。
- 页面其他区支持浏览器滚动和缩放。不得全局禁用 pinch zoom。

### 7.4 小屏与状态细节

- 以可视区域 320×568 CSS px 为例。顶部含 Pause、统计与两块预览共 120px，两排控制共 104px，预留外边距及各区间隔 38px，可用棋盘高度 306px。此时每格 17px，棋盘 153×306px。可用高度须先扣除安全区，不能按物理屏幕高度硬编码。
- 高度不足时先收起装饰、标语和快捷键提示，再改排 HUD。保留完整活动块、预览、暂存状态和两种旋转键。按钮须独立于画布缩放。分数超出可用宽度时换行重排，不截断有效数字。
- 将移动和旋转按键分组。按压态通过边线和位移反馈，禁用态保留可读标签。主按钮使用深色文字和深色外框，落点轮廓用实色紫色虚线。全清、连消或升级提示在棋盘外侧短暂显示，不盖住出生区。
- 以不透明色值计算，主文字与奶油底约 11.84∶1，主文字与珊瑚按钮约 4.67∶1，品牌紫与棋盘底约 5.13∶1。半透明、按压、焦点和高亮叠加后须重新检查。

<a id="controls"></a>

## 8. 键盘、鼠标和触屏交互

### 8.1 输入映射

| 动作 | Keyboard | 鼠标 / 触屏按钮 | 棋盘手势 |
|---|---|---|---|
| 左移 | ArrowLeft / A | Left | 水平左滑 |
| 右移 | ArrowRight / D | Right | 水平右滑 |
| 软降 | ArrowDown / S | Down（可按住） | 下滑逐格 |
| 顺时针 | ArrowUp / X | Rotate clockwise | 轻触 |
| 逆时针 | Z | Rotate anticlockwise | 用按钮，避免多指冲突 |
| 快速落下 | Space | Drop（明确按钮） | 无（防误触） |
| 暂存 | C / Shift | Hold | 无 |
| 暂停/恢复 | Escape / P | Pause / Resume | 无 |
| 规则帮助 | H（暂停后） | How to play | 无 |

- 键盘仅在游戏有效上下文拦截对应键默认动作（防页面滚动），输入框、按钮自然键盘激活、菜单焦点及系统组合键不受影响。鼠标可点击所有按钮。支持 Pointer Events。
- 左右按住：立即一格，150ms 延时后每 55ms 重复。Soft Drop 按住使用其下落间隔。相反方向最后按下优先，释放后允许恢复另一个仍按住的方向。
- 键盘旋转、Hold、Drop、Pause 每次按下只响应一次，忽略 key repeat。空间键在焦点位于按钮时只触发按钮自身事件，不重复硬降。
- 移动、Down 在 pointerdown 立即一步，持续按住才重复。旋转、Hold、Drop 和暂停在有效 click 时触发一次。移出按钮后释放或 pointercancel 不得硬降。保留键盘和辅助技术合成的 click，过滤已派发按下事件产生的重复 click。
- 所有输入转换为相同命令。每次新块生成或交换时取消上一块的拖动和长按，释放前不把旧按键重复传给下一块。新的指令携带活动块标识，丢弃过期指令。

### 8.2 手势规范

- 默认启用，设置可关闭。可始终依赖按钮完成所有操作。
- 仅在棋盘交互区捕获主指针，使用 Pointer Events 与 pointer capture。手势开启时只在棋盘使用 `touch-action: none`，关闭时恢复默认行为，其他区域保留默认滚动/缩放 [8]。
- 单指按下至抬起≤220ms 且相对起点的最大位移≤8 CSS px，判定为轻触顺时针旋转一次。水平/垂直拖动已识别后不再判定轻触。
- 主轴位移达到 12 CSS px 且至少为另一轴 1.25 倍时锁轴。水平首次达到阈值即移一格，之后每累计一个格宽移动一格，反向按净位移计算。未达到轻触或拖动条件的手势不产生操作。
- 向下每累计一个 cell 高请求一个软降步骤。不将向下滑动解释为 Hard Drop。向上滑或斜向不明确不触发快速下落。
- 棋盘出现第二触点时取消该手势，等全部释放再识别。两枚不同控制按钮允许左右手配合，例如按住 Left 同时点击 Rotate。pointercancel 或丢失捕获清除相应指针，失焦、暂停或结束时清空全部输入。
- 按键/虚拟控制应有 pressed 状态、明显焦点和手感反馈（视觉/声音可静音），不要求振动支持。

<a id="save"></a>

## 9. 本地玩家、排行榜和存储

### 9.1 昵称、成绩和并列

- 昵称先去首尾空白并做 Unicode NFC 规范化，再按 Unicode 码点计数。空白采用 Player，超过 20 个码点或含控制字符时提示修改。支持中文昵称。按规范化后的 `toLowerCase()` 作为昵称键，不依赖设备语言。仅以纯文本渲染。
- 同一昵称键共享同一成绩，首页提示 “Use a different nickname for each player.”。默认 Player 也遵守此规则。开局后昵称不可改。修改首页昵称不会改写历史记录。
- 只收录正常 Game over 的成绩。每个规则版本、难度和昵称仅保留一条最佳完局。按分数降序、行数降序、完成时间升序、runId 字典序排列。等级由行数决定，仅展示。分数和行数都相同时，同人沿用原纪录。名次为排序后的序号，依次为 1、2、3。
- 每档显示前 20 名，保留前 100 名。第 21–100 名另显示本人的记录及名次。第 101 名及以后显示本次成绩和 “Outside the top 100”，不保留该条。榜尾说明容量。新纪录提示只在成功保留且首次入榜或分数严格提高时出现。
- 成绩仅在当前浏览器的同一站点存储空间有效。不同浏览器、不同来源、部分独立安装环境的数据可能隔离。隐私模式结束、浏览器清理或更换域名可能导致记录不可用。无跨设备同步及防作弊承诺。

### 9.2 存储与一致性

正式版采用浏览器本地 IndexedDB [15]，同一数据库 `jolly-blocks`，初始 schemaVersion=1、rulesVersion=1。这样能在一次事务内完成成绩更新与旧存档删除。断网可读写，不需要服务端。schemaVersion 管理存储格式，rulesVersion 管理玩法公平性，均与应用版本分开。

| 对象存储 | 主键 | 必须保留的数据 |
|---|---|---|
| settings | preferences | nickname、difficulty、音乐与音效开关及音量、ghostEnabled、gesturesEnabled、reducedMotion、tutorialSeen |
| scores | [rulesVersion, difficulty, nicknameKey] | runId、nickname、score、lines、level、durationMs、completedAt（UTC） |
| sessions | active，最多一局 | runId、昵称、难度、规则版本、棋盘、活动块及姿态、预览队列、剩余袋、随机数状态、Hold 及可用性、分数、行数、combo、接地计时及重置次数、重力余数、子状态、消行动画剩余毫秒、游戏有效时长、保存时间与修订号 |
| meta | writer | 当前写入者、代次和最后已提交的修订号，用于防止过期标签页写回 |

1. **保存。** 开局、Hold、每次锁定、暂停和保存退出时提交一致快照。对局中有变化时每秒另存一次，隐藏或 pagehide 时尽力提交。只有事务完成才确认已保存。强制杀进程后允许回到最近已提交的快照。动画中恢复用压实后的棋盘和剩余等待时间，不重复消行、抽块或加分。
2. **结算。** 在一次读写事务中校验写入代次和 runId，比较该昵称最佳、执行容量裁剪、移除对应 sessions.active。重复的结束事件找不到匹配的活动局，直接忽略。已结束 runId 的迟到快照不得重建存档。事务失败保留结果页，提供 Retry，明确告知可能仍有旧存档。
3. **并发。** 另一标签只读展示，主动选择 “Continue here” 后在事务里递增写入代次并读取最新快照。原页收到通知或下次写入校验失败时暂停，禁止覆盖新局。所有修改含重置均校验代次。重置后保留无身份信息的新代次，阻止旧页恢复用户数据。
4. **故障。** 打不开数据库时使用内存版，首页持续显示 “Scores and games won’t be saved after you close this tab.” 仅保留当前标签内的记录，暂停页将 Save and exit 改为 “Keep in this tab”，不显示持久保存成功。写入失败时保留内存状态，允许重试。校验矩阵、计时、队列及版本，单条损坏仅隔离对应记录并解释。不可读取的新格式不得被旧版覆盖。
5. **重置与升级。** 首页 Settings 显示受影响的记录、存档与偏好，第二次确认后在同一事务清除，保留离线资源。迁移失败保留原数据。不同规则版本的成绩分开存放，旧版存档不能安全恢复时提供明确说明和经确认的重新开始操作。

<a id="access"></a>

## 10. 音频、无障碍和儿童友好

### 10.1 音频

- 编写或合法委托原创轻快循环旋律，时长建议 30–60s，乐器可用合成木琴、轻打击、柔和低音。避免任何现有游戏标志性音乐或采样。音乐和音效是后续开发要制作的资源，本文不附带音轨。
- 事件音效：Move/Rotate（轻声）、Lock、Soft/Hard Drop（不夸张）、Line Clear（短音，按 n 变化）、Level Up、New Best、Game Over（友善）。
- 使用 Web Audio API 播放本地原创音乐与音效（不依赖流媒体）。首次用户主动操作 Play/Resume/打开音乐时才创建或 resume AudioContext，处理浏览器 autoplay 拦截 [10]。失败时仍能无声玩。
- Music/Sound effects 分别开关，分别提供 0–100% 音量（默认 Music 35%、SFX 45%，开关默认开，但首个手势前无声）。存储可用时设置跨刷新保存。暂停/后台不继续播放，结束淡出。恢复尊重设置并防重复音轨。
- 所有音频信息均有视觉/文本等价，以便静音体验不缺核心信息。音效不得在按住移动时叠加成噪音。

### 10.2 无障碍及适龄

- 使用原生 HTML button、fieldset、表格和明确标签。Modal 对话框正确管理焦点、Escape 和返回焦点。焦点可见。Canvas 仅为图形层，主要状态和控制使用 DOM。
- HUD 应有文本可读分数、等级、行数。按关键事件（消除、等级、暂停、结束）通过节制的 aria-live 更新，不每帧播报。对视觉受限玩家提供可读控制及状态，实时空间操作仍需视觉判断，1.0 未提供全程非视觉玩法。
- 目标文字对比至少常规 4.5:1、大字 3:1。关键控制边界/焦点及图形必要部分至少 3:1（参照 WCAG [11]）。以轮廓、形状、文字同时编码，不仅靠颜色。
- Reduce motion 默认跟随系统 `prefers-reduced-motion`，可手动开启。减少震动式动画、粒子和消除过渡，不减少游戏信息。不得超过每秒 3 次明显闪烁。
- 无广告、无追踪 SDK、无账号/权限请求、无陌生人交流、无消费机制、无强迫每日签到。局后反馈使用 “Nice try!”、“New best!” 等鼓励语。
- 页面提供简单 Privacy / About 说明：昵称和分数本地存储。应用不发出数据上报请求，但静态托管商可能依其服务政策处理正常访问日志。不要声明完全匿名或无托管日志。

<a id="offline"></a>

## 11. PWA 与离线体验

### 11.1 安装、启动与降级

- 生产使用 HTTPS，根路径为 `/`。Manifest 的 id、start_url、scope 均为 `/`，display 为 standalone，name 与 short_name 为 Jolly Blocks，主题与启动背景为 #FFF5E7，提供 192×192、512×512 PNG、适配遮罩的图标和 Apple touch icon。
- 仅在获得有效安装事件时显示 Install。iOS Safari 在帮助页说明 Share → Add to Home Screen。独立窗口内隐藏安装提示，拒绝或不支持安装时网页功能保持完整 [12]。
- Service Worker [16] 按构建版本预缓存 HTML、运行必需的 JS/CSS、图标、字体、全部音乐与音效。校验实际输出清单，避免音频被文件类型或尺寸规则排除。页面受控且本版本核心资源完整后才标记 “Ready to play offline”。
- 初次未联网、安装失败、缓存被回收时不能保证离线启动。若页面可用，显示 “Offline play isn’t ready yet.” 并允许联网重试。Service Worker 不可用时仍支持在线玩和可用的本地记录。安装、资源缓存和保存成绩为三个独立能力。
- 离线验收必须关闭所有页面后从同一来源重新启动，覆盖已安装和浏览器两种入口。测试加载未播放过的音频、打开榜单、恢复并完成一局。断网本身不会暂停或结束游戏。

### 11.2 安全更新

1. 新构建完整缓存后进入等待。安装失败继续使用旧版本，保留其资源。对局中不弹阻塞窗口，不自动刷新。
2. 仅在首页或结算事务完成后提供 “Update now” 与 “Later”。有其他活动标签页时提示先保存并关闭。存档格式不兼容时须说明影响并保留旧数据。
3. 用户确认后激活新版本，控制权切换完成后只刷新一次。保留仍被旧页面使用的缓存，待旧页面退出后清理。禁止删除其他应用缓存、昵称和成绩。
4. 新版加载失败时提供重试或恢复先前可用资源的路径。生产回滚不会主动替换已离线设备的缓存，设备重连后按同一等待流程更新。

<a id="architecture"></a>

## 12. 前端技术架构

### 12.1 技术选型

| 层 | 方案 |
|---|---|
| App shell | React + TypeScript strict + Vite（SPA） |
| Game board | HTML5 Canvas 2D，DOM HUD/controls |
| Game state | 独立 TypeScript engine，React hooks 订阅离散状态 |
| Input | KeyboardEvent / Pointer Events |
| Animation | requestAnimationFrame + delta time / fixed-step accumulator |
| CSS | CSS Modules 或普通 CSS + CSS custom properties。不必引入 UI 套件 |
| Storage | IndexedDB 事务适配器，运行时校验，失败时降级内存 |
| Audio | Web Audio API，原创同源音频 |
| PWA | Manifest + service worker（推荐 Workbox/Vite PWA） |
| Quality | ESLint、TypeScript、Vitest、Playwright |
| Dependency | npm + package-lock.json。选择与锁定的 Node LTS 兼容的版本 |

### 12.2 核心模块及职责

```mermaid
flowchart TD
    UI[React screens and controls] --> Input[Input adapter]
    Input --> Engine[Pure TypeScript game engine]
    Clock[Game clock] --> Engine
    Engine --> Render[Canvas renderer]
    Engine --> UI
    Engine --> Score[Scoring module]
    Engine --> Events[State snapshots and events]
    Events --> Audio[Audio manager]
    Events --> Storage[IndexedDB adapter]
    UI --> Storage
    SW[Service worker] --> Assets[Static app and assets]
```

- Engine 不依赖 DOM、React、Canvas、存储、随机全局副作用。暴露状态和命令处理（MOVE, ROTATE, SOFT_DROP, HARD_DROP, HOLD, TICK, PAUSE, RESUME 等）。输入、时钟、渲染、持久化均从外部注入。
- 时间驱动：rAF 使用单调时钟和 delta accumulator。限幅异常帧（如 100ms）、固定逻辑步（建议 16.67ms）且有最大子步数，接地/移动重置/重力在统一时间基准。失焦跳过累积、恢复重新计时。
- React 不在每帧重建整个棋盘树。Canvas 读取只读快照只负责渲染，React 更新 HUD 与状态变化。关闭页面、组件卸载时清理 rAF、事件、音频及 repeat timers。
- 分数函数与 board 更新纯函数化、可注入 RNG。输入与测试均用同一个规则实现。
- 上线包的首屏 JS 与 CSS 合计 gzip 后 ≤250 KiB。将完整预缓存清单去重后，压缩传输体积总计 ≤3 MiB，包含音频、字体和图片。使用第 14 节协议测量性能。

### 12.3 建议项目目录

```text
jolly-blocks/
├── docs/
│   ├── PRD.md
│   ├── TDD.md
│   └── UI-UX.md          # 下一阶段的界面与交互设计文档
├── README.md
├── package.json
├── package-lock.json
├── .gitignore
├── .node-version
├── index.html
├── vite.config.ts
├── tsconfig.json
├── public/
│   ├── icons/
│   ├── audio/
│   └── _headers
├── src/
│   ├── app/               # Home, Play, Leaderboard, Settings, Help
│   ├── components/        # HUD, Buttons, Dialog, DifficultySelector
│   ├── game/
│   │   ├── engine.ts
│   │   ├── board.ts
│   │   ├── pieces.ts
│   │   ├── rotation.ts
│   │   ├── scoring.ts
│   │   ├── difficulty.ts
│   │   ├── random.ts
│   │   ├── types.ts
│   │   └── config.ts
│   ├── rendering/
│   ├── input/
│   ├── storage/
│   ├── audio/
│   ├── pwa/
│   ├── hooks/
│   ├── styles/
│   └── main.tsx
└── tests/
    ├── unit/
    └── e2e/
```

不创建 `.github/workflows/` 或任何自定义 GitHub Action。不创建后端目录或 Cloudflare Functions。可根据代码规模合并小文件，但保持模块边界。

提供 `dev`、`build`、`preview`、`lint`、`typecheck`、`test`、`test:e2e` 命令。test 使用非监听运行，build 先类型检查再执行 Vite 构建。运行时版本写入 .node-version，提交 package-lock.json。README 说明本地运行、测试、资源授权、部署、已知限制与回滚。

<a id="deploy"></a>

## 13. GitHub 与 Cloudflare Pages 自动部署

### 13.1 发布来源

| 项目 | 1.0 配置 |
|---|---|
| 已建仓库 | [victorunique/jolly-blocks](https://github.com/victorunique/jolly-blocks) |
| origin | `https://github.com/victorunique/jolly-blocks.git` |
| 生产分支 | 约定 `main`，连接时核对实际分支与 Pages 的 Production branch |
| 预览 | 在 Pages 启用需要的非生产分支预览，限制测试数据使用范围 |
| 项目名 | 首选 `jolly-blocks`，实际项目名和域名以 Cloudflare 分配与配置为准 |
| 根目录、预设 | 仓库根目录，React (Vite) 或手工等效配置 |
| 依赖、构建、输出 | 锁定 Node LTS 和 npm 依赖。构建命令 `npm run build`，输出目录 `dist` |
| 运行环境 | 纯静态文件。无需后端、Pages Functions、Workers、数据库服务或部署密钥 |

通过 Cloudflare Pages 的 Git 集成连接该仓库 [13][14]。保留已有仓库历史，按需授权 Cloudflare 访问该仓库。在 Pages 端设置生产分支及预览规则。**不创建 GitHub Actions、不创建 workflow 文件、不依赖手工上传 dist。** 生产分支提交触发自动部署，Git 标签仅用于追溯。

### 13.2 从候选提交到生产

1. 在本地干净工作区依次运行 `npm ci`、`npm run lint`、`npm run typecheck`、`npm run test`、`npm run build`。启动 `npm run preview`，在另一终端运行已配置预览地址的 `npm run test:e2e`。任一步失败应先修复再发布。依赖、dist、缓存和凭据不进仓库，锁文件进仓库。
2. 推送候选分支，使用 Pages 预览地址完成生产构建的 HTTPS、真机、PWA 测试。更新测试须在同一个稳定的预览来源先后部署两个构建，不能用两个不同来源的地址代替。预览资料与生产记录隔离。
3. 通过第 15 节发布前检查后将已验证内容合入生产分支。核对生产提交、部署 ID 和版本。构建失败时核实上一成功生产站点仍可访问，停止继续发布。
4. 对生产地址进行在线和离线冒烟测试。使用独立测试浏览器资料，避免污染已有玩家数据。验证成功后记录生产地址、SHA、标签、时间和已知限制。
5. 正式域名应在开放使用前确定。预览域名、pages.dev 与自有域名分别拥有独立存储，不承诺成绩、快照或缓存自动迁移 [9]。

### 13.3 静态资源和回滚

- Vite base 为 `/`。导航回退只服务页面导航，缺失的 JS/CSS/音频不可当作 HTML 加载。构建输出包含 `_headers`。带内容哈希的资源允许长期 immutable 缓存，入口 HTML、SW 脚本和 manifest 要求重新验证。验证实际生产响应。
- 采用同源资源和必要的安全响应头。核对脚本、音频、字体和 Service Worker 是否正常工作。不得将秘密写进 Vite 客户端变量、产物或日志。
- 出现无法开局、大范围错误计分、存档损坏或更新循环时暂停合并，保留出问题的 SHA 和复现步骤。若存在可用的历史成功生产部署，通过 Pages 回滚 [17]，预览部署不能作为回滚目标。首次发布没有历史生产版本时，以修复提交重新构建，验证前暂停发布公告。
- 回滚后分别检查全新浏览器与已有缓存设备。不得强制清除用户存档。旧应用无法读新格式时进入只读保护。同步修复或还原生产分支，避免下次自动部署重新引入故障。

<a id="qa"></a>

## 14. 测试与验收标准

以下为验收设计，实际执行结果按第 15 节记录。每项测试使用独立初始状态，涉及故障时只使用测试数据。

### 14.1 验收矩阵

| ID | 测试步骤 | 可验证结果 |
|---|---|---|
| AC01 / F01 | 清除站点数据，打开首页，不填写昵称，点击 Play | 立即进入 Normal，默认 Player，无注册/广告。四个难度可选 |
| AC02 / F02 | 测试所有 8 种形状旋转 4 次、逆旋转、对称形 | 回到初始形状。无格子丢失或越界。失败旋转保持整个状态 |
| AC03 / F02 | 在边界和障碍旁移动、旋转、重力 | 只提交合法位置，位置修正次序一致 |
| AC04 / F02 | 构造同时 2 行、3 行、4 行满格棋盘 | 满行一次消除、剩余行正确下移、顶部补空。无重复计分 |
| AC05 / F03 | Ghost 与 Hard Drop 对同一状态 | 最终位置完全一致。Hard Drop 当次立即锁定，按实际距离计分 |
| AC06 / F03 | 暂存空/非空，尝试重复 Hold，锁定后再 Hold | 空 Hold 取队头。非空不消耗队列。两次锁定之间限一次。下一块预览正确 |
| AC07 / F03 | 固定 RNG seed 运行多袋，保存再恢复 | 每袋各形状一次。后续队列完全一致 |
| AC08 / F04 | Level 2，硬降 5 格，消 2 行且 combo=2 | 未清空棋盘时总增分 670。分数与 UI 一致 |
| AC09 / F04 | 累计 Lines 7→8，Easy 等四级推进 | 先旧 Level 结算后升至 2。间隔计算正确、不低于最低值 |
| AC10 / F02 | 模拟接地并移动、对称旋转、超过 8 次 reset | 有效操作有限重置。非法/无变化不重置。不会在稳定接地时无限延迟 |
| AC11 / F05 | 暂停 30 秒、切后台、锁屏、恢复 | 方块、分数、计时不推进。恢复必须主动，且无补算、卡住按键或音乐 |
| AC12 / F05 | 隐藏区锁定且未消除，或生成冲突 | Game Over 恰好一次，停止输入和重力，保存一次合法成绩 |
| AC13 / F06 | 键盘、鼠标按钮和触屏按钮分别完整操作，手势测试共有动作 | 规则结果一致。不会重复派发或误触 Hard Drop |
| AC14 / F06 | 手机拖、滑、轻触、多指、pointercancel | 水平/下滑按阈值执行。轻触旋转一次。取消后停止，无残留动作 |
| AC15 / F06 | 320×568、390×844、768×1024、1366×768，旋转设备 | 无横向溢出、无棋盘拉伸。主要控件可触，方向切换暂停不丢状态 |
| AC16 / F07 | 两个昵称分别在四级完局，同昵称重复更差成绩 | 保存各难度个人最佳，排序稳定、Top 20 显示、局结束去重 |
| AC17 / F07 | 刷新、重启浏览器，阻止存储或注入损坏记录 | 正常记录保留。不可用时提示并降级内存，损坏条目单独隔离 |
| AC18 / F11 | 保存中途游戏，刷新、重新进入、确认恢复 | 首页等待 Resume，恢复队列、Hold、分数和位置，不补后台时间 |
| AC19 / F08 | 首次加载、播放、分别关闭音乐/音效、暂停再恢复 | 不自动出声。独立控制。设置保留。无重复播放 |
| AC20 / F09 | 系统 Dark/Light 切换，开启 reduced motion | 主题不变。动画减弱。所有菜单英文。内容与对比符合设计 |
| AC21 / F09 | 键盘 Tab/Enter/Escape、按钮读屏名称、弹层 | 核心控件可达、焦点可见、返回合理，输入不误控棋盘 |
| AC22 / F10 | HTTPS 首次在线缓存完毕，断网，重新访问并完成一局 | 完整游戏、音效和本地榜可用。无强制网络请求 |
| AC23 / F10 | 在游戏中发布新版本，检测待更新 SW | 不强制刷新。安全保存/确认后更新。无 stale chunk 错误 |
| AC24 / F10 | Chromium、iOS Safari、Firefox 查看安装 | 支持时提示安装，不支持时可直接网页游玩。不显示虚假安装按钮 |
| AC25 / F11 | 点击 Reset local data 后取消/确认 | 取消无影响。确认删除本应用数据，离线资源仍可玩 |
| AC26 / F12 | 本地 clean install、lint/typecheck/unit/build、Pages 发布 | 无错误。dist 静态文件存在。GitHub push 触发 Pages 原生构建，无 workflow |
| AC27 / F12 | 检查请求和 repo 文件 | 无外部账号/API、遥测、广告、后端或 GitHub Actions。音乐与音效均为原创并有来源记录 |

### 14.2 正式版边界与故障测试

| ID | 测试步骤 | 可验证结果 |
|---|---|---|
| AC28 / F02 | 八种积木分别首发、交换，空盘 Dash 立即硬降 | 首帧完整可见。Dash 从 y=2 到 y=19，加 34 分。被占用的出生区判负 |
| AC29 / F04 | 使用第 5.3 节四档样例，消行展示期间暂停和恢复 | 分数与等级逐项吻合。恢复后不重算。减少动态效果不改变 160 ms 展示时长 |
| AC30 / F07 | 昵称填空白、中文、大小写变体、超长和含标记的文本。模拟 101 名玩家及同分 | 规范化、纯文本展示、排序和容量符合第 9 节。前 20 名与本人记录正确 |
| AC31 / F11 | 甲保存退出，乙选择新局并取消，再用第二标签接管 | 甲的记录未变。第二页恢复同一 runId。旧页不能覆盖或重置新局 |
| AC32 / F06 | 触屏按住左移再旋转，滑动后抬指，硬降按钮滑出释放，关闭手势再点棋盘 | 双键可用，拖动不额外旋转，滑出不硬降，关闭手势后仅按钮生效 |
| AC33 / F11 | 在提交结算事务时模拟 abort，重试两次，再投递旧快照 | 失败时旧局与成绩一起保留。重试成功后最多一条最佳且无旧局复活 |
| AC34 / F10 | 首次缓存漏一条音频，更新安装失败，打开旧版，重连后再更新 | 不误报离线就绪。旧版仍能运行。完整缓存后冷启动可播放全部本地音频 |
| AC35 / F09 | 以 568×320 横屏、平板分屏、放大文字、静音与键盘焦点逐项操作 | 完整棋盘、两块预览及核心按钮可达，无横向页面溢出。静音下有等价视觉反馈 |
| AC36 / F12 | 在生产构建测资源清单、输入反馈、15 分钟运行和反复重开 | 达到第 12、14 节预算，重开后无多重时钟、重复音轨或重复输入 |
| AC37 / F12 | 演练更新、历史部署回滚或首次发布故障修复，复查已有缓存与全新浏览器 | 站点版本可追溯，旧应用不覆盖不兼容数据，无强制清空、循环刷新 |
| AC38 / F05 | 模拟开局后重开、放弃、保存失败和误点取消 | 放弃与重开不入榜。取消回原状态，保存失败不离开暂停页 |
| AC39 / F08 | 断网后首次打开未用过的音效，分别设为 0% 和静音，切换后台再恢复 | 声音独立控制，静音不丢原音量，恢复后仅一条背景音轨，无自动播放报错 |
| AC40 / F12 | 核对正式 URL 的 About、包版本、提交与部署记录，开局、消行、暂停恢复、离线重启 | 显示 1.0，包版本 1.0.0，生产 SHA 与记录一致。全链路通过 |

### 14.3 测试方法与支持范围

| 层次 | 范围及证据 |
|---|---|
| 单元测试 | Vitest 固定随机种子和时钟。覆盖边界、旋转、计时、排序、损坏数据和迁移。核心规则模块分支覆盖率 ≥90%，关键结果需精确断言 |
| 集成测试 | 验证命令、状态、画面与副作用的对应关系。使用真实浏览器验证事务中断、重试、多标签和失焦 |
| 端到端 | Playwright 跑 Chromium、Firefox、WebKit 的桌面及触屏视口。使用生产构建，记录失败步骤与复现信息 |
| 桌面 | Windows 的 Chrome、Edge、Firefox，macOS 的 Safari、Chrome。覆盖发布时稳定版和上一主要版本 |
| 手机和平板 | iPhone / iPad 的 Safari、Android 手机和平板的 Chrome。覆盖当前和上一主要版本。每类至少一台当前版真机检查触控、方向、音频及离线重开 |
| 能力差异 | 安装入口按环境检测，缺少安装能力时须验证网页可玩及正确提示。无浏览器支持不能跳过对应的降级检查 |
| 用户验证 | 自愿邀请儿童及监护人、青少年和成人分别体验 Easy 或 Normal。观察是否能独立开局、移动、旋转、消行、恢复与换人，记录操作问题及修复，不采集真实身份 |

手机视口至少覆盖 320×568、375×667、390×844、568×320。平板覆盖 768×1024 和横屏。笔记本及桌面至少覆盖 1366×768 与 1920×1080。记录实际 CSS 视口和安全区。浏览器模拟覆盖布局，真机确认指尖误触、音频和操作系统中断。

### 14.4 性能实测协议

- 选定一台 Android 手机和一台 iPhone，用正常电源模式、前台可见、60 Hz 显示模式和生产构建。记录型号、系统、浏览器、构建 SHA。测试数据只用于本地验收。
- 每台预热 30 秒，再运行 3 轮各 60 秒的连续输入与消行场景。取每轮实际帧数除以有效秒数，三轮中位数 ≥50 fps，目标 60 fps。排除主动暂停时间，不排除消行动画。
- 各记录至少 100 次有效移动或旋转，从命令被接受到首个反映画面变化的绘制帧，P95 ≤100 ms。该值衡量应用反馈，不含屏幕硬件扫描延迟。
- 连续运行 15 分钟并重开 20 次后检查时钟、监听器和背景音轨，活动对局均只有一份。按第 12 节核算资源预算，保留结果。

<a id="release"></a>

## 15. 1.0 GA 放行与维护

### 15.1 放行清单

验收结果使用通过、失败、未执行三种状态。以下清单随同一个候选提交核验，当前空框表示尚待执行。

- [ ] **产品验收**　F01–F12 均实现，AC01–25、AC27–36、AC38–39 按适用设备通过。英文界面和原创资源已审核，无占位素材。
- [ ] **质量验收**　记录浏览器矩阵、真机操作、离线启动、可访问性和性能报告。用户试玩中阻止完成核心操作的问题已有修复与复测记录。
- [ ] **发布准备**　AC26 的本地构建与 Pages 预览部分已通过，AC37 完成演练。确认正式域名、数据兼容、预览与生产隔离、回滚目标或首发修复路径。
- [ ] **缺陷检查**　无未解决的阻断或严重缺陷。已知轻微问题列出影响、规避方法、负责人和复查时间。
- [ ] **生产确认**　完成 AC26 生产部分和 AC40，核对最终部署与版本。记录实际发布时间及通过证据后，才可宣布正式上线。

| 严重程度 | 判定 | 处置 |
|---|---|---|
| 阻断 | 无法开局、无法加载、用户数据丢失、错误覆盖存档、隐私泄露 | 停止放行。生产已受影响时按第 13.3 节处置 |
| 严重 | 计分错误、关键操作失效、已就绪的离线版无法启动、支持设备无法完成一局 | 修复并回归对应及相邻流程，未通过不放行 |
| 轻微 | 不影响理解、操作、成绩或数据的局部展示问题 | 记录影响并安排跟进 |

### 15.2 发布记录模板

| 记录项 | 本次发行填写内容 |
|---|---|
| 版本与候选提交 | 1.0 GA / 1.0.0，候选 SHA 待记录 |
| 验收证据 | AC01–AC40 逐项记录结果、日期、环境、复现步骤及证据链接 |
| 生产标识 | 正式 URL、生产 SHA、Pages 部署 ID、版本标签、UTC 发布时间 |
| 数据兼容 | schemaVersion、rulesVersion、旧版读写验证及缓存更新结果 |
| 应急恢复 | 上一可用生产部署 ID，首发时记录修复发布路径 |
| 放行与跟进 | 发布负责人、已知问题、复测结果及最终结论 |

### 15.3 后续变更原则

1.0 保持一套完整玩法。更改时间、积木、奖励或规则前，重新核对旧存档与成绩可比性。影响公平性的变更单独递增 rulesVersion，不能静默改写既有纪录。仅修正文案、界面或兼容性时沿用原有规则版本。所有修复继续使用原生 Git 部署，并回归受影响的验收用例。

<a id="sources"></a>

## 16. 调研及技术参考资料

检索日期 2026-12-18。应用商店数据为当时公开页面数值，技术文档可能更新。

1. PLAYSTUDIOS / Google Play — [Tetris](https://play.google.com/store/apps/details?id=com.n3twork.tetris)。
2. HungryStudio / Google Play — [Block Blast!](https://play.google.com/store/apps/details?hl=en-GB&id=com.block.juggle)。
3. Enhance — [Tetris Effect: Connected — About the Game](https://www.tetriseffect.game/connected/)。[官方预告片](https://www.youtube.com/watch?v=DVN1fBewyL8)。
4. SEGA — [Puyo Puyo Tetris 官方站](https://puyo.sega.com/tetris/)。[Arcade Modes](https://puyo.sega.com/tetris/mode/arcade/index.html)。
5. Nintendo UK — [Boost your block-dropping abilities with our TETRIS 99 tips](https://www.nintendo.com/en-gb/News/2019/March/Boost-your-block-dropping-abilities-with-our-TETRIS-99-tips--1526705.html)。
6. 第三方目录（仅名称冲突线索，非商标权证明） — [Jolly Blocks Puzzle Fun Game](https://jolly-blocks-puzzle-fun-game.appstor.io/)。
7. US Government Publishing Office — [Tetris Holding, LLC v. Xio Interactive, Inc., 30 May 2012](https://www.govinfo.gov/app/details/USCOURTS-njd-3_09-cv-06115/USCOURTS-njd-3_09-cv-06115-0)。
8. MDN — [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action)。
9. MDN — [Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)。
10. MDN — [Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)。
11. W3C — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)。
12. MDN — [Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)。[Best practices for PWAs](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices)。
13. Cloudflare — [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/)。[GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)。[Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)。
14. Vite — [Deploying a Static Site — Cloudflare Pages](https://vite.dev/guide/static-deploy.html#cloudflare-pages)。
15. MDN — [Using IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)。
16. MDN — [Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)。
17. Cloudflare — [Pages Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)。
