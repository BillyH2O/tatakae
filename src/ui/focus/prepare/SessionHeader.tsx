import { en } from '../../../i18n/en';
import { FeatureScreenHeader } from '../../components/FeatureScreenHeader';

export function SessionHeader() {
  return <FeatureScreenHeader title={en.focus.setup.title} showBack />;
}
