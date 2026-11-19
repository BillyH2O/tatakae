import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { APP_STATE_KEYS } from '../../config/appStateKeys';

import { listCategories } from '../../db/repositories';
import type { SqlDb } from '../../db/SqlDb';
import {
  isQuestComplete,
  questCategoryId,
  questLookFor,
  questMatchesCategoryFilter,
  questsForDate,
  type QuestCategoryFilter,
  type QuestRow as QuestRowModel,
} from '../../domain/quests';
import { productivityRatio } from '../../domain/scores';
import type { LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useCampaignBoard } from '../../hooks/useCampaigns';
import { useDayCells } from '../../hooks/useHome';
import { useQuery } from '../../hooks/useQuery';
import { useToday } from '../../hooks/useToday';
import { en, formatDayShort } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { playCheckHaptic } from '../../services/feedback';
import { newId } from '../../services/ids';
import {
  clearPriorityMissionIfInvalid,
  ensureOccurrenceHorizon,
  loadQuestRangeContext,
  setPriorityMission,
  toggleOccurrenceComplete,
  toggleTaskComplete,
} from '../../services/questService';
import { CampaignEventSection } from '../../ui/campaigns/CampaignEventSection';
import { EmptyState } from '../../ui/components/EmptyState';
import { FeatureScreenHeader, HeaderActionRow, HeaderChip } from '../../ui/components/FeatureScreenHeader';
import { QuestCategorySelector } from '../../ui/components/QuestCategorySelector';
import { QuestKindFilterBar } from '../../ui/components/QuestKindFilter';
import type { QuestKindFilter } from '../../ui/components/QuestKindSelector';
import { QuestJournalRow } from '../../ui/components/QuestJournalRow';
import { QuestWeekCalendar, questCalendarWeeks } from '../../ui/components/QuestWeekCalendar';
import { TabScene } from '../../ui/components/TabScene';
import { skillCardWallpaper, storedImageSource } from '../../ui/theme/themeArt';
import { questCard, questUi, rpgFont, space } from '../../ui/theme/tokens';
import { QUEST_BANNER_STYLE, useBannerStyle } from '../../ui/why/bannerStyle';

const rowKey = (row: QuestRowModel) => (row.kind === 'task' ? row.task.id : row.occurrence.id);
const rowTitle = (row: QuestRowModel) => (row.kind === 'task' ? row.task.title : row.habit.title);
/** The quest's own background image, else the wallpaper picked from its id. */
const questBannerImage = (row: QuestRowModel) => {
  const quest = row.kind === 'task' ? row.task : row.habit;
  return storedImageSource(quest.image ?? null) ?? skillCardWallpaper(quest.id);
};

function kindFilterFromParam(value: string | undefined): QuestKindFilter | null {
  return value === 'habits' || value === 'tasks' || value === 'event' ? value : null;
}

export default function QuestsScreen() {
  const db = useDb();
  const router = useRouter();
  const today = useToday();
  const [selected, setSelected] = useState<LocalDate>(today);
  const span = useMemo(() => questCalendarWeeks(today), [today]);
  // The kind filter lives in the URL (`?kind=`): creating a quest comes back with its kind, and the
  // filter bar writes it there too, so the list and the link never disagree.
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const kindFilter: QuestKindFilter = kindFilterFromParam(kindParam) ?? 'habits';
  const chooseKind = (next: QuestKindFilter) => router.setParams({ kind: next });
  const [categoryFilter, setCategoryFilter] = useState<QuestCategoryFilter>({
    kind: 'all',
  });
  const [cardLook, setCardLook] = useBannerStyle(APP_STATE_KEYS.questBannerStyle, QUEST_BANNER_STYLE);
  const cardMode = cardLook.view === 'cards';
  // The category rail stays folded away until asked for: the page reads lighter.
  const [showCategories, setShowCategories] = useState(false);

  // List button: plain rows <-> medium wallpaper cards; tapping it again goes back to the list.
  const toggleCardView = () =>
    setCardLook({ ...cardLook, view: cardMode ? 'list' : 'cards', height: 'regular' });

  useEffect(() => {
    void ensureOccurrenceHorizon(db, systemClock, newId).then(() => clearPriorityMissionIfInvalid(db, systemClock));
  }, [db]);

  const fetchRange = useCallback(
    (conn: SqlDb) => loadQuestRangeContext(conn, span.from, span.to),
    [span.from, span.to],
  );
  const { data } = useQuery(['quests'], fetchRange);
  const categories = useQuery(['categories'], listCategories).data;
  const campaignBoard = useCampaignBoard().data;
  const categoryFilterActive: QuestCategoryFilter =
    categoryFilter.kind === 'category' &&
    categories !== undefined &&
    !categories.some((category) => category.id === categoryFilter.id)
      ? { kind: 'all' }
      : categoryFilter;
  const hasCategories = categories?.some((category) => category.archivedAt === null) ?? false;

  const view = useMemo(() => {
    if (!data) return null;
    return questsForDate(selected, today, data.tasks, data.habits, data.occurrences, data.mission);
  }, [data, selected, today]);

  const cells = useDayCells(span.from, span.to, today);
  const ratios = useMemo(() => {
    const map = new Map<LocalDate, number | null>();
    for (const cell of cells ?? []) map.set(cell.date, productivityRatio(cell.state));
    return map;
  }, [cells]);

  const categoryName = (categoryId: string | null) =>
    categories?.find((category) => category.id === categoryId)?.name ?? en.focus.prepare.uncategorized;

  const open = (row: QuestRowModel) =>
    router.push(
      row.kind === 'task'
        ? { pathname: '/quest/task/[id]', params: { id: row.task.id } }
        : { pathname: '/quest/habit/[id]', params: { id: row.habit.id } },
    );
  const toggle = (row: QuestRowModel) => {
    if (!isQuestComplete(row)) playCheckHaptic();
    return row.kind === 'task'
      ? toggleTaskComplete(db, systemClock, row.task.id, selected)
      : toggleOccurrenceComplete(db, systemClock, row.occurrence.id);
  };
  const makeMission = (row: QuestRowModel) =>
    void setPriorityMission(
      db,
      systemClock,
      row.kind === 'task' ? { kind: 'task', id: row.task.id } : { kind: 'habit', id: row.habit.id },
    );

  const matchesKind = (row: QuestRowModel) => (kindFilter === 'habits' ? row.kind === 'habit' : row.kind === 'task');
  const matchesFilters = (row: QuestRowModel) =>
    matchesKind(row) && questMatchesCategoryFilter(row, categoryFilterActive);
  const missionRow = view?.mission && matchesKind(view.mission) ? view.mission : null;
  const mission = missionRow && matchesFilters(missionRow) ? missionRow : null;
  const sideRows = view
    ? [...view.active, ...view.completed].filter(
        (row) => matchesFilters(row) && (!missionRow || rowKey(row) !== rowKey(missionRow)),
      )
    : [];
  const kindCount = view ? [...view.active, ...view.completed].filter(matchesKind).length : 0;

  const renderRow = (row: QuestRowModel) => {
    const title = rowTitle(row);
    const categoryId = questCategoryId(row);
    const tracking = row.kind === 'task' ? row.task.tracking : row.habit.tracking;
    const progress = row.kind === 'task' ? row.task.progress : row.occurrence.progress;
    const complete = row.kind === 'task' ? row.task.status === 'done' : row.occurrence.status === 'done';
    const look = questLookFor(row, categories?.find((category) => category.id === categoryId) ?? null);
    return (
      <QuestJournalRow
        key={rowKey(row)}
        title={title}
        color={look.color}
        icon={look.icon}
        tracking={tracking}
        progress={progress}
        complete={complete}
        category={categoryName(categoryId)}
        colorMode="full"
        glowEffect="pulsar"
        glowEffectDone="travel"
        iconTone="white"
        quit={row.kind === 'habit' && row.habit.polarity === 'quit'}
        onOpen={() => open(row)}
        onLongPress={row.kind === 'habit' ? () => makeMission(row) : undefined}
        onToggle={tracking.method === 'duration' ? undefined : () => void toggle(row)}
        banner={cardMode ? { look: cardLook, image: questBannerImage(row) } : undefined}
      />
    );
  };

  // "Event" filter: the admin's campaigns, kept apart from the player's own habits and tasks.
  const eventMode = kindFilter === 'event';
  const empty = sideRows.length === 0 && !mission;
  const emptyBecauseCategory = empty && categoryFilterActive.kind !== 'all' && kindCount > 0;
  const openNewQuest = () =>
    router.push({
      pathname: '/quest/new',
      params: {
        kind: kindFilter === 'tasks' ? 'task' : 'habit',
        ...(categoryFilterActive.kind === 'category' ? { categoryId: categoryFilterActive.id } : {}),
      },
    } as Href);

  return (
    <TabScene>
      <View style={styles.screen}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.fullWidth}>
            <FeatureScreenHeader
              title={en.quests.title}
              showBack
              trailing={
                // Event shows the admin's campaigns: styling and "add a quest" belong to the player's own quests.
                eventMode ? undefined : (
                  <HeaderActionRow>
                    <HeaderChip
                      icon="format-list-bulleted"
                      badge={cardMode}
                      accessibilityLabel={cardMode ? en.quests.showAsList : en.quests.showAsCards}
                      onPress={toggleCardView}
                    />
                    <HeaderChip
                      icon="plus"
                      accent
                      label={kindFilter === 'tasks' ? en.quests.addTodo : en.quests.addQuest}
                      accessibilityLabel={kindFilter === 'tasks' ? en.quests.addTodo : en.quests.addQuest}
                      onPress={openNewQuest}
                    />
                  </HeaderActionRow>
                )
              }
            />
          </View>

          <View style={styles.fullWidth}>
            <QuestWeekCalendar
              weeks={span.weeks}
              today={today}
              selected={selected}
              ratios={ratios}
              tone="palette"
              onSelect={setSelected}
            />
          </View>

          <View style={styles.kindSlot}>
            <QuestKindFilterBar
              value={kindFilter}
              onChange={chooseKind}
              eventPending={campaignBoard?.todayPending ?? false}
            />
          </View>
          {/* Campaign quests have no category: the toggle and the rail leave the page on "Event". */}
          {hasCategories && !eventMode ? (
            <HeaderChip
              icon="filter-variant"
              badge={categoryFilterActive.kind !== 'all'}
              accessibilityLabel={en.quests.filter.categoriesToggleA11y(showCategories)}
              onPress={() => setShowCategories((open) => !open)}
            />
          ) : null}
          {categories && showCategories && !eventMode ? (
            <View style={styles.categorySlot}>
              <QuestCategorySelector
                categories={categories}
                value={categoryFilterActive}
                onChange={setCategoryFilter}
              />
            </View>
          ) : null}

          {eventMode ? (
            <View style={styles.fullWidth}>
              <CampaignEventSection inset={CARD_EDGE_INSET} />
            </View>
          ) : view ? (
            <View style={styles.fullWidth}>
              {empty ? (
                <EmptyState
                  actionLabel={kindCount === 0 ? en.quests.createQuest : undefined}
                  onAction={kindCount === 0 ? openNewQuest : undefined}
                  message={
                    emptyBecauseCategory
                      ? en.quests.filter.emptyCategory
                      : kindFilter === 'habits'
                        ? selected === today
                          ? en.quests.noHabits
                          : en.quests.noHabitsOn(formatDayShort(selected))
                        : selected === today
                          ? en.quests.noTasks
                          : en.quests.noTasksOn(formatDayShort(selected))
                  }
                />
              ) : (
                <>
                  {mission ? <Section title={en.quests.mainQuest}>{renderRow(mission)}</Section> : null}
                  {sideRows.length > 0 ? <Section>{sideRows.map((row) => renderRow(row))}</Section> : null}
                  {!mission && kindFilter === 'habits' ? <Text style={styles.hint}>{en.quests.missionHint}</Text> : null}
                </>
              )}
            </View>
          ) : (
            <QuestListSkeleton />
          )}
        </ScrollView>
      </View>
    </TabScene>
  );
}

/** Stand-in rows while the day's quests load, so the list area is never a blank gap. */
function QuestListSkeleton() {
  return (
    <View style={[styles.fullWidth, styles.list]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map((index) => (
        <View key={index} style={styles.skeletonRow} />
      ))}
    </View>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={styles.list}>{children}</View>
    </View>
  );
}

const CARD_EDGE_INSET = questCard.shared.glowPad;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.sm,
    rowGap: space.lg,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    flexGrow: 1,
  },
  fullWidth: { width: '100%' },
  kindSlot: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    height: questUi.filterRowHeight,
    marginHorizontal: CARD_EDGE_INSET,
  },
  /** Category chip rail on its own full-width row under the kind filter. */
  categorySlot: {
    width: '100%',
    flexDirection: 'row',
    paddingHorizontal: CARD_EDGE_INSET,
  },
  section: { gap: space.sm },
  list: { gap: questCard.shared.listGap },
  skeletonRow: {
    minHeight: questCard.shared.minHeight,
    borderRadius: questCard.shared.radius,
    backgroundColor: questCard.shared.tileSurface,
    opacity: 0.6,
  },
  sectionTitle: {
    marginHorizontal: CARD_EDGE_INSET,
    fontSize: questUi.font.section,
    lineHeight: questUi.font.section + 5,
    fontWeight: '600',
    color: questUi.color.text,
    fontFamily: rpgFont.hudMedium,
  },
  hint: {
    marginHorizontal: CARD_EDGE_INSET,
    fontSize: questUi.font.rowMeta,
    color: questUi.color.textSecondary,
    fontFamily: rpgFont.hud,
  },
});
