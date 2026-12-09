import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import vehicleApi from '../api/vehicleApi';
import ConfidenceCard from '../components/ConfidenceCard';
import PossibleCauseCard from '../components/PossibleCauseCard';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import activityService from '../services/activity.service';
import {
  getHistoryStorageKey,
  getVehiclesStorageKey,
  loadActiveChatSessions,
} from '../services/storageService';
import {
  BRAND,
  STUDIO_CYAN,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getVehicleRecommendations } from '../utils/maintenanceUtils';
import { getVehicleDisplayName } from '../utils/vehicleDisplay';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'diagnosis', label: 'Diagnoses' },
  { id: 'chat', label: 'Revy Chats' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'repair', label: 'Repairs' },
];

const SORT_OPTIONS = [
  { id: 'recent', label: 'Most Recent', icon: 'schedule' },
  { id: 'oldest', label: 'Oldest', icon: 'history' },
  { id: 'updated', label: 'Recently Updated', icon: 'update' },
];

export const normalizeItemType = (rawType = '') => {
  const t = String(rawType || '').toLowerCase().trim();
  if (
    t === 'maintenance' ||
    t === 'maintenance_completed' ||
    t === 'maintenance_undone' ||
    t === 'service' ||
    t.includes('maint')
  ) {
    return 'maintenance';
  }
  if (
    t === 'repair' ||
    t === 'repair_assistance' ||
    t === 'referral' ||
    t === 'service_referral' ||
    t === 'shop_visit' ||
    t.includes('repair') ||
    t.includes('referral') ||
    t.includes('shop')
  ) {
    return 'repair';
  }
  if (t === 'diagnosis' || t === 'diagnostic' || t.includes('diag')) {
    return 'diagnosis';
  }
  if (
    t === 'chat' ||
    t === 'consultation' ||
    t.includes('chat') ||
    t.includes('consult')
  ) {
    return 'chat';
  }
  return t || 'activity';
};

const getTypeConfig = (type, isDark = true) => {
  const normType = normalizeItemType(type);
  switch (normType) {
    case 'diagnosis':
      return { icon: 'medical-services', label: 'Revy Diagnosis', color: BRAND };
    case 'chat':
      return { icon: 'chat-bubble-outline', label: 'Revy Consultation', color: STUDIO_CYAN };
    case 'maintenance':
      return {
        icon: 'build',
        label: 'Maintenance',
        color: isDark ? STUDIO_LIME : '#16A34A',
      };
    case 'repair':
      return { icon: 'handyman', label: 'Repair', color: '#F59E0B' };
    default:
      return { icon: 'history', label: 'Activity', color: '#8E8E93' };
  }
};

const getUrgencyConfig = urgency => {
  switch (`${urgency || ''}`.toLowerCase()) {
    case 'high':
    case 'urgent':
    case 'critical':
      return { label: 'Urgent', color: '#EF4444' };
    case 'moderate':
    case 'medium':
      return { label: 'Moderate', color: '#F59E0B' };
    case 'low':
      return { label: 'Low', color: STUDIO_LIME };
    default:
      return null;
  }
};

const formatDate = timestamp => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const ms = date.getTime();
  if (Number.isNaN(ms)) return '';

  const diff = Date.now() - ms;
  if (diff < 60000) return 'Just now';

  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  return `${Math.max(1, Math.floor(days / 30))}mo ago`;
};

const getDateGroup = timestamp => {
  if (!timestamp) return 'Earlier';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

const getSearchText = item =>
  [
    item.title,
    item.summary,
    item.description,
    item.vehicleName,
    item.vehicleBrand,
    item.vehicleModel,
    item.type,
    item.urgency,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

const normalizeSymptoms = symptoms => {
  if (Array.isArray(symptoms)) {
    return symptoms
      .map(s => (typeof s === 'string' ? s : s?.symptom || s?.text || String(s)))
      .filter(Boolean);
  }
  if (typeof symptoms === 'string' && symptoms.trim()) {
    return [symptoms.trim()];
  }
  return [];
};

const resolveItemTimestamp = (...candidates) => {
  for (const val of candidates) {
    if (!val) continue;
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString();
    }
  }
  return null;
};

const normalizeHistoryItem = item => {
  const normalizedType = normalizeItemType(item?.type);
  const resolvedCreatedAt = resolveItemTimestamp(
    item?.createdAt,
    item?.created_at,
    item?.performed_at,
    item?.performedAt,
    item?.date,
    item?.timestamp,
    item?.updatedAt,
    item?.updated_at,
  );
  const resolvedUpdatedAt = resolveItemTimestamp(
    item?.updatedAt,
    item?.updated_at,
    resolvedCreatedAt,
  );

  return {
    ...item,
    id:
      item?.id ||
      `${normalizedType}-${resolvedCreatedAt || 'item'}-${Math.random()
        .toString(36)
        .substring(2, 7)}`,
    type: normalizedType,
    rawType: item?.type || normalizedType,
    title:
      item?.title ||
      (normalizedType === 'maintenance'
        ? 'Maintenance Service'
        : normalizedType === 'repair'
        ? 'Repair Service'
        : normalizedType === 'diagnosis'
        ? 'Revy Diagnosis Report'
        : 'VehiCare Activity'),
    summary:
      typeof item?.summary === 'string'
        ? item.summary
        : item?.description ||
          (normalizedType === 'maintenance'
            ? 'Vehicle maintenance service logged.'
            : 'No summary available.'),
    createdAt: resolvedCreatedAt,
    updatedAt: resolvedUpdatedAt,
    symptoms: normalizeSymptoms(item?.symptoms),
  };
};

let sessionHistoryCache = { userId: null, items: null };

export const resetHistoryScreenCache = () => {
  sessionHistoryCache = { userId: null, items: null };
};

const HistoryScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user, isAuthenticated } = useAuth();
  const { openSidebar } = useSidebar();
  const { activeVehicle: contextActiveVehicle, vehicles: contextVehicles } = useVehicle();

  const surfaceBg = isDark ? '#16161B' : '#FFFFFF';
  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const activePillBg = isDark ? STUDIO_PAPER : '#101014';
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  const currentCacheUserId = user?.id || user?.uid || 'guest';
  const [history, setHistory] = useState(() =>
    sessionHistoryCache.userId === currentCacheUserId && Array.isArray(sessionHistoryCache.items)
      ? sessionHistoryCache.items
      : [],
  );
  const [vehicles, setVehicles] = useState([]);
  const vehiclesRef = useRef([]);
  const activeVehicleRef = useRef(null);

  const initialFilterParam =
    route?.params?.initialFilter ||
    route?.params?.filter ||
    route?.params?.type ||
    'all';
  const [filter, setFilter] = useState(initialFilterParam);
  const [sort, setSort] = useState('recent');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(
    () =>
      !(
        sessionHistoryCache.userId === currentCacheUserId &&
        Array.isArray(sessionHistoryCache.items)
      ),
  );
  const showSkeleton = useScreenSkeleton(loading, 'History');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);

  const [sortVisible, setSortVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const targetDiagnosticId =
    route?.params?.selectedDiagnosticId || route?.params?.diagnosticId;
  const handledTargetDiagnosticIdRef = useRef(null);

  useEffect(() => {
    const nextFilter = route?.params?.initialFilter || route?.params?.filter;
    if (nextFilter) {
      setFilter(nextFilter);
    }
  }, [route?.params?.initialFilter, route?.params?.filter]);

  useEffect(() => {
    if (!targetDiagnosticId) return;

    const targetIdStr = String(targetDiagnosticId);
    if (handledTargetDiagnosticIdRef.current === targetIdStr) {
      return;
    }

    const match = history.find(item => {
      const id = String(item.id || '');
      const diagId = String(
        item.diagnosticId ||
          item.diagnostic_id ||
          item.data?.diagnostic_id ||
          item.data?.id ||
          '',
      );
      return id === targetIdStr || diagId === targetIdStr;
    });

    if (match) {
      handledTargetDiagnosticIdRef.current = targetIdStr;
      navigation.setParams?.({
        selectedDiagnosticId: undefined,
        diagnosticId: undefined,
      });
      setSelectedItem(match);
    } else if (!loading) {
      handledTargetDiagnosticIdRef.current = targetIdStr;
      navigation.setParams?.({
        selectedDiagnosticId: undefined,
        diagnosticId: undefined,
      });
      vehicleApi
        .getDiagnosticsHistory()
        .then(items => {
          const found = items.find(d => String(d.id) === targetIdStr);
          if (found) {
            setSelectedItem(normalizeHistoryItem(found));
          }
        })
        .catch(err => {
          console.warn('Failed to load targeted diagnostic history item:', err?.message);
        });
    }
  }, [targetDiagnosticId, history, loading, navigation]);

  const activeVehicle = useMemo(
    () =>
      contextActiveVehicle ||
      vehicles.find(
        vehicle => vehicle?.isActive || vehicle?.is_active || vehicle?.active,
      ) ||
      (Array.isArray(contextVehicles) && contextVehicles[0]) ||
      vehicles[0] ||
      null,
    [contextActiveVehicle, contextVehicles, vehicles],
  );

  const loadHistory = useCallback(
    async (isRefresh = false, pageNum = 1) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else if (pageNum === 1 && !sessionHistoryCache) {
          setLoading(true);
        } else if (pageNum > 1) {
          setLoadingMore(true);
        }

        const userId = user?.id || user?.uid || null;
        const combinedItems = [];
        let totalPages = 1;

        if (isAuthenticated) {
          try {
            const response = await vehicleApi.getHistory({
              type: filter === 'all' ? undefined : filter,
              search: search.trim(),
              sort,
              page: pageNum,
              per_page: 10,
            });

            const remoteItems = response?.data || [];
            totalPages = response?.meta?.last_page || 1;

            if (Array.isArray(remoteItems)) {
              combinedItems.push(...remoteItems.map(normalizeHistoryItem));
            }
          } catch (apiErr) {
            console.warn('API error in getHistory:', apiErr?.message);
          }
        }

        try {
          const historyKey = getHistoryStorageKey(userId);
          const vehiclesKey = getVehiclesStorageKey(userId);
          const [storedHistory, storedVehicles, activeSessions, userActivities] =
            await Promise.all([
              AsyncStorage.getItem(historyKey).catch(() => null),
              AsyncStorage.getItem(vehiclesKey).catch(() => null),
              loadActiveChatSessions(userId).catch(() => null),
              activityService.getAllActivities(userId).catch(() => []),
            ]);

          if (storedHistory) {
            try {
              const parsed = JSON.parse(storedHistory);
              if (Array.isArray(parsed)) {
                combinedItems.push(...parsed.map(normalizeHistoryItem));
              }
            } catch (error) {
              console.warn('Failed to parse stored history:', error);
            }
          }

          if (storedVehicles) {
            try {
              const parsedVehicles = JSON.parse(storedVehicles);
              if (Array.isArray(parsedVehicles)) {
                vehiclesRef.current = parsedVehicles;
                setVehicles(prev =>
                  prev.length === parsedVehicles.length ? prev : parsedVehicles,
                );
              }
            } catch (error) {
              console.warn('Failed to parse stored vehicles:', error);
            }
          }

          if (Array.isArray(userActivities) && userActivities.length > 0) {
            userActivities.forEach(act => {
              const nType = normalizeItemType(act.type);
              combinedItems.push(
                normalizeHistoryItem({
                  id: act.id,
                  type: nType,
                  title: act.title,
                  summary: act.description || act.title,
                  vehicleName: act.vehicleName || 'Your Vehicle',
                  vehicleId: act.vehicleId,
                  createdAt: act.createdAt,
                  updatedAt: act.createdAt,
                  session_id: act.metadata?.sessionId || act.sessionId || null,
                  metadata: act.metadata,
                }),
              );
            });
          }

          const sessionsDict =
            activeSessions && typeof activeSessions === 'object'
              ? activeSessions.sessions || activeSessions
              : null;

          if (sessionsDict && typeof sessionsDict === 'object') {
            Object.keys(sessionsDict).forEach(sessionKey => {
              const session = sessionsDict[sessionKey];

              if (
                session &&
                Array.isArray(session.messages) &&
                session.messages.length > 0 &&
                (!session.userId || !userId || String(session.userId) === String(userId))
              ) {
                // Only show conversations actually started by the user (skip default greeting-only chats)
                const userMessages = session.messages.filter(m => {
                  const role = String(m?.role || m?.sender || '').toLowerCase();
                  if (role !== 'user') return false;
                  const txt = String(m?.text || m?.message || '').trim();
                  return Boolean(txt || m?.imageUri || m?.audioUri || m?.videoUri);
                });

                if (userMessages.length === 0) {
                  return;
                }

                const firstUserMsg = userMessages[0];
                const lastUserMsg = userMessages[userMessages.length - 1];
                const nonWelcomeAiMsgs = session.messages.filter(m => {
                  const role = String(m?.role || m?.sender || '').toLowerCase();
                  if (role !== 'assistant' && role !== 'ai') return false;
                  const txt = String(m?.text || m?.message || '').trim();
                  return txt.length > 0 && !/^(hello|kamusta|kumusta)[^.!\n]*ready\s+(to|akong)\s+(analyze|i-analyze)/i.test(txt);
                });
                const lastAiMsg = nonWelcomeAiMsgs[nonWelcomeAiMsgs.length - 1];

                const firstUserText = String(firstUserMsg?.text || firstUserMsg?.message || '').trim();
                const derivedTitle =
                  session.title &&
                  session.title !== 'Ask VehiCare Chat' &&
                  session.title !== 'Ask Revy Consultation'
                    ? session.title
                    : firstUserText
                    ? firstUserText.length > 48
                      ? `${firstUserText.slice(0, 48)}...`
                      : firstUserText
                    : session.vehicleName
                    ? `Revy Chat (${session.vehicleName})`
                    : 'Revy Consultation';

                const summaryText =
                  lastAiMsg?.summary ||
                  lastAiMsg?.text ||
                  lastAiMsg?.message ||
                  lastUserMsg?.text ||
                  lastUserMsg?.message ||
                  'Revy Consultation';

                combinedItems.push(
                  normalizeHistoryItem({
                    id: `chat:${sessionKey}`,
                    type: 'chat',
                    title: derivedTitle,
                    summary:
                      typeof summaryText === 'string'
                        ? summaryText
                        : 'Vehicle diagnostic consultation',
                    vehicleName: session.vehicleName || 'Vehicle',
                    createdAt: resolveItemTimestamp(
                      session.createdAt,
                      session.created_at,
                      firstUserMsg?.createdAt,
                      firstUserMsg?.timestamp,
                      session.updatedAt,
                      session.updated_at,
                    ),
                    updatedAt: resolveItemTimestamp(
                      session.updatedAt,
                      session.updated_at,
                      lastAiMsg?.createdAt,
                      lastUserMsg?.createdAt,
                      session.createdAt,
                    ),
                    session_id: sessionKey,
                    messages: session.messages,
                  }),
                );
              }
            });
          }

          const targetVehicle =
            activeVehicleRef.current || contextActiveVehicle || (vehiclesRef.current && vehiclesRef.current[0]) || null;
          const targetVehicleId = targetVehicle?.id ?? targetVehicle?.vehicle_id ?? null;
          const vName = targetVehicle
            ? getVehicleDisplayName(targetVehicle, 'Your Vehicle')
            : 'Your Vehicle';

          if (targetVehicle) {
            const completedMaintKey = targetVehicleId
              ? `@vehicare_completed_maintenance_${targetVehicleId}`
              : '@vehicare_completed_maintenance';

            const [savedCompleted, savedGeneralCompleted] = await Promise.all([
              AsyncStorage.getItem(completedMaintKey).catch(() => null),
              AsyncStorage.getItem('@vehicare_completed_maintenance').catch(() => null),
            ]);

            const completedIds = new Set();
            if (savedCompleted) {
              try {
                const arr = JSON.parse(savedCompleted);
                if (Array.isArray(arr)) arr.forEach(id => completedIds.add(String(id)));
              } catch {}
            }
            if (savedGeneralCompleted) {
              try {
                const arr = JSON.parse(savedGeneralCompleted);
                if (Array.isArray(arr)) arr.forEach(id => completedIds.add(String(id)));
              } catch {}
            }

            if (completedIds.size > 0) {
              const vehicleRecs = getVehicleRecommendations(targetVehicle);
              const existingMaintTitles = new Set(
                combinedItems
                  .filter(it => it.type === 'maintenance' && it.title)
                  .map(it => String(it.title).trim().toLowerCase()),
              );
              vehicleRecs.forEach(rec => {
                const titleNorm = String(rec.title || '').trim().toLowerCase();
                if (completedIds.has(String(rec.id)) && !existingMaintTitles.has(titleNorm)) {
                  const matchedAct = Array.isArray(userActivities)
                    ? userActivities.find(
                        a =>
                          String(a?.description || a?.title || '')
                            .toLowerCase()
                            .includes(titleNorm),
                      )
                    : null;
                  combinedItems.push(
                    normalizeHistoryItem({
                      id: `completed-maint-${rec.id}-${targetVehicleId || 'v'}`,
                      type: 'maintenance',
                      title: rec.title,
                      summary:
                        rec.description || `Completed routine maintenance for ${vName}.`,
                      vehicleName: vName,
                      vehicleId: targetVehicleId,
                      createdAt: matchedAct?.createdAt || rec.completedAt || rec.createdAt || null,
                      category: rec.category,
                      priority: rec.priority,
                      isCompleted: true,
                    }),
                  );
                }
              });
            }
          }
        } catch (localErr) {
          console.warn('Local history storage check error:', localErr);
        }

        const seenIds = new Set();
        const uniqueItems = [];
        combinedItems.forEach(item => {
          if (item && item.id && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            uniqueItems.push(item);
          }
        });

        if (pageNum === 1) {
          sessionHistoryCache = { userId: currentCacheUserId, items: uniqueItems };
          setHistory(uniqueItems);
        } else {
          setHistory(prev => {
            const prevSeen = new Set(prev.map(item => item.id));
            const newEntries = uniqueItems.filter(item => !prevSeen.has(item.id));
            return [...prev, ...newEntries];
          });
        }

        setPage(pageNum);
        setHasMore(pageNum < totalPages);
      } catch (error) {
        console.error('Failed to load history:', error);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [
      user,
      currentCacheUserId,
      isAuthenticated,
      filter,
      search,
      sort,
      contextActiveVehicle?.id,
    ],
  );

  const handleRefresh = useCallback(() => {
    loadHistory(true, 1);
  }, [loadHistory]);

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore && isAuthenticated) {
      loadHistory(false, page + 1);
    }
  }, [loadingMore, hasMore, isAuthenticated, page, loadHistory]);

  useEffect(() => {
    loadHistory();

    const unsubscribe = navigation?.addListener?.('focus', () => {
      loadHistory(false, 1);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [navigation, loadHistory]);

  const filteredHistory = useMemo(() => {
    const isDefaultWelcomeOnlyChat = item => {
      if (normalizeItemType(item?.type) !== 'chat') return false;
      if (Array.isArray(item.messages) && item.messages.length > 0) {
        const hasUserTurn = item.messages.some(m => {
          const role = String(m?.role || m?.sender || '').toLowerCase();
          if (role !== 'user') return false;
          const txt = String(m?.text || m?.message || '').trim();
          return Boolean(txt || m?.imageUri || m?.audioUri || m?.videoUri);
        });
        if (!hasUserTurn) return true;
      }
      const summaryStr = String(item?.summary || '').trim();
      const titleStr = String(item?.title || '').trim();
      const isGenericTitle =
        !titleStr ||
        /^(ask vehicare chat|ask revy consultation|revy chat|chat\b)/i.test(titleStr);
      const isWelcomeGreeting =
        /^(hello|kamusta|kumusta)[^.!\n]*ready\s+(to|akong)\s+(analyze|i-analyze)/i.test(
          summaryStr,
        );
      return isGenericTitle && isWelcomeGreeting;
    };

    let result = history.filter(item => !isDefaultWelcomeOnlyChat(item));

    if (filter !== 'all') {
      result = result.filter(item => normalizeItemType(item.type) === filter);
    }

    const searchTerm = search.trim().toLowerCase();
    if (searchTerm) {
      result = result.filter(item => getSearchText(item).includes(searchTerm));
    }

    const toMs = value => {
      if (!value) return 0;
      const ms = new Date(value).getTime();
      return Number.isNaN(ms) ? 0 : ms;
    };

    if (sort === 'recent') {
      result.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    } else if (sort === 'oldest') {
      result.sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt));
    } else if (sort === 'updated') {
      result.sort((a, b) => toMs(b.updatedAt) - toMs(a.updatedAt));
    }

    return result;
  }, [history, filter, search, sort]);

  const [visibleHistoryCount, setVisibleHistoryCount] = useState(10);

  useEffect(() => {
    setVisibleHistoryCount(10);
  }, [filter, search, sort]);

  const visibleHistoryItems = useMemo(
    () => filteredHistory.slice(0, visibleHistoryCount),
    [filteredHistory, visibleHistoryCount],
  );

  const hasMoreLocalHistory = filteredHistory.length > visibleHistoryCount;

  const handleLazyLoadMoreHistory = useCallback(() => {
    if (hasMoreLocalHistory) {
      setVisibleHistoryCount(prev => Math.min(filteredHistory.length, prev + 10));
      return;
    }
    handleLoadMore();
  }, [hasMoreLocalHistory, filteredHistory.length, handleLoadMore]);

  const groupedHistory = useMemo(() => {
    const groups = [];
    visibleHistoryItems.forEach(item => {
      const groupName = getDateGroup(item.createdAt);
      const existingGroup = groups.find(group => group.title === groupName);
      if (existingGroup) {
        existingGroup.items.push(item);
      } else {
        groups.push({ title: groupName, items: [item] });
      }
    });
    return groups;
  }, [visibleHistoryItems]);

  const renderHistoryItem = (item, index) => {
    const config = getTypeConfig(item.type, isDark);
    const vehicleName =
      item.vehicleName ||
      (activeVehicle
        ? getVehicleDisplayName(activeVehicle, 'Your Vehicle')
        : 'Your Vehicle');

    return (
      <TouchableOpacity
        key={item.id || `hist-item-${index}`}
        activeOpacity={0.75}
        style={[styles.historyRow, { borderBottomColor: theme.border }]}
        onPress={() => {
          const normType = normalizeItemType(item.type);
          if (normType === 'chat') {
            navigation.navigate('AskVehiCare', {
              historyId: item.session_id || item.raw_id || item.id,
              historySession: item,
              reopenNonce: Date.now(),
            });
            return;
          }
          setSelectedItem(item);
        }}
      >
        {/* Notifications-inspired open editorial row: colored dot + crisp typography + right timestamp */}
        <View style={styles.rowLeft}>
          <View style={[styles.notifDot, { backgroundColor: config.color }]} />

          <View style={styles.rowContent}>
            <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
              {item.title}
            </Text>

            <Text
              style={[styles.rowSummary, { color: theme.textSecondary }]}
              numberOfLines={2}
            >
              {item.summary}
            </Text>

            <Text style={[styles.rowVehicle, { color: theme.muted }]} numberOfLines={1}>
              {config.label} · {vehicleName}
            </Text>
          </View>
        </View>

        <View style={styles.rowRight}>
          <Text style={[styles.rowDate, { color: theme.muted }]} numberOfLines={1}>
            {formatDate(item.createdAt)}
          </Text>
          <Icon name="chevron-right" size={16} color={theme.muted} />
        </View>
      </TouchableOpacity>
    );
  };

  const renderGroup = ({ item }) => (
    <View style={styles.group}>
      <View style={[styles.groupHeader, { borderBottomColor: theme.border }]}>
        <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
          {String(item.title || '').toUpperCase()}
        </Text>
      </View>
      {item.items.map((historyItem, idx) => renderHistoryItem(historyItem, idx))}
    </View>
  );

  const renderEmpty = () => {
    let emptyTitle = 'No activity yet';
    let emptyDesc =
      'Your Revy diagnoses, consultations, and maintenance records will appear here.';
    let actionBtnText = null;
    let actionBtnRoute = null;

    if (search) {
      emptyTitle = 'No results found';
      emptyDesc = `No history matches "${search}". Try another keyword.`;
    } else if (filter === 'maintenance') {
      emptyTitle = 'No maintenance records';
      emptyDesc = 'Completed checklist items and service logs appear here.';
      actionBtnText = 'Open Maintenance';
      actionBtnRoute = 'Maintenance';
    } else if (filter === 'repair') {
      emptyTitle = 'No repair records';
      emptyDesc = 'Repair shop visits and referrals will be tracked here.';
      actionBtnText = 'Find Repair Shops';
      actionBtnRoute = 'RepairShops';
    } else if (filter === 'diagnosis') {
      emptyTitle = 'No diagnoses yet';
      emptyDesc = 'Start a check with Revy to see saved diagnostic reports here.';
      actionBtnText = 'Ask Revy';
      actionBtnRoute = 'AskVehiCare';
    } else if (filter === 'chat') {
      emptyTitle = 'No Revy chats yet';
      emptyDesc = 'Conversations with Revy are saved here for quick reference.';
      actionBtnText = 'Ask Revy';
      actionBtnRoute = 'AskVehiCare';
    }

    return (
      <View style={styles.emptyContainer}>
        <RevMascot pose="clear" size={96} />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>{emptyTitle}</Text>
        <Text style={[styles.emptyDescription, { color: theme.textSecondary }]}>
          {emptyDesc}
        </Text>

        {actionBtnText && actionBtnRoute ? (
          <TouchableOpacity
            style={styles.emptyActionPill}
            onPress={() => navigation.navigate(actionBtnRoute)}
            activeOpacity={0.85}
          >
            <Text style={styles.emptyActionText}>{actionBtnText}</Text>
          </TouchableOpacity>
        ) : null}

        {search || (filter !== 'all' && !actionBtnText) ? (
          <TouchableOpacity
            style={[styles.emptySecondaryPill, { backgroundColor: surfaceBg }]}
            onPress={() => {
              setSearch('');
              setFilter('all');
            }}
          >
            <Text style={[styles.emptySecondaryText, { color: theme.text }]}>
              Clear Filters
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  if (showSkeleton) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <SkeletonLoader variant="history" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <View style={styles.headerWrap}>
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          onMenu={() =>
            navigation.openDrawer?.() ||
            navigation.getParent()?.openDrawer?.() ||
            openSidebar?.()
          }
          topLabel="Your"
          bottomLabel="history"
        />
      </View>

      {/* BORDERLESS SEARCH */}
      <View style={[styles.searchContainer, { backgroundColor: surfaceBg }]}>
        <Icon name="search" size={19} color={theme.textSecondary} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder="Search history..."
          placeholderTextColor={theme.textSecondary}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Icon name="close" size={17} color={theme.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* SORT & COUNT */}
      <View style={styles.sortRow}>
        <TouchableOpacity
          style={[styles.sortPill, { backgroundColor: surfaceBg }]}
          activeOpacity={0.8}
          onPress={() => setSortVisible(true)}
        >
          <Text style={[styles.sortValue, { color: theme.text }]}>
            {SORT_OPTIONS.find(option => option.id === sort)?.label || 'Most Recent'}
          </Text>
          <Icon name="keyboard-arrow-down" size={16} color={theme.textSecondary} />
        </TouchableOpacity>

        <Text style={[styles.resultCount, { color: theme.textSecondary }]}>
          {filteredHistory.length}{' '}
          {filteredHistory.length === 1 ? 'record' : 'records'}
        </Text>
      </View>

      {/* PAPER FILTER PILLS */}
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          data={FILTERS}
          keyExtractor={item => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => {
            const active = filter === item.id;
            return (
              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.filterPill,
                  { backgroundColor: active ? activePillBg : surfaceBg },
                ]}
                onPress={() => setFilter(item.id)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: active ? activePillText : theme.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* HISTORY LIST */}
      <FlatList
        data={groupedHistory}
        keyExtractor={(item, index) => `${item.title}-${index}`}
        renderItem={renderGroup}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        contentContainerStyle={[
          styles.historyList,
          groupedHistory.length === 0 && styles.historyListEmpty,
        ]}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onEndReached={handleLazyLoadMoreHistory}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.loadingMore}>
              <ActivityIndicator size="small" color={BRAND} />
            </View>
          ) : hasMoreLocalHistory || hasMore ? (
            <View style={styles.loadingMore}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleLazyLoadMoreHistory}
                style={[styles.sortPill, { backgroundColor: surfaceBg, paddingHorizontal: 18, paddingVertical: 10 }]}
              >
                <Text style={[styles.sortValue, { color: theme.text }]}>
                  Load more ({Math.max(0, filteredHistory.length - visibleHistoryCount)} more loaded)
                </Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
      />

      {/* SORT BOTTOM SHEET */}
      <Modal
        visible={sortVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSortVisible(false)}
      >
        <View
          style={[
            styles.modalOverlay,
            { backgroundColor: theme.modalOverlay || 'rgba(0,0,0,0.72)' },
          ]}
        >
          <Pressable style={styles.backdrop} onPress={() => setSortVisible(false)} />

          <View
            style={[
              styles.sheet,
              { backgroundColor: sheetBg, borderTopColor: theme.border },
            ]}
          >
            <View
              style={[
                styles.grabber,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />

            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.eyebrow, { color: BRAND }]}>SORT ORDER</Text>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  Sort History
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSortVisible(false)}
                style={[styles.closeCircle, { backgroundColor: surfaceBg }]}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.sortList, { borderTopColor: theme.border }]}>
              {SORT_OPTIONS.map(option => {
                const selected = sort === option.id;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.sortOptionRow, { borderBottomColor: theme.border }]}
                    activeOpacity={0.75}
                    onPress={() => {
                      setSort(option.id);
                      setSortVisible(false);
                    }}
                  >
                    <Icon
                      name={option.icon}
                      size={18}
                      color={selected ? BRAND : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.sortOptionText,
                        { color: selected ? theme.text : theme.textSecondary },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selected ? <Icon name="check" size={18} color={BRAND} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* HISTORY DETAIL BOTTOM SHEET */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSelectedItem(null)}
      >
        <View
          style={[
            styles.modalOverlay,
            { backgroundColor: theme.modalOverlay || 'rgba(0,0,0,0.72)' },
          ]}
        >
          <Pressable style={styles.backdrop} onPress={() => setSelectedItem(null)} />

          {selectedItem
            ? (() => {
                const config = getTypeConfig(selectedItem.type, isDark);
                const urgency = getUrgencyConfig(selectedItem.urgency);
                const isCritical =
                  selectedItem.urgency === 'high' ||
                  selectedItem.urgency === 'urgent' ||
                  selectedItem.urgency === 'critical' ||
                  selectedItem.severity === 'HIGH' ||
                  selectedItem.severity === 'CRITICAL';
                const causes =
                  selectedItem.possibleCauses || selectedItem.possible_causes || [];
                const actions =
                  selectedItem.recommendedActions ||
                  selectedItem.recommended_actions ||
                  [];

                return (
                  <View
                    style={[
                      styles.detailSheet,
                      { backgroundColor: sheetBg, borderTopColor: theme.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.grabber,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255,255,255,0.18)'
                            : 'rgba(16,16,20,0.14)',
                        },
                      ]}
                    />

                    <View
                      style={[styles.detailHeader, { borderBottomColor: theme.border }]}
                    >
                      <View style={styles.detailHeaderText}>
                        <View style={styles.typeInline}>
                          <View
                            style={[styles.typeDot, { backgroundColor: config.color }]}
                          />
                          <Text style={[styles.eyebrow, { color: config.color, marginBottom: 0 }]}>
                            {config.label.toUpperCase()}
                          </Text>
                        </View>
                        <Text
                          style={[styles.sheetTitle, { color: theme.text }]}
                          numberOfLines={2}
                        >
                          {selectedItem.title}
                        </Text>
                        <Text
                          style={[styles.detailMeta, { color: theme.textSecondary }]}
                        >
                          {formatDate(selectedItem.createdAt)}
                          {selectedItem.vehicleName
                            ? ` · ${selectedItem.vehicleName}`
                            : ''}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={() => setSelectedItem(null)}
                        style={[styles.closeCircle, { backgroundColor: surfaceBg }]}
                      >
                        <Icon name="close" size={18} color={theme.textSecondary} />
                      </TouchableOpacity>
                    </View>

                    <ScrollView
                      style={styles.detailScroll}
                      contentContainerStyle={styles.detailScrollContent}
                      showsVerticalScrollIndicator={false}
                    >
                      {isCritical ? (
                        <View
                          style={[
                            styles.safetyStrip,
                            { backgroundColor: 'rgba(239, 68, 68, 0.08)' },
                          ]}
                        >
                          <Text style={styles.safetyTitle}>SAFETY CRITICAL</Text>
                          <Text style={[styles.safetyBody, { color: theme.textSecondary }]}>
                            Avoid driving until inspected by a qualified mechanic.
                          </Text>
                        </View>
                      ) : null}

                      {selectedItem.summary ? (
                        <View
                          style={[
                            styles.detailSection,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            SUMMARY
                          </Text>
                          <Text
                            style={[styles.detailBody, { color: theme.textSecondary }]}
                          >
                            {selectedItem.summary}
                          </Text>
                        </View>
                      ) : null}

                      {Array.isArray(selectedItem.symptoms) &&
                      selectedItem.symptoms.length > 0 ? (
                        <View
                          style={[
                            styles.detailSection,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            SYMPTOMS
                          </Text>
                          {selectedItem.symptoms.map((symptom, idx) => (
                            <View key={idx} style={styles.bulletRow}>
                              <View style={styles.bulletDot} />
                              <Text
                                style={[
                                  styles.bulletText,
                                  { color: theme.textSecondary },
                                ]}
                              >
                                {typeof symptom === 'string' ? symptom : String(symptom)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {selectedItem.confidence ? (
                        <View style={styles.cardSpacing}>
                          <ConfidenceCard confidence={selectedItem.confidence} />
                        </View>
                      ) : null}

                      {Array.isArray(causes) && causes.length > 0 ? (
                        <View style={styles.cardSpacing}>
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            POSSIBLE CAUSES ({causes.length})
                          </Text>
                          {causes.map((causeObj, idx) => (
                            <PossibleCauseCard
                              key={`cause-${idx}`}
                              cause={causeObj}
                              index={idx}
                            />
                          ))}
                        </View>
                      ) : null}

                      {Array.isArray(actions) && actions.length > 0 ? (
                        <View
                          style={[
                            styles.detailSection,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            RECOMMENDED ACTIONS
                          </Text>
                          {actions.map((action, idx) => (
                            <View key={idx} style={styles.bulletRow}>
                              <View
                                style={[
                                  styles.bulletDot,
                                  { backgroundColor: STUDIO_LIME },
                                ]}
                              />
                              <Text
                                style={[
                                  styles.bulletText,
                                  { color: theme.textSecondary },
                                ]}
                              >
                                {typeof action === 'string'
                                  ? action
                                  : action?.action || String(action)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {selectedItem.estimatedCost || selectedItem.estimated_cost ? (
                        <View
                          style={[
                            styles.detailSection,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            ESTIMATED COST
                          </Text>
                          <Text style={[styles.costText, { color: theme.text }]}>
                            ₱
                            {Number(
                              selectedItem.estimatedCost?.min ??
                                selectedItem.estimated_cost?.min ??
                                selectedItem.estimated_cost_min ??
                                0,
                            ).toLocaleString()}{' '}
                            – ₱
                            {Number(
                              selectedItem.estimatedCost?.max ??
                                selectedItem.estimated_cost?.max ??
                                selectedItem.estimated_cost_max ??
                                0,
                            ).toLocaleString()}
                          </Text>
                        </View>
                      ) : null}

                      {selectedItem.recommendation ? (
                        <View
                          style={[
                            styles.detailSection,
                            { borderBottomColor: theme.border },
                          ]}
                        >
                          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
                            REVY RECOMMENDATION
                          </Text>
                          <Text
                            style={[styles.detailBody, { color: theme.textSecondary }]}
                          >
                            {selectedItem.recommendation}
                          </Text>
                        </View>
                      ) : null}

                      {urgency ? (
                        <View style={styles.urgencyRow}>
                          <Text
                            style={[
                              styles.sectionEyebrow,
                              { color: theme.textSecondary, marginBottom: 0 },
                            ]}
                          >
                            URGENCY
                          </Text>
                          <View style={styles.typeInline}>
                            <View
                              style={[
                                styles.typeDot,
                                { backgroundColor: urgency.color },
                              ]}
                            />
                            <Text
                              style={[styles.urgencyValue, { color: urgency.color }]}
                            >
                              {urgency.label}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                    </ScrollView>

                    {normalizeItemType(selectedItem.type) === 'chat' ||
                    selectedItem.session_id ? (
                      <TouchableOpacity
                        style={styles.primaryPill}
                        activeOpacity={0.85}
                        onPress={() => {
                          const item = selectedItem;
                          setSelectedItem(null);
                          navigation.navigate('AskVehiCare', {
                            historyId: item.session_id || item.raw_id || item.id,
                            historySession: item,
                            reopenNonce: Date.now(),
                          });
                        }}
                      >
                        <Icon name="chat" size={16} color={STUDIO_INK_DARK} />
                        <Text style={styles.primaryPillText}>Open Full Chat</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[styles.secondaryPill, { backgroundColor: surfaceBg }]}
                        activeOpacity={0.85}
                        onPress={() => setSelectedItem(null)}
                      >
                        <Text style={[styles.secondaryPillText, { color: theme.text }]}>
                          Done
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()
            : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    height: 46,
    borderRadius: 999,
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    gap: 4,
  },
  sortValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  resultCount: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
  },
  filterContainer: {
    marginBottom: 8,
  },
  filterList: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  historyList: {
    paddingHorizontal: 20,
    paddingBottom: 96,
  },
  historyListEmpty: {
    flexGrow: 1,
  },
  group: {
    marginBottom: 10,
  },
  groupHeader: {
    paddingTop: 16,
    paddingBottom: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    minWidth: 0,
  },
  notifDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginTop: 6,
    flexShrink: 0,
  },
  rowRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    flexShrink: 0,
  },
  rowContent: {
    flex: 1,
    minWidth: 0,
  },
  typeInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  rowDate: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  rowTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 3,
  },
  rowSummary: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 17.5,
    marginBottom: 4,
  },
  rowVehicle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 19,
    marginTop: 12,
    marginBottom: 6,
  },
  emptyDescription: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyActionPill: {
    height: 48,
    paddingHorizontal: 26,
    borderRadius: 999,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActionText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: STUDIO_INK_DARK,
  },
  emptySecondaryPill: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  emptySecondaryText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  loadingMore: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 34 : 22,
  },
  detailSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '86%',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  detailHeaderText: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  sheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
    letterSpacing: -0.3,
    marginTop: 3,
  },
  detailMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 4,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  sortOptionText: {
    flex: 1,
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  detailScroll: {
    maxHeight: 460,
  },
  detailScrollContent: {
    paddingVertical: 14,
  },
  safetyStrip: {
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    marginBottom: 14,
  },
  safetyTitle: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#EF4444',
    marginBottom: 3,
  },
  safetyBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  detailSection: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 7,
  },
  detailBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 7,
  },
  bulletDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: BRAND,
    marginTop: 8,
    marginRight: 10,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  cardSpacing: {
    paddingVertical: 12,
  },
  costText: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
  },
  urgencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  urgencyValue: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  primaryPill: {
    height: 52,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  primaryPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  secondaryPill: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  secondaryPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default HistoryScreen;
