import { PRODUCT } from '../../config/product';
import { listWhyDomains } from '../../db/repositories';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { addWhyDomain, removeWhyDomain, reorderWhyDomainList, updateWhyDomainLook } from '../../services/whyService';
import { CategoryManager } from '../components/CategoryManager';
import { whyFailure } from './whyForm';

/** Skill categories (the domains of the Competence page) on the same page as quest categories. */
export function SkillCategoryManagerList({ title }: { title: string }) {
  const db = useDb();
  const { data: domains } = useQuery(['why'], listWhyDomains);

  return (
    <CategoryManager
      title={title}
      addLabel={en.settings.addSkillCategory}
      note={en.settings.skillCategoriesNote}
      categories={domains}
      palette={PRODUCT.categories.colorPalette}
      icons={PRODUCT.categories.iconChoices}
      maxNameLength={PRODUCT.why.maxDomainNameLength}
      deleteBody={en.monPourquoi.deleteDomainBody}
      failure={whyFailure}
      onCreate={async (look) => {
        await addWhyDomain(db, systemClock, newId, look.name, look.color, look.icon);
      }}
      onUpdate={(id, look) => updateWhyDomainLook(db, systemClock, id, look)}
      onDelete={(id) => removeWhyDomain(db, id)}
      onMove={async (id, direction) => {
        const ids = (domains ?? []).map((domain) => domain.id);
        const index = ids.indexOf(id);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= ids.length) return;
        [ids[index], ids[target]] = [ids[target]!, ids[index]!];
        await reorderWhyDomainList(db, systemClock, ids);
      }}
    />
  );
}
