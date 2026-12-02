import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasAllPermissions,
  hasPermission,
  isPermission,
  PERMISSIONS,
  ROLE_PERMISSIONS,
} from '../src/lib/auth/permissions.ts';
import {
  ADMIN_ROLES,
  hasAnyRole,
  isAppRole,
  pickHighestRole,
  pickHighestRoleOrNull,
  ROLE_RANK,
  SUPER_ADMIN_ROLES,
  type AppRole,
} from '../src/lib/auth/roles.ts';

const roles = (...values: AppRole[]): AppRole[] => values;

test('role permission matrix escalates from customer to super admin', () => {
  assert.deepEqual([...ROLE_PERMISSIONS.customer], []);
  assert.ok(ROLE_PERMISSIONS.staff.includes('orders.read'));
  assert.ok(!ROLE_PERMISSIONS.staff.includes('payments.read'));
  assert.ok(ROLE_PERMISSIONS.manager.includes('ledger.read'));
  assert.ok(!ROLE_PERMISSIONS.manager.includes('users.manage'));
  assert.ok(ROLE_PERMISSIONS.admin.includes('roles.manage'));
  assert.deepEqual([...ROLE_PERMISSIONS.super_admin], [...PERMISSIONS]);

  for (const permission of ROLE_PERMISSIONS.staff) {
    assert.ok(ROLE_PERMISSIONS.manager.includes(permission));
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission));
  }
  for (const permission of ROLE_PERMISSIONS.manager) {
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission));
  }
  for (const permission of ROLE_PERMISSIONS.admin) {
    assert.ok(ROLE_PERMISSIONS.super_admin.includes(permission));
  }
});

test('hasPermission checks every role in the union', () => {
  assert.equal(hasPermission(roles('customer'), 'orders.read'), false);
  assert.equal(hasPermission(roles('staff'), 'orders.read'), true);
  assert.equal(hasPermission(roles('staff', 'manager'), 'analytics.read'), true);
  assert.equal(hasPermission(roles('staff'), 'analytics.read'), false);
  assert.equal(hasPermission(roles(), 'orders.read'), false);
});

test('hasAllPermissions requires every permission across the role union', () => {
  assert.equal(hasAllPermissions(roles('staff', 'manager'), ['orders.read', 'ledger.read']), true);
  assert.equal(hasAllPermissions(roles('staff'), ['orders.read', 'ledger.read']), false);
  assert.equal(hasAllPermissions(roles('customer'), []), true);
  assert.equal(hasAllPermissions(roles('super_admin'), PERMISSIONS), true);
});

test('pickHighestRole ignores invalid roles and falls back to customer', () => {
  assert.equal(ROLE_RANK.customer < ROLE_RANK.staff, true);
  assert.equal(ROLE_RANK.staff < ROLE_RANK.manager, true);
  assert.equal(ROLE_RANK.manager < ROLE_RANK.admin, true);
  assert.equal(ROLE_RANK.admin < ROLE_RANK.super_admin, true);
  assert.equal(pickHighestRole(['customer', 'admin', 'manager', 'staff', 'super_admin']), 'super_admin');
  assert.equal(pickHighestRole(['customer', 'unknown', null, undefined]), 'customer');
  assert.equal(pickHighestRole([]), 'customer');
  assert.equal(pickHighestRoleOrNull(['ADMIN', 'unknown']), null);
  assert.equal(pickHighestRoleOrNull(['manager', 'staff']), 'manager');
  assert.equal(isAppRole('admin'), true);
  assert.equal(isAppRole('ADMIN'), false);
  assert.equal(isPermission('roles.manage'), true);
  assert.equal(isPermission('roles.delete'), false);
});

test('admin role assignment requires both users.manage and roles.manage', () => {
  const canAssignAdmin = (grantedBy: readonly AppRole[]) =>
    hasPermission(grantedBy, 'users.manage') && hasPermission(grantedBy, 'roles.manage');

  assert.deepEqual([...ADMIN_ROLES], ['admin', 'super_admin']);
  assert.deepEqual([...SUPER_ADMIN_ROLES], ['super_admin']);
  assert.equal(canAssignAdmin(roles('admin')), true);
  assert.equal(canAssignAdmin(roles('super_admin')), true);
  assert.equal(canAssignAdmin(roles('manager')), false);
  assert.equal(canAssignAdmin(roles('staff', 'manager')), false);
  assert.equal(hasAnyRole(roles('manager'), SUPER_ADMIN_ROLES), false);
  assert.equal(hasAnyRole(roles('super_admin'), SUPER_ADMIN_ROLES), true);
  assert.equal(hasPermission(roles('manager'), 'roles.manage'), false);
});
