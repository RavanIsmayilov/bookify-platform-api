import { createContext, use } from 'react';
import type { Organization, User } from '@/api/types';

export interface Workspace {
  organization: Organization;
  user: User;
  zone: string;
  canManage: boolean;
}

const WorkspaceContext = createContext<Workspace | null>(null);

export const WorkspaceProvider = WorkspaceContext.Provider;

export function useWorkspace() {
  const workspace = use(WorkspaceContext);
  if (!workspace) throw new Error('useWorkspace needs a WorkspaceProvider');
  return workspace;
}
