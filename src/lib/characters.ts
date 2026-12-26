import type { CharacterEntry, Lesson } from './types';

export const LESSONS: Lesson[] = [
  {
    id: 'start',
    ordinal: '第一帖',
    title: '起笔',
    subtitle: '横竖撇捺，先写稳',
    characters: [
      {
        char: '一',
        structure: '独体',
        tip: '横画略向右上，收笔轻顿，不用写成绝对水平。',
      },
      {
        char: '二',
        structure: '独体',
        tip: '上短下长，两横之间留出均匀的距离。',
      },
      {
        char: '三',
        structure: '独体',
        tip: '三横等距，末横最长，像一层安稳的台阶。',
      },
      {
        char: '十',
        structure: '独体',
        tip: '横平竖直，交点在格子中央；竖要挺，不要歪。',
      },
      {
        char: '人',
        structure: '独体',
        tip: '撇捺从中间分开，两脚落在同一水平线上。',
      },
      {
        char: '大',
        structure: '独体',
        tip: '横画别太长，撇捺打开，让重心落在中间。',
      },
      {
        char: '木',
        structure: '独体',
        tip: '竖画立骨，撇捺分别向左右舒展，别挤在一起。',
      },
      {
        char: '山',
        structure: '独体',
        tip: '中竖最高，左右两竖略短，底横把三竖托住。',
      },
      {
        char: '水',
        structure: '独体',
        tip: '中竖钩居中，左侧横撇、右侧撇捺要互相让路。',
      },
      {
        char: '火',
        structure: '独体',
        tip: '两点相呼应，撇捺向外打开，重心别向一侧倒。',
      },
    ],
  },
  {
    id: 'form',
    ordinal: '第二帖',
    title: '间架',
    subtitle: '左右上下，学让位',
    characters: [
      {
        char: '明',
        structure: '左右',
        tip: '左窄右宽，日字旁收一点，月字旁站稳。',
      },
      {
        char: '林',
        structure: '左右',
        tip: '左木小而收，右木大而展，两竖都别倒。',
      },
      {
        char: '心',
        structure: '独体',
        tip: '卧钩要平、要托得住，三点一低一高，错落有致。',
      },
      {
        char: '思',
        structure: '上下',
        tip: '上面田字收紧，下面心字底放宽，重心才稳。',
      },
      {
        char: '国',
        structure: '全包围',
        tip: '外框方正，内部玉字留白均匀，别把格子填满。',
      },
      {
        char: '同',
        structure: '半包围',
        tip: '同字框的竖要正，内部的口偏上，下方要留白。',
      },
      {
        char: '和',
        structure: '左右',
        tip: '禾字旁窄长，口字偏下，左右不要挤在一起。',
      },
      {
        char: '字',
        structure: '上下',
        tip: '宝盖头略宽，盖住下面；子字钩居中，重心不飘。',
      },
      {
        char: '秋',
        structure: '左右',
        tip: '禾与火并肩，左边收、右边放，左右有呼应。',
      },
      {
        char: '永',
        structure: '独体',
        tip: '中竖定轴，左右笔画均衡；永字八法可以慢慢体会。',
      },
    ],
  },
  {
    id: 'daily',
    ordinal: '第三帖',
    title: '常用',
    subtitle: '日常用字，把骨架写稳',
    characters: [
      {
        char: '天',
        structure: '独体',
        tip: '两横上短下长，撇捺从中间分开，像屋顶一样盖住下面。',
      },
      {
        char: '地',
        structure: '左右',
        tip: '左边的土字旁写窄一点，右边的也字舒展，竖弯钩要稳。',
      },
      {
        char: '上',
        structure: '独体',
        tip: '竖画垂直居中，短横靠右上，底横要托得住整字。',
      },
      {
        char: '下',
        structure: '独体',
        tip: '长横在上，竖画落在中轴，点画靠右，不要写得太低。',
      },
      {
        char: '中',
        structure: '独体',
        tip: '口字居中略扁，长竖贯穿中轴，上下对齐才端正。',
      },
      {
        char: '文',
        structure: '独体',
        tip: '点居正中，横画略短，撇捺交叉后向两侧自然展开。',
      },
      {
        char: '子',
        structure: '独体',
        tip: '横撇与弯钩相接，弯钩要有力，长横从中间稳稳托住。',
      },
      {
        char: '女',
        structure: '独体',
        tip: '撇点与撇相交，长横贯穿左右，交叉处不要挤成一团。',
      },
      {
        char: '日',
        structure: '独体',
        tip: '竖画挺直，横折方正，中间一横把留白分得均匀。',
      },
      {
        char: '月',
        structure: '独体',
        tip: '撇画略斜，横折钩向内收，两横之间留出呼吸。',
      },
    ],
  },
  {
    id: 'nature',
    ordinal: '第四帖',
    title: '自然',
    subtitle: '风雨花草，写出一份舒展',
    characters: [
      {
        char: '风',
        structure: '半包围',
        tip: '外框的撇与横斜钩要打开，内部撇点居中收紧。',
      },
      {
        char: '雨',
        structure: '独体',
        tip: '首横短，雨字头宽展，四点均匀分布，左右对称。',
      },
      {
        char: '云',
        structure: '独体',
        tip: '两横上短下长，撇折与点要站稳，重心别偏。',
      },
      {
        char: '电',
        structure: '独体',
        tip: '日字居中偏上，竖弯钩向右下伸展，钩要收得住。',
      },
      {
        char: '雷',
        structure: '上下',
        tip: '雨字头覆盖下面，下面田字收紧居中，留白均匀。',
      },
      {
        char: '雪',
        structure: '上下',
        tip: '雨字头写得宽一点，下面彐字紧凑，重心不要偏斜。',
      },
      {
        char: '花',
        structure: '上下',
        tip: '草字头向两侧展开，下面化字左收右放，竖弯钩稳住。',
      },
      {
        char: '草',
        structure: '上下',
        tip: '草字头盖住下面，日字居中，最后一竖贯穿中轴。',
      },
      {
        char: '叶',
        structure: '左右',
        tip: '口字旁小而偏上，右边十字舒展，竖画要挺。',
      },
      {
        char: '星',
        structure: '上下',
        tip: '上面日字收窄，下面生字横画等距、底横最长。',
      },
    ],
  },
];

export const PRACTICE_CHAR_COUNT = LESSONS.reduce(
  (total, lesson) => total + lesson.characters.length,
  0,
);

export const CHARACTER_MAP: Record<string, CharacterEntry> = Object.fromEntries(
  LESSONS.flatMap((lesson) => lesson.characters.map((entry) => [entry.char, entry])),
);

export const TEST_CHARS = ['永', '山', '水', '明', '林', '和', '思', '字', '国', '同'];

export const TEST_SET = TEST_CHARS.map((char) => CHARACTER_MAP[char]);

export const DEFAULT_LESSON_ID = LESSONS[0].id;
export const DEFAULT_CHAR = LESSONS[0].characters[0].char;

export function findLessonForChar(char: string): Lesson {
  return (
    LESSONS.find((lesson) => lesson.characters.some((entry) => entry.char === char)) ?? LESSONS[0]
  );
}

export function getCharacter(char: string): CharacterEntry {
  return CHARACTER_MAP[char] ?? LESSONS[0].characters[0];
}
