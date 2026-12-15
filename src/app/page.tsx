import type { Metadata, Viewport } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import s from './landing.module.css';
import { withCanonical } from '@/lib/brand';
import { getHomepageFaq } from '@/lib/faq';
import { TrackedLink } from '@/components/analytics/TrackedLink';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { getI18n } from '@/i18n/server';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#121316',
};

const RESEARCH_MAIL = 'mailto:support@datalyst.one?subject=Research%20access';

// Hero chart: an illustrative negative relationship (caffeine late in the day vs sleep quality).
const points: [number, number][] = [
  [0, 8.6], [0, 7.9], [0, 8.2], [50, 7.4], [50, 8.1], [50, 7.0], [80, 7.6], [80, 6.9], [100, 7.2],
  [100, 6.4], [120, 6.8], [150, 6.1], [150, 6.9], [160, 5.8], [180, 6.3], [200, 5.5], [200, 6.0],
  [220, 5.2], [240, 5.7], [250, 4.9], [280, 5.0], [300, 4.4], [300, 5.3], [320, 4.6], [350, 4.1],
];
const W = 460, H = 230, PAD = 28;
const x = (mg: number) => PAD + (mg / 360) * (W - PAD * 2);
const y = (q: number) => H - PAD - ((q - 3.5) / 5.5) * (H - PAD * 2);

const matrix = [
  [1, 0.58, 0.31, -0.62],
  [0.58, 1, 0.44, -0.18],
  [0.31, 0.44, 1, 0.05],
  [-0.62, -0.18, 0.05, 1],
];
const cellColor = (r: number) =>
  r >= 0 ? `rgba(94, 211, 181, ${0.12 + r * 0.78})` : `rgba(255, 138, 107, ${0.12 + -r * 0.78})`;

// Two blocks of A/B with washout days, as the Lab generates them.
const schedule = ['A', 'A', 'W', 'B', 'B', 'W', 'B', 'B', 'W', 'A', 'A', 'W', 'B', 'B'];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return withCanonical('/', {
    title: t('landing.meta.title'),
    description: t('landing.meta.description'),
  });
}

export default async function Home() {
  const { t } = await getI18n();

  const matrixVars = [
    t('landing.correlate.varSleep'),
    t('landing.correlate.varMood'),
    t('landing.correlate.varSteps'),
    t('landing.correlate.varCoffee'),
  ];

  const rigor = [
    { tag: t('landing.research.tagProtocol'), title: t('landing.research.feature1Title'), copy: t('landing.research.feature1Copy') },
    { tag: t('landing.research.tagDesign'), title: t('landing.research.feature2Title'), copy: t('landing.research.feature2Copy') },
    { tag: t('landing.research.tagDesign'), title: t('landing.research.feature3Title'), copy: t('landing.research.feature3Copy') },
    { tag: t('landing.research.tagBias'), title: t('landing.research.feature4Title'), copy: t('landing.research.feature4Copy') },
    { tag: t('landing.research.tagPlanning'), title: t('landing.research.feature5Title'), copy: t('landing.research.feature5Copy') },
    { tag: t('landing.research.tagAnalysis'), title: t('landing.research.feature6Title'), copy: t('landing.research.feature6Copy') },
    { tag: t('landing.research.tagAnalysis'), title: t('landing.research.feature7Title'), copy: t('landing.research.feature7Copy') },
    { tag: t('landing.research.tagOutput'), title: t('landing.research.feature8Title'), copy: t('landing.research.feature8Copy') },
  ];

  const faq = getHomepageFaq(t);
  const year = new Date().getFullYear();

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={`${s.frame} ${s.headerInner}`}>
          <Link href="/" className={s.brand} aria-label={t('landing.nav.homeAria')}>
            <Image src="/assets/logo.png" alt="" width={28} height={28} priority />
            Datalyst
          </Link>
          <nav className={s.nav} aria-label={t('landing.nav.mainAria')}>
            <Link href="#research" className={s.navHideSm}>{t('landing.nav.research')}</Link>
            <Link href="/login">{t('landing.nav.logIn')}</Link>
            <TrackedLink href="/register" className={s.navCta} event="signup_click" properties={{ location: 'nav' }}>{t('landing.nav.startFree')}</TrackedLink>
          </nav>
        </div>
      </header>

      <main className={s.frame}>
        <section className={s.section}>
          <div className={s.label}><span><b>01</b> / {t('landing.kicker')}</span><span>{t('landing.platforms')}</span></div>
          <div className={s.hero}>
            <div className={s.heroCopy}>
              <h1 className={s.h1}>
                {t('landing.hero.titleBefore')}<span className={s.accent}>{t('landing.hero.titleAccent')}</span>{t('landing.hero.titleAfter')}
              </h1>
              <p className={s.lede}>{t('landing.hero.lede')}</p>
              <div className={s.actions}>
                <TrackedLink href="/register" className={`${s.btn} ${s.btnSolid}`} event="signup_click" properties={{ location: 'hero' }}>
                  {t('landing.hero.ctaPrimary')} <ArrowRight size={16} aria-hidden="true" />
                </TrackedLink>
                <Link href="#research" className={`${s.btn} ${s.btnGhost}`}>{t('landing.hero.ctaSecondary')}</Link>
              </div>
              <div className={s.tags}>
                <span className={`${s.tag} ${s.tagViolet}`}>{t('landing.hero.tagStatistics')}</span>
                <span className={`${s.tag} ${s.tagTeal}`}>{t('landing.hero.tagPValues')}</span>
                <span className={`${s.tag} ${s.tagAmber}`}>{t('landing.hero.tagTrials')}</span>
                <span className={s.tag}>{t('landing.hero.tagFree')}</span>
              </div>
            </div>

            <div className={s.heroVisual}>
              <figure className={s.window} style={{ margin: 0 }}>
                <div className={s.windowBar}>
                  <span className={s.dots} aria-hidden="true"><i /><i /><i /></span>
                  <span>{t('landing.chart.window')}</span>
                </div>
                <div className={s.windowBody}>
                  <svg className={s.chart} viewBox={`0 0 ${W} ${H}`} role="img"
                    aria-label={t('landing.chart.aria')}>
                    {[0, 1, 2, 3].map((i) => (
                      <line key={i} x1={PAD} x2={W - PAD} y1={PAD + i * ((H - PAD * 2) / 3)} y2={PAD + i * ((H - PAD * 2) / 3)}
                        stroke="rgba(242,241,238,0.08)" />
                    ))}
                    <line x1={x(0)} y1={y(8.3)} x2={x(350)} y2={y(4.3)} stroke="#9d9fff" strokeWidth="2" strokeDasharray="5 5" />
                    {points.map(([mg, q], i) => (
                      <circle key={i} cx={x(mg)} cy={y(q)} r="4.5" fill="#ff8a6b" fillOpacity="0.9" />
                    ))}
                    <text x={PAD} y={H - 6} fill="rgba(242,241,238,0.45)" fontSize="10" fontFamily="monospace">{t('landing.chart.xAxis')}</text>
                    <text x={PAD} y={PAD - 10} fill="rgba(242,241,238,0.45)" fontSize="10" fontFamily="monospace">{t('landing.chart.yAxis')}</text>
                  </svg>
                </div>
                <figcaption className={s.stats}>
                  <div className={s.stat}><span>{t('landing.chart.pearson')}</span><strong>−0.62</strong></div>
                  <div className={s.stat}><span>{t('landing.chart.pValue')}</span><strong>0.004</strong></div>
                  <div className={s.stat}><span>{t('landing.chart.days')}</span><strong>42</strong></div>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className={s.section} id="how-it-works">
          <div className={s.label}><span><b>02</b> / {t('landing.loop.kicker')}</span><span>{t('landing.loop.steps')}</span></div>
          <div className={s.intro}>
            <h2 className={s.h2}>{t('landing.loop.titleBefore')}<span className={s.accentTeal}>{t('landing.loop.titleAccent')}</span>{t('landing.loop.titleAfter')}</h2>
            <p className={s.body}>{t('landing.loop.body')}</p>
          </div>
          <div className={s.lineup}>
            <article className={s.card}>
              <div className={s.cardHead}><span className={`${s.num} ${s.numViolet}`}>01</span><span>{t('landing.track.label')}</span></div>
              <div className={s.cardVisual} aria-hidden="true">
                <div className={s.checkin}>
                  <div className={s.row}>{t('landing.track.rowSleep')} <em className={s.done}>{t('landing.track.valueSleep')}</em></div>
                  <div className={s.row}>{t('landing.track.rowCoffee')} <em className={s.done}>{t('landing.track.valueCoffee')}</em></div>
                  <div className={s.row}>{t('landing.track.rowEnergy')} <em>{t('landing.track.tapToLog')}</em></div>
                </div>
              </div>
              <div className={s.cardCopy}>
                <h3 className={s.h3}>{t('landing.track.title')}</h3>
                <p className={s.body}>{t('landing.track.body')}</p>
              </div>
            </article>

            <article className={s.card}>
              <div className={s.cardHead}><span className={`${s.num} ${s.numTeal}`}>02</span><span>{t('landing.correlate.label')}</span></div>
              <div className={s.cardVisual} aria-hidden="true">
                <div className={s.matrix}>
                  {matrix.map((row, i) => (
                    <div key={i} style={{ display: 'contents' }}>
                      <span className={s.rowLabel}>{matrixVars[i]}</span>
                      {row.map((r, j) => <div key={j} className={s.cell} style={{ background: cellColor(r) }} />)}
                    </div>
                  ))}
                </div>
              </div>
              <div className={s.cardCopy}>
                <h3 className={s.h3}>{t('landing.correlate.title')}</h3>
                <p className={s.body}>{t('landing.correlate.body')}</p>
              </div>
            </article>

            <article className={s.card}>
              <div className={s.cardHead}><span className={`${s.num} ${s.numAmber}`}>03</span><span>{t('landing.experiment.label')}</span></div>
              <div className={s.cardVisual} aria-hidden="true">
                <div className={s.schedule}>
                  <div className={s.blocks}>
                    {schedule.map((d, i) => (
                      <div key={i} className={`${s.day} ${d === 'A' ? s.dayA : d === 'B' ? s.dayB : s.dayW}`}>{d === 'W' ? '' : d}</div>
                    ))}
                  </div>
                  <div className={s.legend}>
                    <span><i style={{ background: '#f5b54a' }} />{t('landing.experiment.legendNoCoffee')}</span>
                    <span><i style={{ background: '#9d9fff' }} />{t('landing.experiment.legendCoffee')}</span>
                    <span><i style={{ border: '1px dashed rgba(242,241,238,.3)' }} />{t('landing.experiment.legendWashout')}</span>
                  </div>
                </div>
              </div>
              <div className={s.cardCopy}>
                <h3 className={s.h3}>{t('landing.experiment.title')}</h3>
                <p className={s.body}>{t('landing.experiment.body')}</p>
              </div>
            </article>
          </div>
        </section>

        <section className={s.section} id="research">
          <div className={s.label}><span><b>03</b> / {t('landing.research.kicker')}</span><span>{t('landing.research.steps')}</span></div>
          <div className={s.research}>
            <div className={s.researchCopy}>
              <h2 className={s.h2}>{t('landing.research.titleBefore')}<span className={s.accent}>{t('landing.research.titleAccent')}</span>{t('landing.research.titleAfter')}</h2>
              <p className={s.body}>{t('landing.research.body')}</p>
              <div className={s.actions}>
                <a href={RESEARCH_MAIL} className={`${s.btn} ${s.btnSolid}`}>{t('landing.research.ctaAccess')} <ArrowRight size={16} aria-hidden="true" /></a>
                <Link href="/docs/agent-api" className={`${s.btn} ${s.btnGhost}`}>{t('landing.research.ctaApi')} <ArrowUpRight size={16} aria-hidden="true" /></Link>
              </div>
            </div>
            <div className={s.researchList}>
              {rigor.map((f) => (
                <div key={f.title} className={s.feature}>
                  <small>{f.tag}</small>
                  <h3>{f.title}</h3>
                  <p>{f.copy}</p>
                </div>
              ))}
            </div>
          </div>
          <div className={s.audiences}>
            <div className={s.audience}>
              <span className={`${s.tag} ${s.tagViolet}`} style={{ alignSelf: 'flex-start' }}>{t('landing.audience.biohackersTag')}</span>
              <h3 className={s.h3}>{t('landing.audience.biohackersTitle')}</h3>
              <p className={s.body}>{t('landing.audience.biohackersBody')}</p>
            </div>
            <div className={s.audience}>
              <span className={`${s.tag} ${s.tagTeal}`} style={{ alignSelf: 'flex-start' }}>{t('landing.audience.cliniciansTag')}</span>
              <h3 className={s.h3}>{t('landing.audience.cliniciansTitle')}</h3>
              <p className={s.body}>{t('landing.audience.cliniciansBody')}</p>
            </div>
            <div className={s.audience}>
              <span className={`${s.tag} ${s.tagAmber}`} style={{ alignSelf: 'flex-start' }}>{t('landing.audience.researchTag')}</span>
              <h3 className={s.h3}>{t('landing.audience.researchTitle')}</h3>
              <p className={s.body}>{t('landing.audience.researchBody')}</p>
            </div>
          </div>
        </section>

        <section className={s.section} id="questions">
          <div className={s.label}><span><b>04</b> / {t('landing.faq.kicker')}</span><span>{t('landing.faq.steps')}</span></div>
          <div className={s.intro}>
            <h2 className={s.h2}>{t('landing.faq.titleBefore')}<span className={s.accentTeal}>{t('landing.faq.titleAccent')}</span>{t('landing.faq.titleAfter')}</h2>
          </div>
          <div className={s.questions}>
            {faq.map((item) => (
              <div key={item.q} className={s.question}>
                <h3 className={s.h3}>{item.q}</h3>
                <p className={s.body}>{item.a}</p>
              </div>
            ))}
          </div>
          <p className={s.sources}>
            {t('landing.sources.before')}
            {' '}<a href="https://en.wikipedia.org/wiki/N-of-1_trial" target="_blank" rel="noopener noreferrer">{t('landing.sources.wikipedia')}</a>
            {t('landing.sources.middle')}
            {' '}<a href="https://github.com/cYoren/datalyst" target="_blank" rel="noopener noreferrer">{t('landing.sources.github')}</a>
            {' '}{t('landing.sources.license')}
            {' '}<a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener noreferrer">{t('landing.sources.licenseName')}</a>{t('landing.sources.after')}
          </p>
        </section>

        <section className={s.section}>
          <div className={s.label}><span><b>05</b> / {t('landing.start.kicker')}</span><span>{t('landing.start.steps')}</span></div>
          <div className={s.cta}>
            <h2 className={s.h2}>{t('landing.start.titleBefore')}<span className={s.accent}>{t('landing.start.titleAccent')}</span>{t('landing.start.titleAfter')}</h2>
            <p className={s.lede}>{t('landing.start.lede')}</p>
            <TrackedLink href="/register" className={`${s.btn} ${s.btnSolid}`} event="signup_click" properties={{ location: 'footer_cta' }}>{t('landing.start.cta')} <ArrowRight size={16} aria-hidden="true" /></TrackedLink>
          </div>
        </section>

        <footer className={s.footer}>
          <span>{t('landing.footer.copyright', { year })}</span>
          <nav aria-label={t('landing.footer.legalAria')}>
            <Link href="/extension">{t('landing.footer.extension')}</Link>
            <Link href="/conditions">{t('landing.footer.conditions')}</Link>
            <Link href="/privacy">{t('landing.footer.privacy')}</Link>
            <Link href="/terms">{t('landing.footer.terms')}</Link>
            <Link href="/contact">{t('landing.footer.contact')}</Link>
          </nav>
          <LanguageSwitcher />
        </footer>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: faq.map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: item.a },
              })),
            }).replace(/</g, '\\u003c'),
          }}
        />
      </main>
    </div>
  );
}
