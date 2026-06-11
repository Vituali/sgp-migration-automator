type ToastType = "error" | "success" | "info" | "warning";

class ToastManager {
  private initContainer() {
    let container = document.getElementById(
      "sgp-toast-container"
    ) as HTMLDivElement;
    if (!container || !document.body.contains(container)) {
      container = document.createElement("div");
      container.id = "sgp-toast-container";
      container.style.setProperty("position", "fixed", "important");
      container.style.setProperty("top", "20px", "important");
      container.style.setProperty("right", "20px", "important");
      container.style.setProperty("z-index", "2147483647", "important");
      container.style.setProperty("display", "flex", "important");
      container.style.setProperty("flex-direction", "column", "important");
      container.style.setProperty("gap", "10px", "important");
      container.style.setProperty("pointer-events", "none", "important");
      document.body.appendChild(container);
    }
    return container;
  }

  public show(message: string, type: ToastType = "info", duration = 4000) {
    const container = this.initContainer();

    const toast = document.createElement("div");
    toast.innerText = message;
    toast.style.setProperty("padding", "14px 24px", "important");
    toast.style.setProperty("border-radius", "8px", "important");
    toast.style.setProperty(
      "box-shadow",
      "0 8px 24px rgba(0,0,0,0.3)",
      "important"
    );
    toast.style.setProperty("color", "#ffffff", "important");
    toast.style.setProperty(
      "font-family",
      "system-ui, -apple-system, sans-serif",
      "important"
    );
    toast.style.setProperty("font-weight", "600", "important");
    toast.style.setProperty("font-size", "14px", "important");
    toast.style.setProperty("line-height", "1.4", "important");
    toast.style.setProperty("opacity", "0", "important");
    toast.style.setProperty("transform", "translateY(-10px)", "important");
    toast.style.setProperty(
      "transition",
      "opacity 0.3s ease, transform 0.3s ease",
      "important"
    );
    toast.style.setProperty("pointer-events", "auto", "important");
    toast.style.setProperty("cursor", "pointer", "important");
    toast.style.setProperty("max-width", "350px", "important");
    toast.style.setProperty(
      "border-left",
      "5px solid rgba(0,0,0,0.1)",
      "important"
    );
    toast.style.setProperty("display", "block", "important");

    if (type === "error")
      toast.style.setProperty("background-color", "#ff3b30", "important");
    else if (type === "success")
      toast.style.setProperty("background-color", "#34c759", "important");
    else if (type === "warning")
      toast.style.setProperty("background-color", "#ff9500", "important");
    else toast.style.setProperty("background-color", "#007aff", "important");

    toast.onclick = () => this.remove(toast);

    container.appendChild(toast);

    // Trigger animation with a slight delay to ensure the browser processes the append
    setTimeout(() => {
      toast.style.setProperty("opacity", "1", "important");
      toast.style.setProperty("transform", "translateY(0)", "important");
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
