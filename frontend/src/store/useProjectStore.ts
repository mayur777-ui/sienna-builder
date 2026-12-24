import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

interface ProjectState {
  projectId: string;
  projectName: string;
  setProject: (id: string, name: string) => void;
  clearProject: () => void;
}

export const useProjectStore = create<ProjectState>()(
  devtools(
    persist(
      (set) => ({
        projectId: '',
        projectName: '',
        setProject: (projectId, projectName) =>
          set({ projectId, projectName }, false, 'project/set'),
        clearProject: () =>
          set({ projectId: '', projectName: '' }, false, 'project/clear'),
      }),
      { name: 'sienna-project' }
    ),
    { name: 'ProjectStore' }
  )
);
