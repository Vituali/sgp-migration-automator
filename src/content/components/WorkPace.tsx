import { memo, useCallback, useEffect, useState } from "react";
import { Icon } from "../../lib/Icon";
import { storage, type WorkSettings } from "../../lib/storage";
import type {
  BackgroundRequest,
  BackgroundResponse,
} from "../../types/messages";

interface WorkPaceProps {
  currentCount: number;
}

const WorkPace = memo<WorkPaceProps>(({ currentCount }) => {
  const [settings, setSettings] = useState<WorkSettings>({
    startTime: "08:00",
    endTime: "18:00",
    lunchStart: "12:00",
    lunchEnd: "13:00",
    dailyGoal: 100,
    isLunchTaken: false,
  });

  const [metrics, setMetrics] = useState({
    remaining: 0,
    neededPace: 0,
    totalWorkHours: 0,
    percentage: 0,
    shouldHaveNow: 0,
    timeRemainingStr: "",
    timePercentage: 0,
    currentActualPace: 0,
    originalTargetPace: 0,
    isCloseToLunch: false,
    lunchTarget: 0,
    activeTabs: 0,
    totalTabs: 0,
  });

  const [metricsDisplayMode, setMetricsDisplayMode] = useState(0);

  const calculateMetrics = useCallback(() => {
    const parseTime = (t: string) => {
      const [h, m] = t.split(":").map(Number);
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
    const elapsedBrutoMs =
      Math.min(now.getTime(), end.getTime()) - start.getTime();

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

    const targetAtLunchStart = Math.floor(
      ((lStart.getTime() - start.getTime()) / (1000 * 60 * 60)) * oTargetPace
    );
    const isCloseToLunch =
      now < lStart && lStart.getTime() - now.getTime() < 30 * 60 * 1000;

    let shouldHaveNow = Math.floor(
      (workedMsSoFar / (1000 * 60 * 60)) * oTargetPace
    );

    // Se está perto do almoço, trava a meta no alvo do almoço para o "Sprint"
    if (isCloseToLunch) {
      shouldHaveNow = targetAtLunchStart;
    }

    // Tempo restante de TRABALHO ATIVO
    let remainingActiveMs = workMs - workedMsSoFar;
    remainingActiveMs = Math.max(0, remainingActiveMs);

    const remHours = Math.floor(remainingActiveMs / (1000 * 60 * 60));
    const remMins = Math.floor(
      (remainingActiveMs % (1000 * 60 * 60)) / (1000 * 60)
    );

    const remainingMigrationCount = Math.max(
      0,
      settings.dailyGoal - currentCount
    );
    const neededPace =
      remainingActiveMs / (1000 * 60 * 60) > 0
        ? remainingMigrationCount / (remainingActiveMs / (1000 * 60 * 60))
        : 0;

    const actualPace =
      workedMsSoFar / (1000 * 60 * 60) > 0
        ? currentCount / (workedMsSoFar / (1000 * 60 * 60))
        : 0;

    const goalPct = Math.min(100, (currentCount / settings.dailyGoal) * 100);
    const dayProgressPct = Math.min(100, (workedMsSoFar / workMs) * 100);

    setMetrics((prev) => ({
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
      lunchTarget: targetAtLunchStart,
    }));
  }, [settings, currentCount]);

  useEffect(() => {
    storage.getWorkSettings().then(setSettings);
  }, []);

  useEffect(() => {
    const timer = setTimeout(calculateMetrics, 0);
    const metricInterval = setInterval(calculateMetrics, 30000);

    // Carrossel: Troca a cada 5 segundos (0, 1, 2)
    const displayInterval = setInterval(() => {
      setMetricsDisplayMode((prev) => (prev + 1) % 3);
    }, 5000);

    // Monitor de Abas: Atualiza a cada 10 segundos
    const tabMonitorInterval = setInterval(() => {
      chrome.runtime.sendMessage<BackgroundRequest, BackgroundResponse>(
        { type: "COUNT_ACTIVE_TABS" },
        (response) => {
          if (response && "count" in response) {
            setMetrics((prev) => ({
              ...prev,
              activeTabs: response.count,
              totalTabs: response.totalTabs,
            }));
          }
        }
      );
    }, 10000);

    return () => {
      clearTimeout(timer);
      clearInterval(metricInterval);
      clearInterval(displayInterval);
      clearInterval(tabMonitorInterval);
    };
  }, [calculateMetrics]);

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
      <div className="sgp-card-title sgp-flex-row">
        <span
          onClick={() => setShowMilestones(!showMilestones)}
          className="sgp-cursor-pointer"
        >
          <Icon name="📊" /> {showMilestones ? "Tabela" : "Meta Diária"}{" "}
          {showMilestones ? <Icon name="◀" /> : <Icon name="▶" />}
        </span>
        <div className="sgp-flex-row-gap-8">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="sgp-pace-edit-btn"
          >
            {isEditing ? <Icon name="✖" /> : <Icon name="⚙️" />}
          </button>
        </div>
      </div>

      {!isEditing ? (
        <div className="sgp-work-pace-content">
          {!showMilestones ? (
            <>
              <div
                className={`sgp-pace-summary-box ${metrics.isCloseToLunch ? "sprint" : currentCount >= metrics.shouldHaveNow ? "ok" : "slow"}`}
              >
                <div className="sgp-flex-row-baseline">
                  <span className="sgp-pace-mini-label">
                    {metrics.isCloseToLunch ? (
                      <>
                        <Icon name="🏃" /> SPRINT P/ ALMOÇO
                      </>
                    ) : (
                      "Métricas Agora:"
                    )}
                  </span>
                  <span
                    className={`sgp-pace-status-indicator ${metrics.isCloseToLunch ? "sprint" : currentCount >= metrics.shouldHaveNow ? "ok" : "slow"}`}
                  >
                    {metrics.isCloseToLunch ? (
                      "MISSÃO"
                    ) : currentCount >= metrics.shouldHaveNow ? (
                      <>
                        <Icon name="📈" /> OK
                      </>
                    ) : (
                      <>
                        <Icon name="📉" /> LENTO
                      </>
                    )}
                  </span>
                </div>
                <div className="sgp-flex-row sgp-mt-4">
                  <div className="sgp-pace-count-box">
                    <div className="label">Feito</div>
                    <div className="val">{currentCount}</div>
                  </div>

                  <div className="sgp-pace-saldo-box">
                    <div className="label">SALDO</div>
                    <div
                      className={`val ${currentCount - metrics.shouldHaveNow >= 0 ? "positive" : "negative"}`}
                    >
                      {currentCount - metrics.shouldHaveNow >= 0 ? "+" : ""}
                      {currentCount - metrics.shouldHaveNow}
                    </div>
                  </div>

                  <div className="sgp-pace-count-box">
                    <div className="label">Esperado</div>
                    <div className="val muted">{metrics.shouldHaveNow}</div>
                  </div>
                </div>
              </div>

              <div className="sgp-mb-12">
                <div className="sgp-flex-row sgp-pace-progress-header">
                  <span>
                    <Icon name="🎯" /> Meta Migrações
                  </span>
                  <span>{Math.round(metrics.percentage)}%</span>
                </div>
                <div className="sgp-pace-progress-bar">
                  <div
                    className="sgp-pace-progress-fill"
                    style={{ width: `${metrics.percentage}%` }}
                  ></div>
                </div>
              </div>

              <div className="sgp-mb-16">
                <div className="sgp-flex-row sgp-pace-progress-header">
                  <span>
                    <Icon name="⏱️" /> Jornada de Trabalho
                  </span>
                  <span>{Math.round(metrics.timePercentage)}%</span>
                </div>
                <div className="sgp-pace-progress-bar thin-dim">
                  <div
                    className="sgp-pace-progress-fill teal"
                    style={{ width: `${metrics.timePercentage}%` }}
                  ></div>
                </div>
              </div>

              <div className="sgp-grid-2-col">
                {metricsDisplayMode === 0 ? (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Faltam</span>
                      <span className="sgp-pace-value">
                        {metrics.remaining}
                      </span>
                    </div>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Tempo Ativo</span>
                      <span className="sgp-pace-value sgp-pace-value.small">
                        {metrics.timeRemainingStr}
                      </span>
                    </div>
                  </>
                ) : metricsDisplayMode === 1 ? (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Ritmo Atu.</span>
                      <span className="sgp-pace-value">
                        {metrics.currentActualPace.toFixed(1)}/h
                      </span>
                    </div>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Ritmo Meta</span>
                      <span className="sgp-pace-value">
                        {metrics.originalTargetPace.toFixed(1)}/h
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="sgp-pace-stat animate-fade">
                      <span className="sgp-pace-label">Em Paralelo</span>
                      <span className="sgp-pace-value">
                        {metrics.activeTabs}
                      </span>
                    </div>
                    <div
                      className="sgp-pace-stat animate-fade"
                      title="Abas .53 abertas no momento"
                    >
                      <span className="sgp-pace-label">Abas .53</span>
                      <span className="sgp-pace-value">
                        {metrics.totalTabs}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="sgp-milestones-list">
              <div className="sgp-milestones-header-row">
                <span>INTERVALO</span>
                <span>META ACUMULADA</span>
              </div>
              {(() => {
                const parseTime = (t: string) => {
                  const [h, m] = t.split(":").map(Number);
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
                  const overlapStart = Math.max(
                    sStart.getTime(),
                    lStart.getTime()
                  );
                  const overlapEnd = Math.min(sEnd.getTime(), lEnd.getTime());
                  const lunchMs =
                    overlapEnd > overlapStart ? overlapEnd - overlapStart : 0;
                  const workMs = sEnd.getTime() - sStart.getTime() - lunchMs;

                  accumulatedWorkHours += workMs / (1000 * 60 * 60);
                  const target = Math.floor(accumulatedWorkHours * pace);
                  const isLunchFull = workMs === 0 && lunchMs > 0;

                  rows.push({
                    label: `${sStart.getHours().toString().padStart(2, "0")}:${sStart.getMinutes().toString().padStart(2, "0")} - ${sEnd.getHours().toString().padStart(2, "0")}:${sEnd.getMinutes().toString().padStart(2, "0")}`,
                    target: isLunchFull
                      ? "ALMOÇO"
                      : Math.min(settings.dailyGoal, target),
                    isLunch: lunchMs > 0,
                    isLunchFull,
                  });

                  curr = sEnd;
                }

                return rows.map((row, i) => (
                  <div
                    key={i}
                    className={`sgp-milestone-row ${row.isLunch ? "lunch" : ""} ${row.isLunch && row.isLunchFull ? "lunch-full" : ""}`}
                  >
                    <span className="label">{row.label}</span>
                    <span
                      className={`val ${row.isLunchFull ? "lunch-accent" : ""}`}
                    >
                      {row.isLunchFull ? (
                        <>
                          <span>ALMOÇO </span>
                          <Icon name="☕" size={14} />
                        </>
                      ) : (
                        row.target
                      )}
                    </span>
                  </div>
                ));
              })()}
            </div>
          )}

          <div className="sgp-pace-footer-text">
            Meta: <b>{settings.dailyGoal}</b> | Almoço:{" "}
            <b>
              {settings.lunchStart}-{settings.lunchEnd}
            </b>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="sgp-pace-form">
          <div className="sgp-pace-field">
            <label>Entrada:</label>
            <input
              type="time"
              value={settings.startTime}
              onChange={(e) =>
                setSettings({ ...settings, startTime: e.target.value })
              }
            />
          </div>
          <div className="sgp-pace-field">
            <label>Saída:</label>
            <input
              type="time"
              value={settings.endTime}
              onChange={(e) =>
                setSettings({ ...settings, endTime: e.target.value })
              }
            />
          </div>
          <div className="sgp-pace-field lunch-range">
            <label>Almoço:</label>
            <div className="sgp-btn-row">
              <input
                type="time"
                value={settings.lunchStart}
                onChange={(e) =>
                  setSettings({ ...settings, lunchStart: e.target.value })
                }
                className="sgp-pace-input-short"
              />
              <span>-</span>
              <input
                type="time"
                value={settings.lunchEnd}
                onChange={(e) =>
                  setSettings({ ...settings, lunchEnd: e.target.value })
                }
                className="sgp-pace-input-short"
              />
            </div>
          </div>
          <div className="sgp-pace-field">
            <label>Meta Diária:</label>
            <input
              type="number"
              value={settings.dailyGoal}
              onChange={(e) =>
                setSettings({ ...settings, dailyGoal: Number(e.target.value) })
              }
            />
          </div>
          <div className="sgp-pace-field">
            <label>Almoço Feito:</label>
            <input
              type="checkbox"
              checked={settings.isLunchTaken}
              onChange={(e) =>
                setSettings({ ...settings, isLunchTaken: e.target.checked })
              }
              className="sgp-pace-checkbox"
            />
          </div>
          <button
            type="submit"
            className="sgp-btn sgp-btn-primary sgp-pace-submit-btn"
          >
            Salvar
          </button>
        </form>
      )}
    </div>
  );
});

export default WorkPace;
