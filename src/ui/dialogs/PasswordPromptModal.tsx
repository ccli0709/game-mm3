import { useState } from 'react';

interface PasswordPromptModalProps {
  promptText: string;
  onSubmit: (input: string) => void;
  onCancel: () => void;
}

export function PasswordPromptModal({
  promptText,
  onSubmit,
  onCancel,
}: PasswordPromptModalProps) {
  const [value, setValue] = useState('');

  return (
    <div className="dialog-overlay">
      <div className="dialog-box">
        <div style={{ fontWeight: 700, color: '#d4af37', marginBottom: 6 }}>
          輸入密碼 / 回答謎語
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 10 }}>
          {promptText}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(value);
          }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            type="text"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="請輸入關鍵字..."
            style={{
              flex: 1,
              background: '#0d0f14',
              color: '#e6e2d8',
              border: '1px solid #8a6d3b',
              borderRadius: 4,
              padding: '6px 10px',
              fontSize: 14,
            }}
          />
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button type="submit" className="btn btn-primary">
            確認
          </button>
        </form>
      </div>
    </div>
  );
}
