const STOPWORDS = new Set(
  (
    'the and for that this with was were are but not you your have has had just from they them ' +
    'what when where which who will would could should about into over than then there their ' +
    'been being very really today feel felt feeling like some more much still even also only ' +
    'myself because thing things know think something nothing everything didn dont cant its again another'
  ).split(' '),
)

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯]+/g
const CJK_STOP = new Set([
  '今天',
  '我们',
  '一个',
  '自己',
  '没有',
  '什么',
  '这个',
  '那个',
  '就是',
  '感觉',
  '觉得',
  '还是',
  '但是',
  '因为',
  '所以',
  '有点',
  '可以',
  '已经',
])

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('zh', { granularity: 'word' })
    : null

/** Real CJK words where the runtime can segment them; overlapping bigrams otherwise. */
function cjkWords(run: string): string[] {
  if (segmenter) {
    return [...segmenter.segment(run)]
      .filter((part) => part.isWordLike && part.segment.length >= 2)
      .map((part) => part.segment)
  }
  if (run.length === 1) return []
  return Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2))
}

/** Latin words (≥3 letters, no stopwords) plus CJK words of two or more characters. */
export function tokenize(text: string): string[] {
  const lower = text.toLowerCase()
  const latin = (lower.replace(CJK, ' ').match(/[a-z][a-z']{2,}/g) ?? [])
    .map((w) => w.replace(/'s$|'/g, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w))

  const cjk = (lower.match(CJK) ?? []).flatMap(cjkWords)
  return [...latin, ...cjk.filter((word) => !CJK_STOP.has(word))]
}
