import { useRef } from 'react'
import type { CSSProperties } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Headphones, Pause, Play } from 'lucide-react'
import { shelfLabels, shelfPresentation, topicLabels } from '../lib/catalog.ts'
import { number, translate } from '../lib/i18n.ts'
import { getShelfRows, getShelfTopics, narrations } from '../lib/library.ts'
import { storyEpisodes } from '../lib/stories.ts'
import type { Language, Narration, Shelf } from '../lib/schema.ts'
import { shelves } from '../lib/schema.ts'
import { useAmbientMotion } from '../hooks/useAmbientMotion'
import { useInkEntrance, useOrnamentPointer, useScrollReveal } from '../hooks/useOrnamentMotion'
import { Rosette } from './ManuscriptHero'
import { Button } from './ui/button'
import { audiobookLabels } from '../lib/audiobook-labels.ts'
import { MonthlySeriesInvitation } from './MonthlySeries'

export function ProjectHome({ language, paused, readerOpen, readIds, lastOpened, onPause, onShelf, onResume, onListen, onExplore, onAudiobooks, onMonthly }: {
  language: Language
  paused: boolean
  readerOpen: boolean
  readIds: ReadonlySet<string>
  lastOpened?: Narration
  onPause: () => void
  onShelf: (shelf: Shelf) => void
  onListen: (shelf: Shelf) => void
  onExplore: () => void
  onAudiobooks: () => void
  onMonthly: () => void
  onResume: (row: Narration, button: HTMLButtonElement) => void
}) {
  const homeRef = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLDivElement>(null)
  const motion = useAmbientMotion(art, !paused && !readerOpen)
  useInkEntrance(art, motion.running)
  useOrnamentPointer(art, motion.running)
  useScrollReveal(homeRef, !paused && !readerOpen)
  const t = (key: Parameters<typeof translate>[1], values?: Record<string, string>) => translate(language, key, values)
  const primarySources = new Set(narrations.map((row) => row.source.url)).size
  return <div className="project-home page-width" ref={homeRef}>
    <section className="project-welcome" data-running={motion.running}>
      <div className="project-welcome-copy">
        <h1>{t('projectHeadline')}</h1>
        <p>{t('projectDescription')}</p>
        <div className="home-experience-actions">
          <Button onClick={onAudiobooks}><Headphones size={17} aria-hidden="true" />{audiobookLabels[language].homeListen}</Button>
          <Button variant="outline" onClick={onExplore}><BookOpen size={17} aria-hidden="true" />{audiobookLabels[language].readExplore}</Button>
        </div>
        {lastOpened && <button type="button" className="resume-reading" onClick={(event) => onResume(lastOpened, event.currentTarget)}>
          <BookOpen size={20} aria-hidden="true" /><span><small>{t('continueReading')}</small><strong>{lastOpened.title[language]}</strong></span><ArrowUpRight size={18} className="directional" aria-hidden="true" />
        </button>}
      </div>
      <div className="project-emblem" ref={art} data-running={motion.running}>
        <div className="project-rosette">
          <div className="emblem-depth-frame" aria-hidden="true">
            <div className="emblem-depth-light" />
            <Rosette />
          </div>
          <div className="name-calligraphy" lang="ar" dir="rtl"><span>مُحَمَّدٌ</span><small>صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ</small></div>
        </div>
        <button type="button" className="project-motion-toggle" onClick={onPause} aria-pressed={paused || motion.reduced} disabled={motion.reduced}>
          {paused || motion.reduced ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          {t(motion.reduced ? 'reducedMotion' : paused ? 'resumeMotion' : 'pauseMotion')}
        </button>
      </div>
      <div className="project-welcome-colophon">
        <p>
          <strong>{number(narrations.length, language)}</strong> {t('entries')}
          <span aria-hidden="true">·</span>
          <strong>{number(primarySources, language)}</strong> {t('references')}
          <span aria-hidden="true">·</span>
          <strong>{number(storyEpisodes.length, language)}</strong> {audiobookLabels[language].chapters}
        </p>
        <span className="project-welcome-reverence"><BookOpen size={14} aria-hidden="true" />{t('noImages')}</span>
      </div>
    </section>
    <MonthlySeriesInvitation language={language} onOpen={onMonthly} />
    <section className="project-collections" aria-label={t('projectCollections')}>
      {shelves.map((shelf, index) => {
        const rows = getShelfRows(shelf)
        const shelfTopics = getShelfTopics(shelf)
        const read = rows.filter((row) => readIds.has(row.id)).length
        return <article className={`project-collection collection-${shelf}`} key={shelf} data-reveal="" style={{ '--reveal-delay': `${index * 90}ms` } as CSSProperties}>
          <div className="collection-crest" aria-hidden="true">
            <svg className="collection-crest-art" viewBox="0 0 120 120" fill="none">
              {shelf === 'appearance' ? <>
                <circle cx="60" cy="60" r="44" />
                <path d="M60 12 108 60 60 108 12 60ZM26 26H94V94H26Z" />
              </> : shelf === 'character' ? <>
                {[0, 45, 90, 135].map((angle) => <path key={angle} transform={`rotate(${angle} 60 60)`} d="M60 14C92 34 92 86 60 106C28 86 28 34 60 14Z" />)}
              </> : <>
                <circle cx="60" cy="60" r="46" strokeDasharray="2 5" />
                <path d="M60 16V104M24 34H96V86H24Z" />
                <path d="M60 40 78 60 60 80 42 60Z" />
              </>}
            </svg>
            <span className="collection-crest-calligraphy" lang="ar" dir="rtl">{shelfPresentation[shelf].shortCalligraphy}</span>
          </div>
          <h2>{shelfLabels[shelf][language]}</h2>
          <p>{t(shelfPresentation[shelf].introduction)}</p>
          <div className="collection-topic-preview">{shelfTopics.slice(0, 4).map((topic) => <span key={topic}>{topicLabels[topic][language]}</span>)}</div>
          <div className="collection-details">
            <span>{number(rows.length, language)} {t('entries')} <span aria-hidden="true">/</span> {number(shelfTopics.length, language)} {t(shelf === 'life' ? 'milestones' : 'themes')}</span>
            {read > 0 && <>
              <span>{t('markedRead', { read: number(read, language), total: number(rows.length, language) })}</span>
              <progress className="collection-read-bar" value={read} max={rows.length} aria-hidden="true" />
            </>}
          </div>
          <div className="collection-card-actions">
            <Button variant={shelf === 'life' ? 'default' : 'outline'} onClick={() => onShelf(shelf)}>
              {t(shelfPresentation[shelf].storyAction)}<ArrowRight size={17} className="directional" aria-hidden="true" />
            </Button>
            <button type="button" className="collection-listen-link" onClick={() => onListen(shelf)}>
              <Headphones size={15} aria-hidden="true" />{t('listenToStory')}
            </button>
          </div>
        </article>
      })}
    </section>
    <p className="project-privacy">{t('privacy')}</p>
  </div>
}
