import React, { useState, useEffect } from 'react';
import { storage, type WorkSettings } from '../../lib/storage';

interface WorkPaceProps {
  currentCount: number;
}

const WorkPace: React.FC<WorkPaceProps> = ({ currentCount }) => {
  const [settings, setSettings] = useState<WorkSettings>({
    startTime: '08:00',
    endTime: '18:00',
    lunchStart: '12:00',
    lunchEnd: '13:00',
    dailyGoal: 100,
    isLunchTaken: false
  });

  const [metrics, setMetrics] = useState({
    remaining: 0,
    neededPace: 0,
    totalWorkHours: 0,
    percentage: 0,
    shouldHaveNow: 0,
    timeRemainingStr: '',
    timePercentage: 0,
    currentActualPace: 0,
    originalTargetPace: 0,
    isCloseToLunch: false,
    lunchTarget: 0,
    activeTabs: 0,
    totalTabs: 0
  });

  const [metricsDisplayMode, setMetricsDisplayMode] = useState(0);

  useEffect(() => {
    storage.getWorkSettings().then(setSettings);
  }, []);

  useEffect(() => {
    calculateMetrics();
    const metricInterval = setInterval(calculateMetrics, 30000);
    
    // Carrossel: Troca a cada 5 segundos (0, 1, 2)
    const displayInterval = setInterval(() => {
        setMetricsDisplayMode(prev => (prev + 1) % 3);
    }, 5000);

    // Monitor de Abas: Atualiza a cada 10 segundos
    const tabMonitorInterval = setInterval(() => {
        chrome.runtime.sendMessage({ type: 'COUNT_ACTIVE_TABS' }, (response) => {
            if (response) {
                setMetrics(prev => ({ 
                    ...prev, 
                    activeTabs: response.count, 
                    totalTabs: response.totalTabs 
                }));
            }
        });
    }, 10000);

    return () => {
        clearInterval(metricInterval);
        clearInterval(displayInterval);
        clearInterval(tabMonitorInterval);
    };
  }, [settings, currentCount]);

  const calculateMetrics = () => {
    const parseTime = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    };

    const start = parseTime(settings.startTime);
    const end = parseTime(settings.endTime);
    const lStart = parseTime(settings.lunchStart);
    const lEnd = parseTime(settings.lunchEnd);
    const now = new Date();

    const lunchDurationMs = lEnd.getTime() - lStart.getTime();
    const totalExpedienteMs = end.getTime() - start.getTime();
    const workMs = totalExpedienteMs - lunchDurationMs;
    
    // Ritmo ideal fixo da meta
    const oTargetPace = settings.dailyGoal / (workMs / (1000 * 60 * 60));

    // Tempo corrido bruto
    const elapsedBrutoMs = Math.min(now.getTime(), end.getTime()) - start.getTime();
    
    // Cálculo Automático de Almoço Decorrido
    let lunchConsumedMs = 0;
    if (now > lEnd) {
      lunchConsumedMs = lunchDurationMs;
    } else if (now > lStart) {
      lunchConsumedMs = now.getTime() - lStart.getTime();
    }

    if (settings.isLunchTaken) {
      lunchConsumedMs = lunchDurationMs;
    }

    let workedMsSoFar = elapsedBrutoMs - lunchConsumedMs;
    workedMsSoFar = Math.max(0, workedMsSoFar);

    const targetAtLunchStart = Math.floor(((lStart.getTime() - start.getTime()) / (1000 * 60 * 60)) * oTargetPace);
    const isCloseToLunch = now < lStart && (lStart.getTime() - now.getTime()) < (30 * 60 * 1000);

    let shouldHaveNow = Math.floor((workedMsSoFar / (1000 * 60 * 60)) * oTargetPace);
    
    // Se está perto do almoço, trava a meta no alvo do almoço para o "Sprint"
    if (isCloseToLunch) {
        shouldHaveNow = targetAtLunchStart;
    }

    // Tempo restante de TRABALHO ATIVO
    let remainingActiveMs = workMs - workedMsSoFar;
    remainingActiveMs = Math.max(0, remainingActiveMs);
    
    const remHours = Math.floor(remainingActiveMs / (1000 * 60 * 60));
    const remMins = Math.floor((remainingActiveMs % (1000 * 60 * 60)) / (1000 * 60));

    const remainingMigrationCount = Math.max(0, settings.dailyGoal - currentCount);
    const neededPace = (remainingActiveMs / (1000 * 60 * 60)) > 0 
        ? remainingMigrationCount / (remainingActiveMs / (1000 * 60 * 60)) 
        : 0;

    const actualPace = (workedMsSoFar / (1000 * 60 * 60)) > 0
        ? currentCount / (workedMsSoFar / (1000 * 60 * 60))
        : 0;

    const goalPct = Math.min(100, (currentCount / settings.dailyGoal) * 100);
    const dayProgressPct = Math.min(100, (workedMsSoFar / workMs) * 100);

    setMetrics(prev => ({
      ...prev,
      remaining: remainingMigrationCount,
      neededPace: neededPace,
      totalWorkHours: workMs / (1000 * 60 * 60),
      percentage: goalPct,
      shouldHaveNow: Math.min(settings.dailyGoal, shouldHaveNow),
      timeRemainingStr: `${remHours}h ${remMins}m`,
      timePercentage: dayProgressPct,
      currentActualPace: actualPace,
      originalTargetPace: oTargetPace,
      isCloseToLunch,
      lunchTarget: targetAtLunchStart
    }));
  };



  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await storage.setWorkSettings(settings);
    setIsEditing(false);
    calculateMetrics();
  };

  const [showMilestones, setShowMilestones] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="sgp-card sgp-work-pace-card animate-fade">
      <div className="sgp-card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span onClick={() => setShowMilestones(!showMilestones)} style={{ cursor: 'pointer' }}>
            📊 {showMilestones ? 'Tabela' : 'Meta Diária'} {showMilestones ? '◀' : '▶'}
        </span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button 
            onClick={() => setIsEditing(!isEditing)} 
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '0.8rem', opacity: 0.7 }}
          >
            {isEditing ? '✖' : '⚙️'}
          </button>
        </div>
      </div>

      {!isEditing ? (
        <div className="sgp-work-pace-content">
          {!showMilestones ? (
            <>
              <div className="sgp-pace-summary" style={{ 
                background: metrics.isCloseToLunch ? 'rgba(137, 180, 250, 0.15)' : (currentCount >= metrics.shouldHaveNow ? 'rgba(166, 227, 161, 0.1)' : 'rgba(243, 139, 168, 0.1)'),
                padding: '8px',
                borderRadius: '8px',
                marginBottom: '10px',
                border: `1px solid ${metrics.isCloseToLunch ? 'rgba(137, 180, 250, 0.3)' : (currentCount >= metrics.shouldHaveNow ? 'rgba(166, 227, 161, 0.2)' : 'rgba(243, 139, 168, 0.2)')}`
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'base-line' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--sgp-text-muted)' }}>
                    {metrics.isCloseToLunch ? '🏃 SPRINT P/ ALMOÇO' : 'Métricas Agora:'}
                  </span>
                  <span style={{ 
                    fontSize: '0.8rem', 
                    fontWeight: 'bold', 
                    color: metrics.isCloseToLunch ? '#89b4fa' : (currentCount >= metrics.shouldHaveNow ? '#a6e3a1' : '#f38ba8') 
                  }}>
                    {metrics.isCloseToLunch ? 'MISSÃO' : (currentCount >= metrics.shouldHaveNow ? '📈 OK' : '📉 LENTO')}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', alignItems: 'center' }}>
                  <div style={{ textAlign: 'center', flex: 1 }}>
                    <div style={{ fontSize: '0.6rem', opacity: 0.7 }}>Feito</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: '900' }}>{currentCount}</div>
                  </div>
                  
                  <div style={{ 
                    flex: 1, 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center',
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '6px',
                    padding: '4px 0'
                  }}>
                    <div style={{ fontSize: '0.5rem', opacity: 0.6 }}>SALDO</div>
                    <div style={{ 
                        fontSize: '1rem', 
                        fontWeight: '900', 
                        color: currentCount - metrics.shouldHaveNow >= 0 ? '#a6e3a1' : '#f38ba8' 
                    }}>
                      {currentCount - metrics.shouldHaveNow >= 0 ? '+' : ''}{currentCount - metrics.shouldHaveNow}
                    </div>
                  </div>

                  <div style={{ textAlign: 'center', flex: 1 }}>
                    <div style={{ fontSize: '0.6rem', opacity: 0.7 }}>Esperado</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: '900', opacity: 0.8 }}>{metrics.shouldHaveNow}</div>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', marginBottom: '4px', opacity: 0.8 }}>
                    <span>🎯 Meta Migrações</span>
                    <span>{Math.round(metrics.percentage)}%</span>
                </div>
                <div className="sgp-pace-progress-bar">
                    <div className="sgp-pace-progress-fill" style={{ width: `${metrics.percentage}%` }}></div>
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', marginBottom: '4px', opacity: 0.8 }}>
                    <span>⏱️ Jornada de Trabalho</span>
                    <span>{Math.round(metrics.timePercentage)}%</span>
                </div>
                <div className="sgp-pace-progress-bar" style={{ height: '4px', opacity: 0.6 }}>
                    <div className="sgp-pace-progress-fill" style={{ width: `${metrics.timePercentage}%`, background: '#94e2d5' }}></div>
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px' }}>
                {metricsDisplayMode === 0 ? (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Faltam</span>
                      <span className="sgp-pace-value">{metrics.remaining}</span>
                    </div>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Tempo Ativo</span>
                      <span className="sgp-pace-value" style={{ fontSize: '0.9rem' }}>{metrics.timeRemainingStr}</span>
                    </div>
                  </>
                ) : metricsDisplayMode === 1 ? (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Ritmo Atu.</span>
                      <span className="sgp-pace-value">{metrics.currentActualPace.toFixed(1)}/h</span>
                    </div>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Ritmo Meta</span>
                      <span className="sgp-pace-value">{metrics.originalTargetPace.toFixed(1)}/h</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Em Paralelo</span>
                      <span className="sgp-pace-value">{metrics.activeTabs}</span>
                    </div>
                    <div className="sgp-pace-stat animate-fade" title="Abas .53 abertas no momento">
                      <span className="sgp-pace-label">Abas .53</span>
                      <span className="sgp-pace-value">{metrics.totalTabs}</span>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="sgp-milestones-list" style={{ maxHeight: '220px', overflowY: 'auto', fontSize: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px', borderBottom: '1px solid rgba(255,255,255,0.1)', opacity: 0.6, fontSize: '0.65rem' }}>
                    <span>INTERVALO</span>
                    <span>META ACUMULADA</span>
                </div>
                {(() => {
                    const parseTime = (t: string) => {
                        const [h, m] = t.split(':').map(Number);
                        const d = new Date();
                        d.setHours(h, m, 0, 0);
                        return d;
                    };
                    const start = parseTime(settings.startTime);
                    const end = parseTime(settings.endTime);
                    const lStart = parseTime(settings.lunchStart);
                    const lEnd = parseTime(settings.lunchEnd);
                    const pace = settings.dailyGoal / metrics.totalWorkHours;
                    
                    const rows = [];
                    let curr = new Date(start);
                    let accumulatedWorkHours = 0;

                    while (curr < end) {
                        const sStart = new Date(curr);
                        const sEnd = new Date(curr);
                        sEnd.setHours(sEnd.getHours() + 1);
                        if (sEnd > end) sEnd.setTime(end.getTime());

                        // Overlap com lunch
                        const overlapStart = Math.max(sStart.getTime(), lStart.getTime());
                        const overlapEnd = Math.min(sEnd.getTime(), lEnd.getTime());
                        const lunchMs = (overlapEnd > overlapStart) ? (overlapEnd - overlapStart) : 0;
                        const workMs = (sEnd.getTime() - sStart.getTime()) - lunchMs;

                        accumulatedWorkHours += (workMs / (1000 * 60 * 60));
                        const target = Math.floor(accumulatedWorkHours * pace);
                        const isLunchFull = workMs === 0 && lunchMs > 0;

                        rows.push({
                            label: `${sStart.getHours().toString().padStart(2, '0')}:${sStart.getMinutes().toString().padStart(2, '0')} - ${sEnd.getHours().toString().padStart(2, '0')}:${sEnd.getMinutes().toString().padStart(2, '0')}`,
                            target: isLunchFull ? 'ALMOÇO ☕' : Math.min(settings.dailyGoal, target),
                            isLunch: lunchMs > 0
                        });

                        curr = sEnd;
                    }

                    return rows.map((row, i) => (
                        <div key={i} style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            padding: '6px 8px', 
                            borderBottom: '1px solid rgba(255,255,255,0.05)',
                            background: row.isLunch ? 'rgba(255,255,255,0.02)' : 'transparent',
                            opacity: row.isLunch && row.target === 'ALMOÇO ☕' ? 0.5 : 1
                        }}>
                            <span style={{ color: 'var(--sgp-text-muted)' }}>{row.label}</span>
                            <span style={{ fontWeight: 'bold', color: row.target === 'ALMOÇO ☕' ? '#fab387' : 'var(--sgp-accent)' }}>{row.target}</span>
                        </div>
                    ));
                })()}
            </div>
          )}
          
          <div style={{ fontSize: '0.6rem', color: 'var(--sgp-text-muted)', marginTop: '8px', textAlign: 'center', opacity: 0.8 }}>
            Meta: <b>{settings.dailyGoal}</b> | Almoço: <b>{settings.lunchStart}-{settings.lunchEnd}</b>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="sgp-pace-form">
          <div className="sgp-pace-field">
            <label>Entrada:</label>
            <input type="time" value={settings.startTime} onChange={e => setSettings({...settings, startTime: e.target.value})} />
          </div>
          <div className="sgp-pace-field">
            <label>Saída:</label>
            <input type="time" value={settings.endTime} onChange={e => setSettings({...settings, endTime: e.target.value})} />
          </div>
          <div className="sgp-pace-field" style={{ background: 'rgba(255,255,255,0.03)', padding: '4px', borderRadius: '4px' }}>
            <label>Almoço:</label>
            <div style={{ display: 'flex', gap: '4px' }}>
                <input type="time" value={settings.lunchStart} onChange={e => setSettings({...settings, lunchStart: e.target.value})} style={{ width: '65px' }} />
                <span>-</span>
                <input type="time" value={settings.lunchEnd} onChange={e => setSettings({...settings, lunchEnd: e.target.value})} style={{ width: '65px' }} />
            </div>
          </div>
          <div className="sgp-pace-field">
            <label>Meta Diária:</label>
            <input type="number" value={settings.dailyGoal} onChange={e => setSettings({...settings, dailyGoal: Number(e.target.value)})} />
          </div>
          <div className="sgp-pace-field">
            <label>Almoço Feito:</label>
            <input 
              type="checkbox" 
              checked={settings.isLunchTaken} 
              onChange={e => setSettings({...settings, isLunchTaken: e.target.checked})} 
              style={{ width: '18px', height: '18px' }}
            />
          </div>
          <button type="submit" className="sgp-btn sgp-btn-primary" style={{ marginTop: '8px', padding: '4px' }}>Salvar</button>
        </form>
      )}
    </div>
  );
};

export default WorkPace;
