import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  SectionList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import vehicleApi from '../api/vehicleApi';
import { getGuestVehicle, getVehiclePhotoMap } from '../services/storageService';

import ConfirmActionModal from '../components/ConfirmActionModal';
import CustomModal from '../components/CustomModal';
import CustomToast from '../components/CustomToast';
import LimitModal from '../components/LimitModal';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import VehicleProfileModal from '../components/VehicleProfileModal';

import {
  getDisplayValue,
  getVehicleDisplayName,
} from '../utils/vehicleDisplay';

import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useCustomModal from '../hooks/useCustomModal';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import useToast from '../hooks/useToast';
import useVehicleHealth from '../hooks/useVehicleHealth';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getErrorMessage } from '../utils/networkError';

const ORANGE = BRAND;
const BACKGROUND = '#0D0D10';
const CARD = '#16161B';
const CARD_LIGHT = '#1E1E25';
const BORDER = 'rgba(255, 255, 255, 0.08)';
const TEXT = '#F5F5F7';
const MUTED = '#8E8E98';
const GREEN = STUDIO_LIME;

const VEHICLES_STORAGE_KEY =
  '@vehicare_vehicles';

const PLAN_STORAGE_KEY =
  '@vehicare_plan';

/*
 * ============================================
 * VEHICLE HELPERS
 * ============================================
 */

const getVehicleId = vehicle => {
  return String(
    vehicle?.id ??
      vehicle?.vehicle_id ??
      vehicle?.vehicleId ??
      `${getDisplayValue(
        vehicle?.custom_brand ??
          vehicle?.vehicle_brand ??
          vehicle?.vehicleBrand ??
          vehicle?.brand,
        'Unknown',
      )}-${getDisplayValue(
        vehicle?.custom_model ??
          vehicle?.vehicle_model ??
          vehicle?.vehicleModel ??
          vehicle?.model,
        'Unknown',
      )}-${getDisplayValue(
        vehicle?.vehicle_year ??
          vehicle?.vehicleYear ??
          vehicle?.custom_year ??
          vehicle?.year,
        'Unknown',
      )}`,
  );
};

/*
 * Get vehicle type from all supported
 * backend/context field names.
 */
const getVehicleType = vehicle => {
  const value =
    vehicle?.vehicle_type ??
    vehicle?.vehicleType ??
    vehicle?.type ??
    vehicle?.vehicle_type_name ??
    vehicle?.vehicleTypeName;

  return getDisplayValue(value, 'Unknown');
};

/*
 * Dynamically determine the MaterialIcons
 * icon for the vehicle type.
 */
const getVehicleIconName = vehicle => {
  const type = getVehicleType(vehicle)
    .toLowerCase()
    .trim();

  if (
    type.includes('motorcycle') ||
    type.includes('motorbike') ||
    type.includes('motor bike') ||
    type.includes('moto') ||
    type.includes('scooter')
  ) {
    return 'motorcycle';
  }

  if (
    type.includes('bicycle') ||
    type.includes('bike') ||
    type.includes('cycle')
  ) {
    return 'directions-bike';
  }

  if (
    type.includes('bus') ||
    type.includes('coach')
  ) {
    return 'directions-bus';
  }

  if (
    type.includes('truck') ||
    type.includes('van') ||
    type.includes('pickup') ||
    type.includes('pick-up') ||
    type.includes('lorry')
  ) {
    return 'local-shipping';
  }

  return 'directions-car';
};

const resolveVehiclePhoto = vehicle => {
  if (!vehicle || typeof vehicle !== 'object') return null;
  const candidates = [
    vehicle.photo_url,
    vehicle.image_url,
    vehicle.photo,
    vehicle.image,
    vehicle.custom_photo,
    vehicle.avatar,
    vehicle.thumbnail,
  ];
  return candidates.find(c => typeof c === 'string' && c.trim().length > 0) || null;
};

const normalizeVehicle = vehicle => ({
  ...vehicle,

  id: getVehicleId(vehicle),

  isActive: Boolean(
    vehicle?.isActive ??
      vehicle?.is_active ??
      vehicle?.active,
  ),

  isArchived: Boolean(
    vehicle?.isArchived ??
      vehicle?.archived_at ??
      vehicle?.archived,
  ),
});

/*
 * ============================================
 * SCREEN
 * ============================================
 */

const MyVehiclesScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { openSidebar } = useSidebar();
  const { healthPercentage } = useVehicleHealth();

  const {
    vehicles: contextVehicles,
    activeVehicle: accountActive,
    pendingVehicle,
    setActiveVehicle,
    refreshActiveVehicle,
  } = useVehicle();

  const [vehicles, setVehicles] = useState(() =>
    Array.isArray(contextVehicles) && contextVehicles.length > 0
      ? contextVehicles.map(normalizeVehicle)
      : [],
  );

  const [plan, setPlan] =
    useState('free');

  const [loading, setLoading] =
    useState(() => !(Array.isArray(contextVehicles) && contextVehicles.length > 0));

  const [activeLoadingId, setActiveLoadingId] =
    useState(null);

  const [profileVisible, setProfileVisible] =
    useState(false);

  const [selectedVehicle, setSelectedVehicle] =
    useState(null);

  const [confirmVisible, setConfirmVisible] =
    useState(false);

  const [confirmAction, setConfirmAction] =
    useState(null);

  const [confirmVehicle, setConfirmVehicle] =
    useState(null);

  const [sortOrder, setSortOrder] =
    useState('recent');

  const [sortModalVisible, setSortModalVisible] =
    useState(false);

  const [limitModalVisible, setLimitModalVisible] =
    useState(false);

  const { user, updateUser, refreshUser } =
    useAuth();
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { modalState, showModal } = useCustomModal();
  const { toast, showToast, hideToast } = useToast();

  const backendPlan =
    user?.subscription_plan;

  const usedPlan =
    backendPlan ?? plan;

  const isPremium =
    usedPlan === 'premium';

  const vehicleLimit =
    user?.vehicle_limit ??
    (isPremium ? 5 : 1);

  /*
   * ============================================
   * MERGE VEHICLE CONTEXT
   * WITH VEHICLE LIST
   * ============================================
   */

  const displayVehicles = useMemo(() => {
    const candidateActive = accountActive || pendingVehicle;
    const activeId = candidateActive
      ? String(
          getVehicleId(candidateActive),
        )
      : null;

    let merged = vehicles
      .filter(v => v && !v.isArchived && !v.archived_at && v.status !== 'archived')
      .map(vehicle => {
        const vehicleId =
          String(getVehicleId(vehicle));

        return {
          ...vehicle,
          isArchived: false,
          isActive: activeId
            ? vehicleId === activeId
            : Boolean(vehicle.isActive || vehicle.is_active || vehicle.active),
        };
      })
      .filter(Boolean);

    if (
      candidateActive &&
      !merged.some(
        vehicle =>
          String(
            getVehicleId(vehicle),
          ) === activeId,
      )
    ) {
      merged.unshift(
        normalizeVehicle({
          ...candidateActive,
          isActive: true,
        }),
      );
    }

    // Default first non-archived vehicle as active if none is explicitly active
    if (!merged.some(v => v.isActive) && merged.length > 0) {
      const firstActiveIndex = merged.findIndex(v => !v.isArchived);
      if (firstActiveIndex !== -1) {
        merged[firstActiveIndex] = {
          ...merged[firstActiveIndex],
          isActive: true,
        };
      }
    }

    return merged;
  }, [vehicles, accountActive, pendingVehicle]);

  /*
   * ============================================
   * ACTIVE VEHICLE
   * ============================================
   */

  const activeVehicle = useMemo(
    () =>
      accountActive ??
      pendingVehicle ??
      displayVehicles.find(
        vehicle =>
          vehicle.isActive &&
          !vehicle.isArchived,
      ) ??
      displayVehicles.find(
        vehicle => !vehicle.isArchived,
      ) ??
      null,
    [vehicles, accountActive, pendingVehicle, displayVehicles],
  );

  /*
   * ============================================
   * VEHICLE COUNTS
   * ============================================
   */

  const activeVehicleCount =
    useMemo(
      () =>
        displayVehicles.filter(
          vehicle =>
            !vehicle.isArchived,
        ).length,
      [displayVehicles],
    );

  const contextVehicleCount = useMemo(
    () =>
      Array.isArray(contextVehicles)
        ? contextVehicles.filter(
            v => v && !v.isArchived && !v.archived_at && v.status !== 'archived',
          ).length
        : 0,
    [contextVehicles],
  );

  const vehicleCount =
    useMemo(
      () => Math.max(displayVehicles.length, contextVehicleCount),
      [displayVehicles.length, contextVehicleCount],
    );

  const canAddVehicle = vehicleCount < vehicleLimit;

  /*
   * ============================================
   * SORT
   * ============================================
   */

  const sortedVehicles =
    useMemo(() => {
      const parseDate = value => {
        if (!value) return 0;
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? 0 : date.getTime();
      };

      const compareVehicles = (a, b) => {
        if (sortOrder === 'alphabetical') {
          const aName = getVehicleDisplayName(a, '').toLowerCase();
          const bName = getVehicleDisplayName(b, '').toLowerCase();
          return aName.localeCompare(bName);
        }

        const aTime = parseDate(a.created_at ?? a.createdAt);
        const bTime = parseDate(b.created_at ?? b.createdAt);

        if (sortOrder === 'oldest') {
          return aTime - bTime;
        }

        return bTime - aTime;
      };

      return [...displayVehicles].sort(compareVehicles);
    }, [displayVehicles, sortOrder]);

  /*
   * ============================================
   * SECTIONS
   * ============================================
   */

  const vehicleSections =
    useMemo(() => {
      const otherVehicles =
        sortedVehicles.filter(
          vehicle =>
            !vehicle.isArchived &&
            !vehicle.archived_at &&
            !vehicle.isActive,
        );

      const sections = [];

      if (
        otherVehicles.length > 0
      ) {
        sections.push({
          title: 'Other vehicles',
          data: otherVehicles,
        });
      }

      return sections;
    }, [sortedVehicles]);

  /*
   * ============================================
   * LOAD VEHICLES
   * ============================================
   */

  const loadVehicles =
    useCallback(async () => {
      try {
        setLoading(true);

        let parsedVehicles = [];
        let storedPlan = null;

        /*
         * ACCOUNT USER
         */

        if (user) {
          try {
            const accountVehicles =
              await vehicleApi.getMyVehicles();

            if (
              Array.isArray(
                accountVehicles,
              ) &&
              accountVehicles.length > 0
            ) {
              parsedVehicles =
                accountVehicles.map(
                  normalizeVehicle,
                );
            }
          } catch (error) {
            console.warn(
              'Unable to load account vehicles:',
              error,
            );
          }
        }

        /*
         * GUEST USER LOCAL STORAGE (never bleed guest vehicles into authenticated accounts)
         */

        if (!user) {
          const storedVehicles =
            await AsyncStorage.getItem(
              VEHICLES_STORAGE_KEY,
            );

          storedPlan =
            await AsyncStorage.getItem(
              PLAN_STORAGE_KEY,
            );

          if (storedVehicles) {
            try {
              const parsed =
                JSON.parse(
                  storedVehicles,
                );

              if (
                Array.isArray(
                  parsed,
                ) &&
                parsed.length > 0
              ) {
                parsedVehicles =
                  parsed.map(
                    normalizeVehicle,
                  );
              }
            } catch (error) {
              console.warn(
                'Failed to parse stored vehicles:',
                error,
              );
            }
          }

          if (parsedVehicles.length === 0) {
            const guestVeh =
              typeof getGuestVehicle === 'function'
                ? await getGuestVehicle()
                : null;
            if (guestVeh) {
              parsedVehicles = [normalizeVehicle(guestVeh)];
            }
          }
        }

        let photoMap = {};
        try {
          photoMap = await getVehiclePhotoMap();
        } catch (_) {}

        parsedVehicles = parsedVehicles.map(v => {
          const idKey = String(v?.id);
          const savedPhoto =
            photoMap[idKey] ||
            photoMap[String(v?.vehicle_id)] ||
            v.photo_url ||
            v.image_url ||
            v.photo ||
            v.image;

          if (savedPhoto) {
            return {
              ...v,
              photo_url: savedPhoto,
              image_url: savedPhoto,
              photo: savedPhoto,
              image: savedPhoto,
            };
          }
          return v;
        });

        const currentPlan =
          storedPlan === 'premium'
            ? 'premium'
            : 'free';

        if (!user) {
          setPlan(currentPlan);
        }

        /*
         * Automatically activate the
         * only guest vehicle if needed.
         */

        if (
          !user &&
          parsedVehicles.length > 0
        ) {
          const hasActiveVehicle =
            parsedVehicles.some(
              v => v.isActive,
            );

          if (!hasActiveVehicle) {
            parsedVehicles[0].isActive =
              true;

            await AsyncStorage.setItem(
              VEHICLES_STORAGE_KEY,
              JSON.stringify(
                parsedVehicles,
              ),
            );
          }
        }

        setVehicles(
          parsedVehicles,
        );
      } catch (error) {
        console.error(
          'Failed to load vehicles:',
          error,
        );
      } finally {
        setLoading(false);
      }
    }, [user]);

  /*
   * ============================================
   * INITIAL LOAD + REFRESH
   * ============================================
   */

  const loadVehiclesRef = useRef(loadVehicles);
  const refreshUserRef = useRef(refreshUser);
  const userRef = useRef(user);

  useEffect(() => {
    loadVehiclesRef.current = loadVehicles;
    refreshUserRef.current = refreshUser;
    userRef.current = user;
  });

  useEffect(() => {
    loadVehicles();
    if (user && typeof refreshUser === 'function') {
      refreshUser().catch(() => {});
    }

    const unsubscribe = navigation?.addListener?.('focus', () => {
      if (typeof loadVehiclesRef.current === 'function') {
        loadVehiclesRef.current();
      }
      if (userRef.current && typeof refreshUserRef.current === 'function') {
        refreshUserRef.current().catch(() => {});
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [navigation]);

  const handledDeepLinkRef = useRef(null);
  useEffect(() => {
    const paramVehicle = route?.params?.vehicle;
    const paramId = route?.params?.openVehicleId;
    if (!paramVehicle && !paramId) return;

    const deepLinkKey = String(paramId || paramVehicle?.id || 'vehicle');
    if (handledDeepLinkRef.current === deepLinkKey) return;

    const target =
      paramVehicle ||
      displayVehicles.find(v => String(v.id) === String(paramId));
    if (target) {
      handledDeepLinkRef.current = deepLinkKey;
      setSelectedVehicle(target);
      setProfileVisible(true);
      navigation?.setParams?.({ vehicle: undefined, openVehicleId: undefined });
    }
  }, [route?.params?.vehicle, route?.params?.openVehicleId, displayVehicles, navigation]);

  /*
   * ============================================
   * SAVE LOCAL VEHICLES
   * ============================================
   */

  const saveVehicles =
    async updatedVehicles => {
      if (!user) {
        await AsyncStorage.setItem(
          VEHICLES_STORAGE_KEY,
          JSON.stringify(
            updatedVehicles,
          ),
        );
      }

      setVehicles(
        updatedVehicles,
      );
    };

  /*
   * ============================================
   * OPEN VEHICLE
   * ============================================
   */

  const handleVehiclePress =
    vehicle => {
      setSelectedVehicle(
        vehicle,
      );

      setProfileVisible(true);
    };

  /*
   * ============================================
   * CLOSE PROFILE
   * ============================================
   */

  const handleCloseProfile =
    () => {
      setProfileVisible(false);
      setSelectedVehicle(null);
    };

  /*
   * ============================================
   * SET ACTIVE
   * ============================================
   */

  const handleSetActive =
    async vehicle => {
      if (!isPremium) {
        showModal({
          title: 'Premium Feature',
          message:
            'Free accounts use their only registered vehicle. Upgrade to Premium to manage up to 5 vehicles and switch between them.',
          type: 'premium',
          primaryLabel: 'Upgrade Plan',
          secondaryLabel: 'Not Now',
          onConfirm: () => navigation.navigate('ManagePlan'),
        });

        return;
      }

      if (
        vehicle.isArchived ||
        vehicle.isActive
      ) {
        return;
      }

      try {
        setActiveLoadingId(
          vehicle.id,
        );

        await vehicleApi.setActiveVehicle(
          vehicle.id,
        );

        const updatedVehicles =
          vehicles.map(item => ({
            ...item,
            isActive:
              item.id ===
              vehicle.id,
          }));

        if (
          user &&
          typeof updateUser ===
            'function'
        ) {
          await updateUser({
            ...user,
            active_vehicle_id:
              vehicle.id,
          });
        }

        await saveVehicles(
          updatedVehicles,
        );

        /*
         * Keep the full vehicle object
         * in VehicleContext so the active
         * card can determine its type/icon.
         */
        setActiveVehicle({
          ...vehicle,
          isActive: true,
          isArchived: false,
        });

        setSelectedVehicle(
          prev =>
            prev?.id === vehicle.id
              ? {
                  ...prev,
                  isActive: true,
                }
              : prev,
        );

        showToast({
          type: 'success',
          title: 'Active vehicle updated',
          message: `${getVehicleDisplayName(vehicle, 'Your vehicle')} is now active.`,
        });
      } catch (error) {
        console.error(
          'Failed to set active vehicle:',
          error,
        );

        showModal({
          title: 'Unable to Change Vehicle',
          message:
            'Something went wrong while changing your active vehicle. Please try again.',
          type: 'error',
          primaryLabel: 'OK',
        });
      } finally {
        setActiveLoadingId(
          null,
        );
      }
    };

  /*
   * ============================================
   * ADD VEHICLE
   * ============================================
   */

  const handleAddVehicle =
    () => {
      if (!canAddVehicle) {
        setLimitModalVisible(true);
        return;
      }

      if (loading && user) {
        return;
      }

      navigation.navigate(
        'VehicleDetails',
        {
          from: 'MyVehicles',
          mode: 'create',
        },
      );
    };

  /*
   * ============================================
   * CORRECT VEHICLE
   * ============================================
   */

  const handleCorrectVehicle =
    vehicle => {
      if (vehicle?.isArchived) {
        showModal({
          title: 'Archived Vehicle',
          message:
            'Restore this vehicle before submitting a correction request.',
          type: 'warning',
          primaryLabel: 'OK',
        });

        return;
      }

      setConfirmAction(
        'correct',
      );

      setConfirmVehicle(
        vehicle,
      );

      setConfirmVisible(true);
    };

  /*
   * ============================================
   * ARCHIVE VEHICLE
   * ============================================
   */

  const handleArchiveVehicle =
    vehicle => {
      if (!isPremium) {
        showModal({
          title: 'Premium Feature',
          message:
            'Vehicle archiving is available for Premium accounts. Upgrade to manage multiple vehicles.',
          type: 'premium',
          primaryLabel: 'Upgrade Plan',
          secondaryLabel: 'Not Now',
          onConfirm: () => navigation.navigate('ManagePlan'),
        });

        return;
      }

      if (
        vehicle?.isArchived
      ) {
        return;
      }

      if (vehicle.isActive) {
        const nonArchivedVehicles =
          displayVehicles.filter(
            v =>
              !v.isArchived,
          );

        const otherNonArchived =
          nonArchivedVehicles.filter(
            v =>
              v.id !==
              vehicle.id,
          );

        if (
          otherNonArchived.length ===
          0
        ) {
          showModal({
            title: 'Active Vehicle',
            message:
              'This vehicle is currently active. Select another vehicle as active before archiving this vehicle.',
            type: 'warning',
            primaryLabel: 'OK',
          });

          return;
        }

        showModal({
          title: 'Active Vehicle',
          message:
            'This vehicle is currently active. Select another vehicle as active before archiving this vehicle.',
          type: 'warning',
          primaryLabel: 'Choose Another Vehicle',
          secondaryLabel: 'Cancel',
          onConfirm: () => {
            setProfileVisible(false);
          },
        });

        return;
      }

      setConfirmAction(
        'archive',
      );

      setConfirmVehicle(
        vehicle,
      );

      setConfirmVisible(true);
    };

  /*
   * ============================================
   * RESTORE VEHICLE
   * ============================================
   */

  const handleUnarchiveVehicle =
    vehicle => {
      setConfirmAction(
        'unarchive',
      );

      setConfirmVehicle(
        vehicle,
      );

      setConfirmVisible(true);
    };

  /*
   * ============================================
   * CONFIRM ACTION
   * ============================================
   */

  const handleConfirmAction =
    async () => {
      if (
        !confirmVehicle ||
        !confirmAction
      ) {
        setConfirmVisible(
          false,
        );

        return;
      }

      /*
       * CORRECT
       */

      if (
        confirmAction ===
        'correct'
      ) {
        setConfirmVisible(
          false,
        );

        setProfileVisible(
          false,
        );

        navigation.navigate(
          'VehicleCorrectionRequest',
          {
            vehicle:
              confirmVehicle,
          },
        );

        return;
      }

      /*
       * RESTORE
       */

      if (
        confirmAction ===
        'unarchive'
      ) {
        try {
          await vehicleApi.unarchiveVehicle(
            confirmVehicle.id,
          );

          const updatedVehicles =
            vehicles.map(item => {
              if (
                item.id ===
                confirmVehicle.id
              ) {
                return {
                  ...item,
                  isArchived:
                    false,
                };
              }

              return item;
            });

          await saveVehicles(
            updatedVehicles,
          );

          setSelectedVehicle(
            prev =>
              prev?.id ===
              confirmVehicle.id
                ? {
                    ...prev,
                    isArchived:
                      false,
                  }
                : prev,
          );

          await refreshActiveVehicle();

          setConfirmVisible(
            false,
          );
        } catch (error) {
          console.error(
            'Failed to restore vehicle:',
            error,
          );

          showModal({
            title: 'Unable to Restore',
            message:
              getErrorMessage(error, 'Something went wrong while restoring this vehicle. Please try again.'),
            type: 'error',
            primaryLabel: 'OK',
          });
        }

        return;
      }

      /*
       * ARCHIVE
       */

      if (
        confirmAction ===
        'archive'
      ) {
        try {
          const archiveRes = await vehicleApi.deleteVehicle(
            confirmVehicle.id,
          );

          const updatedVehicles =
            vehicles.map(item => {
              if (
                item.id ===
                confirmVehicle.id
              ) {
                return {
                  ...item,
                  isArchived:
                    true,
                  isActive:
                    false,
                };
              }

              return item;
            });

          await saveVehicles(
            updatedVehicles,
          );

          setSelectedVehicle(
            prev =>
              prev?.id ===
              confirmVehicle.id
                ? {
                    ...prev,
                    isArchived:
                      true,
                    isActive:
                      false,
                  }
                : prev,
          );

          await refreshActiveVehicle();

          if (archiveRes?.data?.active_vehicle_id !== undefined && user && typeof updateUser === 'function') {
            await updateUser({
              ...user,
              active_vehicle_id: archiveRes.data.active_vehicle_id,
            });
          }

          setConfirmVisible(
            false,
          );

          setProfileVisible(
            false,
          );
        } catch (error) {
          console.error(
            'Failed to archive vehicle:',
            error,
          );

          showModal({
            title: 'Unable to Archive',
            message:
              getErrorMessage(error, 'Something went wrong while archiving this vehicle. Please try again.'),
            type: 'error',
            primaryLabel: 'OK',
          });
        }
      }
    };

  /*
   * ============================================
   * RENDER VEHICLE
   * ============================================
   */

  const renderVehicle = ({ item }) => {
    const itemPhoto = resolveVehiclePhoto(item);
    const itemYear = getDisplayValue(
      item?.vehicle_year ?? item?.vehicleYear ?? item?.custom_year ?? item?.year,
      '',
    );
    const itemType = getVehicleType(item);
    const itemIcon = getVehicleIconName(item);
    const isRowLoading = activeLoadingId === item.id;

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => handleVehiclePress(item)}
        style={[
          styles.garageRow,
          { borderBottomColor: theme.border },
        ]}
      >
        <View style={styles.garageRowLeft}>
          <View style={[styles.garageThumb, { backgroundColor: theme.surface }]}>
            {itemPhoto ? (
              <Image source={{ uri: itemPhoto }} style={styles.cardPhoto} resizeMode="cover" />
            ) : (
              <Icon name={itemIcon} size={24} color={theme.accent} />
            )}
          </View>
          <View style={styles.cardTextCol}>
            <Text style={[styles.garageRowTitle, { color: theme.text }]} numberOfLines={1}>
              {getVehicleDisplayName(item, 'Your Vehicle')}
            </Text>
            <Text style={[styles.garageRowSub, { color: theme.textSecondary }]} numberOfLines={1}>
              {[itemYear, itemType].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        {item.isArchived ? (
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => handleUnarchiveVehicle(item)}
            style={[styles.rowActionPill, { backgroundColor: theme.subtleFill }]}
          >
            <Text style={[styles.rowActionText, { color: theme.text }]}>Restore</Text>
          </TouchableOpacity>
        ) : item.isActive ? (
          <Text style={[styles.selectedLabel, { color: theme.accent }]}>Selected</Text>
        ) : (
          <TouchableOpacity
            activeOpacity={0.78}
            disabled={isRowLoading}
            onPress={() => handleSetActive(item)}
            style={[styles.rowActionPill, { backgroundColor: theme.subtleFill }]}
          >
            {isRowLoading ? (
              <ActivityIndicator size="small" color={theme.text} />
            ) : (
              <Text style={[styles.rowActionText, { color: theme.text }]}>Set active</Text>
            )}
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  /*
   * ============================================
   * HEADER
   * ============================================
   */

  const renderHeader = () => {
    const activeVehiclePhoto = resolveVehiclePhoto(activeVehicle);
    const activeYear = getDisplayValue(
      activeVehicle?.vehicle_year ??
        activeVehicle?.vehicleYear ??
        activeVehicle?.custom_year,
      '—',
    );
    const activeBrand = getDisplayValue(
      activeVehicle?.custom_brand ??
        activeVehicle?.vehicle_brand ??
        activeVehicle?.vehicleBrand ??
        activeVehicle?.brand,
      '—',
    );
    const activeType = getVehicleType(activeVehicle);
    const activeIcon = getVehicleIconName(activeVehicle);
    const displayHealth =
      typeof healthPercentage === 'number' && Number.isFinite(healthPercentage)
        ? Math.round(healthPercentage)
        : null;

    return (
      <>
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Your"
          bottomLabel="vehicles"
          rightContent={
            <TouchableOpacity
              onPress={handleAddVehicle}
              activeOpacity={0.82}
              style={[
                styles.headerAddPill,
                { backgroundColor: isDark ? STUDIO_PAPER : BRAND },
              ]}
            >
              <Text
                style={[
                  styles.headerAddText,
                  { color: isDark ? STUDIO_INK_DARK : '#FFFFFF' },
                ]}
              >
                + Add
              </Text>
            </TouchableOpacity>
          }
        />

        {/* ACTIVE VEHICLE BORDERLESS PHOTO HERO + OPEN 4-SPEC STRIP */}
        {activeVehicle ? (
          <View style={styles.heroWrap}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => handleVehiclePress(activeVehicle)}
              style={[
                styles.heroVisualBox,
                { backgroundColor: isDark ? '#16161C' : '#F3F4F6' },
              ]}
            >
              {activeVehiclePhoto ? (
                <Image
                  source={{ uri: activeVehiclePhoto }}
                  style={styles.heroPhoto}
                  resizeMode="cover"
                />
              ) : (
                <Icon
                  name={activeIcon}
                  size={84}
                  color={isDark ? 'rgba(245, 245, 247, 0.86)' : '#101014'}
                />
              )}

              <View
                style={[
                  styles.heroBadgeBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(13, 13, 16, 0.78)'
                      : 'rgba(255, 255, 255, 0.92)',
                  },
                ]}
              >
                <Icon
                  name="photo-camera"
                  size={13}
                  color={isDark ? '#FFFFFF' : '#101014'}
                />
                <Text
                  style={[
                    styles.heroBadgeText,
                    { color: isDark ? '#FFFFFF' : '#101014' },
                  ]}
                >
                  Manage Photo
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.heroTitleRow}>
              <View style={styles.heroTitleCol}>
                <Text style={[styles.heroName, { color: theme.text }]} numberOfLines={1}>
                  {getVehicleDisplayName(activeVehicle, 'Your Vehicle')}
                </Text>
                <Text style={[styles.heroMeta, { color: theme.textSecondary }]} numberOfLines={1}>
                  {[activeYear !== '—' ? activeYear : null, activeType].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <View style={styles.activeDotRow}>
                <View style={[styles.activeLimeDot, { backgroundColor: isDark ? STUDIO_LIME : '#16A34A' }]} />
                <Text style={[styles.activeLimeText, { color: isDark ? STUDIO_LIME : '#16A34A' }]}>
                  Active
                </Text>
              </View>
            </View>

            {/* Open 4-Spec Strip (Hairlines Only, Zero Box) */}
            <View
              style={[
                styles.specStrip,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={styles.specCell}>
                <Text style={[styles.specLabel, { color: theme.muted }]}>TYPE</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {activeType}
                </Text>
              </View>
              <View style={styles.specCell}>
                <Text style={[styles.specLabel, { color: theme.muted }]}>YEAR</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {activeYear}
                </Text>
              </View>
              <View style={styles.specCell}>
                <Text style={[styles.specLabel, { color: theme.muted }]}>BRAND</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {activeBrand}
                </Text>
              </View>
              <View style={styles.specCell}>
                <Text style={[styles.specLabel, { color: theme.muted }]}>HEALTH</Text>
                <Text
                  style={[
                    styles.specValue,
                    {
                      color:
                        displayHealth === null
                          ? theme.textSecondary
                          : displayHealth < 45
                          ? BRAND
                          : isDark
                          ? STUDIO_LIME
                          : '#16A34A',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {displayHealth !== null ? `${displayHealth}%` : '—'}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Garage Count Header Strip */}
        <View style={styles.garageCountRow}>
          <Text style={[styles.garageCountLabel, { color: theme.textSecondary }]}>
            Garage profiles ({activeVehicleCount} of {vehicleLimit})
          </Text>
          <Text style={[styles.garagePlanLabel, { color: theme.muted }]}>
            {isPremium ? 'Premium' : 'Free plan'}
          </Text>
        </View>
      </>
    );
  };

  /*
   * ============================================
   * EMPTY
   * ============================================
   */

  const renderEmpty = () => {
    // If the garage already has an active vehicle or displayVehicles has records,
    // do not show "No Vehicle Profile"!
    if (displayVehicles.length > 0 || activeVehicle) {
      return null;
    }

    return (
      <View style={styles.emptyContainer}>
        <Icon
          name="directions-car"
          size={42}
          color={theme.accent}
          style={{ marginBottom: 14 }}
        />

        <Text style={[styles.emptyTitle, { color: theme.text }]}>
          No Vehicle Profile
        </Text>

        <Text style={[styles.emptyDescription, { color: theme.textSecondary }]}>
          You don't have a registered vehicle yet. Add one to start using VehiCare.
        </Text>

        <TouchableOpacity
          style={[styles.emptyButton, { backgroundColor: theme.accent }]}
          onPress={handleAddVehicle}
          activeOpacity={0.85}
        >
          <Icon name="add" size={20} color="#FFFFFF" />
          <Text style={[styles.emptyButtonText, { color: '#FFFFFF' }]}>
            Add Vehicle
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  /*
   * ============================================
   * LOADING
   * ============================================
   */

  const showSkeleton = useScreenSkeleton(loading, 'MyVehicles');

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          {
            backgroundColor:
              theme.background,
          },
        ]}
      >
        <StatusBar
          barStyle={
            theme.name ===
            'dark'
              ? 'light-content'
              : 'dark-content'
          }
          backgroundColor={
            theme.background
          }
        />

        <SkeletonLoader variant="vehicles" />
      </SafeAreaView>
    );
  }

  /*
   * ============================================
   * SCREEN
   * ============================================
   */

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        {
          backgroundColor:
            theme.background,
        },
      ]}
      edges={['top']}
    >
      <StatusBar
        barStyle={
          theme.name ===
          'dark'
            ? 'light-content'
            : 'dark-content'
        }
        backgroundColor={
          theme.background
        }
      />

      <SectionList
        sections={
          vehicleSections
        }
        keyExtractor={item =>
          String(item.id)
        }
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        renderItem={
          renderVehicle
        }
        renderSectionHeader={({
          section,
        }) => (
          <View style={[styles.sectionHeaderRow, { borderBottomColor: theme.border }]}>
            <Text style={[styles.sectionHeaderTitle, { color: theme.textSecondary }]}>
              {section.title}
            </Text>
            {section.title === 'Other vehicles' && (
              <TouchableOpacity
                style={[styles.sortDropdownBtn, { backgroundColor: theme.subtleFill }]}
                activeOpacity={0.75}
                onPress={() => setSortModalVisible(true)}
              >
                <Text style={[styles.sortDropdownText, { color: theme.textSecondary }]}>
                  {sortOrder === 'alphabetical'
                    ? 'Name (A–Z)'
                    : sortOrder === 'oldest'
                    ? 'Oldest'
                    : 'Recent'}
                </Text>
                <Icon
                  name="keyboard-arrow-down"
                  size={16}
                  color={theme.textSecondary}
                />
              </TouchableOpacity>
            )}
          </View>
        )}
        ListHeaderComponent={
          renderHeader
        }
        ListFooterComponent={
          <View style={styles.footerActionsWrap}>
            <TouchableOpacity
              style={[styles.doneDashboardBtn, { backgroundColor: theme.accent }]}
              activeOpacity={0.86}
              onPress={() => navigation.navigate('Dashboard')}
            >
              <Text style={styles.doneDashboardText}>Done & Return to Dashboard</Text>
            </TouchableOpacity>
          </View>
        }
        ListEmptyComponent={
          renderEmpty
        }
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={[
          styles.contentContainer,
          {
            backgroundColor:
              theme.background,
          },
        ]}
      />

      {/* VEHICLE PROFILE */}

      {selectedVehicle && (
        <VehicleProfileModal
          visible={
            profileVisible
          }
          onClose={
            handleCloseProfile
          }
          vehicleProfile={
            displayVehicles.find(v => String(v.id) === String(selectedVehicle.id)) ||
            selectedVehicle
          }
          isPremium={
            isPremium
          }
          onPhotoUpdated={() => {
            loadVehicles();
          }}
          onCorrectVehicle={() =>
            handleCorrectVehicle(
              selectedVehicle,
            )
          }
          onSetActive={() =>
            handleSetActive(
              selectedVehicle,
            )
          }
        />
      )}

      {/* SORT DROPDOWN SHEET */}
      <Modal
        visible={sortModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSortModalVisible(false)}
      >
        <View style={styles.sortModalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSortModalVisible(false)}
          />
          <View
            style={[
              styles.sortModalSheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
                paddingBottom: safeBottomPadding,
              },
            ]}
          >
            <View
              style={[
                styles.sortModalHandle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />
            <Text style={[styles.sortModalTitle, { color: theme.text }]}>
              Sort vehicles
            </Text>
            {[
              { id: 'recent', label: 'Recent (Newest first)', icon: 'schedule' },
              { id: 'oldest', label: 'Oldest first', icon: 'history' },
              { id: 'alphabetical', label: 'Name (A–Z)', icon: 'sort-by-alpha' },
            ].map(option => {
              const active = sortOrder === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  activeOpacity={0.78}
                  style={[
                    styles.sortOptionRow,
                    { borderBottomColor: theme.border },
                  ]}
                  onPress={() => {
                    setSortOrder(option.id);
                    setSortModalVisible(false);
                  }}
                >
                  <View style={styles.sortOptionLeft}>
                    <Icon
                      name={option.icon}
                      size={18}
                      color={active ? BRAND : theme.textSecondary}
                    />
                    <Text
                      style={[
                        styles.sortOptionLabel,
                        { color: active ? BRAND : theme.text },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </View>
                  {active ? <Icon name="check" size={18} color={BRAND} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* VEHICLE LIMIT MODAL */}

      <LimitModal
        visible={
          limitModalVisible
        }
        vehicleCount={
          vehicleCount
        }
        onPrimaryPress={() => {
          setLimitModalVisible(false);
          if (!user) {
            navigation.navigate('Register');
          } else if (!isPremium) {
            navigation.navigate('ManagePlan');
          }
        }}
        onSecondaryPress={() =>
          setLimitModalVisible(
            false,
          )
        }
        onClose={() =>
          setLimitModalVisible(
            false,
          )
        }
      />

      {/* CONFIRMATION */}

      <ConfirmActionModal
        visible={confirmVisible}
        title={
          confirmAction === 'setActive'
            ? 'Switch Active Vehicle'
            : confirmAction === 'archive'
            ? 'Archive Vehicle'
            : confirmAction === 'restore'
            ? 'Restore Vehicle'
            : 'Correct Vehicle Information'
        }
        message={
          confirmAction === 'setActive'
            ? 'Set this vehicle as your active vehicle for diagnostics, maintenance, and health tracking?'
            : confirmAction === 'archive'
            ? 'Vehicle archiving is no longer supported. Use Correction Requests to fix vehicle details.'
            : confirmAction === 'restore'
            ? 'Restore this vehicle to your active garage?'
            : 'Vehicle information is protected to keep your diagnostic and maintenance history associated with the correct vehicle. If you entered incorrect information during setup, you can correct those details now.'
        }
        primaryLabel="Continue"
        secondaryLabel="Cancel"
        destructive={false}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmVisible(false)}
      />
      <CustomModal {...modalState} />
      <CustomToast
        visible={toast.visible}
        type={toast.type}
        title={toast.title}
        message={toast.message}
        onHide={hideToast}
      />
    </SafeAreaView>
  );
};

/*
 * ============================================
 * STYLES
 * ============================================
 */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },

  contentContainer: {
    paddingHorizontal: 20,
    paddingBottom: 112,
  },

  headerAddPill: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAddText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },

  heroWrap: {
    marginTop: 4,
    marginBottom: 22,
  },
  heroVisualBox: {
    height: 176,
    width: '100%',
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  heroPhoto: {
    width: '100%',
    height: '100%',
  },
  heroAsset: {
    width: '72%',
    height: 120,
  },
  heroBadgeBtn: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(13, 13, 16, 0.78)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroBadgeText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11,
    color: '#FFFFFF',
  },
  heroTitleRow: {
    marginTop: 16,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  heroName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 17.5,
    letterSpacing: -0.3,
  },
  heroMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  activeDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeLimeDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  activeLimeText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  specStrip: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
  },
  specCell: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  specLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 9.5,
    letterSpacing: 0.8,
  },
  specValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },

  garageCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  garageCountLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  garagePlanLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
  },

  garageRow: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  garageRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  garageThumb: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  garageThumbAsset: {
    width: 34,
    height: 34,
  },
  garageRowTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  garageRowSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 2,
  },
  selectedLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  rowActionPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    minWidth: 74,
    alignItems: 'center',
  },
  rowActionText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
  },

  footerActionsWrap: {
    marginTop: 22,
    marginBottom: 12,
  },
  doneDashboardBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneDashboardText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },

  cardPhoto: {
    width: '100%',
    height: '100%',
  },

  cardTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },

  /* SECTION HEADERS */

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },

  sectionHeaderTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
    color: '#8E8E98',
  },

  sortDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },

  sortDropdownText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    color: '#8E8E98',
  },

  /* EMPTY */

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 55,
    paddingBottom: 35,
    paddingHorizontal: 25,
  },

  emptyIcon: {
    width: 82,
    height: 82,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  emptyTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
  },

  emptyDescription: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 310,
  },

  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 13,
    marginTop: 20,
  },

  emptyButtonText: {
    fontFamily: 'Inter_18pt-Bold',
    color: STUDIO_INK_DARK,
    fontSize: 13,
    marginLeft: 6,
  },

  sortModalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  sortModalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  sortModalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sortModalTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    marginBottom: 8,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sortOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sortOptionLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14,
  },
});

export default MyVehiclesScreen;