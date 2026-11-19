import { en } from '../../i18n/en';
import { CategoryManagerList } from '../../ui/components/CategoryManagerList';

export default function SettingsCategoriesScreen() {
  return <CategoryManagerList title={en.settings.categoriesTitle} />;
}
