import { ProjectDataSchema, type ProjectData } from '../../core/index.ts';

/** 將專案匯出並下載為 .mm3proj.json */
export function exportProjectAsJson(project: ProjectData): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = project.meta.title.replace(/[\\/:*?"<>|]/g, '_') || 'project';
  a.href = url;
  a.download = `${safeName}.mm3proj.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** 解析並以 Zod 驗證匯入的 JSON 專案檔 */
export async function importProjectFromFile(
  file: File,
): Promise<{ ok: true; data: ProjectData } | { ok: false; error: string }> {
  try {
    const text = await file.text();
    const raw: unknown = JSON.parse(text);
    const parsed = ProjectDataSchema.safeParse(raw);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const path = firstIssue?.path.join('.') || 'root';
      return {
        ok: false,
        error: `專案格式驗證失敗（${path}）：${firstIssue?.message ?? '結構錯誤'}`,
      };
    }
    return { ok: true, data: parsed.data };
  } catch (err) {
    return {
      ok: false,
      error: `無法解析 JSON 檔案：${err instanceof Error ? err.message : '未知錯誤'}`,
    };
  }
}

/** Dev 模式專用：透過 Vite Dev Server 將專案直接寫入 src/data/starterProject.json */
export async function saveProjectToStarterFile(
  project: ProjectData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!import.meta.env.DEV) {
    return { ok: false, error: '僅支援在 npm run dev 開發模式下寫入預設檔。' };
  }
  try {
    const res = await fetch('/__dev/save-starter-project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });
    const data = (await res.json()) as { ok: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error ?? `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '無法連線至 Vite Dev Server',
    };
  }
}
