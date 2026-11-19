import { en } from '../../i18n/en';
import { CategoryManagerList } from '../../ui/components/CategoryManagerList';
import { TabScene } from '../../ui/components/TabScene';

export default function QuestCategoriesScreen() {
  return (
    <TabScene>
      <CategoryManagerList title={en.settings.categoriesTitle} />
    </TabScene>
  );
}
