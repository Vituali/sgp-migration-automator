/**
 * Utilitário para notificações sonoras profissionais usando a Web Audio API
 * Evita dependência de arquivos externos e problemas de carregamento
 */
export const playNotificationSound = (
  type: "success" | "alert" | "error" = "alert"
) => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(context.destination);

    const close = () => {
      context.close().catch(() => {});
    };

    // Configurações baseadas no tipo de alerta
    switch (type) {
      case "success":
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, context.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          1320,
          context.currentTime + 0.2
        );
        gainNode.gain.setValueAtTime(0.1, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          context.currentTime + 0.4
        );
        oscillator.start();
        oscillator.stop(context.currentTime + 0.4);
        oscillator.onended = close;
        break;

      case "error":
        oscillator.type = "sawtooth";
        oscillator.frequency.setValueAtTime(220, context.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(
          110,
          context.currentTime + 0.5
        );
        gainNode.gain.setValueAtTime(0.15, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          context.currentTime + 0.6
        );
        oscillator.start();
        oscillator.stop(context.currentTime + 0.6);
        oscillator.onended = close;
        break;
      default: {
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(660, context.currentTime);
        gainNode.gain.setValueAtTime(0.1, context.currentTime);

        oscillator.start();
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          context.currentTime + 0.1
        );

        const t2 = setTimeout(() => {
          try {
            const osc2 = context.createOscillator();
            const gain2 = context.createGain();
            osc2.connect(gain2);
            gain2.connect(context.destination);
            osc2.type = "triangle";
            osc2.frequency.setValueAtTime(880, context.currentTime);
            gain2.gain.setValueAtTime(0.1, context.currentTime);
            gain2.gain.exponentialRampToValueAtTime(
              0.01,
              context.currentTime + 0.15
            );
            osc2.start();
            osc2.stop(context.currentTime + 0.15);
            osc2.onended = close;
          } catch {
            close();
          }
        }, 150);

        oscillator.stop(context.currentTime + 0.1);
        oscillator.onended = () => {
          clearTimeout(t2);
          close();
        };
        break;
      }
    }
  } catch (e) {
    console.warn("[Notifications] Erro ao reproduzir som:", e);
  }
};
