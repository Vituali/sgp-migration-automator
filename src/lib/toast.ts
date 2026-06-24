type ToastType = "error" | "success" | "info" | "warning";

const TOAST_STYLE_ID = "sgp-toast-styles";

const styles = `
#sgp-toast-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}
#sgp-toast-container > div {
  padding: 14px 24px;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.3);
  color: #fff;
  font-family: system-ui, -apple-system, sans-serif;
  font-weight: 600;
  font-size: 14px;
  line-height: 1.4;
  pointer-events: auto;
  cursor: pointer;
  max-width: 350px;
  border-left: 5px solid rgba(0,0,0,0.1);
  display: block;
}
#sgp-toast-container > div.sgp-toast-error { background: #ff3b30; }
#sgp-toast-container > div.sgp-toast-success { background: #34c759; }
#sgp-toast-container > div.sgp-toast-warning { background: #ff9500; }
#sgp-toast-container > div.sgp-toast-info { background: #007aff; }
`;

class ToastManager {
  private initContainer() {
    let container = document.getElementById(
      "sgp-toast-container"
    ) as HTMLDivElement;
    if (!container || !document.body.contains(container)) {
      this.injectStyles();
      container = document.createElement("div");
      container.id = "sgp-toast-container";
      document.body.appendChild(container);
    }
    return container;
  }

  private injectStyles() {
    if (document.getElementById(TOAST_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = TOAST_STYLE_ID;
    style.textContent = styles;
    document.head.appendChild(style);
  }

  public show(message: string, type: ToastType = "info", duration = 4000) {
    const container = this.initContainer();

    const toast = document.createElement("div");
    toast.innerText = message;
    toast.className = `sgp-toast-${type}`;
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-10px)";
    toast.style.transition = "opacity 0.3s ease, transform 0.3s ease";

    toast.onclick = () => this.remove(toast);

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    }, 10);

    if (duration > 0) {
      setTimeout(() => this.remove(toast), duration);
    }
  }

  private remove(toast: HTMLDivElement) {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-20px) scale(0.95)";
    setTimeout(() => {
      if (toast.parentElement) {
        toast.parentElement.removeChild(toast);
      }
    }, 300);
  }

  public error(msg: string, duration?: number) {
    this.show(msg, "error", duration);
  }
  public success(msg: string, duration?: number) {
    this.show(msg, "success", duration);
  }
  public info(msg: string, duration?: number) {
    this.show(msg, "info", duration);
  }
  public warning(msg: string, duration?: number) {
    this.show(msg, "warning", duration);
  }
}

export const toast = new ToastManager();
