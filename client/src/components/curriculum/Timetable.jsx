import { timetableClasses, timetableDays, timetableTracks } from '../../data/timetable'

// 전공 수업 시간표. 요일 다섯 칸에 7105와 C.Square Blue 두 열을 나란히 둔 격자(1280 이상)와,
// 그보다 좁은 폭의 요일별 목록을 같은 데이터로 그린다.
// 트랙은 CI 안의 색만 쓰되 밝기 차이를 크게 벌려 가른다. 연보라, 기본 보라, 짙은 보라와 회색이다.
// 표 전체에 가로선과 세로선을 긋고, 수업 칸은 면 색만 쓴다. 글자는 흰색과 짙은 색만 쓴다(회색 글자 없음).

const PX_PER_HOUR = 72
const FIRST_HOUR = 9
const LAST_HOUR = 18
const BODY_HEIGHT = (LAST_HOUR - FIRST_HOUR) * PX_PER_HOUR

const TRACK_FACE = {
  enter: 'bg-purple-light text-bg-base',
  ai: 'bg-purple-primary text-text-pri',
  design: 'bg-purple-deepDark text-text-pri',
  odyssey: 'bg-text-pri text-bg-base',
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const COPY = {
  ko: {
    start: (time) => `${time} 시작`,
    online: '온라인 이러닝',
    level: (n) => `수준 ${n}`,
    aria: '요일과 강의실별 전공 수업 시간표',
  },
  en: {
    start: (time) => `Starts ${time}`,
    online: 'Online',
    level: (n) => `Level ${n}`,
    aria: 'Major course timetable by day and room',
  },
}

function Legend({ lang }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-24 gap-y-8">
      {timetableTracks.map((track) => (
        <li key={track.key} className="flex items-center gap-8 text-small text-text-pri">
          <span aria-hidden="true" className={`h-12 w-12 rounded-sm ${TRACK_FACE[track.key]}`} />
          {track[lang]}
        </li>
      ))}
    </ul>
  )
}

// 과목명은 굵게 윗줄에, 교수명은 보통 굵기로 왼쪽 아랫줄에, 수준은 작은 라벨로 오른쪽 끝에 둔다.
// 세 정보의 크기와 굵기, 자리가 모두 달라 위계가 갈리고, 칸은 두 줄 높이로 끝난다.
function CardText({ item, lang, copy, size }) {
  const profLine = [item.room === 'online' ? copy.online : '', item.prof].filter(Boolean).join(' ')
  return (
    <>
      <p className={`${size} font-bold leading-snug`}>{item[lang]}</p>
      <div className="flex items-baseline justify-between gap-8">
        <p className="text-caption-m font-regular leading-snug">{profLine}</p>
        {item.level && (
          <p className="shrink-0 text-label-m tracking-label">{copy.level(item.level)}</p>
        )}
      </div>
    </>
  )
}

// 칸 위치는 30분 단위로 맞춘다. 시작은 30분 단위로 내리고 끝은 가장 가까운 30분으로 올려 칸 끝이 어중간하게 비지 않게 한다.
// 50분 수업은 1시간, 90분 수업은 1시간 30분, 100분 수업은 2시간 칸이 된다.
function snapToHalfHours(item) {
  const startMin = Math.floor(toMinutes(item.start) / 30) * 30
  const endMin = Math.max(startMin + 30, Math.round(toMinutes(item.end) / 30) * 30)
  return { top: ((startMin - FIRST_HOUR * 60) * PX_PER_HOUR) / 60, height: ((endMin - startMin) * PX_PER_HOUR) / 60 }
}

function GridBlock({ item, lang, copy }) {
  const { top, height } = snapToHalfHours(item)
  const online = item.room === 'online'
  const column = item.room === 'blue' ? 1 : 0
  return (
    <div
      className="absolute p-4"
      style={{
        top,
        height,
        left: online ? '0%' : `${column * 50}%`,
        width: online ? '100%' : '50%',
      }}
    >
      <div
        className={`flex h-full flex-col justify-start overflow-hidden rounded-sm px-8 py-4 ${TRACK_FACE[item.track]}`}
      >
        <CardText item={item} lang={lang} copy={copy} size="text-caption-m" />
      </div>
    </div>
  )
}

// 가로선은 한 시간마다, 세로선은 요일 사이와 강의실 사이에 긋는다. 표 전체에 같은 선 색 하나만 쓴다.
function GridView({ lang, copy }) {
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i)
  return (
    <div className="overflow-hidden rounded-sm border border-border-strong">
      <div className="grid grid-cols-[56px_repeat(5,minmax(0,1fr))]">
        <div className="h-40" />
        {timetableDays.map((day) => (
          <div key={day.key} className="flex h-40 items-center justify-center border-l border-border-strong">
            <h3 className="text-h3-d font-extrabold text-text-pri">{day[lang]}</h3>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[56px_repeat(5,minmax(0,1fr))] border-t border-border-strong">
        <div className="relative" style={{ height: BODY_HEIGHT }}>
          {hours.map((h) => (
            <span
              key={h}
              className="absolute right-8 font-mono text-caption-m leading-none text-text-pri"
              style={{ top: (h - FIRST_HOUR) * PX_PER_HOUR + 8 }}
            >
              {`${h}:00`}
            </span>
          ))}
        </div>
        {timetableDays.map((day) => (
          <div
            key={day.key}
            className="relative min-w-0 border-l border-border-strong"
            style={{ height: BODY_HEIGHT }}
          >
            {hours.slice(1).map((h) => (
              <div
                key={h}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-border-subtle"
                style={{ top: (h - FIRST_HOUR) * PX_PER_HOUR }}
              />
            ))}
            <div aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-border-subtle" />
            {timetableClasses
              .filter((c) => c.day === day.key)
              .map((c) => (
                <GridBlock key={`${c.day}-${c.room}-${c.start}`} item={c} lang={lang} copy={copy} />
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ListView({ lang, copy }) {
  return (
    <div className="grid gap-32">
      {timetableDays.map((day) => {
        const items = timetableClasses
          .filter((c) => c.day === day.key)
          .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
        return (
          <section key={day.key}>
            <div className="flex justify-center pb-12">
              <h3 className="text-h3-m font-extrabold text-text-pri md:text-h3-d">{day[lang]}</h3>
            </div>
            <ul className="grid gap-8">
              {items.map((c) => (
                <li
                  key={`${c.day}-${c.room}-${c.start}`}
                  className={`rounded-sm px-16 py-12 ${TRACK_FACE[c.track]}`}
                >
                  <p className="font-mono text-caption-m">{copy.start(c.start)}</p>
                  <div className="mt-4 flex flex-col gap-4">
                    <CardText item={c} lang={lang} copy={copy} size="text-body-m" />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Timetable({ lang = 'ko' }) {
  const copy = COPY[lang] || COPY.ko
  return (
    <div role="group" aria-label={copy.aria}>
      <Legend lang={lang} />
      <div className="mt-24 md:mt-32">
        {/* 영어 과목명은 격자 칸보다 길어 목록으로만 보인다 */}
        {lang === 'ko' && (
          <div className="hidden xl:block">
            <GridView lang={lang} copy={copy} />
          </div>
        )}
        <div className={lang === 'ko' ? 'xl:hidden' : ''}>
          <ListView lang={lang} copy={copy} />
        </div>
      </div>
    </div>
  )
}

export default Timetable
