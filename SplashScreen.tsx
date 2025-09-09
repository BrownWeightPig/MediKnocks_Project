import React from 'react';
import { View, StyleSheet, Text, Image, Dimensions } from 'react-native';

const { height } = Dimensions.get('window');

const SplashScreen = () => {
  return (
    <View style={styles.container}>
      <View style={styles.textWrapper}>
        <Text style={styles.logoText}>MediKnocks</Text>
        <Text style={styles.subtitleText}>Knock on your Health</Text>
      </View>
      <Image
        source={require('./src/assets/loading_45.gif')}
        style={styles.loadingIndicator}
        resizeMode="contain"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  textWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: height / 6, // 텍스트를 조금 위로 이동
  },
  logoText: {
    fontFamily: 'Figtree-ExtraBold',
    fontSize: 40,
    color: '#01B6CD',
  },
  subtitleText: {
    fontFamily: 'Figtree-SemiBold',
    fontSize: 20,
    color: '#01B6CD',
  },
  loadingIndicator: {
    position: 'absolute',
    bottom: height / 7,
    width: 60,
    height: 60,
  },
});

export default SplashScreen;
