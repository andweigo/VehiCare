import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Video from 'react-native-video';
import Ionicons from 'react-native-vector-icons/Ionicons';

const VideoPlayerModal = ({ visible, videoUri, onClose, title = 'Video clip' }) => {
  const insets = useSafeAreaInsets();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (visible && videoUri) {
      setPaused(false);
    }
  }, [visible, videoUri]);

  if (!videoUri) return null;

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar barStyle="light-content" backgroundColor="#0D0D10" />
      <View
        style={[
          styles.backdrop,
          { paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
      >
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={20} color="#F5F5F7" />
            </TouchableOpacity>
          </View>

          <View style={styles.videoContainer}>
            <Video
              source={{ uri: videoUri }}
              style={styles.video}
              controls={true}
              paused={paused}
              resizeMode="contain"
              onEnd={() => setPaused(true)}
              onError={err => console.warn('[VideoPlayerModal] Playback error:', err)}
            />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#0D0D10',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#0D0D10',
  },
  header: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  title: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15.5,
    color: '#F5F5F7',
    flex: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  videoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0D0D10',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});

export default VideoPlayerModal;
