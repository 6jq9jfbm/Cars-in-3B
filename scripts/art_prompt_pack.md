# 实车原画提示词包（Gemini 图像生成）

> 用途：为 `scripts/art_gap_priority.csv` 里 28 款「图鉴有点亮、卡面却只显示通用剪影」的车型补专属原画。
> 一张图 = 4 辆车（严格 2×2），共 7 张：`S1…S7` → `raw/cars/batch57.jpg … batch63.jpg`。
> 用法：找到对应 `S#` 小节，把 `text` 代码块**整段**复制给 Gemini，出图后按 §1.2 切图。
> 只想要复制：用 `scripts/art_prompts_copy_paste.txt` —— 7 段提示词按 `S1…S7` 排好，分隔线之间整段复制即可，不含任何说明文字。
> 提示词是按 `scripts/build_cars.py` 的**实际后期逻辑**写的（2×2 切块 → 泛洪抠纯白 → 800×400 底边对齐），不是通用美术提示词。

## 0. 后期约束速查（决定了下面那些硬要求）

- **切块**：整图 2×2 等分，每格再向内裁 2 px（`inset=2`）。车与格子边线之间必须留 ≥ 8% 格宽的白，否则轮胎/后视镜会被裁掉。
- **抠底**：从四角起把「与白各通道差 ≤ 24」（`BG_THRESH=24`）的连通区域变透明 → 背景必须**平涂纯白 #FFFFFF**。灰底、渐变、暗角、地板、投影、倒影、桌面接缝都会残留白边/灰边。
- **缩放对齐**：裁到车的紧包围盒 → 等比缩进 800×400（可用区 688×346）→ 底边留 24 px（`PAD_BOTTOM`）。**任何多余像素都会被算进包围盒**：地面阴影会把车整体缩小并破坏底边对齐；边框、角落签名、装饰线会变成车身的一部分。
- **轮胎必须最低**：包围盒底边 = 轮胎最低点。别画比轮胎更低的部件（前唇、拖车钩、下垂排气管），更别画地面阴影。
- **白漆会被当背景抠掉**：`Pearl White #eceef0` / `Bianco #eceef0` / `Solid White #eceef0` 与白通道差仅 15–19（< 24）→ **高危**（S1 Tesla、S6 Uno、S7 Maruti）；`Ivory Pearl #ecebe2`、`Old English White #eceadf`、`Ivory #ece9df`、`Antique Ivory #e6dfc8`、`Cream #e6ddc4` 差 25–40 → **边缘**（S3 LS400、S4 XJ6/Town Car、S5 Roadmaster、S1 KR200）。这些必须带 `[WHITE]` 句，切图改用 `--thresh 10`。
- **文件名 = 该车的 `sprite_id`**（不是 CSV 的 `id`）：`resolveCarAsset` 只按 `sprite_id` 找图。见 §1.3。

## 1. 生成与切图（命令可直接复制）

### 1.1 一次生成一张 2×2

- 尺寸 **2048×1024（整图 2:1 → 每格 2:1）**，≥1600×800 即可；工具只给 16:9（1376×768 = 既有 batch01–56 规格）也能用——代码只要求四格等分，不要求特定比例。
- 一张图只放这 4 辆车，写清「每格 1 辆、四格都要有」。
- 存为 `raw/cars/batch57.jpg … batch63.jpg`（`raw/cars` 已占用 batch01–56，别用那些编号）。
- 先人眼过一遍（白底干净？四格都在？朝向一致？）再进切图。

### 1.2 切图（**必须显式 `--grid 2`**）

```powershell
python scripts/build_cars.py raw/cars/batch57.jpg public/assets/cars --grid 2 --names "jaguar_etype,tesla_model_s,cus_peel_p50,cus_bubble_tandem"
```

- **两个已实测的坑**：
  1. 漏 `--grid 2` 会报 `名称数量 (4) 与网格格子数 (1) 不一致`——只给 `--names` 时 `grid` 默认 1。
  2. 别把输入写成目录 `raw/cars` 再配 `--names`：目录模式只按脚本内 `CAR_BATCHES`（1–23 组）处理、**完全忽略 `--names`**，新图不会产出，还会白跑旧的 92 张。
- 预览图：`public/assets/cars/_previews/batch57_preview.png`（复古纸底，§5 验收用）。
- 白色车身被抠出缺口时加 `--thresh 10` 重切。

### 1.3 文件名必须是 `sprite_id`（否则图白做）

- **直接可用**（数据里已是 `cus_*`）：`cus_peel_p50`、`cus_bubble_tandem`(KR200)、`cus_autozam_az1`、`cus_open_wheel_track`(Lotus Seven)、`cus_morgan_3w`、`cus_uaz_452`、`cus_fiat_multipla`、`cus_reliant_robin_3w`。
- **另外 20 款**的 `sprite_id` 仍是 `tpl_*` 通用剪影，必须先把 `src/data/models/{uk,us,de,jp,fr,it,ru_ussr,kr_in}.json` 内对应车型的 `sprite_id` 改成唯一 id（建议直接用车型 `id`，如 `jaguar_etype`），再让切图输出同名文件。**本包只负责出图，不改数据文件**；出图后运行 `python scripts/sync_sprite_ids.py --write` 自动完成这一步（幂等，只改「`cars/{id}.webp` 已登记但 `sprite_id` 未指向自己」的记录）。
- 切完必须重新登记资源，否则前端 `CAR_SET` 里没有新图：

```powershell
python scripts/build_packs_and_bgs.py     # 重扫 public/assets/{cars,silhouettes,packs,bgs} → src/data/assetManifest.json
python scripts/sync_sprite_ids.py --write # 20 款 tpl_* 车型的 sprite_id 指向自己的新图
python scripts/validate_models.py         # 必须 0 errors
```

- `build_cars.py` 默认还会重写 `src/data/customCarManifest.json`（运行时不读它）；不想动加 `--no-manifest`。

### 1.4 退化方案：2×2 不稳定 → 单图逐车

一张图只画 1 辆（去掉 `[FRAME]` 里四格相关句，保留背景/视角/留白），文件名直接用 `sprite_id`：

```powershell
python scripts/build_cars.py raw/cars/jaguar_etype.png public/assets/cars --grid 1
```

（文件名不是 `sprite_id` 时用 `--grid 1 --names "jaguar_etype"`。）

## 2. 通用提示词（每张图都附加；§4 已内联，无需重复粘）

```text
[ROLE] 影棚汽车原画参考页：一张严格 2×2 四格图，每格 1 辆完整的真车，复古汽车杂志图鉴质感。
[FRAME] 整图 2:1 横版（2048×1024）；两条看不见的线把画面严格等分成 2×2 四格，每格 2:1；
纯白无缝背景 #FFFFFF，无地板、无地平线、无接缝、无渐变、无暗角；四格之间留纯白空隙（≥ 格宽 4%）；
每格只有 1 辆车，整车可见，占该格宽度约 80%，四周白边 ≥ 8%，车身/后视镜/轮胎/尾翼都不得触碰格子边线与画布边缘。
[CAMERA] 四格完全相同的相机高度、距离、焦距与地平线；统一 3/4 前左视角（three-quarter front-left），
车头一律朝画面左前方；轮胎底部落在同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射，轮廓锐利。
[NO-EXTRA] 没有地面阴影、没有倒影、没有地面反射、没有地面线，轮胎直接「贴」在纯白里。
[NO-TEXT] 无任何文字/数字/标签/车牌/水印/签名；车身、格栅、车尾、轮盖一律不出现品牌徽标或车型字标，格栅留空或画中性网格。
[WHITE]（仅近白色车漆车用）车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽）；
车漆高光不得与背景连成一片纯白，最亮处保留浅灰，整车轮廓在白底上清晰可辨。
[QUALITY] 真实照片级渲染，高分辨率，细节锐利，四格光照与色温一致。
[OUTPUT] 只输出一张图片。
```

## 3. 通用负面提示词（英文更有效；§4 每段已内联精简版）

```text
no text, no letters, no numbers, no words, no watermark, no signature, no logo, no brand emblem, no badge,
no license plate, no sticker, no decal, no label, no UI overlay, no border, no frame, no grid lines, no dividers,
no people, no driver, no pedestrian, no ground shadow, no cast shadow, no drop shadow, no floor, no horizon,
no reflection on the ground, no gradient background, no gray background, no colored background, no studio backdrop,
no vignette, no extra wheels, no missing wheels, no floating car, no distorted body, no melted proportions,
no asymmetrical body, no wide-angle distortion, no fisheye, no low-angle hero shot, no top-down view, no rear view only,
no cropped car, no cut-off roof, no cut-off wheels, no overlapping cars, no merged cars, no two cars in one quadrant,
no empty quadrant, no different scale between quadrants, no mismatched lighting between quadrants,
no cartoon, no anime, no flat vector illustration, no cel shading, no toy car, no plastic look.
```

## 4. 逐图提示词 S1–S7

> 每段是**自包含的一整块**：`[FRAME]` + 4 格 + 负面全在里面，全选复制即可。
> 格位顺序 = 切图顺序 = `--names` 顺序：左上 → 右上 → 左下 → 右下。

| 图 | 原图 | 左上 | 右上 | 左下 | 右下 | 白漆风险 |
|---|---|---|---|---|---|---|
| S1 | `batch57` | Jaguar E-Type | Tesla Model S | Peel P50 | Messerschmitt KR200 | 高危(Tesla) |
| S2 | `batch58` | Autozam AZ-1 | Lotus Seven | Morgan 3-Wheeler | UAZ-452 | 无 |
| S3 | `batch59` | Fiat Multipla | Reliant Robin | BMW 7 E38 | Lexus LS400 | 边缘(LS400) |
| S4 | `batch60` | Jaguar XJ6 S1 | Ford Capri | Chevrolet Impala SS | Lincoln Town Car | 边缘(XJ6/TownCar) |
| S5 | `batch61` | Mustang S197 | Mustang S550 | Ford Torino | Buick Roadmaster | 边缘(Roadmaster) |
| S6 | `batch62` | Peugeot 206 | Fiat Uno | VW Golf Mk3 | Renault 4 | 高危(Uno) |
| S7 | `batch63` | Maruti 800 | Ford Focus Mk I | Honda City | Ford Fiesta Mk III | 高危(Maruti) |

### S1 · `batch57` — Jaguar E-Type / Tesla Model S / Peel P50 / Messerschmitt KR200

出图存 `raw/cars/batch57.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch57.jpg public/assets/cars --grid 2 --names "jaguar_etype,tesla_model_s,cus_peel_p50,cus_bubble_tandem"`
Tesla 白漆高危，若车漆被抠缺用 `--thresh 10` 重切。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Jaguar E-Type（1961，双门硬顶 GT / SR）；车漆 Opalescent Silver Grey #b9bec2（金属银灰）。
必须体现：约占车长 40% 的超长引擎盖；前脸中央椭圆进气口（内部留空、无车标）；翼子板上两枚带玻璃罩的圆形大灯；极短座舱 + 硬顶溜背长尾；镀铬前后保险杠；钢丝辐条轮毂带三爪中央锁止；尾部两侧小圆灯。
[Q2 右上] Tesla Model S（2012，五门溜背纯电轿车 / SR）；车漆 Pearl White #eceef0。
必须体现：无格栅的光滑车头 + 一条黑色楔形前饰板（2012 早期款 nose cone）；细长后掠 LED 大灯；隐藏式门把手；车顶一路溜到车尾的掀背曲线；车窗上沿镀铬饰条；十辐合金轮毂。
[Q3 左下] Peel P50（1962，单座三轮微型车 / SR）；车漆 Damson Red #7a1f24。
必须体现：生产版三轮布局 = 两个前轮 + 一个后置驱动轮；极短的玻璃钢车舱（车长仅 1.34 m）；车头正中一枚单圆大灯；左侧单门；车顶后缘一个像购物袋那样的提手；三只小直径钢轮；无前保险杠；车尾圆钝。
[Q4 右下] Messerschmitt KR200（1955，串列双座三轮泡泡车 / SR）；车漆 Cream #e6ddc4。
必须体现：圆筒形窄长车身；整体式透明泡泡座舱（前后串列两座，座舱盖向上开启）；两个前轮 + 一个后置尾轮；圆钝鼻锥与小圆灯；外露窄轮胎；无侧门；车尾收成尖圆。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 四款车不得互相混淆：E-Type 不得有豹跃立标、不得画成现代捷豹；Model S 不得有进气格栅、不得画成 Model 3；P50 与 KR200 都不得画成四轮（P50 = 单圆灯单座 / KR200 = 泡泡座舱双座串列）。
```

### S2 · `batch58` — Autozam AZ-1 / Lotus Seven / Morgan 3-Wheeler / UAZ-452

出图存 `raw/cars/batch58.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch58.jpg public/assets/cars --grid 2 --names "cus_autozam_az1,cus_open_wheel_track,cus_morgan_3w,cus_uaz_452"`
四款均为深/亮色，无白漆风险。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[Q1 左上] Autozam AZ-1（1992，中置引擎双座微型跑车 keicar / SR）；车漆 Sunburst Yellow #e8b622。
必须体现：仅约 1.15 m 高的玻璃泡泡座舱；鸥翼门保持关闭，但沿车顶到车侧的分缝线与车顶铰链清晰可见；座舱后侧的大面积车侧进气口 + 引擎盖散热百叶；极短前后悬；两枚圆形大灯。
[Q2 右上] Lotus / Caterham Seven（1957，敞篷赛道车 / SR）；车漆 British Racing Green #1d3d2c。
必须体现：两个完全外露的前轮 + 覆盖前轮的独立圆形挡泥板（随车轮转向）；外露的钢管车架与后防滚架；无车门、无侧窗、无车顶；很小的风挡；细长引擎盖；前脸两枚小圆灯；铝制散热器格栅（无标）。
[Q3 左下] Morgan Three-Wheeler（1911，V-Twin 三轮先驱 / SR）；车漆 Black #1a1c1f + 黄铜 Brass 件。
必须体现：横置于车头前的裸露 V 型双缸引擎；黄铜散热器 + 黄铜灯具与排气管（黄铜是金属材质，不是标志）；鱼雷形窄车身；两个前轮 + 一个后轮（后轮单驱）；前轮独立挡泥板；无车门无车顶；可见皮革桶形座椅。
[Q4 右下] UAZ-452 Bukhanka（1965，方盒面包车/越野厢车 / R）；车漆 Protective Green #3f4a3a。
必须体现：完全方正的「面包砖」车厢；短而平的车头前脸；两枚圆形大灯；横向条状格栅；厚实前保险杠；高离地间隙与四个外露大轮胎；平直车顶（勿加行李架）；车侧滑门与后部对开门的缝线。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 轮数不得画错：AZ-1 与 Seven 都是四轮；Morgan 是两前轮 + 一后轮；UAZ 是四轮；Seven 不得画成有车门车顶的普通跑车；UAZ 不得画成现代 SUV/MPV；Morgan 不得套现代汽车轮胎画出怪异比例。
```

### S3 · `batch59` — Fiat Multipla / Reliant Robin / BMW 7 E38 / Lexus LS400

出图存 `raw/cars/batch59.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch59.jpg public/assets/cars --grid 2 --names "cus_fiat_multipla,cus_reliant_robin_3w,bmw_7_e38,lexus_ls400"`
LS400 象牙白属边缘风险，切图后检查车身有无镂空。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Fiat Multipla（1998，六座 MPV，前后两排各三座 / R）；车漆 Metallic Blue #2c4a6e。
必须体现：异常宽又高的单厢车身（宽近 1.9 m、车顶很高）；一分为二的双层前脸（上层圆形主灯组、下层突出的前保险杠进气区）；每侧三枚圆形灯形成「眼睛」；车身侧面一整排大侧窗；极短前后悬；五门。
[Q2 右上] Reliant Robin（1973，三轮奇车 / R）；车漆 Saffron Yellow #d9b53f。
必须体现：玻璃钢圆润车身；两个前轮 + 一个后置单轮，后轮距明显窄于前轮距、车尾因此收窄；两门掀背（前门 + 后掀背）；简洁的横条格栅与小格栅前脸；平直车顶；尾部窄小。
[Q3 左下] BMW 7 Series E38（1994，四门豪华三厢 / SR）；车漆 Aspen Silver #c4c8cc。
必须体现：细长低矮的双肾格栅（左右两个窄竖肾形，中央留空无标徽）；两侧各两枚圆形大灯置于平整灯罩后；又长又低平的引擎盖；笔直腰线 + 镀铬窗框；修长三厢比例；扁平 L 形尾灯；多辐合金轮毂。
[Q4 右下] Lexus LS400 UCF10（1989，四门旗舰三厢 / SR）；车漆 Ivory Pearl #ecebe2。
必须体现：极其圆润的「鹅卵石」曲面车身；平整前脸 + 一条细窄横条格栅（绝不是现代纺锤形大嘴）；与前脸齐平的细长大灯；圆润翼子板与车门曲面；镀铬车窗饰条；横向长条尾灯；五辐合金轮毂。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 四款不得混淆：Multipla 不得画成普通 MPV（必须双层前脸 + 每侧三圆灯 + 超宽车身）；Robin 不得画成四轮；E38 的双肾必须细长，不得画成现代大嘴或 i7；LS400 不得出现现代雷克萨斯纺锤形大嘴格栅。
```

### S4 · `batch60` — Jaguar XJ6 S1 / Ford Capri / Chevrolet Impala SS / Lincoln Town Car

出图存 `raw/cars/batch60.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch60.jpg public/assets/cars --grid 2 --names "jaguar_xj6_s1,ford_capri,chevy_impala_65,lincoln_town_car"`
XJ6 与 Town Car 都是浅色，重点查白漆镂空。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Jaguar XJ6 Series I（1968，四门豪华三厢 / SR）；车漆 Old English White #eceadf。
必须体现：两侧各两枚圆形大灯（共四枚）；中间一小块极细的竖条镀铬格栅；压得很低的车头；修长优雅的三厢比例；后翼子板越过后轮处上翘的曲线；镀铬保险杠与窗框；无立标。
[Q2 右上] Ford Capri Mk I（1969，双门快背跑车 / SR）；车漆 Daytona Yellow #e0b622。
必须体现：长引擎盖 + 短车尾；溜背快背车顶；每侧一枚圆形大灯；可乐瓶式腰线（后翼子板明显外扩）；C 柱侧窗；镀铬前后保险杠；四孔钢轮或镀铬轮毂。
[Q3 左下] Chevrolet Impala SS（1961，两门硬顶 / SR）；车漆 Medium Blue #2c5a9e。
必须体现：宽而低的水平车身；泡泡顶大弧度玻璃车顶（细 C 柱）；两侧各两枚圆形大灯（共四枚）+ 宽横条镀铬格栅；车尾每侧三枚圆形尾灯；小幅上翘的尾鳍；细长镀铬侧饰条；白壁轮胎。
[Q4 右下] Lincoln Town Car（1981，四门礼宾三厢 / SR）；车漆 Ivory #ece9df。
必须体现：方正的 formal 三厢轮廓；直立的方形镀铬格栅（格内横竖细网格）；方形大灯；超长后行李厢；C 柱上的小「歌剧窗」；乙烯基仿皮车顶；镀铬保险杠带缓冲橡胶；镀铬轮盖；细白壁轮胎。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] XJ6 与 Town Car 都是浅色三厢但不得混淆（XJ6 = 四圆灯 + 细格栅 + 低矮修长 / Town Car = 方正高车身 + 歌剧窗 + 方形格栅）；Capri 不得画成现代福特；Impala 不得画成四门或 60 年代后期大尾鳍款；Town Car 不得画成加长礼宾车（保持标准轴距）。
```

### S5 · `batch61` — Mustang S197 / Mustang S550 / Ford Torino / Buick Roadmaster

出图存 `raw/cars/batch61.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch61.jpg public/assets/cars --grid 2 --names "ford_mustang_s197,ford_mustang_s550,ford_torino,buick_roadmaster"`
Roadmaster 奶油白属边缘风险。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Ford Mustang 第五代 S197（2005，双门肌肉跑车 / SR）；车漆 Torch Red #c72424。
必须体现：复古的长车头/短车尾比例；每侧一枚圆形大灯嵌在方形凹槽内；三条竖条尾灯；上翘的短行李厢盖；贯穿车侧的肌肉折线；C 柱侧窗；多辐合金轮毂。
[Q2 右上] Ford Mustang 第六代 S550（2015，双门肌肉跑车 / SR）；车漆 Grabber Blue #2f6fb5。
必须体现：从车顶一路斜滑到短尾的溜背轮廓；锐利细长的后掠大灯（灯内三条日行灯）；梯形大嘴格栅（内为空置网格、无标）；三条竖条尾灯；引擎盖散热口；宽而低的车身；短前悬。
[Q3 左下] Ford Torino（1968，双门快背肌肉车 / SR）；车漆 Grabber Orange #d9821f。
必须体现：溜背 SportsRoof 车顶；长引擎盖 + 短车尾；C 柱斜切；车侧可乐瓶凹槽折线；后翼子板隆起；横向长条尾灯；两枚圆形大灯 + 宽横格栅；镀铬保险杠。
[Q4 右下] Buick Roadmaster（1949，美式全尺寸两门 Riviera 硬顶 / SR）；车漆 Antique Ivory #e6dfc8。
必须体现：战后圆润厚重的车头 + 巨大镀铬竖条「瀑布式」格栅；前翼子板上一排圆形 VentiPort 通风孔；无 B 柱的两门 Riviera 硬顶（1949 年首批硬顶车）；后轮被翼子板裙板半遮；大量镀铬（保险杠/车窗/灯框）；白壁轮胎；圆润车尾。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 两台 Mustang 不得互相混淆（S197 = 圆形大灯 + 复古长车头 / S550 = 细长斜头灯 + 溜背短尾）；Torino 不得画成野马或四门；Roadmaster 不得画成 50 年代大尾鳍车或现代 SUV、不得画成四门；三款福特都不得出现野马/福特 logo。
```

### S6 · `batch62` — Peugeot 206 / Fiat Uno / VW Golf Mk3 / Renault 4

出图存 `raw/cars/batch62.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch62.jpg public/assets/cars --grid 2 --names "peugeot_206,fiat_uno,vw_golf_mk3,renault_4"`
Uno 是纯白高危，切完必看车身是否被抠缺。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Peugeot 206（1998，三门两厢小车 / N）；车漆 Rouge Lucifer #a8202a。
必须体现：向后上方收窄的锐利「猫眼」大灯；两厢短尾 + 倾斜后掀背玻璃；饱满外扩的轮拱；黑色塑料侧防擦条；前保险杠下部大面积黑色进气网格；水滴形尾灯。
[Q2 右上] Fiat Uno Mk I（1983，三门两厢国民车 / N）；车漆 Bianco #eceef0。
必须体现：方中带楔的 Giugiaro 车身；楔形车头 + 细长矩形大灯；横向细格栅（中间空置）；黑色树脂前后保险杠；平直腰线 + 黑色侧饰条；几乎垂直的尾门；方形尾灯。
[Q3 左下] VW Golf Mk3（1991，五门两厢掀背 / N）；车漆 Tornado Red #b82624。
必须体现：方头方尾的平直车顶；圆角矩形大灯；三横条窄格栅（中间空置）；粗壮 C 柱 + 后门三角窗；黑色塑料侧防擦条；掀背尾门；方形尾灯组；五辐合金轮毂。
[Q4 右下] Renault 4（1961，五门实用两厢 / N）；车漆 Jaune #e0c04a。
必须体现：方盒车身 + 又高又平的车顶；车轮推到车身四角；极短前后悬；前脸小尺寸镀铬格栅 + 两枚圆形大灯；几乎垂直的后掀背尾门；窄轮胎 + 小轮毂；极简镀铬饰条。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 四款都是两厢但不得混淆（206 = 猫眼大灯 + 短尾 / Uno = 楔形 + 黑树脂杠 / Golf3 = 方头 + 三横条格栅 / Renault 4 = 方盒高顶 + 垂直尾门）；不得出现标致狮子、大众 VW、菲亚特、雷诺 logo。
```

### S7 · `batch63` — Maruti 800 / Ford Focus Mk I / Honda City / Ford Fiesta Mk III

出图存 `raw/cars/batch63.jpg`，然后：
`python scripts/build_cars.py raw/cars/batch63.jpg public/assets/cars --grid 2 --names "maruti_800,ford_focus_mk1,honda_city_gm,ford_fiesta_mk3"`
Maruti 800 是纯白高危，切完必看车身是否被抠缺。

```text
[FRAME] 严格 2×2 四格四等分（整图 2:1，2048×1024，每格 2:1）；纯白无缝背景 #FFFFFF，无地板/地平线/渐变/暗角/地面阴影/地面倒影；四格间留纯白空隙（≥ 格宽 4%）；每格仅 1 辆完整真车，占格宽约 80%，四周留白 ≥ 8%，轮胎不得触碰格子边线与画布边缘。
[CAMERA] 四格同一相机高度/距离/焦距/地平线；统一 3/4 前左视角，车头朝画面左前方；轮胎贴同一水平基线；柔和均匀顶光（约 5600K）；照片级金属漆与玻璃反射；四格光照与色温一致。
[NO] 无文字/数字/标签/车牌/水印/签名；格栅、车头、车尾、轮盖上不出现任何品牌徽标或车型字标；无人物；无地面阴影与地面反射。
[WHITE] 近白色车漆：车身与白底接触的轮廓必须有连续可见的中灰过渡（门缝、轮拱、窗框黑边 + 边缘环境光遮蔽），高光不得与白底连成一片纯白。
[Q1 左上] Maruti 800（1983，方盒微型两厢，基于 Suzuki Alto / N）；车漆 Solid White #eceef0。
必须体现：方正小车身 + 平直车顶；方正大灯；黑色细横格栅；几乎垂直的掀背尾门；四个小轮分居车身四角；窄轮胎；黑色保险杠；极简车身。
[Q2 右上] Ford Focus Mk I（1998，五门两厢 / N）；车漆 Infrared #c0262a。
必须体现：New Edge 切割式造型——三角形大灯；明显外扩的轮拱折线；高车顶 + 大面积玻璃舱；尾门上的小扰流板；延伸到 C 柱的三角形尾灯；圆润带折面的车身。
[Q3 左下] Honda City GM/SX8（1996，四门紧凑三厢 / N）；车漆 Silver #c4c8cc。
必须体现：紧凑但比例规整的三厢轮廓；方正修长的大灯；细横向格栅；短而略高的行李厢；平直腰线；四门；小尺寸轮毂罩。
[Q4 右下] Ford Fiesta Mk III（1989，三门两厢小车 / N）；车漆 Colorado Red #b5262a。
必须体现：圆润「果冻」造型；大弧度轮拱；圆角矩形大灯；细横格栅 + 小进气口；黑色前保险杠下唇；短尾门 + 圆润尾灯；三门 + 后侧小三角窗。
[NEGATIVE] no text, no watermark, no logo/emblem/badge, no license plate, no people, no ground shadow, no floor, no gradient or gray background, no grid lines or border, no extra/missing wheels, no distorted body, no wide-angle distortion, no cropped car, no overlapping or merged cars, no empty quadrant, no different scale/lighting between quadrants, no cartoon/flat vector.
[NEG+] 四款不得混淆；Maruti 800 不得画成现代 Maruti/Suzuki；Focus 必须是 Mk I（New Edge 三角灯），不得画成 Mk II/III；City 不得画成两厢或 SUV；Fiesta 必须是 Mk III 圆润造型，不得画成 2008 年后的 Mk VI；不得出现福特/本田 logo。
```

## 5. 验收清单（切图后逐项过）

1. **尺寸与底边**：`public/assets/cars/*.webp` 必须 800×400、透明底；轮胎（包围盒底边）距画布底 **24 px**。某格轮胎明显偏高/偏低，回溯看原图有没有地面阴影或比轮胎更低的前唇。
2. **白边残留**：在 `_previews/*_preview.png` 上放大看车轮廓外侧，若有 1–3 px 灰/白毛边 → `--thresh 40` 重切；若切完车漆被「啃掉」→ `--thresh 10` 重切。两种方向相反，别混用。
3. **裁切**：逐格看前后保险杠、后视镜、尾翼、车顶是否完整；缺件说明原图碰边，重出并在提示词强调「四周留白 ≥ 8%，整车可见」。
4. **四格比例**：四辆车在预览里的视觉高度/占地应接近；某格明显一大一小 → 重出并加「identical camera distance and ground baseline in all quadrants」。
5. **白漆车专项**：S1 Tesla、S3 LS400、S4 XJ6/Town Car、S5 Roadmaster、S6 Uno、S7 Maruti 逐格确认车身无镂空、无锯齿缺角、无「半透明」。
6. **颜色**：取色器点车漆主体与 hex 比对（受光方向允许明度 ±15%），**色相不能错**：Jaune 不能变橙、Grabber Blue 不能变紫、Damson / Rouge Lucifer / Colorado Red 不能变粉。
7. **干净度**：全图无文字/水印/logo/车牌；格栅、轮盖、车尾是空白或中性纹样。
8. **四格齐全**：无空格、无两车挤在一格、无相邻格车身越过白缝。
9. **登记**：`src/data/assetManifest.json` 的 `cars` 数组包含全部 28 个新文件名；`python scripts/validate_models.py` 为 `0 errors`；浏览器 `?selftest=1` 里 `assetManifestTest.allResolved === true`。
10. **数量**：7 张原图 → 28 个 webp；数量不对就是 `--names` 少了名字或 `--grid` 没写对。

## 6. 常见失败与重试策略

| 现象 | 一句话重试改写（贴到该段提示词末尾） |
|---|---|
| 2×2 错位 / 两车合并成一格 | `STRICT 2x2 grid: four equal quadrants separated by pure-white gutters, exactly ONE complete car per quadrant, no merged cars, no car crossing a gutter.` |
| 某一格空白 | `All four quadrants MUST be filled with one complete car each; no empty quadrant.` 并单独重述被漏掉那款的结构特征。 |
| 车头朝向不一致 | `All four cars in identical three-quarter front-left view; every front bumper points toward the lower-left of its own quadrant.` |
| 四格比例失衡 | `Identical camera distance, focal length and ground baseline in all four quadrants; no quadrant car larger than another.` |
| 车太小 / 留白过多 | `Each car fills about 80% of the quadrant width, centered, with at least 8% white margin on every side.` |
| 出现品牌 logo / 假车牌 / 文字 | 把 `blank grille, no emblem, no badge, no letters` 写进该格描述，并把 `no logo, no text, no license plate` 提到负面词最前；再强调「格栅内为空或中性网格」。 |
| 灰底 / 地面阴影 / 渐变背景 | `Pure white #FFFFFF seamless background, flat lighting, no floor, no ground shadow, no gradient, no vignette.` |
| 车型画成现代款 / 认错车 | 加「年代 + 结构描述」（轮数、门数、灯数、比例）并在负面加 `modern design, wrong generation, wrong wheel count`。 |
| 白色车身被抠出缺口 | 提示词确认含 `[WHITE]` 句；切图加 `--thresh 10`；仍破则把车漆改写成「off-white with clear grey shading」。 |
| 出图带边框 / 分格线 | 负面加 `no border, no frame, no grid lines, no dividing lines, no panel labels`，并强调「四格之间只有纯白空隙」。 |
