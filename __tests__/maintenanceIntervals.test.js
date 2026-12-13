import { describeDue, getVehicleRecommendations } from '../src/utils/maintenanceUtils';

const ids = profile => getVehicleRecommendations(profile).map(item => item.id);

test('routine checks fit the drivetrain and cooling of the model', () => {
  expect(ids({ type: 'Motorcycle', model: 'Sniper 150' })).toEqual(
    expect.arrayContaining(['inspect-drive-chain', 'check-coolant']),
  );
  const click = ids({ type: 'Motorcycle', model: 'Click 125i' });
  expect(click).toContain('inspect-cvt-belt');
  expect(click).not.toContain('inspect-drive-chain');
  expect(ids({ type: 'Motorcycle', model: 'TMX 125' })).not.toContain('check-coolant');
  expect(ids({ type: 'Car', model: 'Vios' })).toContain('check-battery');
});

test('every routine check repeats on an interval', () => {
  getVehicleRecommendations({ type: 'Motorcycle', model: 'Sniper 150' }).forEach(item => {
    expect(item.intervalDays).toBeGreaterThan(0);
    expect(item.intervalLabel).toBeTruthy();
  });
});

test('due labels come from real dates, never from priority', () => {
  const now = new Date('2026-12-13T08:00:00');
  expect(describeDue({ nextDueAt: '2026-12-10' }, now)).toBe('Overdue');
  expect(describeDue({ due_date: '2026-12-13' }, now)).toBe('Due today');
  expect(describeDue({ dueDate: '2026-12-20' }, now)).toBe('Due in 7 days');
  expect(describeDue({ intervalLabel: 'Monthly' }, now)).toBe('Monthly');
  expect(describeDue({ source: 'diagnostic', priority: 'Urgent' }, now)).toBe('From diagnosis');
});
