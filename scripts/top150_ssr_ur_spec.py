"""Curated Top 150 SSR & UR Trim Specifications (including 20 cinema cars & rare trims on high-volume legends)."""

from typing import Dict, List, Tuple

# Tuple: (model_id, rarity, category, trim_zh, trim_en, suggested_color, note)
TOP150_SSR_UR: List[Tuple[str, str, str, str, str, str, str]] = [
    # =========================================================================
    # A. 20 CINEMA / MOVIE CARS (category = "cinema")
    # =========================================================================
    ("delorean_dmc12", "UR", "cinema", "回到未来时光机通量电容版", "Time Machine Flux-Capacitor Spec", "Brushed Stainless Steel (#c4c9ce)", "《回到未来 Back to the Future》"),
    ("aston_db5", "UR", "cinema", "007 金手指银桦特工装备版", "007 Goldfinger Silver Birch Spec", "Silver Birch (#b9bec2)", "《007：金手指 Goldfinger》"),
    ("toyota_corolla_ae86", "UR", "cinema", "藤原豆腐店熊猫涂装 GT-Apex", "Fujiwara Tofu Shop Panda GT-Apex", "Panda White/Black (#f0efe9)", "《头文字D Initial D》"),
    ("nissan_skyline_r34", "UR", "cinema", "银蓝条纹 GT-R V-Spec II 银幕版", "Silver-Blue Stripes GT-R V-Spec II", "Sonic Silver / Blue (#b8c0c8)", "《速度与激情2 2 Fast 2 Furious》"),
    ("dodge_charger_68", "SSR", "cinema", "唐老大机械增压 R/T 426 Hemi", "Dom's Blown R/T 426 Hemi", "Gloss Jet Black (#16181c)", "《速度与激情 The Fast and the Furious》"),
    ("toyota_supra_a80", "SSR", "cinema", "十秒橙漆 2JZ-GTE Targa 银幕版", "10-Second Orange 2JZ-GTE Targa", "Lamborghini Diablo Orange (#e86820)", "《速度与激情 The Fast and the Furious》"),
    ("ford_mustang_64", "SSR", "cinema", "布利特高地绿 390 GT Fastback", "Bullitt Highland Green 390 GT", "Highland Green (#243f34)", "《警网铁金刚 Bullitt》"),
    ("ford_falcon_au", "SSR", "cinema", "疯狂麦克斯 V8 拦截者特装版", "Mad Max V8 Interceptor Pursuit Special", "Matte Interceptor Black (#1c1e22)", "《疯狂的麦克斯 Mad Max》"),
    ("pontiac_firebird_ta", "SSR", "cinema", "黑金火鸟 6.6L Bandit 特装版", "Black & Gold 6.6L Bandit Edition", "Starlight Black / Gold (#18191c)", "《追追追 Smokey and the Bandit》"),
    ("lotus_esprit", "SSR", "cinema", "007 海底城 S1 潜艇涂装版", "007 Wet Nellie S1 Submarine Spec", "Monaco White (#f2f1eb)", "《007：海底城 The Spy Who Loved Me》"),
    ("ferrari_308_gtb", "SSR", "cinema", "夏威夷私家侦探红色 GTS", "Magnum P.I. Rosso Corsa 308 GTS", "Rosso Corsa Red (#b82424)", "《夏威夷神探 Magnum, P.I.》"),
    ("ferrari_testarossa", "SSR", "cinema", "迈阿密风云纯白单后视镜版", "Miami Vice Bianco Monospecchio", "Bianco Pure White (#f3f4f6)", "《迈阿密风云 Miami Vice》"),
    ("peugeot_406_taxi", "SSR", "cinema", "马赛白色极速空力出租车版", "Marseille White Aero Taxi Spec", "Banquise White (#eef0f2)", "《的士速递 Taxi》"),
    ("vw_transporter_t1", "SSR", "cinema", "阳光小美女明黄 23 窗 Samba", "23-Window Samba Sunshine Bus", "Sunflower Yellow / White (#e3b83b)", "《阳光小美女 Little Miss Sunshine》"),
    ("ford_anglia_105e", "SSR", "cinema", "霍格沃茨飞天浅蓝 105E 豪华版", "Flying Light-Blue 105E Deluxe", "Wizard Sky Blue (#6ca1c9)", "《哈利·波特与密室 Harry Potter》"),
    ("gmc_vandura", "SSR", "cinema", "天龙特攻队黑红条纹特战厢车", "A-Team Black & Red Stripe Van", "Metallic Black / Red Stripe (#22252a)", "《天龙特攻队 The A-Team》"),
    ("plymouth_fury_58", "SSR", "cinema", "克里斯汀红白双色 1958 Fury", "Christine Toreador Red 1958 Fury", "Toreador Red / White (#a82226)", "《克里斯汀魅力 Christine》"),
    ("pontiac_aztek", "SSR", "cinema", "绝命毒师灰绿老白定制版", "Heisenberg Fern-Green Edition", "Aztec Fern Green (#7c8b78)", "《绝命毒师 Breaking Bad》"),
    ("subaru_impreza_gd", "SSR", "cinema", "极盗车神赤红 WRX 逃逸版", "Baby Driver Crimson WRX Spec", "San Remo Red (#b52528)", "《极盗车神 Baby Driver》"),
    ("chevy_camaro_5", "SSR", "cinema", "变形金刚大黄蜂黄黑条纹 SS", "Bumblebee Yellow-Black Stripes SS", "Rally Yellow / Black (#e8b620)", "《变形金刚 Transformers》"),

    # =========================================================================
    # B. 14 HIGH-VOLUME HISTORIC LEGENDS WITH RARE SPECIAL TRIMS ("historic_special")
    # =========================================================================
    ("ford_model_t", "UR", "historic_special", "1908 首批黄铜散热器版", "1908 Early Brass Radiator Run", "Brewster Green / Brass (#1d3326)", "高产量先驱 · 早期黄铜限量珍藏版"),
    ("vw_beetle_early", "SSR", "historic_special", "53号 Herbie 涂装 / 2003 最终版", "Herbie #53 / 2003 Última Edición", "Pearl White #53 (#ebe8df)", "高产量国民车 · Herbie与末代限量版"),
    ("wuling_hongguang", "SSR", "historic_special", "秋名山银标手动纪念版", "Akina Silver-Badge MT Collector", "Champagne Silver (#cfc9bc)", "国民神车 · 秋名山纪念特装版"),
    ("wuling_zhiguang", "SSR", "historic_special", "五百万辆下线致富纪念版", "5-Millionth Milestone Edition", "Pearl Silver (#d4d8dc)", "国民微面 · 五百万辆里程碑版"),
    ("fiat_500_nuova", "SSR", "historic_special", "1957 首批对开门 / Abarth 595", "1957 Suicide-Door / Abarth 595", "Avorio Ivory / Red (#e6dfd0)", "意式国民车 · 对开门元祖与蝎子改装版"),
    ("citroen_2cv", "SSR", "historic_special", "2CV Sahara 双引擎四驱版", "2CV Sahara Twin-Engine 4x4", "Desert Grey (#8c8e88)", "法系国民车 · 仅694辆双机四驱版"),
    ("mini_classic_59", "SSR", "historic_special", "1964 蒙特卡洛拉力冠军 1275 S", "1964 Monte Carlo Cooper S 1275", "Tartan Red / White Roof (#b52928)", "英伦国民车 · 蒙特卡洛三冠王 1275 S"),
    ("toyota_corolla_e10", "SSR", "historic_special", "1966 首年 KE10 双门豪华版", "1966 First-Year KE10 Deluxe", "Porcelain White (#ece9df)", "全球销量王初代 · 1966 首年珍藏版"),
    ("toyota_hilux_n10", "SSR", "historic_special", "不灭神车北极探险特装版", "Indestructible Polar Expedition", "Expedition Red (#a82b27)", "传奇皮卡 · Top Gear 极地特装版"),
    ("lada_2101", "SSR", "historic_special", "1970 陶里亚蒂首批出口纪念版", "1970 First-Batch Tolyatti Export", "Soviet Cherry Red (#8a2428)", "苏联国民车 · 1970 首批出口纪念版"),
    ("volvo_240", "SSR", "historic_special", "240 Turbo Group A 赛用认证版", "240 Turbo Group A Evolution", "Polar White / Blue Stripes (#eceef0)", "北欧砖块 · 500辆 Group A 认证版"),
    ("vw_golf_mk1_gti", "SSR", "historic_special", "1976 初代 GTI Pirelli 特别版", "1976 Original GTI Pirelli", "Mars Red (#b82624)", "钢炮鼻祖 · 初代 Pirelli 典藏版"),
    ("ford_f150_75", "SSR", "historic_special", "SVT Lightning 机械增压版", "SVT Lightning Supercharged", "Bright Red (#c42622)", "北美销冠 · SVT 闪电性能皮卡"),
    ("peugeot_504", "SSR", "historic_special", "东非萨法里耐力冠军认证版", "East African Safari Rally Spec", "Safari White (#ebe9e2)", "非洲耐操神车 · 萨法里拉力夺冠版"),

    # =========================================================================
    # C. 36 HYPERCARS & SUPERCARS ("hypercar")
    # =========================================================================
    ("ferrari_250_gto", "UR", "hypercar", "1962 赛用铝身 Berlinetta", "1962 Scaglietti Berlinetta", "Rosso Corsa Red (#b52224)", "拍卖纪录之王 · 仅36辆"),
    ("ferrari_f40", "UR", "hypercar", "1987 40周年碳凯夫拉创始版", "1987 Carbon-Kevlar Original", "Rosso Corsa Red (#c02626)", "恩佐·法拉利遗作"),
    ("ferrari_laferrari", "UR", "hypercar", "F150 混动旗舰 Aperta 敞篷", "LaFerrari Aperta", "Rosso Fuoco (#9e1b22)", "马王旗舰"),
    ("lamborghini_miura", "UR", "hypercar", "P400 SV 最终巅峰版", "P400 SV (Spinto Veloce)", "Verde Miura Green (#5b8c32)", "现代中置超跑鼻祖"),
    ("lamborghini_countach", "UR", "hypercar", "LP400 Periscopio 潜望镜初代", "LP400 Periscopio", "Giallo Fly Yellow (#e6b922)", "楔形超跑巅峰符号"),
    ("mclaren_f1", "UR", "hypercar", "LM 勒芒橙色五辆纪念版", "F1 LM Papaya Orange", "Papaya Orange (#e66c1a)", "自吸 V12 极速神话"),
    ("bugatti_veyron", "UR", "hypercar", "Super Sport 431km/h 世界纪录版", "Super Sport World Record Edition", "Carbon Black / Orange (#1d2024)", "千匹四涡轮 W16 先驱"),
    ("bugatti_chiron", "UR", "hypercar", "Super Sport 300+ 破300英里版", "Super Sport 300+", "Exposed Carbon / Jet Orange (#1c1f24)", "304.77 mph 极速王者"),
    ("porsche_carrera_gt", "UR", "hypercar", "5.7L V10 银色手动典藏版", "5.7L V10 GT Silver", "GT Silver Metallic (#c4c8cc)", "最后一代纯正模拟超跑"),
    ("porsche_918_spyder", "UR", "hypercar", "Weissach 镁轮轻量化套件版", "Weissach Package", "Liquid Metal Silver (#b6bcc2)", "三大神车混动纽北王者"),
    ("koenigsegg_agera", "UR", "hypercar", "Agera RS 447km/h 纪录版", "Agera RS World Record", "Carbon / Gold Leaf (#23262b)", "瑞典幽灵极速纪录车"),
    ("koenigsegg_jesko", "UR", "hypercar", "Jesko Absolut 极速低阻版", "Jesko Absolut", "Tang Orange / Carbon (#d95b22)", "理论极速破 500km/h"),
    ("pagani_zonda", "UR", "hypercar", "Zonda Cinque 五辆限量碳纤版", "Zonda Cinque", "Bianco / Exposed Carbon (#eaecef)", "风之子绝唱典藏版"),
    ("ford_gt_2005", "UR", "hypercar", "2006 海湾涂装 Heritage Edition", "2006 Gulf Heritage Edition", "Gulf Heritage Blue/Orange (#5696c4)", "勒芒冠军致敬经典"),
    ("ferrari_288_gto", "SSR", "hypercar", "Group B 272辆创始版", "Group B Homologation (272 units)", "Rosso Corsa Red (#b82424)", "GTO 现代重启"),
    ("ferrari_f50", "SSR", "hypercar", "F1 V12 碳纤维单体壳版", "F1-Derived V12 Barchetta", "Rosso Corsa Red (#b82424)", "90年代 F1 公路化"),
    ("ferrari_enzo", "SSR", "hypercar", "6.0L V12 F140 旗舰版", "Enzo Ferrari (F140)", "Rosso Scuderia (#c72924)", "千禧法拉利旗舰"),
    ("ferrari_458_italia", "SSR", "hypercar", "458 Speciale A 末代高转自吸", "458 Speciale / Aperta", "Rosso Corsa / NART Stripe (#b82424)", "末代自吸 V8 巅峰"),
    ("ferrari_365_daytona", "SSR", "hypercar", "365 GTS/4 Spider 敞篷", "365 GTS/4 Daytona Spider", "Giallo Fly Yellow (#e0b624)", "前置 V12 GT 巅峰"),
    ("ferrari_f355", "SSR", "hypercar", "F355 Berlinetta 门控手动版", "F355 Berlinetta 6-Speed Gated", "Rosso Corsa Red (#b82424)", "天籁声浪经典"),
    ("lamborghini_diablo", "SSR", "hypercar", "Diablo SV / GT 手动末代版", "Diablo GT / SV", "Arancio Atlas Orange (#e06b20)", "90年代狂牛"),
    ("lamborghini_murcielago", "SSR", "hypercar", "LP670-4 SV 手动限量版", "LP670-4 SuperVeloce", "Giallo Orion (#e5b822)", "末代 Bizzarrini V12"),
    ("lamborghini_aventador", "SSR", "hypercar", "SVJ 63 纽北纪念版", "SVJ 63 Nürburgring Edition", "Verde Alceo (#5b7054)", "自然吸气大牛巅峰"),
    ("maserati_mc12", "SSR", "hypercar", "FIA GT1 珍珠白蓝赛用认证版", "MC12 Stradale (50 units)", "Bianco Fuji / Blu (#eceef2)", "仅50辆赛道神兽"),
    ("pagani_huayra", "SSR", "hypercar", "Huayra BC 轻量碳纤版", "Huayra BC", "Silver / Exposed Carbon (#bfc4c9)", "帕加尼艺术超跑"),
    ("mclaren_p1", "SSR", "hypercar", "P1 GTR 赛道合法化版", "P1 / P1 GTR", "Volcano Yellow (#e6ad1e)", "混动三大神车"),
    ("mclaren_720s", "SSR", "hypercar", "765LT 长尾限量版", "765LT Longtail", "Papaya Spark (#de661f)", "英伦轻量化长尾"),
    ("aston_valkyrie", "SSR", "hypercar", "AMR Pro / V12 纽维空气动力版", "Cosworth V12 Road Spec", "Aston Racing Green (#184232)", "F1 设计师公路极作"),
    ("bugatti_eb110", "SSR", "hypercar", "EB110 SS 轻量四涡轮版", "EB110 Super Sport", "Bugatti French Blue (#23519e)", "90年代四涡轮传奇"),
    ("porsche_959", "SSR", "hypercar", "959 Sport 轻量化版", "959 Komfort / Sport", "Guards Red (#b82424)", "四驱超跑技术鼻祖"),
    ("mb_300sl_gullwing", "SSR", "hypercar", "1955 铝合金轻量化竞赛版", "1955 Alloy-Body Gullwing", "Silver Arrow (#c9cdd1)", "鸥翼门经典传奇"),
    ("mb_slr_mclaren", "SSR", "hypercar", "722 Edition 斯特林·莫斯纪念版", "722 Edition", "Crystal Antimony Grey (#5c6268)", "英德联手长鼻超跑"),
    ("ford_gt_2017", "SSR", "hypercar", "Carbon Series / Holman Moody 版", "Carbon Series", "Liquid Blue (#1b4c8c)", "勒芒再夺冠纪念"),
    ("hennessey_venom_f5", "SSR", "hypercar", "F5 Revolution 赛道极速版", "Venom F5 Revolution", "F5 Blue / Carbon (#244b7c)", "美式双涡轮怪兽"),
    ("saleen_s7", "SSR", "hypercar", "S7 Twin Turbo 1000hp 版", "S7 Twin Turbo", "Saleen Lizstick Red (#9e1c24)", "千禧美式手造超跑"),
    ("koenigsegg_cc8s", "SSR", "hypercar", "CC8S / CCR 创始经典版", "CC8S / CCR Launch Spec", "Lava Orange (#d95b24)", "柯尼塞格创世超跑"),

    # =========================================================================
    # D. 24 JDM WANGAN & STREET PERFORMANCE ICONS ("wangan")
    # =========================================================================
    ("nissan_skyline_r32", "UR", "wangan", "GT-R V-Spec II 弯岸战神", "GT-R V-Spec II (BNR32)", "Gun Grey Metallic (#4b5056)", "29连胜东瀛战神初代RB26"),
    ("honda_nsx_na1", "UR", "wangan", "NSX-R (NA1 1992 赛纳调校版)", "NSX-R (NA1 Championship White)", "Championship White (#f0efe8)", "东瀛法拉利巅峰轻量化版"),
    ("lexus_lfa", "UR", "wangan", "LFA Nürburgring Package", "LFA Nürburgring Edition", "Orange / Matte Carbon (#e0631f)", "雅马哈天籁 V10 绝唱"),
    ("mazda_rx7_fd", "UR", "wangan", "Spirit R Type A 末代转子巅峰", "Spirit R Type A (FD3S)", "Titanium Grey (#6d7278)", "双涡轮转子绝唱"),
    ("honda_civic_ek", "SSR", "wangan", "EK9 Type R 冠军白红头版", "EK9 Type R Championship White", "Championship White (#f0efe8)", "红头 B16B 思域精神图腾"),
    ("honda_integra_dc2", "SSR", "wangan", "DC2 Type R 98 Spec", "DC2 Type R (98-Spec)", "Championship White (#f0efe8)", "史上最佳前驱底盘"),
    ("honda_s2000", "SSR", "wangan", "AP1 / CR 9000转红头敞篷", "Type S / Club Racer (CR)", "Apex Blue Pearl (#1d5296)", "9,000rpm 自然吸气绝响"),
    ("honda_civic_eg6", "SSR", "wangan", "EG6 SiR-II B16A 轻量钢炮", "EG6 SiR-II", "Captiva Blue (#235c9c)", "山道与湾岸双栖名机"),
    ("honda_civic_fc_fk8", "SSR", "wangan", "FL5 Type R 纽北前驱纪录版", "FL5 Type R", "Championship White (#f0efe8)", "现代最强前驱钢炮"),
    ("nissan_skyline_hakosuka", "SSR", "wangan", "2000GT-R (KPGC10 箱型战神)", "2000GT-R KPGC10", "Silver Metallic (#c4c8cc)", "GT-R 传奇原点"),
    ("nissan_skyline_r33", "SSR", "wangan", "Nismo 400R 限量44辆版", "NISMO 400R (BCNR33)", "Lightning Yellow (#e0b622)", "弯岸高速稳定王"),
    ("nissan_gtr_r35", "SSR", "wangan", "GT-R NISMO Track Edition", "GT-R NISMO", "Stealth Grey (#70757b)", "VR38DETT 现代战神"),
    ("nissan_240z", "SSR", "wangan", "Fairlady 432 (S20 直六发动机)", "Fairlady Z432 (PS30)", "Safari Brown / Orange (#a84220)", "恶魔之Z精神原型"),
    ("nissan_silvia_s15", "SSR", "wangan", "Spec-R Aero 漂移王者", "Spec-R Aero", "Pewter Grey (#7d8287)", "末代SR20DET漂移圣经"),
    ("nissan_silvia_s13", "SSR", "wangan", "Sil80 / 180SX Type X", "180SX Type X / Sil80", "Midnight Purple (#3d264a)", "夜路漂移经典"),
    ("mazda_cosmo_110s", "SSR", "wangan", "L10B 双转子首款量产跑车", "110S Series II (L10B)", "Swan White (#ecebe4)", "转子跑车开山鼻祖"),
    ("mazda_rx7_fb", "SSR", "wangan", "FC3S Infini IV 限量轻量版", "Savanna RX-7 Infini IV (FC3S)", "Shade Green (#253b31)", "赤城白色彗星同代名机"),
    ("mazda_mx5_na", "SSR", "wangan", "M2-1001 限量手工版", "M2-1001 / British Racing Green", "Classic Red (#b82624)", "人马一体敞篷原点"),
    ("toyota_supra_a70", "SSR", "wangan", "2.5GT Twin Turbo R (1JZ)", "2.5GT Twin Turbo R (JZA70)", "Super White (#eceef0)", "1JZ-GTE 初代直六涡轮"),
    ("toyota_mr2_sw20", "SSR", "wangan", "GT-S Turbo 中置后驱末代版", "GT-S Turbo (Rev 5)", "Cobalt Blue (#264d85)", "中置涡轮弯道利器"),
    ("toyota_mark2_x100", "SSR", "wangan", "Tourer V (1JZ-GTE 手动)", "Chaser Tourer V (JZX100)", "Pearl White (#edece6)", "四门飘移神车"),
    ("mitsubishi_3000gt", "SSR", "wangan", "GTO Twin Turbo MR", "GTO Twin Turbo MR", "Passion Red (#b82424)", "四大天王四驱黑科技"),
    ("porsche_911_964", "SSR", "wangan", "964 Turbo 3.6 Blackbird 原型", "911 Turbo 3.6 (964)", "Black Metallic (#1a1c1f)", "湾岸黑鸟传说原型"),
    ("porsche_911_993", "SSR", "wangan", "993 GT2 末代风冷涡轮猛兽", "911 GT2 (993)", "Riviera Blue (#348cc4)", "最后的风冷 911 旗舰"),

    # =========================================================================
    # E. 18 GROUP B / WRC RALLY HOMOLOGATION LEGENDS ("rally")
    # =========================================================================
    ("audi_sport_quattro_s1", "UR", "rally", "Sport Quattro S1 E2 派克峰版", "Sport Quattro S1 E2", "Audi Sport White/Yellow (#edece4)", "B组终极羽翼怪兽"),
    ("lancia_stratos", "UR", "rally", "Stratos HF Alitalia 拉力涂装", "Stratos HF Stradale Alitalia", "Alitalia White/Green/Red (#ecebe4)", "为拉力而生的楔形三冠王"),
    ("lancia_delta_hf", "UR", "rally", "Integrale Evo II Final Edition", "Integrale Evo II Final Edition", "Rosso Monza / Martini (#8f1d22)", "WRC 六连冠传奇"),
    ("subaru_impreza_gc8", "UR", "rally", "22B STI 宽体400辆纪念版", "Impreza 22B STI (GC8)", "Sonic Blue Mica (#1d4a94)", "黄金时代拉力图腾"),
    ("audi_quattro_ur", "SSR", "rally", "Ur-Quattro 20V 涡轮四驱先驱", "Ur-Quattro 20V", "Tornado Red (#b82624)", "开启拉力四驱革命"),
    ("lancia_037", "SSR", "rally", "037 Stradale 末代后驱世界冠军", "037 Stradale Martini", "Martini White (#edece6)", "最后击败四驱的后驱冠军"),
    ("lancia_delta_s4", "SSR", "rally", "S4 Stradale 涡轮+机增双增压", "Delta S4 Stradale", "Rosso Corsa (#a82424)", "B组双增压狂暴杰作"),
    ("peugeot_205_t16", "SSR", "rally", "205 Turbo 16 Evo 2 民用认证", "205 T16 Series 200", "Winchester Grey (#595e63)", "B组两连冠中置小钢炮"),
    ("renault_5_turbo", "SSR", "rally", "5 Turbo 2 宽体中置后驱", "Renault 5 Turbo / Turbo 2", "Grenade Red (#b82b24)", "法系宽体中置小钢炮"),
    ("alpine_a110_1971", "SSR", "rally", "1600S 1973 蒙特卡洛夺冠版", "1600S Monte Carlo", "Alpine Blue (#225a9e)", "WRC 首届厂商冠军"),
    ("mitsubishi_evo_6", "SSR", "rally", "Tommi Mäkinen Edition 红白涂装", "Evo VI Tommi Mäkinen Edition", "Passion Red TME (#ba2424)", "马基宁四连冠红白神车"),
    ("mitsubishi_evo_7_9", "SSR", "rally", "Evo IX MR FQ-360 / RS", "Evo IX MR / FQ-360", "Wicked White (#ebeef0)", "4G63 红头终极绝唱"),
    ("toyota_celica_gt4", "SSR", "rally", "ST205 WRC Homologation", "GT-Four WRC (ST205)", "Castrol White (#eef0f2)", "WRC 传奇偏时点火"),
    ("toyota_gr_yaris", "SSR", "rally", "GR Yaris Morizo / Ogier Edition", "GR Yaris Sébastien Ogier Edition", "Matte Stealth Grey (#55595e)", "现代 WRC 民用认证钢炮"),
    ("ford_escort_rs", "SSR", "rally", "RS Cosworth 鲸尾大尾翼版", "RS Cosworth Lux", "Mallard Green (#1b473b)", "经典鲸尾大尾翼"),
    ("mitsubishi_pajero_evo", "SSR", "rally", "V55W 达喀尔认证蝙蝠翼版", "Pajero Evolution (V55W)", "Satellite Silver (#c7ccd1)", "达喀尔12冠认证民用版"),
    ("nissan_pulsar_gtir", "SSR", "rally", "RNN14 SR20DET 哥斯拉幼崽", "GTI-R (RNN14)", "Super Black (#1a1c1f)", "隐藏的 B-segment 涡轮四驱"),
    ("saab_96_v4", "SSR", "rally", "Carlsson 蒙特卡洛拉力特调版", "Monte Carlo 850 / V4 Rally", "Saab Rally Red (#a82b27)", "冰雪拉力传奇"),

    # =========================================================================
    # F. 16 AMERICAN MUSCLE & DETROIT CLASSICS ("muscle")
    # =========================================================================
    ("ford_mustang_darkhorse", "UR", "muscle", "Shelby GT500 / GTD 碳纤赛道版", "Dark Horse R / GTD Carbon", "Blue Ember Metallic (#2c3f59)", "现代美式 V8 终极演化"),
    ("chevy_corvette_c8", "UR", "muscle", "Z06 平面曲轴高转 V8 版", "Corvette Z06 (C8)", "Torch Red (#c72424)", "美式国宝首次中置平面曲轴"),
    ("dodge_challenger_lc", "UR", "muscle", "SRT Demon 170 直线千匹怪兽", "SRT Demon 170", "Plum Crazy Purple (#4d2869)", "原厂防翘头 1,025hp"),
    ("chevy_corvette_c1", "SSR", "muscle", "1957 燃油喷射 283 V8", "1957 Fuelie 283 V8", "Venetian Red / White (#b52928)", "美式跑车开山经典"),
    ("chevy_corvette_c2", "SSR", "muscle", "1963 Split-Window 分体后窗 427", "1963 Sting Ray Split-Window", "Riverside Red (#b82624)", "孤品分体后窗典藏"),
    ("chevy_camaro_67", "SSR", "muscle", "1969 Yenko / ZL1 427 限量版", "1969 ZL1 / Z/28", "Hugger Orange (#de6120)", "初代肌肉车黄金对决"),
    ("chevy_chevelle_ss", "SSR", "muscle", "1970 LS6 454 Big-Block", "1970 SS 454 LS6", "Cranberry Red / Black Stripes (#9e2226)", "黄金时代最强原厂大排量"),
    ("pontiac_gto_64", "SSR", "muscle", "1969 The Judge Ram Air IV", "1969 The Judge Ram Air IV", "Carousel Red (#db5224)", "肌肉车命名开创者"),
    ("plymouth_barracuda", "SSR", "muscle", "1971 Hemi 'Cuda 敞篷孤品版", "1971 Hemi 'Cuda Convertible", "In-Violet Purple (#542970)", "拍卖价千万级肌肉圣杯"),
    ("plymouth_superbird", "SSR", "muscle", "426 Hemi NASCAR 大尾翼版", "1970 426 Hemi Winged Warrior", "Petty Blue (#3682bf)", "风洞空气动力学怪兽"),
    ("dodge_challenger_70", "SSR", "muscle", "1970 R/T 426 Hemi Shaker", "1970 R/T 426 Hemi", "Sublime Green (#69b334)", "黄金肌肉双门标杆"),
    ("dodge_charger_daytona", "SSR", "muscle", "1969 426 Hemi 尖鼻大尾翼", "1969 Charger Daytona 426 Hemi", "Charger Red / White Wing (#b52624)", "首位突破200mph NASCAR"),
    ("dodge_viper_vx", "SSR", "muscle", "Viper ACR Extreme 8.4L V10", "Viper ACR Extreme Aero", "Viper White / Red Stripe (#eceef0)", "纽北手动圈速传奇"),
    ("cadillac_eldorado_59", "SSR", "muscle", "1959 Biarritz 火箭尾鳍敞篷", "1959 Eldorado Biarritz", "Flamingo Pink (#de8e98)", "火箭时代镀铬巅峰"),
    ("chevy_bel_air_57", "SSR", "muscle", "1957 283 Fuel-Injected Hardtop", "1957 Bel Air Fuelie", "Tropical Turquoise / White (#429ca6)", "50年代美式黄金符号"),
    ("holden_ute", "SSR", "muscle", "HSV Maloo GTSR W1 6.2L 机增", "HSV Maloo GTSR W1", "Light My Fire Orange (#d65820)", "澳洲绝版肌肉皮卡跑车"),

    # =========================================================================
    # G. 22 HERITAGE ICONS, CHINESE HALO, LUXURY, OFFROAD & ODDITIES ("heritage_icon")
    # =========================================================================
    ("benz_patent_1886", "UR", "heritage_icon", "1886 曼海姆一号发明专利原型", "1886 Mannheim Patent No. 1", "Patent Green / Brass (#1d382a)", "人类第一辆现代汽车"),
    ("rolls_silver_ghost", "UR", "heritage_icon", "1907 伦敦-格拉斯哥长途测试版", "1907 AX201 Trial Silver", "Polished Silver (#cfd4d8)", "世界上最好的汽车原点"),
    ("bugatti_type_35", "UR", "heritage_icon", "1926 Type 35B 机械增压大奖赛", "Type 35B Grand Prix", "Bugatti Racing Blue (#265ea8)", "大奖赛获胜最多传奇"),
    ("hongqi_ca72", "UR", "heritage_icon", "1959 十周年阅兵检阅车", "1959 National Parade Limousine", "State Obsidian Black (#141619)", "新中国第一代礼宾国车"),
    ("toyota_2000gt", "UR", "heritage_icon", "1967 雅马哈双凸轮轴 MF10", "1967 MF10 Twin-Cam", "Solar Red (#b82624)", "日本首款世界级 GT 超跑"),
    ("yangwang_u9", "UR", "heritage_icon", "易四方云辇-X 赛道版", "U9 Track / DiSus-X", "Vermilion Red / Carbon (#b52924)", "中国四电机超跑技术标杆"),
    ("bentley_4_5", "SSR", "heritage_icon", "1929 Amherst Villiers 鼓风机版", "1929 Blower Le Mans", "British Racing Green (#1d3d2c)", "机械增压勒芒传奇"),
    ("hispanosuiza_h6", "SSR", "heritage_icon", "H6C Tulipwood 郁金香木车身", "H6C Boulogne Tulipwood", "Mahogany Wood / Brass (#6e3c24)", "战前手工奢华巅峰"),
    ("duesenberg_j", "SSR", "heritage_icon", "Model SJ 机械增压短轴版", "Model SJ Mormon Meteor", "Two-Tone Ivory / Maroon (#4d2226)", "战前美国豪车之王"),
    ("tucker_48", "SSR", "heritage_icon", "1948 51辆预产中置三灯版", "1948 Torpedo (1 of 51)", "Waltz Blue (#345070)", "超越时代的悲情发明"),
    ("citroen_ds", "SSR", "heritage_icon", "DS 21 Pallas 总统液气悬架版", "DS 21 Pallas", "Blanc Carrare / Black (#e6e4dc)", "工业设计史最伟大轿车"),
    ("dongfeng_ca71", "SSR", "heritage_icon", "1958 一汽金龙徽标试制版", "1958 Golden Dragon Prototype", "Royal Maroon / Cream (#6b2226)", "新中国第一辆国产轿车"),
    ("hongqi_ca770", "SSR", "heritage_icon", "1966 三排座国宾防弹检阅版", "CA770 State Armored Limousine", "State Obsidian Black (#141619)", "经典中国国宾座驾"),
    ("hongqi_l5_guoli", "SSR", "heritage_icon", "国礼 V8 定制礼宾旗舰", "L5 / Guoli Bespoke V8", "Danxia Red / Black (#691b20)", "中国顶级礼宾车"),
    ("nio_ep9", "SSR", "heritage_icon", "纽博格林电动圈速限量版", "Nürburgring Track Record (1 of 16)", "NIO Electric Blue (#2864a8)", "中国纯电超跑破圈之作"),
    ("xiaomi_su7", "SSR", "heritage_icon", "SU7 Ultra 三电机原型量产版", "SU7 Ultra 1,548 PS", "Lightning Yellow (#e6b820)", "纽北最快四门电车"),
    ("mb_600_w100", "SSR", "heritage_icon", "Pullman Landaulet 长轴敞篷", "600 Pullman Landaulet", "Obsidian Black (#181a1d)", "20世纪元首级座驾"),
    ("mb_g_wagon", "SSR", "heritage_icon", "G 63 AMG 6x6 六轮荒野巨兽", "G 63 AMG 6x6", "Desert Sand (#c7b693)", "硬派越野巅峰变体"),
    ("land_rover_s1", "SSR", "heritage_icon", "1948 Huey 166 第一辆量产版", "1948 HUE 166 Series I", "Sage Green (#6a7d65)", "路虎传奇 001 号鼻祖"),
    ("toyota_century_gzg50", "SSR", "heritage_icon", "1997 5.0L V12 皇家御用版", "GZG50 V12 Royal Spec", "Kamui Eternal Black (#141619)", "日本唯一 V12 豪华旗舰"),
    ("tatra_87", "SSR", "heritage_icon", "1938 后置风冷 V8 流线背鳍", "1938 Air-Cooled V8 Dorsal Fin", "Streamline Silver (#b8bdc2)", "空气动力学先锋神车"),
    ("volvo_p1800", "SSR", "heritage_icon", "520万公里传奇红漆 1800S", "Irv Gordon 3.2M-Mile 1800S", "Cherry Red (#a82626)", "吉尼斯单车最高里程传奇"),
]

# Self-check invariants at import time
assert len(TOP150_SSR_UR) == 150, f"Expected 150 entries, got {len(TOP150_SSR_UR)}"
_ids = [x[0] for x in TOP150_SSR_UR]
assert len(_ids) == len(set(_ids)), "Duplicate model_id in TOP150_SSR_UR!"
assert sum(1 for x in TOP150_SSR_UR if x[2] == "cinema") == 20, "Must have exactly 20 cinema entries!"
assert all(x[1] in ("SSR", "UR") for x in TOP150_SSR_UR), "All entries must be SSR or UR!"

TOP150_BY_ID: Dict[str, Tuple[str, str, str, str, str, str, str]] = {
    x[0]: x for x in TOP150_SSR_UR
}
