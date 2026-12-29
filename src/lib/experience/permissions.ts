import type { AppRole } from '../auth/roles.ts';
import { hasPermission, ROLE_PERMISSIONS, type Permission } from '../auth/permissions.ts';
import type { ExperienceGovernancePersona } from './types.ts';

export const EXPERIENCE_GOVERNANCE_PERSONAS = [
  'owner',
  'marketing_manager',
  'content_editor',
  'designer',
  'viewer',
] as const satisfies readonly ExperienceGovernancePersona[];

export type { ExperienceGovernancePersona };

export function isValidExperienceRolePersona(
  value: unknown
): value is ExperienceGovernancePersona {
  return (
    typeof value === 'string' &&
    (EXPERIENCE_GOVERNANCE_PERSONAS as readonly string[]).includes(value)
  );
}

export const EXPERIENCE_CAPABILITIES = [
  'experience.read',
  'experience.write',
  'experience.campaigns',
  'experience.social',
  'experience.design',
  'experience.templates',
  'experience.submit_draft',
  'experience.review',
  'experience.approve',
  'experience.publish',
  'experience.brand',
  'experience.ads.approve',
  'experience.automation',
  'payments.admin',
  'users.manage',
] as const;

export type ExperienceCapability = (typeof EXPERIENCE_CAPABILITIES)[number];

export interface ExperienceGovernancePersonaDefinition {
  persona: ExperienceGovernancePersona;
  label: string;
  mappedAppRole: AppRole;
  description: string;
  capabilities: readonly ExperienceCapability[];
  adaptedPermissions: readonly Permission[];
}

export const EXPERIENCE_PERSONA_MATRIX: Record<
  ExperienceGovernancePersona,
  ExperienceGovernancePersonaDefinition
> = {
  owner: {
    persona: 'owner',
    label: 'Owner',
    mappedAppRole: 'super_admin',
    description:
      'Full platform control: global brand configuration, publishing & launch approvals, external ad spend authorization, financial/payment administration, automation execution, and role governance.',
    capabilities: EXPERIENCE_CAPABILITIES,
    adaptedPermissions: ROLE_PERMISSIONS.super_admin,
  },
  marketing_manager: {
    persona: 'marketing_manager',
    label: 'Marketing Manager',
    mappedAppRole: 'manager',
    description:
      'Unified campaign creation, content editing, social media planning, and creative asset management. Requires Owner approval for launches and paid ad spend.',
    capabilities: [
      'experience.read',
      'experience.write',
      'experience.campaigns',
      'experience.social',
      'experience.templates',
      'experience.submit_draft',
      'experience.review',
    ],
    adaptedPermissions: [
      'experience.read',
      'experience.write',
      'experience.campaigns',
      'experience.social',
      'marketing.read',
      'marketing.update',
    ],
  },
  content_editor: {
    persona: 'content_editor',
    label: 'Content Editor',
    mappedAppRole: 'manager',
    description:
      'Page copy editing, banner editing, template customization, and draft submission into the editorial review queue.',
    capabilities: [
      'experience.read',
      'experience.write',
      'experience.templates',
      'experience.submit_draft',
    ],
    adaptedPermissions: ['experience.read', 'experience.write', 'experience.templates'],
  },
  designer: {
    persona: 'designer',
    label: 'Designer',
    mappedAppRole: 'manager',
    description:
      'Brand asset library curation, seasonal theme styling, Web-Native Motion presets, and reusable template authoring. Global publish requires Owner approval.',
    capabilities: [
      'experience.read',
      'experience.design',
      'experience.templates',
      'experience.submit_draft',
    ],
    adaptedPermissions: ['experience.read', 'experience.design', 'experience.templates'],
  },
  viewer: {
    persona: 'viewer',
    label: 'Viewer',
    mappedAppRole: 'staff',
    description:
      'Read-only visibility across Experience studios, live calendar schedules, performance summaries, and audit history.',
    capabilities: ['experience.read'],
    adaptedPermissions: ['experience.read'],
  },
};

/**
 * Resolves the effective governance persona from underlying verified AppRoles plus
 * an optional owner-assigned scoping override. Prevents privilege escalation:
 * non-owner roles can never escalate into the Owner governance tier.
 */
export function resolveEffectivePersona(
  roles: readonly AppRole[],
  assignedPersona?: ExperienceGovernancePersona | null
): ExperienceGovernancePersona {
  if (roles.includes('super_admin') || roles.includes('admin')) {
    if (assignedPersona && assignedPersona !== 'owner') {
      return assignedPersona;
    }
    return 'owner';
  }
  if (roles.includes('manager')) {
    if (
      assignedPersona === 'marketing_manager' ||
      assignedPersona === 'content_editor' ||
      assignedPersona === 'designer' ||
      assignedPersona === 'viewer'
    ) {
      return assignedPersona;
    }
    return 'marketing_manager';
  }
  if (roles.includes('staff')) {
    return 'viewer';
  }
  return 'viewer';
}

/**
 * Checks whether an actor holding both verified AppRoles and a scoped governance persona
 * is permitted to perform an Experience Engine capability. Both layers must permit it.
 */
export function canGovernancePersonaPerform(params: {
  roles: readonly AppRole[];
  assignedPersona?: ExperienceGovernancePersona | null;
  capability: ExperienceCapability;
}): boolean {
  const effectivePersona = resolveEffectivePersona(params.roles, params.assignedPersona);
  const def = EXPERIENCE_PERSONA_MATRIX[effectivePersona];
  if (!def.capabilities.includes(params.capability)) {
    return false;
  }

  switch (params.capability) {
    case 'experience.read':
      return hasPermission(params.roles, 'experience.read');
    case 'experience.write':
    case 'experience.submit_draft':
    case 'experience.review':
      return hasPermission(params.roles, 'experience.write');
    case 'experience.campaigns':
      return hasPermission(params.roles, 'experience.campaigns');
    case 'experience.social':
      return hasPermission(params.roles, 'experience.social');
    case 'experience.design':
      return hasPermission(params.roles, 'experience.design');
    case 'experience.templates':
      return hasPermission(params.roles, 'experience.templates');
    case 'experience.approve':
    case 'experience.publish':
      return hasPermission(params.roles, 'experience.publish');
    case 'experience.brand':
      return hasPermission(params.roles, 'experience.brand');
    case 'experience.ads.approve':
      return hasPermission(params.roles, 'experience.ads.approve');
    case 'experience.automation':
      return hasPermission(params.roles, 'experience.automation');
    case 'payments.admin':
      return hasPermission(params.roles, 'payments.read') && hasPermission(params.roles, 'ledger.manage');
    case 'users.manage':
      return hasPermission(params.roles, 'users.manage') && hasPermission(params.roles, 'roles.manage');
  }
}
