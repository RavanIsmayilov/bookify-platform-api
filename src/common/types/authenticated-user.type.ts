import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  organizationId: string;
  email: string;
  role: Role;
  staffProfileId?: string | null;
}

export interface RequestContext {
  requestId: string;
  user?: AuthenticatedUser;
}
