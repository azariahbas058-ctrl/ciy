/* 华夏星河 · 历史文化知识图谱数据（演示语料，年代为通行说法，公元前用负数）
   v2：新增 kind/tags/category/startYear/endYear/yearLabel/capital/summary/source/note 可选字段，向后兼容 */
"use strict";

const DYNASTIES = [
  { name: "西周", start: -1046, end: -771, capital: "镐京", summary: "武王克商建周，都镐京，行分封宗法；成康之治后厉王弭谤，国人暴动与共和行政开启确切纪年。" },
  { name: "春秋", start: -770, end: -476, capital: "洛邑（周王畿）", summary: "诸侯争霸，礼乐征伐自诸侯出；铁器牛耕渐兴，百家思想孕育。" },
  { name: "战国", start: -475, end: -221, capital: "洛邑（周王畿，名存实亡）", summary: "七雄并立，变法图强；百家争鸣达到高峰，秦国渐强。" },
  { name: "秦", start: -221, end: -207, capital: "咸阳", summary: "首个中央集权大一统王朝；行郡县、书同文车同轨，修长城筑驰道，二世而亡。" },
  { name: "汉", start: -206, end: 220, capital: "长安（西汉）／洛阳（东汉）", summary: "休养生息至汉武盛世；独尊儒术、凿空西域，改进造纸术，开通丝绸之路。" },
  { name: "三国", start: 220, end: 280, capital: "洛阳（魏）／成都（蜀）／建业（吴）", summary: "赤壁之战后三分天下；屯田兴修水利，民族融合加深。" },
  { name: "两晋", start: 266, end: 420, capital: "洛阳（西晋）／建康（东晋）", summary: "短暂统一后八王之乱、永嘉南渡；士族门阀政治，书法与玄学兴盛。" },
  { name: "南北朝", start: 420, end: 589, capital: "建康（南朝）／平城→洛阳（北魏）", summary: "政权更迭频繁；孝文帝改革推动民族大融合，江南得到开发。" },
  { name: "隋", start: 581, end: 618, capital: "大兴（长安）", summary: "结束数百年分裂；开大运河、创科举，因滥用民力二世而亡。" },
  { name: "唐", start: 618, end: 907, capital: "长安", summary: "贞观之治到开元盛世；开放包容，诗歌鼎盛，安史之乱后由盛转衰。" },
  { name: "宋", start: 960, end: 1279, capital: "东京开封（北宋）／临安（南宋）", summary: "经济文化科技高峰：活字印刷、指南针、火药广泛应用；积贫积弱与变法图强交织。" },
  { name: "元", start: 1271, end: 1368, capital: "大都（北京）", summary: "首个由北方民族建立的大一统王朝；行省制度，中外交流空前，马可·波罗来华。" },
  { name: "明", start: 1368, end: 1644, capital: "南京→北京（1421年迁都）", summary: "郑和下西洋、修长城、营建紫禁城；心学兴起，科技巨著涌现。" },
  { name: "清", start: 1644, end: 1912, capital: "北京", summary: "康乾盛世奠定近代版图；闭关与危机并存，1912年宣统退位，帝制终结。" }
];

/* type: person | event | place；tags/category/kind 等为可选字段 */

/* V46 全朝代/政权目录。时间为公元纪年（公元前用负数）；并存政权独立列项。疆域轮廓仍为示意层，不代表本目录每一政权的精确边界。 */
const DYNASTY_CATALOG = [
  {
    "name": "夏",
    "start": -2070,
    "end": -1600,
    "kind": "早期王朝",
    "capital": "阳城等（传世记载）",
    "summary": "夏文化与夏王朝对应关系仍有学术讨论。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "商",
    "start": -1600,
    "end": -1046,
    "kind": "王朝",
    "capital": "亳／殷",
    "summary": "甲骨文与殷墟材料是研究晚商的重要依据。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西周",
    "start": -1046,
    "end": -771,
    "kind": "王朝",
    "capital": "镐京",
    "summary": "分封、宗法与礼乐制度。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "东周",
    "start": -770,
    "end": -256,
    "kind": "王朝",
    "capital": "洛邑",
    "summary": "周王室东迁；下分春秋、战国。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "春秋",
    "start": -770,
    "end": -476,
    "kind": "历史时期",
    "capital": "洛邑（周王室）",
    "summary": "诸侯争霸，社会经济与思想文化变化。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "战国",
    "start": -475,
    "end": -221,
    "kind": "历史时期",
    "capital": "洛邑（周王室）",
    "summary": "七雄并立、变法与兼并战争。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "秦",
    "start": -221,
    "end": -207,
    "kind": "王朝",
    "capital": "咸阳",
    "summary": "统一文字、度量衡，推行郡县制。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西楚",
    "start": -206,
    "end": -202,
    "kind": "政权",
    "capital": "彭城",
    "summary": "秦亡后项羽所建政权，与汉争天下。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西汉",
    "start": -202,
    "end": 8,
    "kind": "王朝",
    "capital": "长安",
    "summary": "汉高祖建国；武帝时期国家经营西域。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "新朝",
    "start": 9,
    "end": 23,
    "kind": "王朝",
    "capital": "常安",
    "summary": "王莽改制，末年发生大规模社会动荡。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "更始政权",
    "start": 23,
    "end": 25,
    "kind": "政权",
    "capital": "宛／长安",
    "summary": "绿林军拥立刘玄，东汉建立前的过渡政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "东汉",
    "start": 25,
    "end": 220,
    "kind": "王朝",
    "capital": "洛阳",
    "summary": "光武中兴；后期外戚宦官与地方势力问题加剧。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "曹魏",
    "start": 220,
    "end": 266,
    "kind": "政权",
    "capital": "洛阳",
    "summary": "三国时期北方政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "蜀汉",
    "start": 221,
    "end": 263,
    "kind": "政权",
    "capital": "成都",
    "summary": "刘备建立，诸葛亮治蜀与北伐。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "孙吴",
    "start": 222,
    "end": 280,
    "kind": "政权",
    "capital": "建业",
    "summary": "长江下游政权，开发江南。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西晋",
    "start": 266,
    "end": 316,
    "kind": "王朝",
    "capital": "洛阳／长安",
    "summary": "短暂统一，八王之乱后北方局势剧变。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "东晋",
    "start": 317,
    "end": 420,
    "kind": "王朝",
    "capital": "建康",
    "summary": "偏安江南，淝水之战后政局延续。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "十六国",
    "start": 304,
    "end": 439,
    "kind": "政权集合",
    "capital": "多都并立",
    "summary": "北方多个政权先后并存，不能视为单一王朝。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "刘宋",
    "start": 420,
    "end": 479,
    "kind": "南朝",
    "capital": "建康",
    "summary": "南朝宋，刘裕建立。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南齐",
    "start": 479,
    "end": 502,
    "kind": "南朝",
    "capital": "建康",
    "summary": "南朝齐，萧道成建立。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南梁",
    "start": 502,
    "end": 557,
    "kind": "南朝",
    "capital": "建康",
    "summary": "南朝梁，侯景之乱造成重大冲击。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南陈",
    "start": 557,
    "end": 589,
    "kind": "南朝",
    "capital": "建康",
    "summary": "南朝陈，589年为隋所灭。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北魏",
    "start": 386,
    "end": 534,
    "kind": "北朝",
    "capital": "平城／洛阳",
    "summary": "孝文帝改革与北方民族交融。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "东魏",
    "start": 534,
    "end": 550,
    "kind": "北朝",
    "capital": "邺",
    "summary": "北魏分裂后高欢控制的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西魏",
    "start": 535,
    "end": 557,
    "kind": "北朝",
    "capital": "长安",
    "summary": "北魏分裂后宇文泰控制的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北齐",
    "start": 550,
    "end": 577,
    "kind": "北朝",
    "capital": "邺",
    "summary": "高氏政权，后为北周所灭。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北周",
    "start": 557,
    "end": 581,
    "kind": "北朝",
    "capital": "长安",
    "summary": "杨坚代周建立隋朝。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "隋",
    "start": 581,
    "end": 618,
    "kind": "王朝",
    "capital": "大兴城",
    "summary": "重新统一南北，开通大运河，发展科举。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "唐",
    "start": 618,
    "end": 907,
    "kind": "王朝",
    "capital": "长安",
    "summary": "盛唐开放繁荣，安史之乱后藩镇问题突出。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "武周",
    "start": 690,
    "end": 705,
    "kind": "王朝",
    "capital": "神都洛阳",
    "summary": "武则天称帝建立周，处于唐代历史脉络之中。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后梁",
    "start": 907,
    "end": 923,
    "kind": "五代",
    "capital": "开封",
    "summary": "五代之一。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后唐",
    "start": 923,
    "end": 936,
    "kind": "五代",
    "capital": "洛阳",
    "summary": "五代之一。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后晋",
    "start": 936,
    "end": 947,
    "kind": "五代",
    "capital": "开封",
    "summary": "五代之一。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后汉",
    "start": 947,
    "end": 951,
    "kind": "五代",
    "capital": "开封",
    "summary": "五代之一。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后周",
    "start": 951,
    "end": 960,
    "kind": "五代",
    "capital": "开封",
    "summary": "五代之一，赵匡胤代周建宋。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "吴越",
    "start": 907,
    "end": 978,
    "kind": "十国",
    "capital": "杭州",
    "summary": "东南地区政权，重视水利与海贸。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南唐",
    "start": 937,
    "end": 975,
    "kind": "十国",
    "capital": "金陵",
    "summary": "江南文化与经济发展。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "前蜀",
    "start": 907,
    "end": 925,
    "kind": "十国",
    "capital": "成都",
    "summary": "四川地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后蜀",
    "start": 934,
    "end": 965,
    "kind": "十国",
    "capital": "成都",
    "summary": "四川地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南汉",
    "start": 917,
    "end": 971,
    "kind": "十国",
    "capital": "兴王府（广州）",
    "summary": "岭南地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北汉",
    "start": 951,
    "end": 979,
    "kind": "十国",
    "capital": "太原",
    "summary": "十国之一，最后为宋所灭。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北宋",
    "start": 960,
    "end": 1127,
    "kind": "王朝",
    "capital": "东京开封",
    "summary": "文官政治、商品经济与科技发展。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南宋",
    "start": 1127,
    "end": 1279,
    "kind": "王朝",
    "capital": "临安",
    "summary": "偏安江南，海上贸易发展。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "辽",
    "start": 916,
    "end": 1125,
    "kind": "王朝",
    "capital": "上京临潢府",
    "summary": "契丹建立，与宋长期并立。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西夏",
    "start": 1038,
    "end": 1227,
    "kind": "王朝",
    "capital": "兴庆府",
    "summary": "党项建立，与宋、辽、金并存。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "金",
    "start": 1115,
    "end": 1234,
    "kind": "王朝",
    "capital": "会宁／中都",
    "summary": "女真建立，先后与宋、蒙古对峙。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "大理",
    "start": 937,
    "end": 1253,
    "kind": "政权",
    "capital": "大理城",
    "summary": "云南地区政权，具有区域性历史脉络。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西辽",
    "start": 1124,
    "end": 1218,
    "kind": "政权",
    "capital": "虎思斡耳朵",
    "summary": "契丹人在中亚建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "蒙古帝国",
    "start": 1206,
    "end": 1271,
    "kind": "帝国",
    "capital": "哈拉和林",
    "summary": "蒙古诸部统一后形成的欧亚帝国。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "元",
    "start": 1271,
    "end": 1368,
    "kind": "王朝",
    "capital": "大都",
    "summary": "行省制度发展，多民族交往与欧亚交流。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "明",
    "start": 1368,
    "end": 1644,
    "kind": "王朝",
    "capital": "南京／北京",
    "summary": "中央制度调整，郑和下西洋，晚明社会变化。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南明",
    "start": 1644,
    "end": 1662,
    "kind": "政权集合",
    "capital": "南京及南方多地",
    "summary": "明亡后南方多个延续政权，彼此并非始终统一。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "清",
    "start": 1644,
    "end": 1912,
    "kind": "王朝",
    "capital": "北京",
    "summary": "统一多民族国家发展，近代危机与制度变革。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "中华民国",
    "start": 1912,
    "end": 1949,
    "kind": "共和国",
    "capital": "南京／重庆等（时期不同）",
    "summary": "共和制度建立；北洋、南京国民政府及战时政局需分段理解。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "中华人民共和国",
    "start": 1949,
    "end": 2026,
    "kind": "共和国",
    "capital": "北京",
    "summary": "1949年成立；当代国家建设与社会发展。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "前赵",
    "start": 304,
    "end": 329,
    "kind": "十六国",
    "capital": "平阳／长安",
    "summary": "匈奴贵族刘渊建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "成汉",
    "start": 304,
    "end": 347,
    "kind": "十六国",
    "capital": "成都",
    "summary": "巴蜀地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后赵",
    "start": 319,
    "end": 351,
    "kind": "十六国",
    "capital": "襄国／邺",
    "summary": "石勒建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "前燕",
    "start": 337,
    "end": 370,
    "kind": "十六国",
    "capital": "龙城／邺",
    "summary": "慕容氏建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "前秦",
    "start": 351,
    "end": 394,
    "kind": "十六国",
    "capital": "长安",
    "summary": "苻氏政权，曾短暂统一北方。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后燕",
    "start": 384,
    "end": 407,
    "kind": "十六国",
    "capital": "中山",
    "summary": "慕容垂建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西燕",
    "start": 384,
    "end": 394,
    "kind": "十六国",
    "capital": "长子等",
    "summary": "十六国时期短暂政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后秦",
    "start": 384,
    "end": 417,
    "kind": "十六国",
    "capital": "长安",
    "summary": "姚氏建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西秦",
    "start": 385,
    "end": 431,
    "kind": "十六国",
    "capital": "苑川／金城",
    "summary": "乞伏氏建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "后凉",
    "start": 386,
    "end": 403,
    "kind": "十六国",
    "capital": "姑臧",
    "summary": "吕光建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南凉",
    "start": 397,
    "end": 414,
    "kind": "十六国",
    "capital": "乐都／姑臧",
    "summary": "秃发氏建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北凉",
    "start": 397,
    "end": 439,
    "kind": "十六国",
    "capital": "张掖／姑臧",
    "summary": "河西地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "南燕",
    "start": 398,
    "end": 410,
    "kind": "十六国",
    "capital": "广固",
    "summary": "慕容德建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "西凉",
    "start": 400,
    "end": 421,
    "kind": "十六国",
    "capital": "敦煌／酒泉",
    "summary": "河西走廊政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "北燕",
    "start": 407,
    "end": 436,
    "kind": "十六国",
    "capital": "和龙",
    "summary": "冯氏建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "大夏",
    "start": 407,
    "end": 431,
    "kind": "十六国",
    "capital": "统万城",
    "summary": "赫连勃勃建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "闽",
    "start": 909,
    "end": 945,
    "kind": "十国",
    "capital": "长乐府（福州）",
    "summary": "福建地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "楚（马楚）",
    "start": 907,
    "end": 951,
    "kind": "十国",
    "capital": "潭州（长沙）",
    "summary": "湖南地区政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "吴（杨吴）",
    "start": 902,
    "end": 937,
    "kind": "十国",
    "capital": "扬州",
    "summary": "江淮地区政权，后为南唐所代。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "荆南（南平）",
    "start": 924,
    "end": 963,
    "kind": "十国",
    "capital": "江陵",
    "summary": "五代十国时期区域政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "东夏",
    "start": 1215,
    "end": 1233,
    "kind": "区域政权",
    "capital": "南京（今吉林省东部一带）",
    "summary": "金末东北地区政权，史料记载有限。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "大顺",
    "start": 1644,
    "end": 1645,
    "kind": "短期政权",
    "capital": "西安",
    "summary": "李自成建立的短期政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "张楚",
    "start": -209,
    "end": -208,
    "kind": "短期政权",
    "capital": "陈县",
    "summary": "秦末陈胜、吴广起义建立的政权。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  },
  {
    "name": "太平天国",
    "start": 1851,
    "end": 1864,
    "kind": "近代政权",
    "capital": "天京（南京）",
    "summary": "晚清大规模农民战争与政权实践。",
    "source": "统编版历史教材相关单元；具体条目以对应正史及考古材料复核"
  }
]
;

DYNASTY_CATALOG.sort((a, b) => a.start - b.start || a.end - b.end);

const ENTITIES = [
  // ── 人物 ──
  { id: "p1", type: "person", name: "孔子", alias: ["孔丘", "仲尼"], tags: ["思想家", "教育家"], birth: -551, death: -479, lat: 35.60, lng: 117.00, desc: "儒家学派创始人，春秋末期思想家、教育家。主张仁与礼，周游列国，晚年整理六经，弟子三千。" , source: "《史记·孔子世家》"},
  { id: "p2", type: "person", name: "老子", alias: ["李耳", "老聃"], tags: ["思想家"], birth: -571, death: -471, lat: 34.62, lng: 112.45, desc: "道家学派创始人，曾任周守藏室之史。著《道德经》，主张道法自然、无为而治。", note: "生卒年据《史记》通行说法，待考。", source: "《史记·老子韩非列传》" },
  { id: "p3", type: "person", name: "孙武", alias: ["孙子"], tags: ["将领", "军事家"], birth: -545, death: -470, lat: 31.30, lng: 120.60, desc: "春秋末期军事家，仕于吴国，著《孙子兵法》十三篇，被誉为兵家至圣。", note: "生卒年为推定，待考。" , source: "《史记·孙子吴起列传》"},
  { id: "p4", type: "person", name: "屈原", alias: [], tags: ["诗人", "政治家"], birth: -340, death: -278, lat: 30.33, lng: 112.19, desc: "战国楚国诗人、政治家，楚辞代表作家，作《离骚》《天问》。郢都破后投汨罗江，端午竞渡相传为纪念他。", note: "生卒年约数，待考。" , source: "《史记·屈原贾生列传》"},
  { id: "p5", type: "person", name: "秦始皇", alias: ["嬴政", "始皇帝"], tags: ["皇帝"], birth: -259, death: -210, lat: 34.33, lng: 108.71, desc: "秦朝开国皇帝，生于邯郸，前221年统一六国，首创皇帝制度，推行郡县制，书同文、车同轨，修长城、筑驰道，定都咸阳。", source: "《史记·秦始皇本纪》" },
  { id: "p6", type: "person", name: "李斯", alias: [], tags: ["政治家"], birth: -280, death: -208, lat: 34.33, lng: 108.71, desc: "秦朝丞相，法家代表。辅佐秦始皇统一天下，主持统一文字（小篆）与度量衡。" , source: "《史记·李斯列传》"},
  { id: "p7", type: "person", name: "项羽", alias: ["西楚霸王"], tags: ["将领"], birth: -232, death: -202, lat: 34.26, lng: 117.19, desc: "秦末起义军领袖，巨鹿之战破秦军主力，楚汉战争中败于刘邦，乌江自刎。" , source: "《史记·项羽本纪》"},
  { id: "p8", type: "person", name: "刘邦", alias: ["汉高祖", "汉高帝"], tags: ["皇帝"], birth: -256, death: -195, lat: 34.34, lng: 108.94, desc: "汉朝开国皇帝。秦末起兵，先入关中，楚汉战争击败项羽，前202年称帝，定都长安。" , source: "《史记·高祖本纪》"},
  { id: "p9", type: "person", name: "汉武帝", alias: ["刘彻"], tags: ["皇帝"], birth: -156, death: -87, lat: 34.34, lng: 108.94, desc: "西汉第七位皇帝。罢黜百家、独尊儒术，派张骞通西域，北击匈奴，开创汉武盛世。" , source: "《汉书·武帝纪》"},
  { id: "p10", type: "person", name: "张骞", alias: [], tags: ["外交家", "探险家"], birth: -164, death: -114, lat: 40.14, lng: 94.66, desc: "西汉外交家、探险家。两次出使西域，凿空之旅开辟丝绸之路，促进东西方文明交流。" , source: "《史记·大宛列传》"},
  { id: "p11", type: "person", name: "司马迁", alias: ["太史公"], tags: ["史学家"], birth: -145, death: -86, lat: 34.34, lng: 108.94, desc: "西汉史学家。继父职任太史令，忍辱著《史记》，中国第一部纪传体通史，究天人之际，通古今之变。", note: "卒年约前86年，待考。" , source: "《汉书·司马迁传》"},
  { id: "p12", type: "person", name: "蔡伦", alias: [], tags: ["发明家"], birth: 63, death: 121, lat: 34.62, lng: 112.45, desc: "东汉宦官、发明家。105年改进造纸术，以树皮、麻头、破布造纸，史称蔡侯纸，推动知识传播。", note: "生年约63年，待考。" , source: "《后汉书·宦者列传》"},
  { id: "p13", type: "person", name: "张衡", alias: [], tags: ["科学家", "文学家"], birth: 78, death: 139, lat: 34.62, lng: 112.45, desc: "东汉科学家、文学家。制成水运浑天仪与候风地动仪，正确解释月食成因，著《二京赋》。" , source: "《后汉书·张衡列传》"},
  { id: "p14", type: "person", name: "曹操", alias: ["魏武帝", "孟德"], tags: ["政治家", "将领", "诗人"], birth: 155, death: 220, lat: 34.03, lng: 113.85, desc: "东汉末年政治家、军事家、诗人。挟天子以令诸侯，统一北方，赤壁之战败于孙刘联军，奠定曹魏基业。" , source: "《三国志·魏书·武帝纪》"},
  { id: "p15", type: "person", name: "刘备", alias: ["汉昭烈帝", "玄德"], tags: ["皇帝"], birth: 161, death: 223, lat: 30.57, lng: 104.07, desc: "蜀汉开国皇帝。三顾茅庐请诸葛亮，联孙抗曹，赤壁战后据荆益，221年称帝于成都。" , source: "《三国志·蜀书·先主传》"},
  { id: "p16", type: "person", name: "诸葛亮", alias: ["孔明", "卧龙"], tags: ["政治家", "军事家"], birth: 181, death: 234, lat: 30.57, lng: 104.07, desc: "蜀汉丞相，杰出政治家、军事家。隆中对定三分天下之策，治蜀有方，五次北伐（演义称“六出祁山”），鞠躬尽瘁。" , source: "《三国志·蜀书·诸葛亮传》"},
  { id: "p17", type: "person", name: "孙权", alias: ["吴大帝", "仲谋"], tags: ["皇帝"], birth: 182, death: 252, lat: 32.06, lng: 118.80, desc: "东吴开国皇帝。据江东，联刘抗曹赢得赤壁之战，229年称帝，定都建业（今南京）。" , source: "《三国志·吴书·吴主传》"},
  { id: "p18", type: "person", name: "王羲之", alias: ["书圣"], tags: ["书法家"], birth: 303, death: 361, lat: 30.00, lng: 120.58, desc: "东晋书法家，被尊为书圣。353年兰亭雅集作《兰亭集序》，被誉为天下第一行书。" , source: "《晋书·王羲之传》"},
  { id: "p19", type: "person", name: "祖冲之", alias: [], tags: ["科学家"], birth: 429, death: 500, lat: 32.06, lng: 118.80, desc: "南朝数学家、天文学家。将圆周率精确到小数点后七位（3.1415926~3.1415927），领先世界近千年。" , source: "《南齐书·祖冲之传》"},
  { id: "p20", type: "person", name: "北魏孝文帝", alias: ["拓跋宏", "元宏"], tags: ["皇帝"], birth: 467, death: 499, lat: 34.62, lng: 112.45, desc: "北魏皇帝。494年迁都洛阳，推行汉化改革：改汉姓、穿汉服、说汉语，促进民族大融合。" , source: "《魏书·高祖纪》"},
  { id: "p21", type: "person", name: "唐太宗", alias: ["李世民"], tags: ["皇帝"], birth: 598, death: 649, lat: 34.34, lng: 108.94, desc: "唐朝第二位皇帝。玄武门之变后即位，虚心纳谏、轻徭薄赋，开创贞观之治，被尊为天可汗。" , source: "《旧唐书·太宗本纪》"},
  { id: "p22", type: "person", name: "武则天", alias: ["武曌"], tags: ["皇帝"], birth: 624, death: 705, lat: 34.62, lng: 112.45, desc: "中国历史上唯一的正统女皇帝。690年称帝改国号周，重视科举、选拔人才，上承贞观下启开元。" , source: "《旧唐书·则天皇后本纪》"},
  { id: "p23", type: "person", name: "玄奘", alias: ["唐三藏"], tags: ["高僧", "翻译家"], birth: 602, death: 664, lat: 34.34, lng: 108.94, desc: "唐代高僧、翻译家。629年西行天竺求法，历时十七年，归译佛经七十五部，著《大唐西域记》。" , source: "《大慈恩寺三藏法师传》"},
  { id: "p24", type: "person", name: "李白", alias: ["太白", "诗仙"], tags: ["诗人"], birth: 701, death: 762, lat: 34.34, lng: 108.94, desc: "唐代浪漫主义诗人，诗仙。曾供奉翰林于长安，诗风豪放飘逸，代表作《将进酒》《蜀道难》。" , source: "《旧唐书·李白传》"},
  { id: "p25", type: "person", name: "杜甫", alias: ["子美", "诗圣"], tags: ["诗人"], birth: 712, death: 770, lat: 30.57, lng: 104.07, desc: "唐代现实主义诗人，诗圣。亲历安史之乱，诗作被称为诗史，成都草堂作《茅屋为秋风所破歌》。" , source: "《旧唐书·杜甫传》"},
  { id: "p26", type: "person", name: "鉴真", alias: [], tags: ["高僧"], birth: 688, death: 763, lat: 34.68, lng: 135.80, desc: "唐代高僧。六次东渡，双目失明仍不放弃，754年抵达日本奈良，传播律宗与唐文化，主持唐招提寺。" , source: "《宋高僧传·唐扬州大云寺鉴真传》"},
  { id: "p27", type: "person", name: "毕昇", alias: [], tags: ["发明家"], birth: 970, death: 1051, lat: 34.80, lng: 114.31, desc: "北宋发明家。庆历年间发明胶泥活字印刷术，载于沈括《梦溪笔谈》，为印刷史上划时代革命。", note: "生卒年据《梦溪笔谈》推定，待考。", source: "《梦溪笔谈》" },
  { id: "p28", type: "person", name: "王安石", alias: ["介甫", "荆公"], tags: ["政治家", "文学家", "诗人"], birth: 1021, death: 1086, lat: 34.80, lng: 114.31, desc: "北宋政治家、文学家，唐宋八大家之一。1069年主持变法（次年拜相）推行熙宁变法：青苗、募役、方田均税诸法。" , source: "《宋史·王安石传》"},
  { id: "p29", type: "person", name: "苏轼", alias: ["东坡", "苏东坡", "子瞻"], tags: ["文学家", "诗人", "词人", "书画家"], birth: 1037, death: 1101, lat: 30.27, lng: 120.15, desc: "北宋文学家、书画家。诗文书画俱佳，豪放词开山，两度仕杭疏浚西湖筑苏堤，一生豁达。" , source: "《宋史·苏轼传》"},
  { id: "p30", type: "person", name: "司马光", alias: ["君实"], tags: ["史学家", "政治家"], birth: 1019, death: 1086, lat: 34.62, lng: 112.45, desc: "北宋政治家、史学家。反对王安石变法，退居洛阳十五年主编《资治通鉴》，编年体通史巨著。" , source: "《宋史·司马光传》"},
  { id: "p31", type: "person", name: "岳飞", alias: ["鹏举", "岳武穆"], tags: ["将领"], birth: 1103, death: 1142, lat: 34.80, lng: 114.31, desc: "南宋抗金名将。率岳家军收复建康、郾城大捷，1140年兵锋直指朱仙镇，后以莫须有罪名遇害。" , source: "《宋史·岳飞传》"},
  { id: "p32", type: "person", name: "成吉思汗", alias: ["铁木真"], tags: ["军事家", "君主"], birth: 1162, death: 1227, lat: 47.20, lng: 102.80, desc: "蒙古帝国奠基者。1206年统一蒙古诸部即大汗位，建立横跨欧亚的军事帝国，深刻改变世界格局。" , source: "《元史·太祖本纪》"},
  { id: "p33", type: "person", name: "忽必烈", alias: ["元世祖"], tags: ["皇帝"], birth: 1215, death: 1294, lat: 39.90, lng: 116.40, desc: "元朝开国皇帝，成吉思汗之孙。1271年定国号大元，1279年灭南宋统一全国，定都大都（北京）。" , source: "《元史·世祖本纪》"},
  { id: "p34", type: "person", name: "马可·波罗", alias: ["马可波罗"], tags: ["旅行家"], birth: 1254, death: 1324, lat: 39.90, lng: 116.40, desc: "威尼斯旅行家。1275年抵元大都，仕元十七年，《马可·波罗游记》向欧洲描绘了富庶的东方。", note: "来华年份取通行说法1275年。" , source: "《马可·波罗游记》"},
  { id: "p35", type: "person", name: "朱元璋", alias: ["明太祖", "洪武帝"], tags: ["皇帝"], birth: 1328, death: 1398, lat: 32.06, lng: 118.80, desc: "明朝开国皇帝。出身贫寒，参加元末红巾军，1368年称帝于应天（南京），同年北伐克大都。" , source: "《明史·太祖本纪》"},
  { id: "p36", type: "person", name: "郑和", alias: ["三宝太监"], tags: ["航海家"], birth: 1371, death: 1433, lat: 32.06, lng: 118.80, desc: "明代航海家。1405—1433年七下西洋，率庞大宝船队远达东非，比哥伦布首航早八十余年。" , source: "《明史·郑和传》"},
  { id: "p37", type: "person", name: "王阳明", alias: ["王守仁", "阳明先生"], tags: ["思想家", "军事家"], birth: 1472, death: 1529, lat: 26.60, lng: 106.60, desc: "明代思想家、军事家，心学集大成者。1508年龙场悟道，提出心即理、知行合一、致良知。" , source: "《明史·王守仁传》"},
  { id: "p38", type: "person", name: "李时珍", alias: ["东璧"], tags: ["科学家", "医药学家"], birth: 1518, death: 1593, lat: 30.20, lng: 115.40, desc: "明代医药学家。历二十七年著《本草纲目》，收药1892种、方一万余首，被誉为东方医药巨典。" , source: "《明史·方伎传》"},
  { id: "p39", type: "person", name: "郑成功", alias: ["国姓爷"], tags: ["将领"], birth: 1624, death: 1662, lat: 23.70, lng: 121.00, desc: "明末清初军事家、民族英雄。1661年率军渡海，1662年驱逐荷兰殖民者收复台湾，兴屯垦办教育。" , source: "《清史稿·郑成功传》"},
  { id: "p40", type: "person", name: "康熙", alias: ["玄烨", "清圣祖"], tags: ["皇帝"], birth: 1654, death: 1722, lat: 39.90, lng: 116.40, desc: "清朝第四位皇帝（入关后第二位），在位六十一年。平三藩、收台湾、御沙俄，组织绘制《皇舆全览图》，开康乾盛世。" , source: "《清史稿·圣祖本纪》"},
  { id: "p41", type: "person", name: "曹雪芹", alias: ["雪芹"], tags: ["文学家", "小说家"], birth: 1715, death: 1763, lat: 39.90, lng: 116.40, desc: "清代文学家。家道中落后居北京西郊，披阅十载增删五次著《红楼梦》，中国古典小说巅峰。", note: "生年约1715年，待考。" , source: "《红楼梦》甲戌本脂砚斋批语"},

  // ── 事件 ──
  { id: "e1", type: "event", name: "百家争鸣", category: "文化", year: -450, startYear: -500, endYear: -221, lat: 34.62, lng: 112.45, desc: "春秋战国时期儒、道、墨、法、兵等诸子百家并起，思想空前活跃，奠定中华文化底色。" , source: "《汉书·艺文志》"},
  { id: "e2", type: "event", name: "商鞅变法", category: "政治", year: -356, lat: 34.33, lng: 108.71, desc: "秦孝公任用商鞅，废井田、奖军功、行县制，秦国由此富强，为统一奠基。" , source: "《史记·商君列传》"},
  { id: "e3", type: "event", name: "秦统一六国", category: "政治", year: -221, yearLabel: "公元前221年", lat: 34.33, lng: 108.71, desc: "前230—前221年秦先后灭韩赵魏楚燕齐，建立中国历史上第一个中央集权大一统王朝，定都咸阳。" , source: "《史记·秦始皇本纪》"},
  { id: "e4", type: "event", name: "修筑长城", category: "工程", year: -214, lat: 40.35, lng: 116.00, desc: "秦始皇派蒙恬北击匈奴，连接修缮秦赵燕旧长城，西起临洮东至辽东，万里长城由此得名。" , source: "《史记·蒙恬列传》"},
  { id: "e5", type: "event", name: "楚汉之争", category: "军事", year: -203, startYear: -206, endYear: -202, lat: 34.26, lng: 117.19, desc: "前206—前202年项羽刘邦争夺天下，鸿门宴、垓下之围、四面楚歌，终以刘邦建汉告终。" , source: "《史记·项羽本纪》"},
  { id: "e6", type: "event", name: "张骞通西域", category: "外交", year: -138, lat: 40.14, lng: 94.66, desc: "张骞奉汉武帝命出使西域，历十三年艰险，开辟丝绸之路，葡萄苜蓿东来、丝绸西去。" , source: "《史记·大宛列传》"},
  { id: "e7", type: "event", name: "罢黜百家独尊儒术", category: "文化", year: -134, lat: 34.34, lng: 108.94, desc: "汉武帝采纳董仲舒建议，儒学成为官方正统思想，影响中国两千年。" , source: "《汉书·董仲舒传》"},
  { id: "e8", type: "event", name: "《史记》成书", category: "文化", year: -91, lat: 34.34, lng: 108.94, desc: "司马迁撰成中国第一部纪传体通史，上起黄帝下迄汉武，五十二万余言，史家之绝唱。" , source: "《汉书·司马迁传》"},
  { id: "e9", type: "event", name: "蔡伦改进造纸术", category: "科技", year: 105, lat: 34.62, lng: 112.45, desc: "蔡伦总结前人经验改进造纸工艺并献于汉和帝，纸自此普及，四大发明之一。" , source: "《后汉书·宦者列传》"},
  { id: "e10", type: "event", name: "赤壁之战", category: "军事", year: 208, lat: 29.72, lng: 113.90, desc: "孙权刘备联军五万于赤壁火攻破曹操数十万大军，奠定三国鼎立格局。" , source: "《三国志·吴书·周瑜传》"},
  { id: "e11", type: "event", name: "三国鼎立", category: "政治", year: 220, startYear: 220, endYear: 280, lat: 34.62, lng: 112.45, desc: "220年曹丕代汉建魏，221年刘备建汉（蜀），229年孙权建吴，三分天下。" , source: "《三国志·魏书·文帝纪》"},
  { id: "e12", type: "event", name: "兰亭雅集", category: "文化", year: 353, lat: 30.00, lng: 120.58, desc: "王羲之与谢安等四十一人会于会稽山阴兰亭，曲水流觞，羲之乘兴书《兰亭集序》。" , source: "《晋书·王羲之传》"},
  { id: "e13", type: "event", name: "孝文帝改革", category: "政治", year: 494, lat: 34.62, lng: 112.45, desc: "北魏孝文帝迁都洛阳，全面推行汉化政策，北方民族大融合进入高潮。" , source: "《魏书·高祖纪》"},
  { id: "e14", type: "event", name: "大运河开通", category: "工程", year: 605, lat: 32.39, lng: 119.41, desc: "隋炀帝征发民力开凿贯通南北的大运河，以洛阳为中心，北抵涿郡南达余杭，全长两千余公里。" , source: "《隋书·炀帝纪》"},
  { id: "e15", type: "event", name: "贞观之治", category: "政治", year: 630, startYear: 627, endYear: 649, lat: 34.34, lng: 108.94, desc: "唐太宗贞观年间政治清明、经济复苏、四夷宾服，为盛唐奠基的治世典范。" , source: "《贞观政要》"},
  { id: "e16", type: "event", name: "玄奘西行", category: "外交", year: 629, lat: 40.14, lng: 94.66, desc: "玄奘自长安出发，经敦煌出玉门关，穿越流沙雪山赴天竺那烂陀寺求法，行程五万里。" , source: "《大慈恩寺三藏法师传》"},
  { id: "e17", type: "event", name: "鉴真东渡", category: "外交", year: 754, lat: 34.68, lng: 135.80, desc: "鉴真历时十二年、六次尝试终抵日本，传戒律、医药、建筑，唐招提寺至今犹存。" , source: "《宋高僧传》"},
  { id: "e18", type: "event", name: "安史之乱", category: "军事", year: 755, startYear: 755, endYear: 763, lat: 34.34, lng: 108.94, desc: "安禄山史思明起兵叛唐，历时八年，唐朝由盛转衰，杜甫诗中尽见离乱之苦。" , source: "《旧唐书·安禄山传》"},
  { id: "e19", type: "event", name: "活字印刷术发明", category: "科技", year: 1045, lat: 34.80, lng: 114.31, desc: "毕昇以胶泥刻字火烧令坚，排版印刷，较雕版大为省便，四大发明之一。" , source: "《梦溪笔谈·技艺》"},
  { id: "e20", type: "event", name: "王安石变法", category: "政治", year: 1069, startYear: 1069, endYear: 1085, lat: 34.80, lng: 114.31, desc: "宋神宗任用王安石推行新法，理财整军，因触动既得利益与党争而几经废立。" , source: "《宋史·王安石传》"},
  { id: "e21", type: "event", name: "《资治通鉴》成书", category: "文化", year: 1084, lat: 34.62, lng: 112.45, desc: "司马光主编，上起战国下终五代，一千三百六十二年史事，鉴于往事有资于治道。" , source: "《宋史·司马光传》"},
  { id: "e22", type: "event", name: "岳飞抗金", category: "军事", year: 1140, startYear: 1134, endYear: 1141, lat: 34.80, lng: 114.31, desc: "岳飞率岳家军郾城、颍昌大捷，进抵朱仙镇，欲直捣黄龙，十二道金牌班师。" , source: "《宋史·岳飞传》"},
  { id: "e23", type: "event", name: "蒙古帝国建立", category: "政治", year: 1206, lat: 47.20, lng: 102.80, desc: "铁木真于斡难河源即成吉思汗位，统一草原，后建都哈拉和林，随后发动席卷欧亚的西征。" , source: "《元史·太祖本纪》"},
  { id: "e24", type: "event", name: "元朝建立", category: "政治", year: 1271, lat: 39.90, lng: 116.40, desc: "忽必烈取《易经》大哉乾元之义定国号大元，1279年崖山灭南宋，首次由北方民族统一全国。" , source: "《元史·世祖本纪》"},
  { id: "e25", type: "event", name: "马可·波罗来华", category: "外交", year: 1275, lat: 39.90, lng: 116.40, desc: "马可·波罗随父叔经丝绸之路抵上都觐见忽必烈，留华十七年，游记激起欧洲对东方的向往。" , source: "《马可·波罗游记》"},
  { id: "e26", type: "event", name: "明朝建立", category: "政治", year: 1368, lat: 32.06, lng: 118.80, desc: "朱元璋于应天府称帝，国号大明，年号洪武，同年徐达北伐攻克大都，元廷北走。" , source: "《明史·太祖本纪》"},
  { id: "e27", type: "event", name: "郑和下西洋", category: "外交", year: 1405, startYear: 1405, endYear: 1433, yearLabel: "1405—1433年", lat: 32.06, lng: 118.80, desc: "郑和率二百余艘宝船、两万七千余人首航西洋，七次远航遍访三十余国，和平外交的壮举。" , source: "《明史·郑和传》"},
  { id: "e28", type: "event", name: "龙场悟道", category: "文化", year: 1508, lat: 26.60, lng: 106.60, desc: "王阳明贬谪贵州龙场驿，于困厄中悟出心即理，阳明心学由此发端。" , source: "《明史·王守仁传》"},
  { id: "e29", type: "event", name: "《本草纲目》成书", category: "科技", year: 1578, lat: 30.20, lng: 115.40, desc: "李时珍参考八百余家、亲历考察，三易其稿成书，后传入日本欧洲，后世誉为“中国古代百科全书”。", note: "1578年成书，1596年金陵（南京）首刻刊行。" , source: "《明史·方伎传》"},
  { id: "e30", type: "event", name: "郑成功收复台湾", category: "军事", year: 1662, lat: 23.70, lng: 121.00, desc: "郑成功围赤嵌城、破热兰遮城，荷兰总督揆一投降，台湾重回祖国怀抱。" , source: "《清史稿·郑成功传》"},
  { id: "e31", type: "event", name: "《红楼梦》问世", category: "文化", year: 1754, lat: 39.90, lng: 116.40, desc: "曹雪芹于悼红轩中披阅十载，前八十回以抄本流传，写尽贾府兴衰与人间百态。", note: "成书年代取通行说法约1754年（乾隆十九年前后抄本流传）。" , source: "《红楼梦》甲戌脂评本"},

  // ── 地点 ──
  { id: "l1", type: "place", name: "曲阜", lat: 35.60, lng: 117.00, desc: "孔子故里，鲁国故都，孔庙、孔府、孔林所在地，儒家文化圣地。" },
  { id: "l2", type: "place", name: "长安", alias: ["西安"], lat: 34.34, lng: 108.94, desc: "今西安。汉唐两代都城，丝绸之路起点，盛唐时人口逾百万的国际都会。" },
  { id: "l3", type: "place", name: "洛阳", alias: ["洛邑"], lat: 34.62, lng: 112.45, desc: "十三朝古都，东周、东汉、曹魏、北魏等先后建都，白马寺与龙门石窟见证佛教东传。" },
  { id: "l4", type: "place", name: "敦煌", lat: 40.14, lng: 94.66, desc: "河西走廊西端门户，丝绸之路咽喉，莫高窟七百餘窟壁画彩塑，东西文明交汇的宝库。" },
  { id: "l5", type: "place", name: "南京", alias: ["金陵", "建康", "建业", "应天"], lat: 32.06, lng: 118.80, desc: "六朝古都，东吴建业、东晋南朝建康、明初应天，虎踞龙盘之地。" },
  { id: "l6", type: "place", name: "北京", alias: ["大都", "京师"], lat: 39.90, lng: 116.40, desc: "元大都、明清京师，自元以来全国政治中心，故宫与天坛为世界文化遗产。" },
  { id: "l7", type: "place", name: "杭州", alias: ["临安", "余杭"], lat: 30.27, lng: 120.15, desc: "南宋行在临安，西湖山水甲天下，苏轼筑苏堤，白居易留白堤。" },
  { id: "l8", type: "place", name: "成都", lat: 30.57, lng: 104.07, desc: "天府之国，蜀汉都城，都江堰润泽千年，杜甫草堂与武侯祠并峙。" },
  { id: "l9", type: "place", name: "开封", alias: ["汴梁", "汴京", "东京"], lat: 34.80, lng: 114.31, desc: "北宋东京汴梁，《清明上河图》中的百万人口都市，当时世界最繁华的城市。" },
  { id: "l10", type: "place", name: "扬州", lat: 32.39, lng: 119.41, desc: "大运河与长江交汇的枢纽，唐代东南第一大都会，鉴真故里大明寺所在。" },
  { id: "l11", type: "place", name: "赤壁", lat: 29.72, lng: 113.90, desc: "长江中游古战场，208年孙刘联军火烧曹军战船之处，在今湖北赤壁市西北。" },
  { id: "l12", type: "place", name: "奈良", alias: ["平城京"], lat: 34.68, lng: 135.80, desc: "日本古都平城京，仿长安而建，鉴真主持的唐招提寺为中日文化交流的丰碑。" },
  { id: "l13", type: "place", name: "台湾", lat: 23.70, lng: 121.00, desc: "祖国宝岛。三国吴人曾至夷洲，1662年郑成功驱逐荷兰殖民者收复，1683年清廷统一设府。" },
  { id: "l14", type: "place", name: "咸阳", lat: 34.33, lng: 108.71, desc: "秦国都城，秦孝公迁都于此；秦始皇统一后仍都咸阳，在今陕西咸阳东北。" },
  { id: "l15", type: "place", name: "邯郸", lat: 36.60, lng: 114.50, desc: "战国赵国都城，秦始皇嬴政出生地，在今河北邯郸。" },
  { id: "l16", type: "place", name: "哈拉和林", lat: 47.20, lng: 102.80, desc: "蒙古帝国首都，窝阔台汗时期建成，在今蒙古国前杭爱省。" }
];

/* 关系三元组 s -[r]-> t；kind 可选：birthplace/capital/author/participant/outcome/route/cause/result/related（缺省按 related） */
const RELATIONS = [
  // 人物 × 思想/事件
  { s: "p1", t: "e1", r: "开创儒家", kind: "participant" }, { s: "p2", t: "e1", r: "开创道家", kind: "participant" }, { s: "p3", t: "e1", r: "兵家代表", kind: "participant" },
  { s: "p1", t: "p2", r: "问礼于", kind: "related" }, { s: "p1", t: "l1", r: "出生于", kind: "birthplace" },
  { s: "p2", t: "l3", r: "任职于", kind: "related" }, { s: "p3", t: "l19", r: "仕吴于姑苏", kind: "related" },
  { s: "p4", t: "e1", r: "楚辞承百家余韵", kind: "related" },
  { s: "p5", t: "l15", r: "出生于邯郸", kind: "birthplace" },
  { s: "p5", t: "e2", r: "承变法之基", kind: "related" }, { s: "p5", t: "e3", r: "主导", kind: "participant" }, { s: "p5", t: "e4", r: "下令修筑", kind: "participant" },
  { s: "p6", t: "p5", r: "辅佐", kind: "related" }, { s: "p6", t: "e3", r: "参与谋划", kind: "participant" }, { s: "p5", t: "l14", r: "定都咸阳", kind: "capital" },
  { s: "p7", t: "e5", r: "主角", kind: "participant" }, { s: "p8", t: "e5", r: "主角", kind: "participant" }, { s: "p7", t: "p8", r: "楚汉对手", kind: "related" },
  { s: "p8", t: "l2", r: "定都长安", kind: "capital" }, { s: "p8", t: "p9", r: "曾孙为汉武帝", kind: "related" },
  { s: "p9", t: "e6", r: "派遣张骞", kind: "participant" }, { s: "p9", t: "e7", r: "采纳推行", kind: "participant" }, { s: "p10", t: "e6", r: "主导", kind: "participant" },
  { s: "p10", t: "l4", r: "经敦煌出玉门", kind: "route" }, { s: "p11", t: "e8", r: "著成", kind: "author" }, { s: "p11", t: "p9", r: "仕于其朝", kind: "related" },
  { s: "p12", t: "e9", r: "主导", kind: "participant" }, { s: "p12", t: "l3", r: "供职东汉洛阳", kind: "related" }, { s: "p13", t: "l3", r: "供职东汉洛阳", kind: "related" },
  { s: "p14", t: "e10", r: "战败方统帅", kind: "participant" }, { s: "p15", t: "e10", r: "联军一方", kind: "participant" }, { s: "p17", t: "e10", r: "联军一方", kind: "participant" },
  { s: "p16", t: "p15", r: "辅佐", kind: "related" }, { s: "p16", t: "e10", r: "促成孙刘联盟", kind: "participant" },
  { s: "p14", t: "e11", r: "奠基曹魏", kind: "related" }, { s: "p15", t: "e11", r: "建立蜀汉", kind: "participant" }, { s: "p17", t: "e11", r: "建立东吴", kind: "participant" },
  { s: "p15", t: "l8", r: "定都成都", kind: "capital" }, { s: "p17", t: "l5", r: "定都建业", kind: "capital" },
  { s: "p18", t: "e12", r: "乘兴作序", kind: "author" }, { s: "p19", t: "l5", r: "仕于建康", kind: "related" },
  { s: "p20", t: "e13", r: "主导", kind: "participant" }, { s: "p20", t: "l3", r: "迁都洛阳", kind: "capital" },
  { s: "p21", t: "e15", r: "开创", kind: "participant" }, { s: "p21", t: "l2", r: "定都长安", kind: "capital" },
  { s: "p22", t: "p21", r: "曾为才人", kind: "related" }, { s: "p22", t: "l3", r: "定都神都洛阳", kind: "capital" },
  { s: "p23", t: "e16", r: "主导", kind: "participant" }, { s: "p23", t: "l2", r: "自长安出发", kind: "route" }, { s: "p23", t: "l4", r: "经敦煌西行", kind: "route" },
  { s: "p24", t: "l2", r: "供奉翰林", kind: "related" }, { s: "p25", t: "e18", r: "亲历离乱", kind: "participant" }, { s: "p25", t: "l8", r: "筑草堂于成都", kind: "related" },
  { s: "p24", t: "p25", r: "诗坛双星相交", kind: "related" },
  { s: "p26", t: "e17", r: "主导", kind: "participant" }, { s: "p26", t: "l10", r: "故里扬州", kind: "birthplace" }, { s: "p26", t: "l12", r: "东渡传法", kind: "route" },
  { s: "p27", t: "e19", r: "发明", kind: "participant" },
  { s: "p28", t: "e20", r: "主导", kind: "participant" }, { s: "p30", t: "e20", r: "反对新法", kind: "participant" }, { s: "p28", t: "p30", r: "政见之争", kind: "related" },
  { s: "p30", t: "e21", r: "主编", kind: "author" }, { s: "p30", t: "l3", r: "退居洛阳著史", kind: "related" },
  { s: "p29", t: "l7", r: "两度仕杭", kind: "related" }, { s: "p29", t: "p28", r: "反对新法过急", kind: "related" },
  { s: "p31", t: "e22", r: "主导", kind: "participant" }, { s: "p31", t: "l9", r: "志在收复汴京", kind: "related" },
  { s: "p32", t: "e23", r: "建立", kind: "participant" }, { s: "p33", t: "p32", r: "祖孙", kind: "related" }, { s: "p33", t: "e24", r: "建立元朝", kind: "participant" },
  { s: "p33", t: "l6", r: "定都大都", kind: "capital" }, { s: "p34", t: "e25", r: "主角", kind: "participant" }, { s: "p34", t: "p33", r: "仕元", kind: "related" },
  { s: "p35", t: "e26", r: "建立明朝", kind: "participant" }, { s: "p35", t: "l5", r: "定都应天", kind: "capital" },
  { s: "p36", t: "e27", r: "主导", kind: "participant" }, { s: "p36", t: "l5", r: "自龙江港启航", kind: "route" },
  { s: "p37", t: "e28", r: "悟道", kind: "participant" }, { s: "p38", t: "e29", r: "著成", kind: "author" },
  { s: "p39", t: "e30", r: "主导", kind: "participant" }, { s: "p39", t: "l13", r: "收复并经营", kind: "related" },
  { s: "p40", t: "l13", r: "1683年统一台湾", kind: "related" }, { s: "p40", t: "l6", r: "居京师理政", kind: "related" },
  { s: "p41", t: "e31", r: "著成", kind: "author" }, { s: "p41", t: "l6", r: "居北京西郊", kind: "related" },
  // 事件 × 地点
  { s: "e1", t: "l1", r: "发源邹鲁", kind: "related" }, { s: "e1", t: "l3", r: "盛于周畿", kind: "related" },
  { s: "e2", t: "l14", r: "发生于咸阳", kind: "related" }, { s: "e3", t: "l14", r: "定都咸阳", kind: "capital" }, { s: "e4", t: "l6", r: "北境屏障", kind: "related" },
  { s: "e5", t: "l2", r: "刘邦据关中", kind: "related" }, { s: "e6", t: "l4", r: "出敦煌", kind: "route" }, { s: "e6", t: "l2", r: "自长安启程", kind: "route" },
  { s: "e7", t: "l2", r: "发生于长安", kind: "related" }, { s: "e8", t: "l2", r: "成书长安", kind: "related" }, { s: "e9", t: "l3", r: "献于洛阳", kind: "related" },
  { s: "e10", t: "l11", r: "发生于", kind: "related" }, { s: "e11", t: "l3", r: "曹魏都洛阳", kind: "capital" }, { s: "e11", t: "l8", r: "蜀汉都成都", kind: "capital" },
  { s: "e11", t: "l5", r: "东吴都建业", kind: "capital" }, { s: "e12", t: "l20", r: "雅集于会稽山阴", kind: "related" },
  { s: "e13", t: "l3", r: "迁都洛阳", kind: "capital" }, { s: "e14", t: "l10", r: "运河枢纽", kind: "related" }, { s: "e14", t: "l3", r: "运河中心", kind: "related" },
  { s: "e14", t: "l7", r: "南达余杭", kind: "route" }, { s: "e15", t: "l2", r: "治世长安", kind: "related" },
  { s: "e16", t: "l4", r: "经敦煌", kind: "route" }, { s: "e17", t: "l12", r: "抵达奈良", kind: "route" }, { s: "e17", t: "l10", r: "自扬州启程", kind: "route" },
  { s: "e18", t: "l2", r: "长安陷落", kind: "related" }, { s: "e19", t: "l9", r: "载于汴京刊行", kind: "related" },
  { s: "e20", t: "l9", r: "发生于汴京", kind: "related" }, { s: "e21", t: "l3", r: "成书洛阳", kind: "related" }, { s: "e22", t: "l9", r: "兵指汴京", kind: "related" },
  { s: "e23", t: "l16", r: "后建都哈拉和林", kind: "capital" }, { s: "e24", t: "l6", r: "定都大都", kind: "capital" }, { s: "e25", t: "l6", r: "抵达大都", kind: "route" },
  { s: "e26", t: "l5", r: "建都应天", kind: "capital" }, { s: "e27", t: "l5", r: "船队集结", kind: "related" },
  { s: "e29", t: "l5", r: "首刻于金陵", kind: "related" }, { s: "e30", t: "l13", r: "发生于", kind: "related" }, { s: "e31", t: "l6", r: "创作于北京", kind: "related" },
  // 事件 × 事件
  { s: "e2", t: "e3", r: "奠定基础", kind: "cause" }, { s: "e3", t: "e4", r: "统一后北筑", kind: "result" }, { s: "e3", t: "e5", r: "秦亡引发", kind: "cause" },
  { s: "e5", t: "e7", r: "汉兴而后尊儒", kind: "cause" }, { s: "e6", t: "e16", r: "丝路先声", kind: "related" },
  { s: "e10", t: "e11", r: "奠定格局", kind: "result" },
  { s: "e15", t: "e18", r: "盛极而衰", kind: "related" }, { s: "e20", t: "e21", r: "政争退而著史", kind: "cause" },
  { s: "e23", t: "e24", r: "帝国演进", kind: "result" }, { s: "e24", t: "e25", r: "元兴迎远客", kind: "result" },
  { s: "e24", t: "e26", r: "元亡明兴", kind: "result" }, { s: "e26", t: "e27", r: "国力强盛远航", kind: "cause" },
  { s: "e9", t: "e19", r: "纸与印刷相承", kind: "related" }
];

/* 事件常用别名（问答检索用） */
const EVENT_ALIASES = {
  e1: ["诸子百家"], e2: ["商鞅"], e3: ["统一六国", "秦灭六国"], e4: ["万里长城", "长城"],
  e5: ["楚汉战争", "垓下之围", "鸿门宴"], e6: ["丝绸之路", "凿空"], e7: ["独尊儒术"],
  e8: ["史记"], e9: ["造纸术", "蔡侯纸"], e10: ["赤壁"], e11: ["三国"],
  e12: ["兰亭序", "兰亭集序"], e13: ["孝文帝汉化", "迁都洛阳"], e14: ["大运河", "京杭大运河"],
  e15: ["贞观"], e16: ["西行取经", "唐僧取经"], e17: ["东渡日本"], e18: ["安禄山叛乱"],
  e19: ["活字印刷"], e20: ["熙宁变法", "王安石新法"], e21: ["资治通鉴"], e22: ["郾城大捷", "岳家军"],
  e23: ["蒙古统一"], e24: ["大元"], e25: ["马可波罗来华"], e26: ["明朝开国"],
  e27: ["下西洋", "郑和远航", "宝船"], e28: ["心学", "知行合一"], e29: ["本草纲目"],
  e30: ["收复台湾"], e31: ["红楼梦"]
};
ENTITIES.forEach(e => { if (EVENT_ALIASES[e.id]) e.alias = (e.alias || []).concat(EVENT_ALIASES[e.id]); });
/* ═══ 华夏星河 · 任务A 第1批试产（60 实体 + 配套关系）═══
   人物25（先秦—汉）/ 事件20 / 地点10 / 典籍5（type:"work"）
   用法：将本文件内容追加到 data.js 末尾（EVENT_ALIASES 补丁之后）即可。
   红线：全部带篇名级 source；生卒年不详者省略字段并 note 待考；坐标 15–55N / 70–140E；desc 60–120 字。 */
"use strict";

/* ── 人物 25（p42–p66）── */
ENTITIES.push(
  { id: "p42", type: "person", name: "管仲", alias: ["管夷吾"], tags: ["政治家"], death: -645, lat: 36.80, lng: 118.30, desc: "春秋前期齐国相，名夷吾。辅佐齐桓公整顿内政、通货积财、作内政而寄军令，以尊王攘夷为号召，九合诸侯，使齐国成为春秋首霸。后世托名著作《管子》非其亲撰。", note: "生年待考；《管子》为后世托名汇编。", source: "《史记·管晏列传》" },
  { id: "p43", type: "person", name: "齐桓公", alias: ["姜小白"], tags: ["君主"], death: -643, lat: 36.80, lng: 118.30, desc: "春秋齐国国君，姜姓吕氏，名小白，前685—前643年在位。任用管仲改革内政，以尊王攘夷为号召，前651年葵丘会盟确立霸主地位，为春秋五霸之首。晚年宠信易牙竖刁，死后诸子争位。", note: "生年待考。", source: "《史记·齐太公世家》" },
  { id: "p44", type: "person", name: "晋文公", alias: ["重耳"], tags: ["君主"], birth: -697, death: -628, lat: 35.70, lng: 111.50, desc: "春秋晋国国君，名重耳，前636—前628年在位。因骊姬之乱流亡十九年，历狄齐楚秦诸国，归国即位后整顿内政，前632年城濮之战败楚，践土会盟确立霸业。", source: "《史记·晋世家》" },
  { id: "p45", type: "person", name: "楚庄王", alias: ["熊旅"], tags: ["君主"], death: -591, lat: 30.33, lng: 112.19, desc: "春秋楚国国君，熊氏，名旅（一作侣），前613—前591年在位。即位初三年不鸣，后整顿内政、对外扩张，前597年邲之战败晋，问鼎中原，位列春秋五霸之一。", note: "生年待考；名一作熊侣。", source: "《史记·楚世家》" },
  { id: "p46", type: "person", name: "勾践", alias: ["越王勾践"], tags: ["君主"], death: -465, lat: 30.00, lng: 120.58, desc: "春秋越国国君，前496—前465年在位。夫椒之战为吴所败，入吴为奴三年，归国后卧薪尝胆、生聚教训，任用文种范蠡，前473年灭吴，继而北上徐州会盟诸侯。", note: "生年待考。", source: "《史记·越王勾践世家》" },
  { id: "p47", type: "person", name: "夫差", alias: ["吴王夫差"], tags: ["君主"], death: -473, lat: 31.30, lng: 120.60, desc: "春秋吴国国君，前495—前473年在位。败越于夫椒，不听伍子胥防越之谏，北上黄池会盟与晋争长；后方为越所乘，前473年吴亡，夫差自杀，吴国遂灭。", note: "生年待考。", source: "《史记·吴太伯世家》" },
  { id: "p48", type: "person", name: "伍子胥", alias: ["伍员"], tags: ["将领", "政治家"], death: -484, lat: 31.30, lng: 120.60, desc: "春秋楚人，名员。父兄为楚平王所杀，奔吴佐吴王阖闾，与孙武破楚入郢；夫差时屡谏防越，被赐死，尸盛鸱夷革沉江。江浙端午竞渡亦传为纪念伍子胥。", note: "生年待考；端午纪念伍子胥说属民俗传说。", source: "《史记·伍子胥列传》" },
  { id: "p49", type: "person", name: "范蠡", alias: ["陶朱公"], tags: ["政治家", "商人"], lat: 30.00, lng: 120.58, desc: "春秋越国大夫，字少伯。佐勾践灭吴后功成身退，泛舟五湖，后至陶地经商，十九年三致千金，号陶朱公，后世奉为商贾典范。传说与西施偕隐，属民间故事。", note: "生卒年待考，约活动于公元前5世纪；西施偕隐说为后世传说。活动于春秋末期。", source: "《史记·越王勾践世家》" },
  { id: "p50", type: "person", name: "墨子", alias: ["墨翟"], tags: ["思想家"], birth: -468, death: -376, lat: 35.60, lng: 117.00, desc: "战国初期思想家，墨家学派创始人，主张兼爱、非攻、尚贤、节用、明鬼。曾止楚攻宋，与儒家并称显学，弟子组织严密，赴火蹈刃死不旋踵，著《墨子》。", note: "生卒年为后世推定，待考；里籍有鲁、宋之争。", source: "《史记·孟子荀卿列传》附见" },
  { id: "p51", type: "person", name: "孟子", alias: ["孟轲"], tags: ["思想家"], birth: -372, death: -289, lat: 35.40, lng: 117.00, desc: "战国邹人，名轲，儒家代表，受业于子思之门人。主张性善、仁政、民贵君轻，游说齐梁之君不见用，退而与弟子万章等著《孟子》七篇，宋以后列入四书。", note: "生卒年取通行推定，待考。", source: "《史记·孟子荀卿列传》" },
  { id: "p52", type: "person", name: "庄子", alias: ["庄周"], tags: ["思想家"], birth: -369, death: -286, lat: 34.40, lng: 115.65, desc: "战国宋国蒙人，名周，道家代表。曾为漆园吏，拒楚威王厚币之聘，著《庄子》十余万言，主张齐物逍遥、顺应自然，与老子并称老庄，唐时尊为南华真人。", note: "生卒年为后世推定，待考。", source: "《史记·老子韩非列传》" },
  { id: "p53", type: "person", name: "荀子", alias: ["荀况", "孙卿"], tags: ["思想家"], birth: -313, death: -238, lat: 34.86, lng: 118.07, desc: "战国赵人，名况，时人尊称孙卿，儒家代表。主张性恶、隆礼重法，三为稷下学宫祭酒，后任楚兰陵令，著《荀子》三十二篇，李斯韩非皆出其门下。", note: "生卒年为后世推定，待考。", source: "《史记·孟子荀卿列传》" },
  { id: "p54", type: "person", name: "韩非", alias: ["韩非子"], tags: ["思想家"], birth: -280, death: -233, lat: 34.33, lng: 108.71, desc: "战国韩国公子，法家集大成者。综合商鞅之法、申不害之术、慎到之势，著《韩非子》五十五篇。使秦为李斯所谮，下狱死，秦王政旋悔之。", note: "生年约前280年，待考。", source: "《史记·老子韩非列传》" },
  { id: "p55", type: "person", name: "商鞅", alias: ["公孙鞅", "卫鞅"], tags: ["政治家"], birth: -390, death: -338, lat: 34.33, lng: 108.71, desc: "战国卫人，公孙氏，名鞅。前356年起在秦两度变法：废井田开阡陌、奖军功、行县制、统一度量衡，秦国由此富强。孝公死后被诬谋反，车裂于咸阳。", note: "生年约前390年，待考。", source: "《史记·商君列传》" },
  { id: "p56", type: "person", name: "李悝", alias: [], tags: ["政治家"], birth: -455, death: -395, lat: 34.80, lng: 114.31, desc: "战国魏文侯相，主持变法：尽地力之教、行平籴法以稳粮价、撰《法经》六篇，为战国变法之先声，魏国由此强盛。《法经》已佚，篇目见《晋书·刑法志》追述。", note: "生卒年为后世推定，待考。", source: "《史记·魏世家》" },
  { id: "p57", type: "person", name: "吴起", alias: [], tags: ["将领", "政治家"], death: -381, lat: 30.33, lng: 112.19, desc: "战国卫人，先后仕鲁、魏、楚。在魏练武卒、守西河，与诸侯大战七十六；在楚佐悼王变法，明法审令、裁汰冗官、抚养战斗之士。悼王死，为宗室乱箭所杀。", note: "生年待考。", source: "《史记·孙子吴起列传》" },
  { id: "p58", type: "person", name: "孙膑", alias: [], tags: ["军事家"], lat: 36.80, lng: 118.30, desc: "战国齐人，孙武后裔。为庞涓所害受膑刑，归齐后为田忌军师，桂陵马陵两战败魏，著《孙膑兵法》。1972年银雀山汉简出土，证其与《孙子兵法》并行。", note: "生卒年待考，约活动于公元前4世纪。活动于战国中期。", source: "《史记·孙子吴起列传》" },
  { id: "p59", type: "person", name: "庞涓", alias: [], tags: ["将领"], death: -341, lat: 34.80, lng: 114.31, desc: "战国魏将，与孙膑同师鬼谷子。忌孙膑之才，施以膑刑；桂陵之战为齐所擒（一说），马陵之战中伏，见大树白书庞涓死于此树之下，兵败自杀。", note: "生年待考；桂陵被擒与否史料有异文；鬼谷子师承见后世记载。", source: "《史记·孙子吴起列传》" },
  { id: "p60", type: "person", name: "廉颇", alias: [], tags: ["将领"], lat: 36.60, lng: 114.50, desc: "战国赵将，以勇猛闻于诸侯。长平之战前期坚壁拒秦，后为赵括所代；晚年奔魏适楚，卒于楚。与蔺相如有将相和之事，负荆请罪传为美谈。", note: "生卒年待考，约活动于公元前3世纪。活动于战国晚期。", source: "《史记·廉颇蔺相如列传》" },
  { id: "p61", type: "person", name: "蔺相如", alias: [], tags: ["政治家", "外交家"], lat: 36.60, lng: 114.50, desc: "战国赵臣。完璧归赵、渑池会维护赵国尊严，拜上卿，位在廉颇之右；以国事为重避让廉颇，终成将相和。事迹见《史记》本传，生卒年不详。", note: "生卒年待考。活动于战国晚期。", source: "《史记·廉颇蔺相如列传》" },
  { id: "p62", type: "person", name: "李广", alias: ["飞将军"], tags: ["将领"], death: -119, lat: 34.34, lng: 108.94, desc: "西汉陇西成纪人，历仕文景武三朝，长期守边抗匈奴，号飞将军，匈奴避之数岁。前119年随卫青出漠北，失道被责，引刀自刭，终身未得封侯。", note: "生年待考。", source: "《史记·李将军列传》" },
  { id: "p63", type: "person", name: "卫青", alias: [], tags: ["将领"], death: -106, lat: 34.34, lng: 108.94, desc: "西汉河东平阳人，汉武帝皇后卫子夫之弟。七击匈奴，收复河南地，置朔方郡；前119年漠北之战与霍去病分击单于，官至大司马大将军，封长平侯。", note: "生年待考。", source: "《史记·卫将军骠骑列传》" },
  { id: "p64", type: "person", name: "霍去病", alias: [], tags: ["将领"], birth: -140, death: -117, lat: 34.34, lng: 108.94, desc: "西汉卫青之甥。十八岁为骠姚校尉，两出河西受浑邪王降，前119年漠北之战封狼居胥，官至大司马骠骑将军，封冠军侯，二十四岁卒，武帝为之冢象祁连山。", source: "《史记·卫将军骠骑列传》" },
  { id: "p65", type: "person", name: "董仲舒", alias: [], tags: ["思想家"], birth: -179, death: -104, lat: 34.34, lng: 108.94, desc: "西汉广川人，今文经学大师。武帝时举贤良对策，建议罢黜百家、表章六经，著《春秋繁露》，阐发天人感应与大一体学说，为汉代儒学官方化奠基。", note: "生卒年为通行推定，待考。", source: "《汉书·董仲舒传》" },
  { id: "p66", type: "person", name: "班超", alias: [], tags: ["外交家", "将领"], birth: 32, death: 102, lat: 34.62, lng: 112.45, desc: "东汉扶风安陵人，班固之弟。投笔从戎，73年出使西域，以三十六人定鄯善，经营西域三十一年，复置都护，封定远侯，102年归洛阳卒。", source: "《后汉书·班梁列传》" }
);

/* ── 事件 20（e32–e51）── */
ENTITIES.push(
  { id: "e32", type: "event", name: "牧野之战", category: "军事", year: -1046, lat: 35.30, lng: 113.90, desc: "周武王率联军于牧野击败商纣王军队，商亡周兴，史称武王克商。《尚书·牧誓》载战前誓师之辞，列数纣王听信妇言、不祀先祖等罪。", note: "克商年份取夏商周断代工程前1046年说，另有前1027等说，待考。", source: "《尚书·牧誓》" },
  { id: "e33", type: "event", name: "国人暴动", category: "政治", year: -841, lat: 34.20, lng: 108.80, desc: "西周镐京国人驱逐周厉王，厉王奔彘，召公周公共同行政，史称共和行政。共和元年（前841）为中国历史确切纪年之始，《史记》十二诸侯年表起于此年。", source: "《史记·周本纪》" },
  { id: "e34", type: "event", name: "平王东迁", category: "政治", year: -770, lat: 34.62, lng: 112.45, desc: "犬戎破镐京、杀周幽王于骊山下后，周平王东迁洛邑，东周开始。王室衰微，郑庄公等诸侯渐强，礼乐征伐自诸侯出，历史进入春秋时期。", source: "《史记·周本纪》" },
  { id: "e35", type: "event", name: "葵丘之会", category: "外交", year: -651, lat: 34.82, lng: 115.02, desc: "齐桓公与诸侯会于葵丘，周襄王赐胙，确立齐国霸主地位。盟约含诛不孝、无易树子、无曲防、无遏籴等条款，为春秋霸政之典型，齐桓公霸业于此达到顶峰。", note: "葵丘地望有今河南兰考、民权等说，待考。", source: "《史记·齐太公世家》" },
  { id: "e36", type: "event", name: "城濮之战", category: "军事", year: -632, lat: 35.56, lng: 115.51, desc: "晋楚争霸关键战役。晋文公退避三舍以报楚王旧惠，诱楚军深入，于城濮大败楚师，子玉自杀。晋随后践土会盟，周襄王策命晋侯为侯伯。", source: "《左传·僖公二十八年》" },
  { id: "e37", type: "event", name: "弭兵之会", category: "外交", year: -546, lat: 34.40, lng: 115.65, desc: "宋国向戌斡旋，晋楚等十四国于宋都会盟，约定晋楚共为霸主、小国两属纳贡，中原战事暂息数十年。弭兵后中原战事减少，各国卿大夫势力渐张，政在家门。", source: "《左传·襄公二十七年》" },
  { id: "e38", type: "event", name: "三家分晋", category: "政治", year: -403, lat: 34.62, lng: 112.45, desc: "周威烈王正式册命韩赵魏三家为诸侯，晋国名存实亡。《资治通鉴》以此开篇，司马光视为礼制崩坏之标志，后世多以此为战国时代开端。", source: "《资治通鉴·周纪一》" },
  { id: "e39", type: "event", name: "桂陵之战", category: "军事", year: -354, lat: 35.20, lng: 114.70, desc: "魏围赵都邯郸，齐以田忌为将、孙膑为军师救赵，直趋大梁批亢捣虚，于桂陵截击魏军获胜。围魏救赵之典出于此，为战国经典战例，孙膑由此名显天下。", note: "桂陵地望有今河南长垣、山东菏泽等说，待考。", source: "《史记·孙子吴起列传》" },
  { id: "e40", type: "event", name: "马陵之战", category: "军事", year: -341, lat: 34.60, lng: 118.35, desc: "魏攻韩，齐救韩，孙膑减灶诱敌，示怯以骄魏军。庞涓轻骑追至马陵，道狭阻隘，齐军万弩俱发，魏军大败，庞涓自杀，太子申被俘，魏国霸势衰落。", note: "马陵地望有今山东郯城、河南范县等说，待考。", source: "《史记·孙子吴起列传》" },
  { id: "e41", type: "event", name: "长平之战", category: "军事", year: -260, lat: 35.80, lng: 112.90, desc: "秦赵决战于长平。赵以赵括代廉颇，秦白起佯败诱敌、断其粮道，赵军四十六日不得食，四十余万降后被坑杀。赵国元气大伤，东方六国再无力抗秦。", note: "坑杀卒数见《史记》，学界对数字与性质有讨论。", source: "《史记·白起王翦列传》" },
  { id: "e42", type: "event", name: "焚书坑儒", category: "文化", year: -213, startYear: -213, endYear: -212, lat: 34.33, lng: 108.71, desc: "前213年采纳李斯议，焚民间诗书百家语，医药卜筮种树之书不去；前212年因方士诽谤案，坑杀四百六十余人于咸阳，史称焚书坑儒。", note: "所坑为方士抑或儒生，历代有争议，详见本纪原文。", source: "《史记·秦始皇本纪》" },
  { id: "e43", type: "event", name: "大泽乡起义", category: "军事", year: -209, lat: 33.60, lng: 116.98, desc: "陈胜吴广等九百戍卒遇雨失期，于蕲县大泽乡揭竿而起，诈称公子扶苏项燕，号张楚。各地响应，为秦末民变之开端，陈胜后为王，六月而败。", source: "《史记·陈涉世家》" },
  { id: "e44", type: "event", name: "巨鹿之战", category: "军事", year: -207, lat: 37.06, lng: 115.03, desc: "项羽率楚军渡河救赵，破釜沉舟，持三日粮，九战九捷，大破秦军主力章邯王离部，虏王离。诸侯将膝行而前，莫敢仰视，项羽由是始为诸侯上将军。", source: "《史记·项羽本纪》" },
  { id: "e45", type: "event", name: "白登之围", category: "军事", year: -200, lat: 40.09, lng: 113.30, desc: "汉高祖刘邦北击韩王信与匈奴，被冒顿单于四十万骑围于平城白登山七日，用陈平计厚遗阏氏解围。汉初国力未复，遂行和亲之策，岁奉匈奴絮缯酒米。", source: "《史记·匈奴列传》" },
  { id: "e46", type: "event", name: "七国之乱", category: "军事", year: -154, lat: 34.40, lng: 115.65, desc: "吴王刘濞联合楚赵等七国，以诛晁错为名起兵。汉景帝遣周亚夫坚壁昌邑、断吴粮道，三月而定。诸侯王势力由此削弱，为武帝推恩令铺路。", source: "《史记·吴王濞列传》" },
  { id: "e47", type: "event", name: "漠北之战", category: "军事", year: -119, lat: 47.00, lng: 105.00, desc: "卫青霍去病各率五万骑分击匈奴。卫青当单于主力，斩捕万九千级；霍去病出代郡，封狼居胥、禅姑衍。匈奴远遁，漠南无王庭，汉匈战争格局由此改变。", source: "《史记·卫将军骠骑列传》" },
  { id: "e48", type: "event", name: "盐铁会议", category: "政治", year: -81, lat: 34.34, lng: 108.94, desc: "汉昭帝时召集贤良文学六十余人，与御史大夫桑弘羊辩论盐铁官营、酒类专卖、均输平准与对匈奴政策。桓宽整理为《盐铁论》六十篇。", source: "《盐铁论·本议》" },
  { id: "e49", type: "event", name: "王莽改制", category: "政治", year: 9, startYear: 9, endYear: 23, lat: 34.34, lng: 108.94, desc: "王莽代汉建新，推行王田、私属、五均六筦、币制改革，托古改制而政令烦苛，加以灾荒与边衅，绿林赤眉起兵。23年昆阳之战新军主力覆灭，新亡。", source: "《汉书·王莽传》" },
  { id: "e50", type: "event", name: "黄巾起义", category: "军事", year: 184, lat: 37.06, lng: 115.03, desc: "张角以太平道组织徒众十余年，口号苍天已死黄天当立，三十六方同日而起。东汉朝廷解除党禁、发兵镇压，州郡由此拥兵自重，开启汉末割据。", source: "《后汉书·皇甫嵩朱俊列传》" },
  { id: "e51", type: "event", name: "官渡之战", category: "军事", year: 200, lat: 34.72, lng: 114.00, desc: "曹操与袁绍相持于官渡，兵少粮尽。曹操用许攸计袭烧乌巢粮屯，袁军崩溃，斩首七万余级。以少胜多，奠定统一北方之基。袁绍两年后病死，诸子内讧。", source: "《三国志·魏书·武帝纪》" }
);

/* ── 地点 10（l17–l26）── */
ENTITIES.push(
  { id: "l17", type: "place", name: "临淄", lat: 36.80, lng: 118.30, desc: "齐国都城，在今山东淄博临淄区。春秋战国时东方大都会，稷下学宫所在，战国时号称七万户、车毂击人肩摩。齐亡后为秦临淄郡治，汉初为齐国都。", source: "《史记·齐太公世家》" },
  { id: "l18", type: "place", name: "郢", alias: ["纪南城"], lat: 30.33, lng: 112.19, desc: "楚国都城，在今湖北荆州纪南城。楚文王至顷襄王前期都此四百余年，前278年秦将白起拔郢，楚东迁于陈。屈原《哀郢》即为此事而作。", source: "《史记·楚世家》" },
  { id: "l19", type: "place", name: "姑苏", alias: ["吴都"], lat: 31.30, lng: 120.60, desc: "吴国都城，在今江苏苏州。阖闾时伍子胥相土尝水所筑，夫差增修馆娃宫响屧廊；前473年越灭吴，城毁。后世苏州城址沿用至今，为吴文化发源地。", source: "《史记·吴太伯世家》" },
  { id: "l20", type: "place", name: "会稽", lat: 30.00, lng: 120.58, desc: "越国都城，在今浙江绍兴。勾践卧薪尝胆之地，范蠡筑城；灭吴后北上争霸。秦始皇三十七年南巡至此，祭大禹，刻石颂德，会稽之名沿用至今。", source: "《史记·越王勾践世家》" },
  { id: "l21", type: "place", name: "大梁", lat: 34.80, lng: 114.31, desc: "魏国都城，在今河南开封。魏惠王三十一年迁都于此，开鸿沟、引河水，兴水利，战国时中原水陆都会。前225年秦将王贲引河灌城，魏亡。", source: "《史记·魏世家》" },
  { id: "l22", type: "place", name: "新田", alias: ["侯马"], lat: 35.70, lng: 111.50, desc: "晋国晚期都城，在今山西侯马。前585年晋景公迁都于此，称新田。侯马铸铜遗址与盟书出土于此，为研究晋国晚期手工业与盟誓制度之要地。", source: "《左传·成公六年》" },
  { id: "l23", type: "place", name: "镐京", lat: 34.20, lng: 108.80, desc: "西周都城，在今陕西西安沣河东岸。武王所营，与丰京并称丰镐，为西周政治中心二百余年；前771年犬戎之乱、幽王被杀后废弃，平王东迁洛邑。", source: "《史记·周本纪》" },
  { id: "l24", type: "place", name: "朝歌", lat: 35.60, lng: 114.20, desc: "商末都城，在今河南淇县。帝乙帝辛所都，牧野之战后商亡。《封神演义》故事多依托此地，然小说情节为明代文学创作，非商周史实。", note: "《封神演义》情节为明代小说，非商周史实。", source: "《史记·殷本纪》" },
  { id: "l25", type: "place", name: "睢阳", alias: ["商丘"], lat: 34.40, lng: 115.65, desc: "宋国都城，在今河南商丘。微子启受封于此，弭兵之会所在；西汉为梁国都，七国之乱时梁孝王坚守睢阳拒吴楚，为周亚夫断粮道争取时间。", source: "《史记·宋微子世家》" },
  { id: "l26", type: "place", name: "高平", alias: ["长平"], lat: 35.80, lng: 112.90, desc: "长平之战古战场，在今山西高平。前260年秦赵决战之地，丹河两岸今存尸骨坑、骷髅山、箭头村等遗迹，1995年发掘一号坑出土大量人骨。", source: "《史记·白起王翦列传》" }
);

/* ── 典籍 5（w1–w5，type:"work"）── */
ENTITIES.push(
  { id: "w1", type: "work", name: "《诗经》", dynasty: "西周—春秋", lat: 34.62, lng: 112.45, desc: "中国最早的诗歌总集，收西周初至春秋中叶诗三百零五篇，分风、雅、颂，赋比兴为六义之三。汉代尊为儒家五经之一，毛亨毛苌传本行世。", note: "结集过程与孔子删诗说存疑，见《史记·孔子世家》及后世辨析。", source: "《汉书·艺文志》" },
  { id: "w2", type: "work", name: "《尚书》", dynasty: "先秦", lat: 34.62, lng: 112.45, desc: "上古政事文献汇编，含虞夏商周书，为儒家五经之一。秦火后济南伏生传今文二十八篇；武帝时鲁恭王坏孔子壁得古文，东晋梅赜献本后世疑伪。", note: "东晋梅赜所献古文尚书及孔传，宋以来疑为伪作，称伪古文尚书。", source: "《汉书·艺文志》" },
  { id: "w3", type: "work", name: "《左传》", dynasty: "战国", lat: 35.60, lng: 117.00, desc: "编年体史书，起鲁隐公元年迄鲁哀公二十七年，详载春秋列国史事、战争与辞令，为《春秋》三传之一。旧题左丘明作，成书约战国早期。", note: "作者旧题左丘明，成书年代约战国早期，均有争议。", source: "《汉书·艺文志》" },
  { id: "w4", type: "work", name: "《孙子兵法》", dynasty: "春秋", year: -500, lat: 31.30, lng: 120.60, desc: "兵家经典十三篇，论始计、作战、谋攻、军形、兵势、虚实等，提出知彼知己百战不殆、不战而屈人之兵。1972年银雀山汉简本出土。", note: "成书年代有春秋末与战国中之争，传统归于孙武。", source: "《汉书·艺文志》" },
  { id: "w5", type: "work", name: "《离骚》", dynasty: "战国", lat: 30.33, lng: 112.19, desc: "屈原代表作，楚辞体长篇抒情诗，三百七十三句，自述身世、政治理想与遭谗去国之痛，香草美人之喻影响后世文学，为《楚辞》首篇。", note: "作年与作地不详，旧说作于怀王时见疏之后。", source: "《史记·屈原贾生列传》" }
);

/* ── 配套关系（91条，保证无孤立节点）── */

/* V46 补充历史节点：概述性教学条目；具体纪年与解释请参照教材及史料。 */
ENTITIES.push(
  { id: "e73", type: "event", name: "夏朝建立（传统纪年）", category: "政治", year: -2070, lat: 34.50, lng: 113.60, desc: "传统文献将夏列为早期王朝；其年代与考古文化对应关系仍有讨论。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e74", type: "event", name: "商朝建立（传统纪年）", category: "政治", year: -1600, lat: 35.40, lng: 114.30, desc: "商代国家形态、甲骨文与青铜文明发展；具体起始年代存在不同研究方案。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e75", type: "event", name: "盘庚迁殷（约）", category: "政治", year: -1300, lat: 36.10, lng: 114.30, desc: "商王盘庚迁都殷，殷墟考古为晚商研究提供重要材料。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e76", type: "event", name: "西周灭商", category: "军事", year: -1046, lat: 35.00, lng: 112.70, desc: "周武王克商，西周建立；年代采用通行纪年。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e77", type: "event", name: "平王东迁", category: "政治", year: -770, lat: 34.70, lng: 112.50, desc: "周平王迁都洛邑，东周开始，王室权威逐渐衰弱。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e78", type: "event", name: "秦灭六国完成统一", category: "政治", year: -221, lat: 34.30, lng: 108.70, desc: "秦完成统一，建立中央集权国家。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e79", type: "event", name: "楚汉战争结束", category: "军事", year: -202, lat: 34.30, lng: 108.90, desc: "刘邦击败项羽，西汉政权建立。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e80", type: "event", name: "王莽改制", category: "政治", year: 9, lat: 34.30, lng: 108.90, desc: "新朝推行多项制度改革，社会矛盾与政治危机持续。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e81", type: "event", name: "黄巾起义", category: "军事", year: 184, lat: 34.80, lng: 114.30, desc: "东汉末年大规模民变，推动地方军事力量崛起。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e82", type: "event", name: "官渡之战", category: "军事", year: 200, lat: 35.90, lng: 115.00, desc: "曹操与袁绍争夺北方的重要战役。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e83", type: "event", name: "西晋统一", category: "政治", year: 280, lat: 34.70, lng: 112.50, desc: "西晋灭孙吴，短暂完成统一。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e84", type: "event", name: "淝水之战", category: "军事", year: 383, lat: 32.00, lng: 118.80, desc: "东晋与前秦之间的重要战役，影响南北政治格局。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e85", type: "event", name: "北魏迁都洛阳", category: "政治", year: 494, lat: 34.60, lng: 112.40, desc: "孝文帝迁都并推行改革，推动北方民族交融。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e86", type: "event", name: "隋朝建立", category: "政治", year: 581, lat: 34.30, lng: 108.90, desc: "杨坚代周建隋，随后完成南北统一。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e87", type: "event", name: "唐朝建立", category: "政治", year: 618, lat: 34.30, lng: 108.90, desc: "李渊建立唐朝，定都长安。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e88", type: "event", name: "开元盛世", category: "政治", year: 713, lat: 34.30, lng: 108.90, desc: "唐玄宗前期政治经济发展达到高峰。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e89", type: "event", name: "黄巢起义", category: "军事", year: 875, lat: 34.80, lng: 114.30, desc: "唐末大规模农民战争，加速唐朝统治危机。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e90", type: "event", name: "陈桥兵变与北宋建立", category: "政治", year: 960, lat: 34.80, lng: 114.30, desc: "赵匡胤建立宋朝，开启北宋时期。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e91", type: "event", name: "澶渊之盟", category: "外交", year: 1005, lat: 38.90, lng: 115.90, desc: "宋辽达成和议，形成长期对峙与交往格局。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e92", type: "event", name: "靖康之变", category: "军事", year: 1127, lat: 34.80, lng: 114.30, desc: "金军攻陷东京，北宋灭亡，宋室南迁。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e93", type: "event", name: "蒙古统一诸部", category: "政治", year: 1206, lat: 47.90, lng: 106.90, desc: "铁木真被推举为成吉思汗，蒙古帝国兴起。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e94", type: "event", name: "元朝定国号", category: "政治", year: 1271, lat: 39.90, lng: 116.40, desc: "忽必烈定国号大元，1279年完成对南宋的征服。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e95", type: "event", name: "明朝建立", category: "政治", year: 1368, lat: 32.10, lng: 118.80, desc: "朱元璋在应天府称帝，建立明朝。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e96", type: "event", name: "郑和首次下西洋", category: "交流", year: 1405, lat: 32.10, lng: 118.80, desc: "明代大型远洋航行，促进海上交通与区域交往。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e97", type: "event", name: "清军入关", category: "政治", year: 1644, lat: 39.90, lng: 116.40, desc: "明清鼎革的重要节点，清朝此后逐步建立全国统治。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e98", type: "event", name: "康熙统一台湾", category: "军事", year: 1683, lat: 25.00, lng: 121.50, desc: "清军收复台湾，台湾纳入清朝版图治理。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e99", type: "event", name: "鸦片战争", category: "战争", year: 1840, lat: 22.80, lng: 113.60, desc: "战争及其后条约体系深刻改变中国近代历史进程。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e100", type: "event", name: "戊戌变法", category: "政治", year: 1898, lat: 39.90, lng: 116.40, desc: "晚清改革运动，推动近代制度与思想讨论。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e101", type: "event", name: "五四运动", category: "社会", year: 1919, lat: 39.90, lng: 116.40, desc: "新文化运动与爱国运动的重要节点。", source: "统编版历史教材相关单元；需结合史料进一步核验" },
  { id: "e102", type: "event", name: "中华人民共和国成立", category: "政治", year: 1949, lat: 39.90, lng: 116.40, desc: "中华人民共和国成立，现代中国历史进入新阶段。", source: "统编版历史教材相关单元；需结合史料进一步核验" }
);

RELATIONS.push(
  { s: "p42", t: "p43", r: "辅佐", kind: "participant" }, { s: "p42", t: "l17", r: "任职于临淄", kind: "related" }, { s: "p42", t: "e35", r: "改革致霸", kind: "cause" },
  { s: "p43", t: "e35", r: "主导会盟", kind: "participant" }, { s: "p43", t: "l17", r: "定都临淄", kind: "capital" },
  { s: "p44", t: "e36", r: "主导", kind: "participant" }, { s: "p44", t: "l22", r: "定都新田", kind: "capital" },
  { s: "p45", t: "l18", r: "定都郢", kind: "capital" },
  { s: "p46", t: "p47", r: "灭吴对手", kind: "related" }, { s: "p46", t: "l20", r: "定都会稽", kind: "capital" },
  { s: "p47", t: "l19", r: "定都姑苏", kind: "capital" },
  { s: "p48", t: "p47", r: "谏防越被赐死", kind: "related" }, { s: "p48", t: "l19", r: "任职于吴", kind: "related" }, { s: "p48", t: "l18", r: "奔吴前为楚人", kind: "related" },
  { s: "p49", t: "p46", r: "辅佐灭吴", kind: "participant" }, { s: "p49", t: "l20", r: "活动于越", kind: "related" },
  { s: "p50", t: "e1", r: "开创墨家", kind: "participant" }, { s: "p50", t: "l1", r: "鲁人（里籍待考）", kind: "related" },
  { s: "p51", t: "e1", r: "儒家代表", kind: "participant" }, { s: "p51", t: "p1", r: "承孔子之学", kind: "related" },
  { s: "p52", t: "p2", r: "承老子之学", kind: "related" }, { s: "p52", t: "e1", r: "道家代表", kind: "participant" },
  { s: "p53", t: "e1", r: "儒家代表", kind: "participant" }, { s: "p53", t: "p54", r: "师", kind: "related" }, { s: "p53", t: "p6", r: "师", kind: "related" },
  { s: "p54", t: "p6", r: "同门相忌", kind: "related" }, { s: "p54", t: "e1", r: "法家集大成", kind: "participant" },
  { s: "p55", t: "e2", r: "主导变法", kind: "participant" }, { s: "p55", t: "l14", r: "任职于咸阳", kind: "related" },
  { s: "p56", t: "l21", r: "任职大梁", kind: "related" }, { s: "p56", t: "e2", r: "变法先声", kind: "related" },
  { s: "p57", t: "l18", r: "仕楚变法", kind: "related" }, { s: "p57", t: "l21", r: "先仕魏守西河", kind: "related" },
  { s: "p58", t: "e39", r: "主导", kind: "participant" }, { s: "p58", t: "e40", r: "主导", kind: "participant" }, { s: "p58", t: "p59", r: "同门对手", kind: "related" }, { s: "p58", t: "l17", r: "仕齐", kind: "related" },
  { s: "p59", t: "e40", r: "战死", kind: "participant" }, { s: "p59", t: "l21", r: "仕魏", kind: "related" },
  { s: "p60", t: "e41", r: "前期守将", kind: "participant" }, { s: "p60", t: "l15", r: "任职邯郸", kind: "related" }, { s: "p60", t: "p61", r: "将相和", kind: "related" },
  { s: "p61", t: "l15", r: "任职邯郸", kind: "related" },
  { s: "p62", t: "e47", r: "参与失道", kind: "participant" }, { s: "p62", t: "l2", r: "任职长安", kind: "related" }, { s: "p62", t: "p63", r: "隶属", kind: "related" },
  { s: "p63", t: "e47", r: "主导", kind: "participant" }, { s: "p63", t: "l2", r: "任职长安", kind: "related" },
  { s: "p64", t: "e47", r: "主导封狼居胥", kind: "participant" }, { s: "p64", t: "p63", r: "甥舅", kind: "related" }, { s: "p64", t: "l2", r: "任职长安", kind: "related" },
  { s: "p65", t: "e7", r: "建议独尊儒术", kind: "participant" }, { s: "p65", t: "p9", r: "贤良对策", kind: "related" }, { s: "p65", t: "l2", r: "任职长安", kind: "related" },
  { s: "p66", t: "e6", r: "承通西域之业", kind: "related" }, { s: "p66", t: "l3", r: "卒于洛阳", kind: "related" }, { s: "p66", t: "l4", r: "经营西域经敦煌", kind: "route" },
  { s: "e32", t: "l24", r: "发生于朝歌郊", kind: "related" },
  { s: "e33", t: "l23", r: "发生于镐京", kind: "related" },
  { s: "e34", t: "l3", r: "迁都洛邑", kind: "capital" }, { s: "e34", t: "l23", r: "弃镐京", kind: "related" },
  { s: "e35", t: "l17", r: "齐国主盟", kind: "related" },
  { s: "e36", t: "l22", r: "晋师自新田出", kind: "related" },
  { s: "e37", t: "l25", r: "会于宋都", kind: "related" },
  { s: "e38", t: "l3", r: "周王册命", kind: "related" }, { s: "e38", t: "l22", r: "晋室衰微", kind: "related" },
  { s: "e39", t: "l21", r: "魏围赵齐救", kind: "related" },
  { s: "e40", t: "l21", r: "魏军自梁出", kind: "related" },
  { s: "e41", t: "l26", r: "发生于长平", kind: "related" },
  { s: "e42", t: "l14", r: "发生于咸阳", kind: "related" }, { s: "e42", t: "p6", r: "李斯建议焚书", kind: "participant" },
  { s: "e43", t: "e44", r: "秦末战事相承", kind: "related" },
  { s: "e44", t: "p7", r: "项羽主导", kind: "participant" },
  { s: "e45", t: "p8", r: "刘邦被围", kind: "participant" },
  { s: "e46", t: "l25", r: "主战场睢阳", kind: "related" },
  { s: "e47", t: "l2", r: "自长安出师", kind: "related" },
  { s: "e48", t: "l2", r: "会议于长安", kind: "related" },
  { s: "e49", t: "l2", r: "改制于长安", kind: "related" },
  { s: "e50", t: "e11", r: "汉末乱局启三国", kind: "cause" },
  { s: "e51", t: "p14", r: "曹操主导", kind: "participant" }, { s: "e51", t: "e10", r: "北方既定而后赤壁", kind: "cause" },
  { s: "w1", t: "p1", r: "删诗说（存疑）", kind: "related" }, { s: "w1", t: "e1", r: "百家思想之源", kind: "related" },
  { s: "w2", t: "e32", r: "载牧誓", kind: "related" }, { s: "w2", t: "e1", r: "儒家经典", kind: "related" },
  { s: "w3", t: "e36", r: "详载城濮之战", kind: "related" }, { s: "w3", t: "e37", r: "详载弭兵之会", kind: "related" },
  { s: "w4", t: "p3", r: "著成", kind: "author" }, { s: "w4", t: "e1", r: "兵家经典", kind: "related" },
  { s: "w5", t: "p4", r: "著成", kind: "author" }, { s: "w5", t: "l18", r: "楚辞兴于郢", kind: "related" }
);

/* 检索别名修正：避免“商鞅”同时命中人物与事件别名（事件仍可由“商鞅变法”命中） */
(function () {
  const e = ENTITIES.find(x => x.id === "e2");
  if (e && e.alias) e.alias = e.alias.filter(a => a !== "商鞅");
})();
/* ═══ 任务C 锚点事件增量（e52–e72，21条）：补齐每朝代≥4事件 ═══
   追加到 data.js 末尾。红线同任务A：篇名级 source、desc 60–120字、存疑入 note。 */
"use strict";

ENTITIES.push(
  { id: "e52", type: "event", name: "周公摄政分封", category: "政治", year: -1042, lat: 34.20, lng: 108.80, desc: "武王卒后成王年幼，周公旦摄政，平武庚与三监之乱，封建亲戚与功臣，立宗法礼乐，营东都洛邑，奠定西周制度格局。", note: "摄政起始年为约数，待考。", source: "《史记·周本纪》" },
  { id: "e53", type: "event", name: "宣王中兴", category: "政治", year: -827, lat: 34.20, lng: 108.80, desc: "国人暴动与共和行政后，周宣王即位，修政法祖，北伐猃狁、南征荆楚，史称宣王中兴；晚年千亩之战失利，国力复衰。", source: "《史记·周本纪》" },
  { id: "e54", type: "event", name: "永嘉之乱", category: "军事", year: 311, lat: 34.62, lng: 112.45, desc: "匈奴汉国刘聪军攻破洛阳，俘晋怀帝，杀官民三万余人，史称永嘉之乱；北方士族民众大规模南迁，中原残破。", source: "《晋书·怀帝纪》" },
  { id: "e55", type: "event", name: "东晋建立", category: "政治", year: 317, lat: 32.06, lng: 118.80, desc: "琅琊王司马睿在建康称帝，延续晋祚，史称东晋；王导主政、王敦掌兵，时称王与马共天下，北来侨姓与江南土著共立江左。", source: "《晋书·元帝纪》" },
  { id: "e56", type: "event", name: "淝水之战", category: "军事", year: 383, lat: 32.58, lng: 116.79, desc: "前秦苻坚率大军南下，东晋谢玄以八万北府兵破之于淝水；秦军风声鹤唳、草木皆兵，北方复陷分裂，南北对峙延续。", source: "《晋书·谢安传》" },
  { id: "e57", type: "event", name: "陶渊明归隐", category: "文化", year: 405, lat: 29.70, lng: 116.00, desc: "陶渊明任彭泽令八十余日，不为五斗米折腰，辞官归浔阳田园，作归去来兮辞与饮酒诗，开创田园诗派，采菊东篱下悠然见南山。", note: "归隐年份取通行说法405年。", source: "《晋书·陶潜传》" },
  { id: "e58", type: "event", name: "刘宋建立", category: "政治", year: 420, lat: 32.06, lng: 118.80, desc: "刘裕代晋恭帝自立，国号宋，史称刘宋，南朝宋齐梁陈之始；元嘉年间整顿吏治、劝课农桑，江南经济文化发展，史称元嘉之治。", source: "《宋书·武帝纪》" },
  { id: "e59", type: "event", name: "侯景之乱", category: "军事", year: 548, lat: 32.06, lng: 118.80, desc: "降将侯景举兵叛梁，围建康台城，梁武帝饿死台城；江南经济遭毁灭性破坏，士族门阀受重创，南朝自此衰于北朝。", source: "《梁书·侯景传》" },
  { id: "e60", type: "event", name: "北齐建立", category: "政治", year: 550, lat: 36.33, lng: 114.20, desc: "高洋代东魏孝静帝自立，国号齐，史称北齐，都邺；北朝分裂为齐周对峙，后北周灭齐，杨坚复代周建隋，北方重归一统。", source: "《北齐书·文宣帝纪》" },
  { id: "e61", type: "event", name: "隋灭陈统一", category: "政治", year: 589, lat: 32.06, lng: 118.80, desc: "隋军渡江克建康，俘陈后主，陈亡；自西晋永嘉以来近三百年南北分裂结束，隋统一全国，为隋唐盛世奠基。", source: "《隋书·文帝纪》" },
  { id: "e62", type: "event", name: "进士科创立", category: "文化", year: 605, lat: 34.34, lng: 108.94, desc: "隋炀帝设进士科，以试策取士，科举制度正式确立；取代九品中正制，寒门得以入仕，此后沿用一千三百年至清末。", note: "科举起源有隋文帝、隋炀帝诸说，进士科创立年为约数。", source: "《通典·选举典》" },
  { id: "e63", type: "event", name: "隋末民变", category: "军事", year: 611, lat: 36.70, lng: 117.70, desc: "王薄于山东长白山首举义旗，作无向辽东浪死歌；隋末民变遍于天下，窦建德、李密、杜伏威等部继起，隋廷土崩瓦解。", source: "《隋书·炀帝纪》" },
  { id: "e64", type: "event", name: "夷陵之战", category: "军事", year: 222, lat: 30.69, lng: 111.29, desc: "刘备为报关羽之仇东征孙吴，陆逊坚守不战，待蜀军疲怠，火攻连营七百里；刘备败退白帝城，蜀吴复盟抗魏。", source: "《三国志·吴书·陆逊传》" },
  { id: "e65", type: "event", name: "诸葛亮南征", category: "军事", year: 225, lat: 25.49, lng: 103.80, desc: "诸葛亮率军南中，以攻心为上平定叛乱，稳定蜀汉后方，获取军资；七擒孟获故事出自后世史注与小说渲染。", note: "七擒七纵见《汉晋春秋》及《三国演义》，性质待考。", source: "《三国志·蜀书·诸葛亮传》" },
  { id: "e66", type: "event", name: "诸葛亮北伐", category: "军事", year: 228, startYear: 228, endYear: 234, lat: 34.34, lng: 108.94, desc: "诸葛亮自汉中北伐曹魏，前后五次、历时七年；首出祁山失街亭而退，234年病逝五丈原，蜀汉攻势遂止。", note: "小说六出祁山为艺术概括，史实北伐五次。", source: "《三国志·蜀书·诸葛亮传》" },
  { id: "e67", type: "event", name: "崖山之战", category: "军事", year: 1279, lat: 22.22, lng: 113.09, desc: "元军水师攻宋最后据点崖山，宋军溃败，陆秀夫负幼帝赵昺投海，军民从死者十余万；宋亡，元统一全国。", source: "《宋史·陆秀夫传》" },
  { id: "e68", type: "event", name: "授时历成", category: "科技", year: 1280, lat: 39.90, lng: 116.40, desc: "郭守敬、王恂等编成授时历，定回归年365.2425日，与现行公历相同而早三百年；制简仪、立观星台，测验四海。", source: "《元史·郭守敬传》" },
  { id: "e69", type: "event", name: "平定三藩", category: "军事", year: 1681, lat: 25.04, lng: 102.71, desc: "吴三桂、尚可喜、耿精忠三藩叛乱，康熙帝调度八年，1681年清军克昆明，吴世璠自杀，乱平，中央集权巩固。", source: "《清史稿·吴三桂传》" },
  { id: "e70", type: "event", name: "四库全书成", category: "文化", year: 1782, lat: 39.90, lng: 116.40, desc: "乾隆朝纂修四库全书，收书三千四百余种、七万九千余卷，分经史子集四部，缮七阁藏之；修书同时禁毁书籍甚多。", note: "成书年份取首部缮成之1782年通行说法。", source: "《清史稿·艺文志》" },
  { id: "e71", type: "event", name: "鸦片战争", category: "军事", year: 1840, startYear: 1840, endYear: 1842, lat: 22.80, lng: 113.60, desc: "英国以林则徐虎门销烟为借口发动侵华战争，清政府战败，签南京条约，割地赔款、五口通商，中国开始沦为半殖民地半封建社会。", source: "《清史稿·宣宗本纪》" },
  { id: "e72", type: "event", name: "辛亥革命", category: "政治", year: 1911, lat: 30.55, lng: 114.31, desc: "武昌起义成功，各省响应独立；1912年孙中山就任临时大总统于南京，清帝退位，两千余年帝制终结，亚洲第一个共和国建立。", source: "《清史稿·宣统皇帝本纪》" }
);

RELATIONS.push(
  { s: "e52", t: "l23", r: "摄政于镐京", kind: "related" }, { s: "e52", t: "e32", r: "克商后建制", kind: "cause" },
  { s: "e53", t: "l23", r: "中兴于镐京", kind: "related" }, { s: "e53", t: "e33", r: "暴动后复位", kind: "cause" },
  { s: "e54", t: "l3", r: "洛阳陷落", kind: "related" }, { s: "e54", t: "e55", r: "永嘉南渡", kind: "cause" },
  { s: "e55", t: "l5", r: "定都建康", kind: "capital" },
  { s: "e56", t: "e55", r: "东晋御前秦", kind: "related" },
  { s: "e57", t: "e55", r: "东晋末年", kind: "related" },
  { s: "e58", t: "l5", r: "定都建康", kind: "capital" }, { s: "e58", t: "e55", r: "刘裕代晋", kind: "result" },
  { s: "e59", t: "l5", r: "台城之围", kind: "related" }, { s: "e59", t: "e58", r: "南朝由盛转衰", kind: "related" },
  { s: "e60", t: "l15", r: "都邺（近邯郸）", kind: "related" },
  { s: "e61", t: "l5", r: "克建康", kind: "related" }, { s: "e61", t: "e14", r: "运河助统一", kind: "related" },
  { s: "e62", t: "l2", r: "创制于大兴", kind: "related" }, { s: "e62", t: "e7", r: "选士制度相承", kind: "related" },
  { s: "e63", t: "e14", r: "滥用民力激变", kind: "cause" },
  { s: "e64", t: "p15", r: "刘备东征", kind: "participant" }, { s: "e64", t: "p17", r: "孙吴陆逊破蜀", kind: "participant" },
  { s: "e65", t: "p16", r: "主导", kind: "participant" },
  { s: "e66", t: "p16", r: "主导", kind: "participant" }, { s: "e66", t: "e65", r: "先南征后北伐", kind: "related" },
  { s: "e67", t: "e24", r: "元灭宋统一", kind: "result" },
  { s: "e68", t: "l6", r: "司天于大都", kind: "related" }, { s: "e68", t: "p33", r: "世祖朝颁行", kind: "related" },
  { s: "e69", t: "p40", r: "康熙主导", kind: "participant" }, { s: "e69", t: "e30", r: "平台后靖藩", kind: "related" },
  { s: "e70", t: "l6", r: "纂修于京师", kind: "related" },
  { s: "e71", t: "e72", r: "民族危机激革命", kind: "cause" },
  { s: "e72", t: "l5", r: "临时政府南京", kind: "related" }, { s: "e72", t: "e71", r: "近代变局相承", kind: "related" }
);