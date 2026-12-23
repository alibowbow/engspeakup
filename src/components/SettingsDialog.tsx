import { useRef, useState, type ChangeEvent } from 'react';
import { LANGUAGE_LIST } from '../data/languages';
import { inHost } from '../lib/host';
import { getGeminiTtsVoices, previewVoiceSample } from '../lib/speech';
import type { Studio } from '../hooks/useStudio';
import type { LearnLanguage, Settings } from '../types';
import { GeminiGuide } from './GeminiGuide';
import { Dialog, Icon, ToggleRow } from './ui';

const VOICES = getGeminiTtsVoices();

export function SettingsDialog({ studio }: { studio: Studio }) {
  const { settings, updateSettings } = studio;
  const [guide, setGuide] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [erasing, setErasing] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const voice = VOICES.find((item) => item.name === settings.voiceName) ?? VOICES[0];

  const sample = async () => {
    setSampling(true);
    await previewVoiceSample({ text: voice.sampleText, apiKey: settings.apiKey.trim(), voiceName: voice.name, rate: settings.speechRate });
    setSampling(false);
  };
  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (picked) studio.importText(await picked.text());
  };

  return (
    <Dialog title="설정" side onClose={() => studio.setShowSettings(false)}>
      {!inHost ? (
        <section className="settings-group">
          <h3>AI 연결</h3>
          <label className="field"><span className="field-label">Gemini API 키</span>
            <input className="input" type="password" autoComplete="off" value={settings.apiKey} onChange={(event) => updateSettings({ apiKey: event.target.value })} placeholder="AIza…" />
          </label>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setGuide(true)}>무료 키 받는 방법</button>
          <ToggleRow label="이 브라우저에 키 저장" description="끄면 창을 닫을 때 키를 지워요." checked={settings.saveApiKey} onChange={(saveApiKey) => updateSettings({ saveApiKey })} />
        </section>
      ) : null}

      <section className="settings-group">
        <h3>연습</h3>
        <label className="field"><span className="field-label">연습할 언어</span>
          <select className="select" value={settings.targetLanguage} onChange={(event) => studio.setLanguage(event.target.value as LearnLanguage)}>{LANGUAGE_LIST.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select>
        </label>
        <ToggleRow label="말할 때마다 교정" description="보낸 문장 아래에 더 자연스러운 표현을 보여 줘요. 한 번 말할 때 AI를 두 번 써요." checked={settings.autoCoach} onChange={(autoCoach) => updateSettings({ autoCoach })} />
        <label className="field"><span className="field-label">코치 말투</span>
          <select className="select" value={settings.coachMode} onChange={(event) => updateSettings({ coachMode: event.target.value as Settings['coachMode'] })}><option value="gentle">편하게</option><option value="balanced">보통</option><option value="push">까다롭게</option></select>
        </label>
        <div className="field-row">
          <label className="field"><span className="field-label">하루 목표(분)</span>
            <input className="input" type="number" min={1} max={180} value={settings.dailyMinutesGoal} onChange={(event) => updateSettings({ dailyMinutesGoal: Math.max(1, Number(event.target.value) || 1) })} />
          </label>
          <label className="field"><span className="field-label">AI가 부를 이름</span>
            <input className="input" value={settings.userName} onChange={(event) => updateSettings({ userName: event.target.value })} placeholder="선택" />
          </label>
        </div>
      </section>

      <section className="settings-group">
        <h3>목소리</h3>
        <ToggleRow label="AI 답 바로 읽어 주기" checked={settings.autoSpeakAi} onChange={(autoSpeakAi) => updateSettings({ autoSpeakAi })} />
        {!inHost ? (
          <div className="field-row end">
            <label className="field"><span className="field-label">Gemini 음성</span>
              <select className="select" value={settings.voiceName} onChange={(event) => updateSettings({ voiceName: event.target.value })}>
                {(['female', 'male'] as const).map((group) => <optgroup key={group} label={group === 'female' ? '여성' : '남성'}>{VOICES.filter((item) => item.group === group).map((item) => <option key={item.name} value={item.name}>{item.name} · {item.tone}</option>)}</optgroup>)}
              </select>
            </label>
            <button type="button" className="btn btn-soft" onClick={() => void sample()} disabled={sampling}>{sampling ? '재생 중' : '들어 보기'}</button>
          </div>
        ) : null}
        <label className="field"><span className="field-label">읽는 속도 {settings.speechRate.toFixed(1)}배</span>
          <input type="range" min={0.7} max={1.3} step={0.1} value={settings.speechRate} onChange={(event) => updateSettings({ speechRate: Number(event.target.value) })} />
        </label>
      </section>

      <section className="settings-group">
        <h3>학습 기록</h3>
        <p className="hint">
          {inHost
            ? '기록은 이 기기에만 있어요. 웹에서 연습한 기록은 웹의 설정에서 내보낸 파일을 여기서 불러오면 합쳐져요.'
            : '기록은 이 브라우저에만 있어요. 다른 기기로 옮기려면 내보낸 파일을 거기서 불러오세요. API 키는 파일에 들어가지 않아요.'}
        </p>
        <div className="row-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void studio.exportData()}><Icon name="download" /> 내보내기</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => (inHost ? void studio.importFromHost() : file.current?.click())}><Icon name="upload" /> 불러오기</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setErasing(true)} disabled={erasing}>모두 지우기</button>
        </div>
        {erasing ? (
          <div className="note confirm" role="alert">
            <p>대화, 교정, 복습 카드가 모두 지워지고 되돌릴 수 없어요.</p>
            <div className="row-actions">
              <button type="button" className="btn btn-live btn-sm" onClick={() => { setErasing(false); studio.reset(); }}>지우기</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setErasing(false)}>취소</button>
            </div>
          </div>
        ) : null}
        <input ref={file} hidden type="file" accept="application/json,.json" onChange={(event) => void pickFile(event)} />
      </section>
      {guide ? <GeminiGuide onClose={() => setGuide(false)} /> : null}
    </Dialog>
  );
}
