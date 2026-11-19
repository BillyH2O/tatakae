import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ImageSource } from 'expo-image';
import type { ComponentProps } from 'react';

export type TrainingIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type TrainingFeatureId = 'pomodoro' | 'why' | 'quests' | 'appBlocker' | 'journal' | 'competence';

const pomodoro = require('../../../assets/images/training/pomodoro-banner.webp') as ImageSource;
const quests = require('../../../assets/images/training/quests-banner.webp') as ImageSource;
const appBlocker = require('../../../assets/images/training/blocker-banner.webp') as ImageSource;
const journal = require('../../../assets/images/training/journal-banner.webp') as ImageSource;
const competence = require('../../../assets/images/training/competence-banner.webp') as ImageSource;

export interface TrainingFeature {
  id: TrainingFeatureId;
  icon: TrainingIconName;
  image: ImageSource;
  featured?: boolean;
}

export const trainingFeatures: readonly TrainingFeature[] = [
  { id: 'pomodoro', icon: 'timer-sand', image: pomodoro, featured: true },
  { id: 'quests', icon: 'script-text-outline', image: quests },
  { id: 'appBlocker', icon: 'shield-outline', image: appBlocker },
  { id: 'journal', icon: 'notebook-outline', image: journal },
  { id: 'competence', icon: 'map-outline', image: competence },
];
