import { get, set } from 'idb-keyval';
import { ProjectDataSchema, type ProjectData } from '../../core/index.ts';

const PROJECT_STORAGE_KEY = 'mm3_editor_project_v1';

/** 將專案自動暫存至 IndexedDB */
export async function saveProjectToIndexedDb(
  project: ProjectData,
): Promise<void> {
  await set(PROJECT_STORAGE_KEY, project);
}

/** 從 IndexedDB 讀取暫存專案（若格式不符則回傳 null） */
export async function loadProjectFromIndexedDb(): Promise<ProjectData | null> {
  const raw = await get<unknown>(PROJECT_STORAGE_KEY);
  if (!raw) return null;
  const parsed = ProjectDataSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
