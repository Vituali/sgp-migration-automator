import { SvgIcon } from "./svgIcon";

const emojiToIcon: Record<string, string> = {
  "🚀": "rocket",
  "⚙️": "settings",
  "✅": "check-circle-2",
  "❌": "x-circle",
  "⚠️": "alert-triangle",
  "⏳": "hourglass",
  "📦": "package",
  "🌐": "globe",
  "🛠️": "wrench",
  "📌": "pin",
  "👤": "user",
  "🔍": "search",
  "✏️": "pencil",
  "🗑️": "trash-2",
  "📊": "bar-chart-3",
  "📋": "clipboard-list",
  "📡": "satellite",
  "🔄": "refresh-cw",
  "🎯": "target",
  "💡": "lightbulb",
  "▶️": "play",
  "▶": "play",
  "◀": "chevron-left",
  "⏭️": "skip-forward",
  "📥": "download",
  "🧹": "eraser",
  "🎨": "palette",
  "🤖": "bot",
  "✨": "sparkles",
  "📤": "upload",
  "💾": "save",
  "🛰️": "satellite",
  "📈": "trending-up",
  "📉": "trending-down",
  "🏃": "zap",
  "👑": "crown",
  "☕": "coffee",
  "✔": "check",
  "✓": "check",
  "⏩": "fast-forward",
  "⚡": "zap",
  "●": "circle",
  "⬅": "arrow-left",
  "▼": "chevron-down",
  "▲": "chevron-up",
  "↺": "rotate-ccw",
  "✖": "x",
  "✕": "x",
  "💀": "ban",
  "📜": "scroll-text",
  "⏱️": "timer",
  "⚪": "circle",
};

interface IconProps {
  name: string;
  size?: number;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ name, size = 16, className }) => {
  const iconName = emojiToIcon[name];
  if (!iconName) return <span className={className}>{name}</span>;
  return <SvgIcon name={iconName} size={size} className={className} />;
};
