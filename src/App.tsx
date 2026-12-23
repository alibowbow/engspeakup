import { useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { HomeView } from './components/HomeView';
import { LibraryView, ScenarioTree } from './components/LibraryView';
import { PracticeView } from './components/PracticeView';
import { ReviewView } from './components/ReviewView';
import { SettingsDialog } from './components/SettingsDialog';
import { ShadowDialog } from './components/ShadowDialog';
import { closeTopDialog, Dialog, Icon, type IconName } from './components/ui';
import { LANGUAGE_LIST, LANGUAGES } from './data/languages';
import { useStudio } from './hooks/useStudio';
import { useVoiceChat } from './hooks/useVoiceChat';
import { inHost } from './lib/host';
import type { PracticeView as View } from './types';

const NAV: Array<{ id: View; label: string; icon: IconName }> = [
  { id: 'home', label: '오늘', icon: 'home' },
  { id: 'practice', label: '대화', icon: 'chat' },
  { id: 'library', label: '시나리오', icon: 'library' },
  { id: 'review', label: '복습', icon: 'bookmark' },
  { id: 'analytics', label: '기록', icon: 'chart' },
];

export default function App() {
  const studio = useStudio();
  const voice = useVoiceChat(studio);
  const [picking, setPicking] = useState(false);
  const { view, setView, settings, notice } = studio;
  const learning = LANGUAGES[settings.targetLanguage];
  const other = LANGUAGE_LIST.find((item) => item !== learning) ?? learning;

  /** Steps back once: a dialog, then a panel, then the voice, then home. False when there is nothing left to close. */
  const back = (): boolean => {
    if (closeTopDialog()) return true;
    if (view === 'practice' && studio.toolTab) studio.setToolTab(null);
    else if (voice.phase !== 'off') voice.stop();
    else if (view !== 'home') setView('home');
    else return false;
    return true;
  };
  useEffect(() => {
    window.speakupBack = back;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) closeTopDialog();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="app">
      <header className="topbar">
        {!inHost ? <button type="button" className="brand" onClick={() => setView('home')}><span className="brand-mark"><Icon name="chat" /></span>SpeakUp</button> : null}
        <nav className="nav" aria-label="메뉴">
          {NAV.map((item) => (
            <button key={item.id} type="button" className="nav-item" aria-current={view === item.id ? 'page' : undefined} onClick={() => setView(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>
          ))}
        </nav>
        <div className="bar-end">
          <div className="lang" role="group" aria-label="연습할 언어">
            {LANGUAGE_LIST.map((item) => <button key={item.code} type="button" aria-pressed={settings.targetLanguage === item.code} onClick={() => studio.setLanguage(item.code)}>{item.label}</button>)}
          </div>
          {inHost ? <button type="button" className="lang-one" onClick={() => studio.setLanguage(other.code)} aria-label={`${other.label}로 바꾸기`}>{learning.label}<Icon name="swap" /></button> : null}
          {!inHost ? <button type="button" className="btn-icon plain" onClick={() => studio.updateSettings({ themeMode: settings.themeMode === 'dark' ? 'light' : 'dark' })} aria-label={settings.themeMode === 'dark' ? '밝은 화면으로' : '어두운 화면으로'}><Icon name={settings.themeMode === 'dark' ? 'sun' : 'moon'} /></button> : null}
          <button type="button" className="btn-icon plain" onClick={() => studio.setShowSettings(true)} aria-label="설정"><Icon name="settings" /></button>
        </div>
      </header>

      <main className={view === 'practice' ? 'main practice-main' : 'main'}>
        {view === 'home' ? <HomeView studio={studio} /> : null}
        {view === 'practice' ? <PracticeView studio={studio} voice={voice} onPick={() => setPicking(true)} /> : null}
        {view === 'library' ? <LibraryView studio={studio} /> : null}
        {view === 'review' ? <ReviewView studio={studio} /> : null}
        {view === 'analytics' ? <AnalyticsView studio={studio} /> : null}
      </main>

      {picking ? (
        <Dialog title="상황 바꾸기" onClose={() => setPicking(false)}>
          <ScenarioTree studio={studio} selected={studio.scenario.id} onSelect={(id) => { studio.chooseScenario(id); setPicking(false); }} />
        </Dialog>
      ) : null}
      {studio.showSettings ? <SettingsDialog studio={studio} /> : null}
      {studio.shadow ? <ShadowDialog key={studio.shadow.text} studio={studio} line={studio.shadow} /> : null}
      <div className="toasts" role="status">{notice ? <div key={notice.id} className={`toast ${notice.tone}`}>{notice.text}</div> : null}</div>
    </div>
  );
}
