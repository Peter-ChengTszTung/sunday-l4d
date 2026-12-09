// Traditional Chinese for the Testing Room (dev sandbox: shared/testroom.ts map labels and bays, shared/testcmd.ts
// command help, client/src/testroom.ts panel). Checked by `npm run check:i18n`.
export default {
  // Map
  'Testing Room': '測試室',
  'Dev sandbox': '開發沙盒',
  'Testing Room: no objective': '測試室：沒有任務目標',
  'TESTING ROOM': '測試室',
  'DEV ONLY': '僅限開發',
  '10 m': '10 米',
  '20 m': '20 米',
  '30 m': '30 米',
  '40 m': '40 米',
  'WALL BAY': '牆邊區',
  PLATFORM: '平台',
  GOO: '黏液',
  FIRE: '火焰',
  STAIRS: '樓梯',
  LADDER: '梯子',
  'ALARM CARS': '警報車',
  NIGHTLIGHTS: '小夜燈',
  FUSE: '引信',
  BEHIND: '背後',
  EITHER: '隨機',
  'LANE A': 'A 線',
  'LANE B': 'B 線',
  'LANE C': 'C 線',
  RACK: '武器架',
  'FIRING LINE': '射擊線',
  // Bays
  'OPEN ARENA': '空曠場地',
  CORRIDOR: '長走廊',
  'PILLAR HALL': '柱廊大廳',
  'LOW COVER': '矮牆掩體',
  'DARK ROOM': '暗房',
  'HAZARD FLOOR': '危險地面',
  'STAIRS & LADDER': '樓梯與梯子',
  'TRAP ROW': '陷阱區',
  'BURST ROOMS': '爆門房',
  'GUN NEST': '機槍陣地',
  'WEAPON LANE': '武器靶道',
  'Spawn hub': '出生點',
  'Open floor: any zombie, hordes, bots': '空曠地面：任何殭屍、屍潮、機器人',
  'Long corridor ending in a wall bay: Charger rush and wall pin':
    '盡頭是牆邊區的長走廊：衝鋒者衝撞與壓牆',
  'Pillars that break line of sight: inhale and lasso': '遮擋視線的柱子：吸入與套索',
  'Low walls and a raised platform (storey 1): shockwaves and cover':
    '矮牆與高台（二樓）：衝擊波與掩護',
  'Indoors, no lamps: the Weeper and torches': '室內、沒有燈：哭泣者與手電筒',
  'Goo and fire patches (hazard command), Piggyback steering':
    '黏液與火焰（hazard 指令），騎背者的操控',
  'Stairs, a ladder and an upper deck (storey 1)': '樓梯、梯子與上層平台（二樓）',
  'Alarm cars and nightlights (every trap kind)': '警報車與小夜燈（每種陷阱）',
  'Burst-room doors: a fuse room, a behind room, an either room with a Charger':
    '爆門房：引信房、背後房、內有衝鋒者的隨機房',
  'Mounted guns over three lanes': '架設三條射擊線的固定砲台',
  'Every weapon and item on the rack; targets at 10, 20 and 40 m':
    '武器架上有每種武器與物品；10、20、40 米處有標靶',
  // Commands (shared/testcmd.ts)
  'List the commands, or explain one': '列出所有指令，或說明某個指令',
  'List the bays with their spots (metres)': '列出各測試區與其位置（米）',
  'Spawn zombies (any type id: walker, charger, snacker, pillow...)':
    '生成殭屍（任何類型 id：walker、charger、snacker、pillow……）',
  'Remove zombies and/or goo, fire and lures (default all)':
    '移除殭屍及／或黏液、火焰與誘餌（預設全部）',
  'Restart the room: traps, burst rooms, doors, zombies; everyone back to the hub':
    '重設房間：陷阱、爆門房、門、殭屍；所有人回到出生點',
  'Survivors take no damage': '倖存者不受傷害',
  'A weapon id, ammo, armor, a med (medkit, plaster, vitamins, cocoa), a throwable, or kit':
    '武器 id、彈藥、護甲、醫療品（medkit、plaster、vitamins、cocoa）、投擲物，或 kit（全套）',
  'Teleport (a bay: its stand spot; bay.cam: its camera spot)':
    '傳送（測試區：站位；bay.cam：鏡頭位置）',
  "Set health (stands a downed or dead survivor up); z=ID sets a zombie's":
    '設定生命（倒地或陣亡的倖存者會站起來）；z=ID 設定殭屍的生命',
  'Change the room difficulty': '變更房間難度',
  'Team size for scaling: adds or removes idle bench bots':
    '用於數值縮放的隊伍人數：增減待命的板凳機器人',
  'A horde (SIZE x a full one), or SIZE walkers from WHERE':
    '屍潮（SIZE 倍完整屍潮），或從 WHERE 來的 SIZE 隻行屍',
  'Set off a trap, burst a room (mode: arm its trigger instead), begin a step, bring a boss as Step.boss does, put an Under-Bed under a hide spot':
    '觸發陷阱、爆開房間（mode：改為設定其觸發方式）、開始一個步驟、像 Step.boss 一樣召來頭目，或把床底怪放進藏身點',
  'A goo puddle or a fire patch': '一灘黏液或一片火焰',
  'Freeze zombie AI (all, or the listed zombies)': '凍結殭屍 AI（全部，或列出的殭屍）',
  'Time scale (0.1 to 4)': '時間倍率（0.1 至 4）',
  'Pause the world': '暫停世界',
  'Resume the world': '繼續世界',
  'Run N fixed steps (1/30 s each) while paused': '暫停時執行 N 個固定步（每步 1/30 秒）',
  'Recorded events (room time, tick, event)': '已記錄的事件（房間時間、步數、事件）',
  'What is in the room now': '房間目前的狀態',
  'Bot teammates. Modes: stand, follow WHO, shove [WHO], shoot [ZID|nearest], goto WHERE; weapon=ID':
    '機器人隊友。模式：stand、follow WHO、shove [WHO]、shoot [ZID|nearest]、goto WHERE；weapon=ID',
  'Server debug shapes for the client overlay (pin links, sight lines, module shapes)':
    '伺服器的除錯圖形（壓制連線、視線、模組圖形）',
  // Chapter 5 bays, steps and commands (docs/ch5-contract.md)
  'QUEST YARD': '任務場',
  'HIDE ROW': '藏身區',
  ESCORT: '護送',
  CARRY: '搬運',
  DELIVER: '交付',
  SPLIT: '雙開關',
  'UNDER-BEDS': '床底怪',
  'SECURITY ALARM': '防盜警報',
  'Escort, carry and split steps (quest command): a bus on a track, drums, two switches':
    '護送、搬運與雙開關步驟（quest 指令）：軌道上的公車、油桶、兩個開關',
  'Under-Bed hide spots under a car and a bed (trigger hide), and a security alarm':
    '車底和床底的床底怪藏身點（trigger hide），以及一個防盜警報',
  'Test: escort the bus': '測試：護送公車',
  'Test: carry the drums': '測試：搬運油桶',
  'Test: throw both switches': '測試：扳下兩個開關',
  'Hold switch A': '按住開關 A',
  'Hold switch B': '按住開關 B',
  'test drum': '測試油桶',
  "Begin the quest yard's escort, carry or split step (off: back to no objective)":
    '開始任務場的護送、搬運或雙開關步驟（off：回到沒有目標）',
  // Panel (client/src/testroom.ts)
  'Testing Room: ` or / opens the command line, help lists the commands':
    '測試室：按 ` 或 / 開啟指令列，輸入 help 列出指令',
  'Type a command: spawn charger corridor': '輸入指令：spawn charger corridor',
  'No bay {id}': '沒有測試區 {id}',
  'Unknown command {cmd}': '未知指令 {cmd}',
  "Stand on a bay's camera spot": '站到測試區的鏡頭位置',
  God: '無敵',
  Overlay: '疊加圖層',
  Pause: '暫停',
  'Freeze AI': '凍結 AI',
  Clear: '清除',
  Reset: '重設',
  State: '狀態',
  'Dev sandbox on the real server: spawn anything, bots, traps, bosses':
    '在真實伺服器上的開發沙盒：生成任何東西、機器人、陷阱、頭目',
  "Set off a trap, burst a room (mode: arm its trigger instead), begin a step, bring a boss as Step.boss does, put an Under-Bed under a hide spot (hides: roll and fill every spot as an attempt's start does)":
    '觸發陷阱、爆開房間（mode：改為設定其觸發方式）、開始一個步驟、像 Step.boss 一樣召來頭目，或把床底怪放進藏身點（hides：像每次開局一樣擲骰並填滿藏身點）',
  // Chapter 6 bays, steps and commands (docs/ch6-contract.md)
  'Test: sneak through quiet zone': '測試：潛行穿過安靜區',
  'Test: ride the Ferris wheel': '測試：搭乘摩天輪',
  QUIET: '安靜區',
  RIDE: '摩天輪',
  'SPLASH CANNON': '水花加農砲',
  'DAYDREAM YARD': '白日夢測試場',
  'SPLASH PIER': '水花碼頭',
  'Quiet stealth zone and Ferris wheel ride test (quest quiet|ride)':
    '安靜潛行區與摩天輪搭乘測試（quest quiet|ride）',
  'Splash Cannon mount facing deep water (F.WATER) for drown-kill testing':
    '面向深水區（F.WATER）的水花加農砲砲台，用於測試擊落溺斃',
  "Begin a quest bay's escort, carry, split, quiet or ride step (off: back to no objective)":
    '開始任務區的護送、搬運、雙開關、安靜區或摩天輪步驟（off：回到沒有目標）',
} as Record<string, string>;
