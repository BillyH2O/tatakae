import { useLocalSearchParams } from 'expo-router';

import { PRODUCT } from '../../config/product';
import { listWhyDomains } from '../../db/repositories';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { addWhyDomain, addWhyObjective } from '../../services/whyService';
import { newObjectiveValues, ObjectiveForm } from '../../ui/why/ObjectiveForm';

function categoryFromParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && raw.length > 0 ? raw : null;
}

/** New objective. Opens on the category picked in the Competence filter. */
export default function NewObjectiveScreen() {
  const db = useDb();
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const domains = useQuery(['why'], listWhyDomains).data ?? [];

  return (
    <ObjectiveForm
      title={en.monPourquoi.addObjective}
      domains={domains}
      initial={newObjectiveValues(categoryFromParam(categoryId))}
      wallpaperId="new"
      submitLabel={en.common.create}
      onSubmit={async (values) => {
        // Without any skill category, the objective goes into a default one created on the spot.
        const domainId =
          values.domainId ||
          (await addWhyDomain(
            db,
            systemClock,
            newId,
            en.monPourquoi.defaultDomainName,
            PRODUCT.categories.colorPalette[0] ?? PRODUCT.habits.defaultColor,
          ));
        await addWhyObjective(db, systemClock, newId, domainId, values.title, {
          icon: values.icon,
          color: values.color,
          image: values.image,
        });
      }}
    />
  );
}
