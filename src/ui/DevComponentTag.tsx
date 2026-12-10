import { useGameStore } from '../store/index.ts';

interface DevComponentTagProps {
  name: string;
  corner?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

/** 開發／除錯用元件識別標籤（由後台專案規則 showComponentTags 控制顯示） */
export function DevComponentTag({
  name,
  corner = 'bottom-right',
}: DevComponentTagProps) {
  const visible = useGameStore((s) =>
    Boolean(s.project.meta.rules.showComponentTags),
  );
  if (!visible) return null;

  const posStyle =
    corner === 'top-left'
      ? { top: 4, left: 4 }
      : corner === 'top-right'
        ? { top: 4, right: 4 }
        : corner === 'bottom-left'
          ? { bottom: 4, left: 4 }
          : { bottom: 4, right: 4 };

  return (
    <span
      style={{
        position: 'absolute',
        ...posStyle,
        pointerEvents: 'none',
        zIndex: 60,
        background: 'rgba(11, 14, 20, 0.86)',
        border: '1px solid rgba(250, 204, 21, 0.65)',
        color: '#fde047',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: 10,
        lineHeight: 1.2,
        padding: '2px 5px',
        borderRadius: 4,
        userSelect: 'none',
      }}
    >
      @{name}
    </span>
  );
}
