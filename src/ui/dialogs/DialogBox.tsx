interface DialogBoxProps {
  speaker?: string;
  text: string;
  onNext: () => void;
}

export function DialogBox({ speaker, text, onNext }: DialogBoxProps) {
  return (
    <div className="dialog-overlay" onClick={onNext}>
      <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
        {speaker && (
          <div style={{ fontWeight: 700, color: '#d4af37', marginBottom: 6 }}>
            {speaker}
          </div>
        )}
        <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 12 }}>{text}</div>
        <div style={{ textAlign: 'right' }}>
          <button type="button" className="btn btn-primary" onClick={onNext}>
            繼續（空白鍵）
          </button>
        </div>
      </div>
    </div>
  );
}
