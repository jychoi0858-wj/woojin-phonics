import React, { useState, useEffect, useRef } from 'react';
import { stopCachedAudio } from './ttsCache';
import FireworksCelebration from './FireworksCelebration';
import './WordActivities.css';
import './ReadingQuiz.css';

// Web Audio로 가벼운 정답/오답 효과음 생성 (외부 음원 불필요)
function playTone(ok) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = ok ? [523.25, 659.25, 783.99] : [260, 210];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.18);
    });
    setTimeout(() => { try { ctx.close(); } catch (e) { /* */ } }, 600);
  } catch (e) { /* ignore */ }
}

// 지문 독해 퀴즈 (객관식 3지선다 + T/F)
// 오답 처리: 틀리면 힌트(근거 문장)를 들려주고 큐 맨 뒤로 보냄 → 모든 문제를 맞혀야 완료
// props:
//   questions: Array<{ type: 'mc'|'tf', question: string, choices?: string[], answer: number|boolean, hint?: string }>
//   speak(text, rate): TTS 함수 (Promise)
//   onComplete(): 모든 문제 완료 시 호출
//   onClose(): standalone 모드에서 닫기 시 호출
//   standalone: boolean (단독 실행 시 완료 화면 표시)
export default function ReadingQuiz({ questions = [], speak, onComplete, onClose, standalone = false }) {
  const list = Array.isArray(questions) ? questions.filter(q => q && q.question) : [];
  const total = list.length;

  const [queue, setQueue] = useState(() => list.map((_, i) => i));
  const [solvedIds, setSolvedIds] = useState([]); // 맞힌 문제 원본 인덱스
  const [retryIds, setRetryIds] = useState([]);  // 한 번 이상 틀려 뒤로 간 문제
  const [status, setStatus] = useState('idle');  // 'idle' | 'correct' | 'wrong'
  const [picked, setPicked] = useState(null);    // 선택한 보기 (mc: 0|1|2, tf: true|false)
  const [playingKey, setPlayingKey] = useState(null); // 'q' | 'c-0' | 'hint' | null
  const [finished, setFinished] = useState(false);

  const runIdRef = useRef(0);
  const abortRef = useRef(false);

  // questions 배열이 바뀌면 초기화
  useEffect(() => {
    setQueue(list.map((_, i) => i));
    setSolvedIds([]);
    setRetryIds([]);
    setStatus('idle');
    setPicked(null);
    setFinished(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);

  const stopAudio = () => {
    abortRef.current = true;
    runIdRef.current += 1;
    try { stopCachedAudio(); } catch (e) { /* */ }
    try { window.speechSynthesis.cancel(); } catch (e) { /* */ }
    setPlayingKey(null);
  };

  useEffect(() => () => stopAudio(), []);

  const speakSafe = async (text, key, rate = '-15%') => {
    if (!text || !speak) return;
    stopAudio();
    abortRef.current = false;
    const myRun = ++runIdRef.current;
    setPlayingKey(key);
    try {
      await speak(text, rate);
    } catch (e) { /* ignore */ }
    if (runIdRef.current === myRun) setPlayingKey(null);
  };

  const curIdx = queue.length > 0 ? queue[0] : -1;
  const curQ = curIdx >= 0 ? list[curIdx] : null;
  const isRetry = curIdx >= 0 && retryIds.includes(curIdx);

  // 새 문제가 나오면 질문을 한 번 자동으로 읽어줌
  useEffect(() => {
    if (finished || !curQ || status !== 'idle') return;
    const t = setTimeout(() => {
      speakSafe(curQ.question, 'q', '-15%');
    }, 350);
    return () => { clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curIdx, queue.length, finished]);

  if (total === 0) {
    return (
      <div className="wsc-embed">
        <div className="wsc-empty">등록된 독해 퀴즈가 없어요.</div>
        {onClose && <button className="wa-btn wa-reset" onClick={onClose}>닫기</button>}
      </div>
    );
  }

  if (finished) {
    return (
      <div className="wsc-embed">
        <div className="wsc-finish">
          <FireworksCelebration size={140} />
          <div className="wsc-finish-title">🎉 독해 퀴즈 완료!</div>
          <div className="wsc-finish-sub">{total}문제를 모두 맞혔어요!</div>
          <div className="wa-actions">
            <button
              className="wa-btn wa-hint"
              onClick={() => {
                stopAudio();
                setQueue(list.map((_, i) => i));
                setSolvedIds([]);
                setRetryIds([]);
                setStatus('idle');
                setPicked(null);
                setFinished(false);
              }}
            >
              ↺ 다시 풀기
            </button>
            {onClose && <button className="wa-btn wa-reset" onClick={onClose}>닫기</button>}
          </div>
        </div>
      </div>
    );
  }

  const handleSelect = (val) => {
    if (status !== 'idle' || !curQ) return;
    stopAudio();
    setPicked(val);

    const isCorrect = curQ.type === 'tf'
      ? Boolean(val) === Boolean(curQ.answer)
      : Number(val) === Number(curQ.answer);

    if (isCorrect) {
      playTone(true);
      setStatus('correct');
    } else {
      playTone(false);
      setStatus('wrong');
      // 오답 시 힌트(근거 문장)를 자동으로 들려줌
      if (curQ.hint) {
        setTimeout(() => {
          speakSafe(curQ.hint, 'hint', '-20%');
        }, 380);
      }
    }
  };

  const handleNext = () => {
    stopAudio();
    if (status === 'correct') {
      const nextSolved = solvedIds.includes(curIdx) ? solvedIds : [...solvedIds, curIdx];
      const nextQueue = queue.slice(1);
      setSolvedIds(nextSolved);
      setStatus('idle');
      setPicked(null);
      if (nextQueue.length === 0) {
        if (standalone) {
          setQueue([]);
          setFinished(true);
        } else if (onComplete) {
          onComplete();
        }
      } else {
        setQueue(nextQueue);
      }
    } else if (status === 'wrong') {
      // 틀린 문제를 큐 맨 뒤로 이동 (재도전)
      const nextRetry = retryIds.includes(curIdx) ? retryIds : [...retryIds, curIdx];
      setRetryIds(nextRetry);
      setStatus('idle');
      setPicked(null);
      if (queue.length > 1) {
        setQueue([...queue.slice(1), curIdx]);
      } else {
        // 마지막 남은 1문제였다면 같은 문제를 다시 풀도록 질문만 재읽기
        setTimeout(() => speakSafe(curQ.question, 'q', '-15%'), 250);
      }
    }
  };

  const progressPct = Math.round((solvedIds.length / total) * 100);
  const currentNum = Math.min(solvedIds.length + 1, total);
  const LETTERS = ['A', 'B', 'C'];

  return (
    <div className="wsc-embed rq-embed">
      {/* 독해 퀴즈 전용 상단 진행 바 (듣기/읽기/말하기 알약과 분리) */}
      <div className="wsc-progress">
        <div className="rq-top-row">
          <div className="rq-title-group">
            <span className="wsc-word-count">📖 독해 퀴즈 {currentNum} / {total}</span>
            {isRetry && <span className="rq-retry-badge">🔁 다시 풀기</span>}
          </div>
          <div className="rq-dots" aria-label={`진행 ${solvedIds.length}/${total}`}>
            {list.map((_, i) => {
              const done = solvedIds.includes(i);
              const active = i === curIdx;
              const missed = !done && retryIds.includes(i);
              return (
                <span
                  key={i}
                  className={`rq-dot ${done ? 'done' : ''} ${active ? 'active' : ''} ${missed ? 'missed' : ''}`}
                />
              );
            })}
          </div>
        </div>
        <div className="wsc-bar">
          <div className="wsc-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="wsc-stage-body">
        <div className="wa-card rq-card">
          {/* 질문 + 듣기 버튼 */}
          <div className="rq-q-row">
            <button
              type="button"
              className={`rq-speak-btn ${playingKey === 'q' ? 'playing' : ''}`}
              onClick={() => speakSafe(curQ.question, 'q', '-15%')}
              title="문제 듣기"
            >
              🔊
            </button>
            <div className="rq-question">{curQ.question}</div>
          </div>

          {/* 보기 영역: 객관식(mc) vs O/X(tf) */}
          {curQ.type === 'tf' ? (
            <div className="rq-tf-grid">
              {[
                { val: true, icon: '⭕', en: 'True', ko: '맞아요' },
                { val: false, icon: '❌', en: 'False', ko: '틀려요' },
              ].map((opt) => {
                const isPicked = picked === opt.val;
                const cls = [
                  'rq-tf-btn',
                  isPicked && status === 'correct' ? 'correct' : '',
                  isPicked && status === 'wrong' ? 'wrong wa-shake' : '',
                  status !== 'idle' && !isPicked ? 'dim' : '',
                ].filter(Boolean).join(' ');
                return (
                  <button
                    key={String(opt.val)}
                    type="button"
                    className={cls}
                    disabled={status !== 'idle'}
                    onClick={() => handleSelect(opt.val)}
                  >
                    <span className="rq-tf-icon">{opt.icon}</span>
                    <span className="rq-tf-en">{opt.en}</span>
                    <span className="rq-tf-ko">{opt.ko}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rq-choices">
              {(curQ.choices || []).map((ch, idx) => {
                const isPicked = picked === idx;
                const cls = [
                  'rq-choice',
                  isPicked && status === 'correct' ? 'correct' : '',
                  isPicked && status === 'wrong' ? 'wrong wa-shake' : '',
                  status !== 'idle' && !isPicked ? 'dim' : '',
                ].filter(Boolean).join(' ');
                return (
                  <div key={idx} className={cls}>
                    <button
                      type="button"
                      className="rq-choice-main"
                      disabled={status !== 'idle'}
                      onClick={() => handleSelect(idx)}
                    >
                      <span className="rq-choice-letter">({LETTERS[idx] || idx + 1})</span>
                      <span className="rq-choice-text">{ch}</span>
                    </button>
                    <button
                      type="button"
                      className={`rq-choice-tts ${playingKey === `c-${idx}` ? 'playing' : ''}`}
                      onClick={(e) => { e.stopPropagation(); speakSafe(ch, `c-${idx}`, '-15%'); }}
                      title="보기 듣기"
                    >
                      🔊
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* 피드백 + 근거 문장 힌트 + 다음 버튼 */}
          {status !== 'idle' && (
            <div className={`rq-feedback ${status}`}>
              <div className="rq-fb-body">
                <div className="rq-fb-title">
                  {status === 'correct'
                    ? '🎉 정답이에요!'
                    : '아쉬워요! 힌트를 듣고 나중에 다시 풀어볼까요?'}
                </div>
                {curQ.hint && (
                  <button
                    type="button"
                    className={`rq-hint-pill ${playingKey === 'hint' ? 'playing' : ''}`}
                    onClick={() => speakSafe(curQ.hint, 'hint', '-20%')}
                    title="힌트 문장 다시 듣기"
                  >
                    <span>💡</span>
                    <span className="rq-hint-text">{curQ.hint}</span>
                    <span className="rq-hint-spk">🔊</span>
                  </button>
                )}
              </div>
              <button type="button" className="wa-btn rq-next-btn" onClick={handleNext}>
                {status === 'correct'
                  ? (queue.length === 1 ? '완료! →' : '다음 →')
                  : (queue.length === 1 ? '다시 풀기 →' : '다음 문제로 →')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
