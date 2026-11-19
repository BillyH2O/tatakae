import { tabForPath } from '../tabBarPaths';

describe('tabForPath', () => {
  it('highlights the tab that owns a pushed screen', () => {
    expect(tabForPath('/')).toBe('/');
    expect(tabForPath('/training')).toBe('/training');
    expect(tabForPath('/focus')).toBe('/training');
    expect(tabForPath('/categories')).toBe('/');
    expect(tabForPath('/quests')).toBe('/training');
    expect(tabForPath('/quest/new')).toBe('/training');
    expect(tabForPath('/quest/task/abc')).toBe('/training');
    expect(tabForPath('/mon-pourquoi')).toBe('/training');
    expect(tabForPath('/journal')).toBe('/training');
    expect(tabForPath('/competence')).toBe('/training');
    expect(tabForPath('/stats')).toBe('/stats');
    expect(tabForPath('/sessions')).toBe('/stats');
    expect(tabForPath('/session/abc/edit')).toBe('/stats');
    expect(tabForPath('/profile')).toBe('/profile');
    expect(tabForPath('/settings/timer')).toBe('/profile');
  });
});
